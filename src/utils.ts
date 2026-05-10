import * as fs from "fs";
import * as path from "path";

// ─── Gemini Client ────────────────────────────────────────────────────────────

const GEMINI_API_URL =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent";

function getApiKey(): string {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
        throw new Error(
            "GEMINI_API_KEY environment variable is not set.\n" +
            "Run this in your terminal first:\n" +
            '$env:GEMINI_API_KEY="AIzaSy...your key here..."'
        );
    }
    return key;
}

export const MODEL = "gemini-3.1-flash-lite";

// ─── Claude-compatible call wrapper ──────────────────────────────────────────

export interface ClaudeCallOptions {
    systemPrompt: string;
    userPrompt: string;
    maxTokens?: number;
    stage: string;
    promptLog: Array<{ stage: string; prompt: string; completion: string }>;
}

export async function callClaude(opts: ClaudeCallOptions): Promise<string> {
    const { systemPrompt, userPrompt, maxTokens = 4096, stage, promptLog } = opts;

    log(`[${stage}] Calling Gemini...`);

    const response = await fetch(`${GEMINI_API_URL}?key=${getApiKey()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
                maxOutputTokens: maxTokens,
                temperature: 0.7,
            },
        }),
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`[${stage}] Gemini API error ${response.status}: ${err}`);
    }

    const data = await response.json() as any;
    const rawText: string =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    const completion = rawText
        .replace(/^```(?:json|yaml|)\n?/m, "")
        .replace(/\n?```$/m, "")
        .trim();

    promptLog.push({ stage, prompt: userPrompt, completion });
    log(`[${stage}] Done (${completion.length} chars).`);
    return completion;
}

// ─── Helpers (unchanged) ─────────────────────────────────────────────────────

export function safeParseJSON<T>(text: string, context: string): T {
    try {
        return JSON.parse(text) as T;
    } catch (err) {
        throw new Error(`[${context}] Failed to parse JSON.\nRaw: ${text}\nError: ${err}`);
    }
}

export function ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function writeJSON(filePath: string, data: unknown): void {
    ensureDir(path.dirname(filePath));
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
    log(`Wrote → ${filePath}`);
}

export function readFile(filePath: string): string {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Input file not found: ${filePath}`);
    }
    return fs.readFileSync(filePath, "utf8");
}

export function log(msg: string): void {
    const ts = new Date().toISOString().split("T")[1].split(".")[0];
    console.log(`\x1b[36m[${ts}]\x1b[0m ${msg}`);
}

export function logSection(title: string): void {
    console.log(`\n\x1b[1m\x1b[35m${"─".repeat(60)}\x1b[0m`);
    console.log(`\x1b[1m\x1b[35m  ${title}\x1b[0m`);
    console.log(`\x1b[1m\x1b[35m${"─".repeat(60)}\x1b[0m\n`);
}