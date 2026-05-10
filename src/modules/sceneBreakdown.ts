/**
 * D3 — Scene Breakdown Engine
 *
 * Gives Claude a "film director" persona and asks it to produce a
 * shot-by-shot breakdown for each scene.  Character profiles generated
 * in D2 are injected into the prompt so Claude's shot choices reflect
 * who these people actually are.
 *
 * Each SceneBreakdown contains:
 *   • Environment & mood metadata
 *   • An ordered array of Shot objects with camera, motion, and expression cues
 *   • A transition directive for the editor
 */

import * as path from "path";
import {
    CharacterProfileMap,
    IngestedScript,
    RawScene,
    SceneBreakdown,
} from "../types";
import { callClaude, log, safeParseJSON, writeJSON } from "../utils";

// ─── System prompt (Director persona) ────────────────────────────────────────

const SYSTEM_PROMPT = `You are a seasoned film director and cinematographer working on a short-form vertical video series.
Your style is influenced by Denis Villeneuve and Park Chan-wook — precise compositions, expressive silences, motivated camera.

For each scene you receive, produce a detailed shot list that:
1. Uses the minimum number of shots needed to tell the story with maximum visual impact
2. Matches camera angle and lens feel to character psychology
3. Specifies concrete, actable motion cues (not vague labels)
4. Tags each shot with a mood drawn from the allowed vocabulary
5. Provides lighting notes that work within a small AI-generated video budget

Allowed CameraAngle values: CLOSE_UP | MEDIUM_SHOT | WIDE_SHOT | OVER_THE_SHOULDER | LOW_ANGLE | HIGH_ANGLE | POV | TWO_SHOT | EXTREME_CLOSE_UP
Allowed Mood values: tense | mysterious | hopeful | melancholy | triumphant | fearful | intimate | chaotic | calm | urgent

Respond ONLY with valid JSON matching the SceneBreakdown schema — no markdown, no commentary.`;

// ─── Main entry ───────────────────────────────────────────────────────────────

export async function generateSceneBreakdowns(
    script: IngestedScript,
    profiles: CharacterProfileMap,
    outputDir: string,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): Promise<SceneBreakdown[]> {
    log(`[SceneBreakdown] Breaking down ${script.scenes.length} scene(s)…`);

    const characterSummary = buildCharacterSummary(profiles);
    const breakdowns: SceneBreakdown[] = [];

    for (const scene of script.scenes) {
        const bd = await breakdownScene(scene, characterSummary, promptLog);
        breakdowns.push(bd);
    }

    writeJSON(path.join(outputDir, "03_scene_breakdowns.json"), breakdowns);
    log(`[SceneBreakdown] Done — ${breakdowns.length} scene(s) broken down.`);
    return breakdowns;
}

// ─── Per-scene call ───────────────────────────────────────────────────────────

async function breakdownScene(
    scene: RawScene,
    characterSummary: string,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): Promise<SceneBreakdown> {
    const dialogueBlock = scene.dialogue
        .map(
            (d, i) =>
                `  [line ${i + 1}] ${d.character}${d.direction ? ` (${d.direction})` : ""}: "${d.text}"`
        )
        .join("\n");

    const userPrompt = `
=== CHARACTER PROFILES (for reference) ===
${characterSummary}

=== SCENE TO BREAK DOWN ===
Scene ${scene.sceneNumber}: ${scene.heading}
Characters present: ${scene.characters.join(", ")}

Stage directions / action:
${scene.stagingNotes.join("\n") || "(none)"}

Dialogue:
${dialogueBlock || "(no dialogue)"}

=== REQUIRED JSON SCHEMA ===
{
  "sceneNumber": number,
  "heading": string,
  "environment": string,               // vivid 1-sentence description of the space
  "timeOfDay": string,
  "overallMood": Mood,
  "colorPalette": string[],            // 3–5 hex colors or descriptive names
  "soundDesignNote": string,
  "shots": [
    {
      "shotNumber": number,
      "cameraAngle": CameraAngle,
      "subject": string,
      "action": string,
      "dialogue": { "character": string, "text": string } | null,
      "expressionCue": string | null,
      "motionCue": string,             // e.g. "slow dolly forward", "static hold"
      "durationEstimate": number,      // seconds
      "mood": Mood,
      "lightingNote": string
    }
  ],
  "transitionOut": string              // e.g. "CUT TO:", "FADE TO BLACK"
}

Produce 3–6 shots. Respond with ONLY the JSON object.`.trim();

    const raw = await callClaude({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        maxTokens: 2000,
        stage: `SceneBreakdown:scene_${scene.sceneNumber}`,
        promptLog,
    });

    return safeParseJSON<SceneBreakdown>(raw, `SceneBreakdown:scene_${scene.sceneNumber}`);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCharacterSummary(profiles: CharacterProfileMap): string {
    return Object.values(profiles)
        .map(
            (p) =>
                `${p.name}: ${p.personalityArchetype}. ${p.speakingStyle}. ` +
                `Look: ${p.appearance.clothing}, ${p.appearance.hairColor} hair. ` +
                `Resting expression: ${p.expressionPalette.resting}.`
        )
        .join("\n");
}