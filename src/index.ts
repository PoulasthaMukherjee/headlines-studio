#!/usr/bin/env node
/**
 * headlines-studio — AI Video Creation Pipeline
 * ──────────────────────────────────────────────
 * Usage:
 *   npx ts-node src/index.ts <script-file> [output-dir]
 *
 * Example:
 *   npx ts-node src/index.ts samples/sample_script.txt outputs/run_01
 *
 * Each stage writes its output to <output-dir>/0N_*.json.
 * Raw Claude prompts + completions are logged to <output-dir>/prompt_log.json.
 */

import * as path from "path";
import { ingestScript } from "./modules/ingestion";
import { generateCharacterProfiles } from "./modules/characterProfile";
import { generateSceneBreakdowns } from "./modules/sceneBreakdown";
import { generateVideoPrompts } from "./modules/videoPrompts";
import { buildAssemblyManifest } from "./modules/assemblyManifest";
import { PipelineState } from "./types";
import { ensureDir, log, logSection, writeJSON } from "./utils";

// ─── CLI args ─────────────────────────────────────────────────────────────────

const [, , inputFile, outputDirArg] = process.argv;

if (!inputFile) {
    console.error(
        "\nUsage: npx ts-node src/index.ts <script-file> [output-dir]\n" +
        "Example: npx ts-node src/index.ts samples/sample_script.txt outputs/run_01\n"
    );
    process.exit(1);
}

const outputDir = outputDirArg ?? path.join("outputs", `run_${Date.now()}`);

// ─── Pipeline ─────────────────────────────────────────────────────────────────

async function runPipeline(): Promise<void> {
    ensureDir(outputDir);

    const state: PipelineState = {
        inputFile,
        outputDir,
        rawPromptLog: [],
    };

    console.log("\n\x1b[1m\x1b[33m  🎬  The Headlines Studio — Video Pipeline\x1b[0m");
    console.log(`\x1b[33m  Input : ${inputFile}\x1b[0m`);
    console.log(`\x1b[33m  Output: ${outputDir}\x1b[0m\n`);

    try {
        // ── D1: Script Ingestion ────────────────────────────────────────────────
        logSection("D1 — Script Ingestion");
        state.ingestedScript = ingestScript(inputFile, outputDir, state.rawPromptLog);

        // ── D2: Character Profiles ──────────────────────────────────────────────
        logSection("D2 — Character Profile Generation");
        state.characterProfiles = await generateCharacterProfiles(
            state.ingestedScript,
            outputDir,
            state.rawPromptLog
        );

        // ── D3: Scene Breakdown ─────────────────────────────────────────────────
        logSection("D3 — Scene Breakdown");
        state.sceneBreakdowns = await generateSceneBreakdowns(
            state.ingestedScript,
            state.characterProfiles,
            outputDir,
            state.rawPromptLog
        );

        // ── D4: Video Prompts ───────────────────────────────────────────────────
        logSection("D4 — Video Prompt Generation");
        state.videoPrompts = await generateVideoPrompts(
            state.sceneBreakdowns,
            state.characterProfiles,
            outputDir,
            state.rawPromptLog
        );

        // ── D5: Assembly Manifest ───────────────────────────────────────────────
        logSection("D5 — Assembly Manifest");
        state.assemblyManifest = buildAssemblyManifest(
            state.ingestedScript.title,
            state.sceneBreakdowns,
            state.videoPrompts,
            outputDir,
            state.rawPromptLog
        );

        // ── Prompt log ──────────────────────────────────────────────────────────
        writeJSON(path.join(outputDir, "00_prompt_log.json"), state.rawPromptLog);

        // ── Summary ─────────────────────────────────────────────────────────────
        logSection("Pipeline Complete ✓");
        const stats = {
            scenes: state.ingestedScript.scenes.length,
            characters: Object.keys(state.characterProfiles).length,
            totalShots: state.sceneBreakdowns.reduce((n, s) => n + s.shots.length, 0),
            videoPrompts: state.videoPrompts.length,
            totalDurationSec: (state.assemblyManifest.totalDurationMs / 1000).toFixed(1),
            outputFiles: [
                "01_ingested_script.json",
                "02_character_profiles.json",
                "03_scene_breakdowns.json",
                "04_video_prompts.json",
                "05_assembly_manifest.json",
                "00_prompt_log.json",
            ],
        };

        console.log(JSON.stringify(stats, null, 2));
        log(`All outputs in: ${outputDir}/`);
    } catch (err) {
        console.error("\n\x1b[31m[Pipeline Error]\x1b[0m", err);
        // Write whatever we have so far for debugging
        writeJSON(path.join(outputDir, "00_prompt_log.json"), state.rawPromptLog);
        process.exit(1);
    }
}

runPipeline();