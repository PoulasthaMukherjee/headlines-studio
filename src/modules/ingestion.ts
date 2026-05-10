/**
 * D1 — Script Ingestion Module
 *
 * Parses a screenplay (.txt) or pre-structured (.json) script into a
 * canonical IngestedScript object. No Claude call needed here — this is
 * pure deterministic parsing so the pipeline is fully reproducible and
 * fast even without an API key.
 *
 * Supports:
 *   • Standard screenplay format  (INT./EXT. scene headings)
 *   • ALL-CAPS character cues with optional parentheticals
 *   • Stage directions / action lines
 *   • Pre-structured JSON input (passthrough)
 */

import * as path from "path";
import {
    IngestedScript,
    RawCharacterMention,
    RawDialogueLine,
    RawScene,
} from "../types";
import { log, readFile, safeParseJSON, writeJSON } from "../utils";

// ─── Regex patterns ───────────────────────────────────────────────────────────

const SCENE_HEADING = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s+(.+?)(?:\s+[-—–]\s+(.+))?$/i;
const CHARACTER_CUE = /^([A-Z][A-Z\s'.'-]{1,40})(?:\s*\(([^)]+)\))?$/;
const CHARACTER_INTRO = /^([A-Z][A-Z\s]{1,30})\s*\(([^)]+)\)/; // "ARJUN (30s, intense…)"

// ─── Core parser ─────────────────────────────────────────────────────────────

export function ingestScript(
    inputPath: string,
    outputDir: string,
    promptLog: Array<{ stage: string; prompt: string; completion: string }>
): IngestedScript {
    log("[Ingestion] Reading input file…");

    const ext = path.extname(inputPath).toLowerCase();
    const raw = readFile(inputPath);

    // If already JSON, validate shape and return
    if (ext === ".json") {
        log("[Ingestion] Detected JSON input — passing through.");
        const parsed = safeParseJSON<IngestedScript>(raw, "Ingestion");
        writeJSON(path.join(outputDir, "01_ingested_script.json"), parsed);
        return parsed;
    }

    // ── Plain-text screenplay parse ──
    const lines = raw.split(/\r?\n/);
    const scenes: RawScene[] = [];
    const characterMentions: Map<string, RawCharacterMention> = new Map();

    let currentScene: RawScene | null = null;
    let pendingCharacter: string | null = null;
    let pendingDirection: string | undefined;
    let sceneIdx = 0;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) {
            pendingCharacter = null;
            pendingDirection = undefined;
            continue;
        }

        // ── Scene heading
        const sceneMatch = line.match(SCENE_HEADING);
        if (sceneMatch) {
            if (currentScene) scenes.push(currentScene);
            sceneIdx++;
            const interior = /^int/i.test(sceneMatch[1]);
            const locationRaw = sceneMatch[2]?.trim() ?? "UNKNOWN";
            const timeRaw = sceneMatch[3]?.trim() ?? "DAY";
            currentScene = {
                sceneNumber: sceneIdx,
                heading: line,
                location: locationRaw,
                timeOfDay: timeRaw,
                interior,
                characters: [],
                stagingNotes: [],
                dialogue: [],
            };
            pendingCharacter = null;
            continue;
        }

        if (!currentScene) continue;

        // ── Character intro in stage direction e.g. "ARJUN (30s, intense, rumpled suit) stares…"
        const introMatch = line.match(CHARACTER_INTRO);
        if (introMatch && !currentScene.dialogue.length) {
            const name = introMatch[1].trim();
            const desc = introMatch[2].trim();
            if (!characterMentions.has(name)) {
                characterMentions.set(name, { name, description: desc });
            }
            if (!currentScene.characters.includes(name)) {
                currentScene.characters.push(name);
            }
            currentScene.stagingNotes.push(line);
            continue;
        }

        // ── Character cue (all-caps line on its own, possibly with parenthetical)
        const cueMatch = line.match(CHARACTER_CUE);
        if (cueMatch) {
            const name = cueMatch[1].trim();
            // Skip lines that look like scene headings (already handled) or common
            // non-character all-caps phrases
            if (
                !["CUT TO", "FADE IN", "FADE OUT", "SMASH CUT", "DISSOLVE TO"].includes(
                    name
                )
            ) {
                pendingCharacter = name;
                pendingDirection = cueMatch[2];
                if (!currentScene.characters.includes(name)) {
                    currentScene.characters.push(name);
                }
                if (!characterMentions.has(name)) {
                    characterMentions.set(name, { name, description: "" });
                }
                continue;
            }
        }

        // ── Dialogue line — follows a character cue
        if (pendingCharacter) {
            const dl: RawDialogueLine = {
                character: pendingCharacter,
                text: line,
                direction: pendingDirection,
            };
            currentScene.dialogue.push(dl);
            pendingCharacter = null;
            pendingDirection = undefined;
            continue;
        }

        // ── Stage direction / action line
        currentScene.stagingNotes.push(line);
    }

    if (currentScene) scenes.push(currentScene);

    const result: IngestedScript = {
        title: inferTitle(inputPath, raw),
        characters: Array.from(characterMentions.values()),
        scenes,
        rawText: raw,
    };

    validateIngestion(result);

    writeJSON(path.join(outputDir, "01_ingested_script.json"), {
        ...result,
        rawText: "[omitted from disk — see input file]",
    });

    log(
        `[Ingestion] Parsed ${scenes.length} scene(s), ${result.characters.length} character(s).`
    );
    return result;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function inferTitle(filePath: string, raw: string): string {
    // Try to find a title on the first few lines
    for (const line of raw.split(/\r?\n/).slice(0, 8)) {
        const m = line.match(/^TITLE:\s*(.+)/i);
        if (m) return m[1].trim();
    }
    return path.basename(filePath, path.extname(filePath)).replace(/[-_]/g, " ");
}

function validateIngestion(script: IngestedScript): void {
    if (!script.scenes.length) {
        throw new Error(
            "[Ingestion] No scenes found. Ensure the script uses standard " +
            "INT./EXT. scene headings."
        );
    }
    if (!script.characters.length) {
        throw new Error(
            "[Ingestion] No characters detected. Check that character names " +
            "appear in ALL CAPS."
        );
    }
}