/**
 * D5 — Assembly Manifest Builder
 *
 * Constructs the final machine-readable manifest that drives the editing
 * pipeline (ffmpeg / a video assembly worker).
 *
 * For each clip the manifest records:
 *   • Ordered clip entry with source video path placeholder
 *   • Per-clip subtitle entries (SRT-compatible timing)
 *   • Lip-sync markers pointing to dialogue audio tracks
 *   • Transition directives
 *
 * Timing is estimated from the shot's durationEstimate field.
 * Real implementations would update clip paths once video generation
 * completes.
 *
 * No Claude call needed — this is pure deterministic assembly.
 */

import * as path from "path";
import {
    AssemblyManifest,
    ClipEntry,
    LipSyncMarker,
    SceneBreakdown,
    Shot,
    SubtitleEntry,
    VideoGenerationPrompt,
} from "../types";
import { log, writeJSON } from "../utils";

const MANIFEST_VERSION = "1.0.0";
const FRAME_RATE = 30;
const RESOLUTION = "1080x1920"; // 9:16 vertical
const AUDIO_DIR = "audio/";
const VIDEO_DIR = "video/";

// ─── Entry ────────────────────────────────────────────────────────────────────

export function buildAssemblyManifest(
    projectName: string,
    breakdowns: SceneBreakdown[],
    videoPrompts: VideoGenerationPrompt[],
    outputDir: string,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): AssemblyManifest {
    log("[AssemblyManifest] Building assembly manifest…");

    const promptMap = new Map<string, VideoGenerationPrompt>(
        videoPrompts.map((vp) => [vp.shotRef, vp])
    );

    const clips: ClipEntry[] = [];
    const globalSubtitles: SubtitleEntry[] = [];
    let cursor = 0; // running time in ms
    let clipOrder = 0;
    let subId = 0;

    for (const scene of breakdowns) {
        for (const shot of scene.shots) {
            const vp = promptMap.get(`scene_${scene.sceneNumber}_shot_${shot.shotNumber}`);
            const durationMs = (vp?.durationSeconds ?? shot.durationEstimate) * 1000;
            const startMs = cursor;
            const endMs = cursor + durationMs;
            const clipId = `scene_${scene.sceneNumber}_shot_${shot.shotNumber}`;

            // Build subtitles for this clip
            const clipSubs: SubtitleEntry[] = [];
            const lipSyncMarkers: LipSyncMarker[] = [];

            if (shot.dialogue) {
                const subEntry: SubtitleEntry = {
                    id: ++subId,
                    startMs,
                    endMs: Math.min(endMs, startMs + estimateReadingTimeMs(shot.dialogue.text)),
                    text: shot.dialogue.text,
                    speaker: shot.dialogue.character,
                };
                clipSubs.push(subEntry);
                globalSubtitles.push(subEntry);

                lipSyncMarkers.push({
                    clipRef: clipId,
                    characterName: shot.dialogue.character,
                    dialogueText: shot.dialogue.text,
                    startMs,
                    endMs: subEntry.endMs,
                    audioTrackPath: path.join(
                        AUDIO_DIR,
                        `${clipId}_${shot.dialogue.character.toLowerCase()}.wav`
                    ),
                });
            }

            clips.push({
                id: clipId,
                order: ++clipOrder,
                videoPath: path.join(VIDEO_DIR, `${clipId}.mp4`),
                startMs,
                endMs,
                durationMs,
                audioTrackPath: path.join(AUDIO_DIR, `${clipId}_ambient.wav`),
                subtitles: clipSubs,
                lipSyncMarkers,
                transitionIn: clipOrder === 1 ? "FADE_FROM_BLACK" : mapTransition(scene.transitionOut, "in"),
                transitionOut: mapTransition(scene.transitionOut, "out"),
                colorGrade: deriveColorGrade(scene.overallMood),
            });

            cursor = endMs;
        }
    }

    const manifest: AssemblyManifest = {
        version: MANIFEST_VERSION,
        projectName,
        totalDurationMs: cursor,
        outputPath: `output/${sanitizeFilename(projectName)}_final.mp4`,
        resolution: RESOLUTION,
        frameRate: FRAME_RATE,
        audioMaster: path.join(AUDIO_DIR, "master_mix.wav"),
        clips,
        globalSubtitles,
        ffmpegFilterGraph: buildFilterGraph(clips),
        createdAt: new Date().toISOString(),
    };

    writeJSON(path.join(outputDir, "05_assembly_manifest.json"), manifest);
    log(
        `[AssemblyManifest] Done — ${clips.length} clip(s), ` +
        `total duration ~${(cursor / 1000).toFixed(1)}s`
    );
    return manifest;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Rough estimate: 130 words per minute, minimum 1.5 s */
function estimateReadingTimeMs(text: string): number {
    const words = text.trim().split(/\s+/).length;
    return Math.max(1500, Math.round((words / 130) * 60 * 1000));
}

function mapTransition(directive: string, direction: "in" | "out"): string {
    const d = directive?.toUpperCase() ?? "";
    if (d.includes("FADE")) return direction === "in" ? "FADE_FROM_BLACK" : "FADE_TO_BLACK";
    if (d.includes("DISSOLVE")) return "CROSS_DISSOLVE";
    return "CUT";
}

function deriveColorGrade(mood: string): string {
    const map: Record<string, string> = {
        tense: "high_contrast_cool",
        mysterious: "desaturated_teal",
        hopeful: "warm_golden",
        melancholy: "muted_blue",
        triumphant: "vivid_warm",
        fearful: "crushed_blacks_green",
        intimate: "soft_warm_diffuse",
        chaotic: "high_saturation_push",
        calm: "neutral_balanced",
        urgent: "high_contrast_warm",
    };
    return map[mood] ?? "neutral_balanced";
}

function buildFilterGraph(clips: ClipEntry[]): string {
    // Skeletal ffmpeg filter_complex for concat + subtitle burn-in
    // Real implementation would expand per clip.
    const inputs = clips.map((_, i) => `[${i}:v]`).join("");
    return (
        `${inputs}concat=n=${clips.length}:v=1:a=0[vout]; ` +
        `[vout]subtitles=global_subtitles.srt[vfinal]`
    );
}

function sanitizeFilename(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
}