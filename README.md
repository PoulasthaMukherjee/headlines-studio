# The Headlines Studio — AI Video Pipeline

> **Intern Assignment · Studio Technology**
> Transform a raw screenplay into a fully specified AI video production package.

---

## What This Does

Given a script (`.txt` screenplay or structured `.json`), this tool runs a five-stage pipeline:

```
Script (.txt)
    ↓  D1 · Ingestion        → 01_ingested_script.json
    ↓  D2 · Character Profiles → 02_character_profiles.json  [Claude API]
    ↓  D3 · Scene Breakdown   → 03_scene_breakdowns.json     [Claude API]
    ↓  D4 · Video Prompts     → 04_video_prompts.json        [Claude API]
    ↓  D5 · Assembly Manifest → 05_assembly_manifest.json
                               00_prompt_log.json
```

Each stage writes to disk as JSON. Stages are independently runnable. All Claude prompts and completions are logged to `00_prompt_log.json` for review.

---

## Quick Start (under 15 minutes)

### Prerequisites

- Node.js 18+
- An Anthropic API key (`sk-ant-...`)

### 1. Install

```bash
git clone <repo-url>
cd headlines-studio
npm install
```

### 2a. Run with Claude API (live outputs)

```bash
export ANTHROPIC_API_KEY=sk-ant-YOUR_KEY_HERE
npx ts-node src/index.ts samples/sample_script.txt outputs/my_run
```

### 2b. Run without API key (mock outputs — for structure review)

```bash
npx ts-node src/mock-run.ts outputs/mock_run
```

The mock runner produces the same JSON shape as the live pipeline using pre-authored, cinematically considered sample data. Use it to evaluate the schema and assembly manifest logic without spending API credits.

### 3. View outputs

```
outputs/my_run/
├── 00_prompt_log.json          ← all raw Claude prompts + completions
├── 01_ingested_script.json     ← parsed scenes, characters, dialogue
├── 02_character_profiles.json  ← visual + personality specs
├── 03_scene_breakdowns.json    ← shot-by-shot director plan
├── 04_video_prompts.json       ← ready-to-send Kling/Seed prompts
└── 05_assembly_manifest.json   ← ffmpeg-ready clip manifest
```

---

## Project Structure

```
headlines-studio/
├── src/
│   ├── index.ts                ← pipeline orchestrator (entry point)
│   ├── mock-run.ts             ← offline demo with pre-authored outputs
│   ├── types.ts                ← all TypeScript interfaces
│   ├── utils.ts                ← Claude client, file I/O, logging
│   └── modules/
│       ├── ingestion.ts        ← D1: screenplay parser
│       ├── characterProfile.ts ← D2: Claude character builder
│       ├── sceneBreakdown.ts   ← D3: Claude director persona
│       ├── videoPrompts.ts     ← D4: Kling/Seed prompt generator
│       └── assemblyManifest.ts ← D5: ffmpeg manifest builder
├── samples/
│   └── sample_script.txt       ← "The Breach" — 5-scene sample
├── outputs/
│   └── sample_run/             ← committed mock outputs (see below)
├── package.json
├── tsconfig.json
└── README.md                   ← this file
```

---

## Stage Details

### D1 — Script Ingestion (`ingestion.ts`)

**Pure TypeScript — no API call.**

Parses standard screenplay format:
- `INT./EXT.` scene headings → scene metadata (location, time, interior)
- `ALL-CAPS character cues` → character list + dialogue attribution
- `CHARACTER (description) action line` → character visual description
- Parenthetical dialogue directions → `direction` field

**Input:** `.txt` (screenplay) or `.json` (pre-structured `IngestedScript`)  
**Output:** `IngestedScript` — scenes array + characters array

**Error handling:** Throws with descriptive messages if no scenes or no characters are detected.

---

### D2 — Character Profiles (`characterProfile.ts`)

**One Claude call per character.**

System prompt positions Claude as a "casting director and visual development artist." For each character it receives:
- Their description from stage directions
- All their dialogue lines
- All action line mentions

Claude returns a typed `CharacterProfile` with:
- `appearance` — build, hair, skin, eyes, clothing, distinctive features
- `personalityArchetype` — Jungian/story-role label
- `expressionPalette` — 5 named expressions with concrete descriptions
- `visualPromptSeed` — ≤80-word standalone image generation prompt
- `voiceTone` — for lip-sync pacing reference

**The `visualPromptSeed` is threaded into all downstream video prompts** to maintain visual consistency across shots.

---

### D3 — Scene Breakdown (`sceneBreakdown.ts`)

**One Claude call per scene.**

System prompt gives Claude a "Denis Villeneuve / Park Chan-wook" director persona with:
- Constrained vocabulary for `CameraAngle` and `Mood` (prevents model drift)
- Instruction to use minimum shots for maximum impact
- Requirement that motion cues be concrete and actable

Character summary from D2 is injected so the director's choices reflect who these people are.

Each `Shot` contains:
- `cameraAngle`, `subject`, `action`
- `dialogue` — exact line if spoken in this shot
- `expressionCue` — specific facial/body direction
- `motionCue` — e.g. "slow dolly forward over 4 seconds"
- `durationEstimate` — seconds
- `lightingNote`

---

### D4 — Video Prompt Generator (`videoPrompts.ts`)

**One Claude call per shot.**

**Model routing heuristic:**
```
dialogue shot + close angle  → Seed 2.0   (expression/lip-sync fidelity)
wide / establishing shot     → Kling 2.0  (cinematic depth, environment)
action / no dialogue         → Kling 2.0
```

Claude writes the natural-language `scenePrompt` and `negativePrompt`. TypeScript fills model-specific params deterministically:

| Kling 2.0 params | Seed 2.0 params |
|---|---|
| `cfg_scale` (5–10) | `consistency_weight` (0.5–1.0) |
| `camera_movement` | `expression_strength` (0.3–0.9) |
| `scene_type` | `lip_sync_ready` (boolean) |

The character's `visualPromptSeed` is prepended as `characterBase` so each generation references a stable identity anchor.

---

### D5 — Assembly Manifest (`assemblyManifest.ts`)

**Pure TypeScript — no API call.**

Builds the ffmpeg-ready manifest:
- Each shot → a `ClipEntry` with `videoPath` placeholder, `startMs`/`endMs` from cumulative timing
- Dialogue lines → `SubtitleEntry` (SRT-compatible timing)
- Dialogue lines → `LipSyncMarker` with audio track path and character reference
- Per-scene `colorGrade` derived from mood
- Top-level `ffmpegFilterGraph` sketch for concat + subtitle burn-in

**Note:** `videoPath` and `audioTrackPath` are placeholder paths. A production runner would replace these after actual video generation completes (e.g. via Kling/Seed API webhooks).

---

## Design Decisions & Assumptions

### Why per-character + per-shot API calls instead of one big call?

Individual calls give Claude a focused context window and produce more consistent, structured JSON. A single call for all characters risks blending traits. The tradeoff is latency and token cost — acceptable for a batch pipeline that runs once per script.

### Prompt chaining

Character profiles → scene breakdowns → video prompts forms an explicit dependency chain. The `visualPromptSeed` and `expressionPalette` from D2 are injected verbatim into D3 and D4 prompts, giving Claude downstream a grounded identity reference rather than re-inferring character from scratch.

### Constrained output vocabulary

`CameraAngle` and `Mood` are enumerated in the type system and listed in the Claude system prompt. This prevents the model from returning `"close-up"` vs `"closeup"` vs `"ECU"` — downstream code can safely switch on these values without normalisation.

### Model routing

The Seed 2.0 / Kling 2.0 routing is a heuristic based on documented model strengths. In production this should be configurable per project and potentially overridable per shot in the breakdown output.

### Timing estimation

`durationEstimate` comes from the director's judgment (in D3) and from reading-time estimation for subtitles. Real production would update `startMs`/`endMs` from actual rendered clip durations before final assembly.

### No hallucination guard on paths

`videoPath` values like `video/scene_1_shot_2.mp4` are placeholders. A production implementation would verify file existence before building the manifest, or use a job-tracking system (e.g. Redis queue) to fill paths as renders complete.

---

## Running on a New Script

```bash
# Write your script in standard screenplay format (see samples/sample_script.txt)
export ANTHROPIC_API_KEY=sk-ant-...
npx ts-node src/index.ts path/to/your_script.txt outputs/your_project
```

The tool generalises — it does not hard-code character names, scene counts, or dialogue. Any script with `INT./EXT.` headings and `ALL-CAPS` character cues will work.

---

## Integration Points

| Stage | Endpoint | Input | Output |
|---|---|---|---|
| D2 Character Profiles | `POST /v1/messages` | Character description + dialogue | `CharacterProfile` JSON |
| D3 Scene Breakdown | `POST /v1/messages` | Scene text + character summary | `SceneBreakdown` JSON |
| D4 Video Prompts | `POST /v1/messages` | Shot details + character seeds | `VideoGenerationPrompt` JSON |
| D4 → Kling 2.0 | `POST api.klingai.com/v1/videos/text2video` | `scenePrompt` + params | Video clip URL |
| D4 → Seed 2.0 | `POST api.bytedance.com/seed/generate` | `scenePrompt` + character ref | Video clip URL |
| Lip sync | `POST api.sync.so/v2/generate` | Clip URL + dialogue audio | Lip-synced clip URL |
| Assembly | `ffmpeg -filter_complex ...` | Manifest `ffmpegFilterGraph` | Final `.mp4` |

---

## Bonus: Adding Kling / Seed Integration

The `VideoGenerationPrompt` objects in `04_video_prompts.json` are designed for direct API submission. To wire them up:

```typescript
// After D4 completes, iterate prompts and submit to Kling:
for (const vp of videoPrompts.filter(p => p.model === 'kling_2.0')) {
  const res = await fetch('https://api.klingai.com/v1/videos/text2video', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KLING_API_KEY}` },
    body: JSON.stringify({
      prompt: vp.scenePrompt,
      negative_prompt: vp.negativePrompt,
      duration: vp.durationSeconds,
      aspect_ratio: vp.aspectRatio,
      cfg_scale: (vp.modelSpecificParams as any).cfg_scale,
    }),
  });
  // Store task_id → update manifest clip videoPath when ready
}
```

The manifest's `videoPath` placeholders are pre-keyed by `shotRef` (`scene_1_shot_2`) — replace them as renders complete to produce a final ffmpeg-ready manifest.

---

*The Headlines Studio · Studio Technology · Intern Assignment*