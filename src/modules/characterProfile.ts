/**
 * D2 — Character Profile Generator
 *
 * Uses Claude to build rich, stable character profiles from:
 *   • The raw character description extracted during ingestion
 *   • All their dialogue lines across the script
 *   • Their staging/action mentions
 *
 * Output: CharacterProfileMap — one entry per character.
 * The `visualPromptSeed` field is reused downstream by the Video Prompt
 * Generator so each character looks consistent across shots.
 */

import * as path from "path";
import {
    CharacterProfile,
    CharacterProfileMap,
    IngestedScript,
    RawCharacterMention,
} from "../types";
import { callClaude, log, safeParseJSON, writeJSON } from "../utils";

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a senior casting director and visual development artist for a high-end short-form video studio.

Your job is to turn a sparse screenplay character description into a complete, visually consistent character profile that can drive AI video generation prompts.

Rules:
- Be specific and concrete — avoid vague adjectives like "attractive" or "normal"
- The visualPromptSeed must be a standalone, model-agnostic image generation prompt (≤80 words)
- personalityArchetype must follow Jungian or story-role archetypes (e.g. "The Reluctant Hero", "The Oracle")
- expressionPalette must capture nuance — avoid generic labels
- voiceTone should inform lip-sync pacing: fast/deliberate/clipped/flowing etc.
- Respond ONLY with valid JSON matching the schema exactly — no markdown fences, no commentary`;

// ─── Builder ──────────────────────────────────────────────────────────────────

export async function generateCharacterProfiles(
    script: IngestedScript,
    outputDir: string,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): Promise<CharacterProfileMap> {
    log("[CharacterProfiles] Generating profiles for all characters…");

    const profiles: CharacterProfileMap = {};

    for (const mention of script.characters) {
        const profile = await generateOneProfile(mention, script, promptLog);
        profiles[mention.name] = profile;
    }

    writeJSON(path.join(outputDir, "02_character_profiles.json"), profiles);
    log(`[CharacterProfiles] Done — ${Object.keys(profiles).length} profiles written.`);
    return profiles;
}

// ─── Per-character call ───────────────────────────────────────────────────────

async function generateOneProfile(
    mention: RawCharacterMention,
    script: IngestedScript,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): Promise<CharacterProfile> {
    // Gather all dialogue + stage mentions for context
    const dialogueLines = script.scenes
        .flatMap((s) => s.dialogue)
        .filter((d) => d.character === mention.name)
        .map((d) => `  "${d.text}"${d.direction ? ` (${d.direction})` : ""}`)
        .join("\n");

    const stagingMentions = script.scenes
        .flatMap((s) => s.stagingNotes)
        .filter((n) => n.toUpperCase().includes(mention.name))
        .join("\n");

    const userPrompt = `
Generate a complete CharacterProfile JSON for the following character.

=== CHARACTER ===
Name: ${mention.name}
Script description: "${mention.description || "(none provided)"}"

=== THEIR DIALOGUE ===
${dialogueLines || "(no dialogue)"}

=== STAGING MENTIONS ===
${stagingMentions || "(none)"}

=== REQUIRED JSON SCHEMA ===
{
  "name": string,
  "age": string,                         // e.g. "early 30s"
  "appearance": {
    "build": string,
    "hairColor": string,
    "hairStyle": string,
    "skinTone": string,
    "eyes": string,
    "clothing": string,
    "distinctiveFeatures": string[]
  },
  "personalityArchetype": string,
  "personalityTraits": string[],         // 4–6 traits
  "speakingStyle": string,
  "expressionPalette": {
    "resting": string,
    "stressed": string,
    "determined": string,
    "surprised": string,
    "vulnerable": string
  },
  "visualPromptSeed": string,            // standalone image prompt ≤80 words
  "voiceTone": string
}

Respond with ONLY the JSON object.`.trim();

    const raw = await callClaude({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        maxTokens: 1200,
        stage: `CharacterProfile:${mention.name}`,
        promptLog,
    });

    return safeParseJSON<CharacterProfile>(raw, `CharacterProfile:${mention.name}`);
}