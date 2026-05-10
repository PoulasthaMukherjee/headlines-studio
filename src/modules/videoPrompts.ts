/**
 * D4 — Video Prompt Generator
 *
 * Transforms the shot-level scene breakdowns into model-ready generation
 * prompts for two video AI systems:
 *
 *   • Kling 2.0  — Kuaishou's cinematic model; excels at realistic motion,
 *                  lighting continuity, and longer clips (≤10 s)
 *   • Seed 2.0   — ByteDance/TikTok's model; faster iteration, stronger on
 *                  character consistency and expression matching
 *
 * Strategy:
 *   - Dialogue shots → Seed 2.0 (better for close-up expression/lip sync)
 *   - Wide/establishing shots → Kling 2.0 (cinematic depth)
 *   - Character visualPromptSeed is prepended to every shot prompt for
 *     identity consistency
 *
 * Claude is used here to write the actual natural-language prompt text.
 * The routing + parameter fill is deterministic TypeScript.
 */

import * as path from "path";
import {
    CharacterProfileMap,
    SceneBreakdown,
    Shot,
    VideoGenerationPrompt,
    VideoModel,
} from "../types";
import { callClaude, log, safeParseJSON, writeJSON } from "../utils";

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a prompt engineer specialising in AI video generation.
You write generation prompts that consistently produce high-quality, cinematically coherent clips.

Guidelines for the scenePrompt field:
- Start with the shot type and subject: "Medium shot of [character]..."
- Include lighting, color temperature, and atmosphere
- Describe motion explicitly: camera, subject, and any environmental motion
- End with a cinematic style tag: "cinematic", "film noir", "neon-lit cyberpunk", etc.
- Keep under 120 words; be precise, never vague

Guidelines for the negativePrompt:
- List artifacts to avoid: blur, jumpcut, overexposure, watermark, text overlay, distorted faces, unrealistic motion

Respond ONLY with a JSON object matching the schema — no markdown, no extra text.`;

// ─── Entry ────────────────────────────────────────────────────────────────────

export async function generateVideoPrompts(
    breakdowns: SceneBreakdown[],
    profiles: CharacterProfileMap,
    outputDir: string,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): Promise<VideoGenerationPrompt[]> {
    log("[VideoPrompts] Generating video generation prompts…");

    const prompts: VideoGenerationPrompt[] = [];

    for (const scene of breakdowns) {
        for (const shot of scene.shots) {
            const vp = await buildVideoPrompt(scene, shot, profiles, promptLog);
            prompts.push(vp);
        }
    }

    writeJSON(path.join(outputDir, "04_video_prompts.json"), prompts);
    log(`[VideoPrompts] Done — ${prompts.length} prompt(s) generated.`);
    return prompts;
}

// ─── Per-shot call ────────────────────────────────────────────────────────────

async function buildVideoPrompt(
    scene: SceneBreakdown,
    shot: Shot,
    profiles: CharacterProfileMap,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): Promise<VideoGenerationPrompt> {
    const shotRef = `scene_${scene.sceneNumber}_shot_${shot.shotNumber}`;
    const model = routeModel(shot);

    // Collect character seeds for characters appearing in this shot
    const characterBase = buildCharacterBase(shot, profiles);

    const userPrompt = `
Generate a video prompt for the following shot.

=== SHOT DETAILS ===
Shot ref: ${shotRef}
Scene environment: ${scene.environment}
Time of day: ${scene.timeOfDay}
Color palette: ${scene.colorPalette.join(", ")}
Overall mood: ${scene.overallMood}

Camera angle: ${shot.cameraAngle}
Subject: ${shot.subject}
Action: ${shot.action}
Motion cue: ${shot.motionCue}
Expression cue: ${shot.expressionCue ?? "neutral"}
Lighting note: ${shot.lightingNote}
Duration: ${shot.durationEstimate}s
Dialogue: ${shot.dialogue ? `${shot.dialogue.character}: "${shot.dialogue.text}"` : "none"}

Character visual seed(s):
${characterBase || "(no character seed)"}

Target model: ${model}
${model === "kling_2.0" ? "Note: Kling 2.0 excels at realistic motion, environment detail, and lighting fidelity." : ""}
${model === "seed_2.0" ? "Note: Seed 2.0 excels at character consistency, close-up expressions, and fast motion." : ""}

=== REQUIRED JSON SCHEMA ===
{
  "shotRef": "${shotRef}",
  "model": "${model}",
  "characterBase": string | null,
  "scenePrompt": string,
  "negativePrompt": string,
  "motionIntensity": "subtle" | "moderate" | "dynamic",
  "aspectRatio": "9:16" | "16:9" | "1:1",
  "durationSeconds": number,
  "styleModifiers": string[],
  "modelSpecificParams": {}
}

For modelSpecificParams include:
${model === "kling_2.0"
            ? `{ "cfg_scale": number (5–10), "camera_movement": string, "scene_type": "cinematic" | "realistic" }`
            : `{ "consistency_weight": number (0.5–1.0), "expression_strength": number (0.3–0.9), "lip_sync_ready": boolean }`
        }

Respond with ONLY the JSON object.`.trim();

    const raw = await callClaude({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        maxTokens: 800,
        stage: `VideoPrompt:${shotRef}`,
        promptLog,
    });

    return safeParseJSON<VideoGenerationPrompt>(raw, `VideoPrompt:${shotRef}`);
}

// ─── Routing logic ────────────────────────────────────────────────────────────

/**
 * Heuristic: dialogue shots and close-ups go to Seed 2.0 for expression
 * fidelity; wide/establishing shots go to Kling 2.0 for cinematic depth.
 */
function routeModel(shot: Shot): VideoModel {
    const dialogueAngles = new Set(["CLOSE_UP", "EXTREME_CLOSE_UP", "MEDIUM_SHOT"]);
    if (shot.dialogue && dialogueAngles.has(shot.cameraAngle)) return "seed_2.0";
    if (["WIDE_SHOT", "HIGH_ANGLE", "LOW_ANGLE"].includes(shot.cameraAngle))
        return "kling_2.0";
    return shot.dialogue ? "seed_2.0" : "kling_2.0";
}

function buildCharacterBase(
    shot: Shot,
    profiles: CharacterProfileMap
): string {
    // Extract character names mentioned in the shot subject
    const mentioned = Object.keys(profiles).filter((name) =>
        shot.subject.toUpperCase().includes(name.toUpperCase())
    );
    return mentioned
        .map((name) => `${name}: ${profiles[name].visualPromptSeed}`)
        .join("\n");
}