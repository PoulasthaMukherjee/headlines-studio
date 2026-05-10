import Anthropic from "@anthropic-ai/sdk";
import * as fs from "fs";
import * as path from "path";

let _client: Anthropic | null = null;

export function getClient(): Anthropic {
    if (!_client) {
        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
            throw new Error(
                "ANTHROPIC_API_KEY environment variable is not set.\n" +
                "Export it before running: export ANTHROPIC_API_KEY=sk-ant-..."
            );
        }
        _client = new Anthropic({ apiKey });
    }
    return _client;
}

export const MODEL = "claude-sonnet-4-6";

export interface ClaudeCallOptions {
    systemPrompt: string;
    userPrompt: string;
    maxTokens?: number;
    stage: string;
    promptLog: Array<{ stage: string; prompt: string; completion: string }>;
}

export async function callClaude(opts: ClaudeCallOptions): Promise<string> {
    const { systemPrompt, userPrompt, maxTokens = 4096, stage, promptLog } = opts;
    log(`[${stage}] Calling Claude...`);
    const client = getClient();
    const message = await client.messages.create({
        model: MODEL,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
    });
    const rawText = message.content
        .filter((b) => b.type === "text")
        .map((b) => (b as Anthropic.TextBlock).text)
        .join("\n");
    const completion = rawText
        .replace(/^```(?:json|yaml|)\n?/m, "")
        .replace(/\n?```$/m, "")
        .trim();
    promptLog.push({ stage, prompt: userPrompt, completion });
    log(`[${stage}] Done (${completion.length} chars).`);
    return completion;
}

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