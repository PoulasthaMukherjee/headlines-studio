/**
 * mock-run.ts
 *
 * Generates a complete set of realistic sample pipeline outputs without
 * making any Claude API calls. Use this to:
 *   1. Verify the pipeline structure before you have an API key
 *   2. Produce committed sample outputs for the repository
 *
 * Usage:  npx ts-node src/mock-run.ts [output-dir]
 */

import * as path from "path";
import { ingestScript } from "./modules/ingestion";
import { buildAssemblyManifest } from "./modules/assemblyManifest";
import {
    CharacterProfileMap,
    SceneBreakdown,
    Shot,
    VideoGenerationPrompt,
} from "./types";
import { ensureDir, log, logSection, writeJSON } from "./utils";

const outputDir = process.argv[2] ?? "outputs/mock_run";
const SAMPLE_SCRIPT = "samples/sample_script.txt";

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_CHARACTER_PROFILES: CharacterProfileMap = {
    ARJUN: {
        name: "ARJUN",
        age: "early to mid 30s",
        appearance: {
            build: "lean, slightly hunched from long hours at screens",
            hairColor: "dark black",
            hairStyle: "dishevelled, slightly too long, pushed back absent-mindedly",
            skinTone: "warm medium brown",
            eyes: "dark brown, intense, deep-set with faint circles beneath",
            clothing: "rumpled white dress shirt, open collar, sleeves rolled to elbow; grey trousers",
            distinctiveFeatures: ["perpetual five-o'clock shadow", "ink stain on left index finger", "worn leather watch"],
        },
        personalityArchetype: "The Reluctant Revolutionary",
        personalityTraits: ["obsessive", "morally conflicted", "brilliant but tunnel-visioned", "quietly courageous", "carries guilt like armour"],
        speakingStyle: "Terse, incomplete sentences. Speaks in conclusions, never exposition. Long pauses before key lines.",
        expressionPalette: {
            resting: "thousand-yard stare, jaw slightly set, processing something unseen",
            stressed: "eyes dart to corners of room, jaw tightens, one hand grips wrist",
            determined: "direct eye contact, unusually still, voice drops half a register",
            surprised: "blinks twice, mouth opens slightly, then snaps shut — rarely shows it",
            vulnerable: "turns away, finds something on the floor to study",
        },
        visualPromptSeed: "Indian man, early 30s, lean build, rumpled white dress shirt rolled to elbows, dark dishevelled hair, intense dark eyes with shadows beneath, warm medium-brown skin, faint stubble, leather watch, dimly lit interior, photorealistic, cinematic",
        voiceTone: "low baritone, deliberate pacing, emphasises final words of sentences",
    },
    PRIYA: {
        name: "PRIYA",
        age: "late 20s",
        appearance: {
            build: "slim, carries herself with controlled precision",
            hairColor: "black",
            hairStyle: "pulled back tightly, one strand escaping across cheek",
            skinTone: "deep warm brown",
            eyes: "sharp black eyes, rarely blinking",
            clothing: "structured dark blazer over fitted black turtleneck, small silver earrings",
            distinctiveFeatures: ["always standing in doorways, never fully entering rooms", "thin scar on right jawline"],
        },
        personalityArchetype: "The Sceptic with Skin in the Game",
        personalityTraits: ["analytically sharp", "protective", "externalises doubt, internalises fear", "fiercely loyal under cold exterior", "risk-calculator"],
        speakingStyle: "Precise, interrogative. Every sentence is a check. Uses questions to stall — never because she doesn't know.",
        expressionPalette: {
            resting: "controlled neutrality, chin slightly lifted, watching exits",
            stressed: "lips press together, nostrils flare almost imperceptibly",
            determined: "leans forward, weight shifts to balls of feet, eyes narrow",
            surprised: "quick inhale, visible pause — then immediate recomposure",
            vulnerable: "looks directly at Arjun longer than usual, voice drops, edges of mouth soften",
        },
        visualPromptSeed: "Indian woman, late 20s, slim precise bearing, dark structured blazer, black turtleneck, black hair pulled back, one strand across cheek, sharp dark eyes, deep warm brown skin, small silver earrings, cinematic lighting, photorealistic, film still",
        voiceTone: "measured alto, slight clipped consonants, interrogative rhythm",
    },
    NAIR: {
        name: "NAIR",
        age: "early 50s",
        appearance: {
            build: "stocky, military-straight posture, immovable",
            hairColor: "silver-grey, close-cropped",
            hairStyle: "regulation cut, perfectly maintained",
            skinTone: "light olive-brown",
            eyes: "flat grey-brown, no affect — assessing everything at once",
            clothing: "charcoal double-breasted suit, no tie, collar button done",
            distinctiveFeatures: ["old burn scar on back of right hand", "stands with feet always shoulder-width apart"],
        },
        personalityArchetype: "The Institutional Predator",
        personalityTraits: ["unflappable", "operates in outcomes not emotions", "patient in the way traps are patient", "genuinely believes he is protecting something"],
        speakingStyle: "Economy of words. Every sentence costs something. Never asks twice.",
        expressionPalette: {
            resting: "mask-like calm, almost pleasant, utterly unreadable",
            stressed: "nothing changes except eyes sharpen and blink rate slows",
            determined: "voice goes quieter, not louder",
            surprised: "does not exist — or if it does, no one has survived to report it",
            vulnerable: "not in his vocabulary",
        },
        visualPromptSeed: "Indian man, early 50s, stocky military build, silver-grey close-cropped hair, charcoal double-breasted suit, light olive-brown skin, flat assessing eyes, burn scar on right hand, standing before monitoring screens, cold blue light, cinematic, photorealistic",
        voiceTone: "quiet baritone, no rising inflection, each word lands like a full stop",
    },
};

const MOCK_SCENE_BREAKDOWNS: SceneBreakdown[] = [
    {
        sceneNumber: 1,
        heading: "INT. DIMLY LIT OFFICE — NIGHT",
        environment: "A cramped back-office buried in blue-white holographic light; stacks of papers, cold coffee, a single desk lamp fighting the glow of the display.",
        timeOfDay: "NIGHT",
        overallMood: "tense",
        colorPalette: ["#0a0f1a", "#1a3a5c", "#e8e0d0", "#2a5f8f", "#c4a882"],
        soundDesignNote: "Low-frequency hum of servers. Distant city drone. Occasional data ping from the holographic display.",
        shots: [
            {
                shotNumber: 1,
                cameraAngle: "WIDE_SHOT",
                subject: "ARJUN at holographic display, back to camera",
                action: "ARJUN stands rigid before the display, holographic data washing over him in cold blue light",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "very slow push-in from behind, almost imperceptible, over 4 seconds",
                durationEstimate: 4,
                mood: "mysterious",
                lightingNote: "Holographic blue as primary source; practicals off or very low; deep shadows behind him",
            },
            {
                shotNumber: 2,
                cameraAngle: "EXTREME_CLOSE_UP",
                subject: "ARJUN's eyes reflected in the holographic display",
                action: "Eyes scan data, jaw set; a faint reflection of numbers in his pupils",
                dialogue: undefined,
                expressionCue: "resting intensity — thousand-yard stare processing something irreversible",
                motionCue: "static hold — let the data reflections do the motion",
                durationEstimate: 3,
                mood: "tense",
                lightingNote: "Holographic blue rim on cheekbone; everything else near-black",
            },
            {
                shotNumber: 3,
                cameraAngle: "MEDIUM_SHOT",
                subject: "ARJUN facing camera",
                action: "ARJUN speaks without turning his head; the words come out like a confession to himself",
                dialogue: { character: "ARJUN", text: "They said it couldn't be done. But we're already inside." },
                expressionCue: "determined — direct gaze at display, jaw tight, unnaturally still",
                motionCue: "static; let performance carry the shot",
                durationEstimate: 5,
                mood: "tense",
                lightingNote: "Hard key from display; fill is almost nothing; deep under-eye shadow",
            },
            {
                shotNumber: 4,
                cameraAngle: "OVER_THE_SHOULDER",
                subject: "PRIYA in doorway, ARJUN's back in foreground",
                action: "PRIYA leans into the frame, skepticism visible before she speaks",
                dialogue: { character: "PRIYA", text: "Inside what, exactly? You never finish your sentences." },
                expressionCue: "PRIYA: chin slightly lifted, lips pressed — controlled assessment masking real alarm",
                motionCue: "PRIYA shifts her weight forward into the room — a controlled lean, not a step",
                durationEstimate: 5,
                mood: "tense",
                lightingNote: "Doorway creates natural light split: PRIYA half-lit from corridor, ARJUN blue from display",
            },
            {
                shotNumber: 5,
                cameraAngle: "CLOSE_UP",
                subject: "ARJUN turns to face PRIYA",
                action: "ARJUN finally turns; the weight of what he's done settles on his face",
                dialogue: { character: "ARJUN", text: "The Meridian core. Every transaction, every identity record. We own it now." },
                expressionCue: "determined edges into vulnerable — looks her in the eye, not triumphant",
                motionCue: "slight push-in to tighten on last line",
                durationEstimate: 7,
                mood: "tense",
                lightingNote: "Now lit from both directions: blue front, warm doorway spill; split personality of the shot",
            },
        ],
        transitionOut: "CUT TO:",
    },
    {
        sceneNumber: 2,
        heading: "INT. SERVER ROOM — CONTINUOUS",
        environment: "A cathedral of blinking servers — long corridors of cold blue-white machinery humming at sub-bass frequency; cables thick as vines overhead.",
        timeOfDay: "NIGHT",
        overallMood: "mysterious",
        colorPalette: ["#05090f", "#1a4060", "#0077b6", "#e0f0ff", "#334a5c"],
        soundDesignNote: "Loud server hum, cooling fans, the occasional click of hard drives. Their voices feel swallowed by the noise.",
        shots: [
            {
                shotNumber: 1,
                cameraAngle: "WIDE_SHOT",
                subject: "Server room corridor, ARJUN walking",
                action: "ARJUN moves between server racks, trailing fingers lightly along cable bundles; PRIYA follows close",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "tracking shot following them from behind, slightly low, walking rhythm",
                durationEstimate: 4,
                mood: "mysterious",
                lightingNote: "LED indicator lights create constellation of blue-green blink; no warm light at all",
            },
            {
                shotNumber: 2,
                cameraAngle: "CLOSE_UP",
                subject: "PRIYA's face, three-quarter profile",
                action: "PRIYA walks fast, eyes scanning the machinery nervously",
                dialogue: { character: "PRIYA", text: "Arjun. This wasn't the plan. We were supposed to expose them, not—" },
                expressionCue: "stressed — lips pressed, eyes moving, voice clipped by ambient noise",
                motionCue: "handheld, slight drift — anxiety in the camera",
                durationEstimate: 5,
                mood: "tense",
                lightingNote: "Server LEDs strobe lightly across her face as she passes each rack",
            },
            {
                shotNumber: 3,
                cameraAngle: "MEDIUM_SHOT",
                subject: "ARJUN stops at terminal",
                action: "ARJUN halts abruptly, fingers finding the keyboard without looking",
                dialogue: { character: "ARJUN", text: "Not what? Not win?" },
                expressionCue: "determined — not turning, almost contemptuous of the question",
                motionCue: "static; ARJUN's stillness is the contrast to her motion",
                durationEstimate: 3,
                mood: "tense",
                lightingNote: "Terminal screen adds a third light source: warm amber against the cold room",
            },
            {
                shotNumber: 4,
                cameraAngle: "EXTREME_CLOSE_UP",
                subject: "ARJUN's hands on keyboard",
                action: "Fingers type precisely; a progress bar appears",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "slow push down onto the hands, ending on the enter key",
                durationEstimate: 3,
                mood: "urgent",
                lightingNote: "Only terminal screen light; very tight, claustrophobic",
            },
            {
                shotNumber: 5,
                cameraAngle: "OVER_THE_SHOULDER",
                subject: "ARJUN at terminal, screen visible over his shoulder",
                action: "Screen confirms ACCESS GRANTED; ARJUN exhales — barely",
                dialogue: { character: "ARJUN", text: "Winning looks different up close." },
                expressionCue: "determined tipping into hollow — this doesn't feel like victory",
                motionCue: "static, then slow drift right to see more of the screen",
                durationEstimate: 5,
                mood: "melancholy",
                lightingNote: "Terminal warm glow on right side of face; cold blue on left — the split remains",
            },
        ],
        transitionOut: "CUT TO:",
    },
    {
        sceneNumber: 3,
        heading: "EXT. ROOFTOP — NIGHT",
        environment: "A wide urban rooftop, waist-high parapet, city grid sprawling to every horizon in amber and white; wind strong enough to move clothing.",
        timeOfDay: "NIGHT",
        overallMood: "urgent",
        colorPalette: ["#0a0a0a", "#ff6b35", "#f4c95d", "#2e4057", "#e8e8e8"],
        soundDesignNote: "Wind dominant. City noise far below — a constant roar at low volume. Occasional siren.",
        shots: [
            {
                shotNumber: 1,
                cameraAngle: "WIDE_SHOT",
                subject: "PRIYA stepping onto rooftop",
                action: "PRIYA emerges from rooftop door; coat snaps in wind; city stretches behind her",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "slow crane up from low angle as she walks to parapet",
                durationEstimate: 4,
                mood: "urgent",
                lightingNote: "City amber glow from below as practicals; cold blue moonlight from above; no artificial sources",
            },
            {
                shotNumber: 2,
                cameraAngle: "TWO_SHOT",
                subject: "PRIYA at parapet, ARJUN emerging behind",
                action: "PRIYA speaks to city, not to ARJUN; he stops a few feet short of her",
                dialogue: { character: "PRIYA", text: "If Meridian traces this back to us before morning, there's no story. There's just a body count." },
                expressionCue: "PRIYA: looking at city, vulnerability under the steel — this is fear, unfiltered",
                motionCue: "static; wind does the work",
                durationEstimate: 7,
                mood: "fearful",
                lightingNote: "Both figures backlit against city glow; faces in shadow then catching amber intermittently",
            },
            {
                shotNumber: 3,
                cameraAngle: "CLOSE_UP",
                subject: "ARJUN's face",
                action: "ARJUN looks at the back of her head — a decision already behind his eyes",
                dialogue: { character: "ARJUN", text: "Then we publish before morning." },
                expressionCue: "determined without triumph — this is resignation with intent",
                motionCue: "static hold; let the wind move his hair",
                durationEstimate: 4,
                mood: "urgent",
                lightingNote: "City light catches left cheekbone; deep shadow right side",
            },
            {
                shotNumber: 4,
                cameraAngle: "CLOSE_UP",
                subject: "PRIYA turns to face him",
                action: "PRIYA turns slowly; reads him in the way she reads code — systematically",
                dialogue: { character: "PRIYA", text: "You've already written it, haven't you." },
                expressionCue: "surprised folding immediately into almost-admiration-almost-fury",
                motionCue: "slight push-in as the realisation lands",
                durationEstimate: 4,
                mood: "tense",
                lightingNote: "Now both illuminated by city; their faces fully visible for the first time this scene",
            },
            {
                shotNumber: 5,
                cameraAngle: "WIDE_SHOT",
                subject: "Both figures against the city",
                action: "A beat. Neither moves. The city continues below, indifferent.",
                dialogue: { character: "ARJUN", text: "Three hours ago." },
                expressionCue: "ARJUN: almost imperceptible softening — the only moment of real honesty",
                motionCue: "very slow pull back, widening to show scale of city vs. two people",
                durationEstimate: 6,
                mood: "melancholy",
                lightingNote: "Maximize city glow on this wide; they are small against it",
            },
        ],
        transitionOut: "CUT TO:",
    },
    {
        sceneNumber: 4,
        heading: "INT. MERIDIAN CONTROL ROOM — SAME TIME",
        environment: "An immense monitoring room — curved walls of screens, data cascading in green and white; everything sterile and permanent-feeling.",
        timeOfDay: "NIGHT",
        overallMood: "fearful",
        colorPalette: ["#050f0a", "#00b050", "#c8ffc8", "#1a1a1a", "#ffffff"],
        soundDesignNote: "Alert tones, keyboard clatter, the white noise of surveillance made ambient.",
        shots: [
            {
                shotNumber: 1,
                cameraAngle: "LOW_ANGLE",
                subject: "NAIR from below",
                action: "NAIR stands motionless before the wall of monitors; alerts cascade above him",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "static; NAIR does not move. Camera doesn't need to.",
                durationEstimate: 4,
                mood: "fearful",
                lightingNote: "Green screen wash from monitors; makes him look clinical, slightly inhuman",
            },
            {
                shotNumber: 2,
                cameraAngle: "OVER_THE_SHOULDER",
                subject: "NAIR facing monitors, alerts visible",
                action: "NAIR reads the breach data; a long beat before he speaks",
                dialogue: { character: "NAIR", text: "Two people. That's all it took." },
                expressionCue: "mask-like calm — the more dangerous he is, the quieter he gets",
                motionCue: "static; screen data creates environmental motion",
                durationEstimate: 5,
                mood: "tense",
                lightingNote: "He is entirely defined by monitor light; no other source — total institutional world",
            },
            {
                shotNumber: 3,
                cameraAngle: "EXTREME_CLOSE_UP",
                subject: "NAIR's hand picking up phone",
                action: "His hand lifts the phone; burn scar on the back briefly visible",
                dialogue: undefined,
                expressionCue: "the scar is the expressionCue",
                motionCue: "slow push down onto hand as it reaches for phone",
                durationEstimate: 3,
                mood: "fearful",
                lightingNote: "Monitor green on the hand; deep shadow in the burn scar topography",
            },
            {
                shotNumber: 4,
                cameraAngle: "CLOSE_UP",
                subject: "NAIR with phone, profile",
                action: "NAIR brings the phone to his ear; eyes remain on the screens",
                dialogue: { character: "NAIR", text: "Find them before they file." },
                expressionCue: "eyes do not blink; voice quieter than before — this is how orders become sentences",
                motionCue: "static hold",
                durationEstimate: 4,
                mood: "fearful",
                lightingNote: "Hard green edge light from monitors; the shadow side of his face is absolute black",
            },
        ],
        transitionOut: "CUT TO:",
    },
    {
        sceneNumber: 5,
        heading: "INT. ARJUN'S APARTMENT — PRE-DAWN",
        environment: "A sparse one-room apartment — single pool of lamp light on a desk buried in research; everything else in pre-dawn grey-black; city beginning to lighten through blinds.",
        timeOfDay: "PRE-DAWN",
        overallMood: "intimate",
        colorPalette: ["#0f0a07", "#c4843a", "#e8ddd0", "#1a150f", "#3a5a7a"],
        soundDesignNote: "Near silence. City outside barely audible. Clock ticking. The hum of a laptop.",
        shots: [
            {
                shotNumber: 1,
                cameraAngle: "WIDE_SHOT",
                subject: "Apartment — ARJUN at desk, PRIYA across the room",
                action: "PRIYA watches from the far wall; a room's width of decision between them",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "very slow push in from wide; don't rush the arrival",
                durationEstimate: 4,
                mood: "intimate",
                lightingNote: "Single desk lamp as only source; ARJUN in warm gold, PRIYA in blue-grey near-dark",
            },
            {
                shotNumber: 2,
                cameraAngle: "CLOSE_UP",
                subject: "PRIYA's face",
                action: "PRIYA watches him with an honesty she doesn't usually permit herself",
                dialogue: { character: "PRIYA", text: "Once you push that, we can't take it back." },
                expressionCue: "vulnerable — the wall is down. She's not asking him to stop. She's asking him to be sure.",
                motionCue: "static hold; let her eyes do everything",
                durationEstimate: 5,
                mood: "intimate",
                lightingNote: "Far from the lamp; blue-grey underexposure; shadows collect under eyes",
            },
            {
                shotNumber: 3,
                cameraAngle: "MEDIUM_SHOT",
                subject: "ARJUN at desk, finger above keyboard",
                action: "ARJUN holds perfectly still — a pause that contains everything",
                dialogue: { character: "ARJUN", text: "We were never going to take it back." },
                expressionCue: "determined — but the warmth of the lamp makes him look almost human here",
                motionCue: "static hold",
                durationEstimate: 5,
                mood: "intimate",
                lightingNote: "Warm lamp key; softest lighting in the whole film — the truth costs less to look at here",
            },
            {
                shotNumber: 4,
                cameraAngle: "TWO_SHOT",
                subject: "PRIYA and ARJUN — her POV across the room",
                action: "A long beat. The city is still outside. Then:",
                dialogue: { character: "PRIYA", text: "Then do it." },
                expressionCue: "PRIYA: determined, but soft with it — this is consent and love and grief in three words",
                motionCue: "static; hold the beat",
                durationEstimate: 6,
                mood: "intimate",
                lightingNote: "ARJUN gold-lit, PRIYA shadow-lit — the visual divide that's closing",
            },
            {
                shotNumber: 5,
                cameraAngle: "EXTREME_CLOSE_UP",
                subject: "ARJUN's finger pressing send",
                action: "The key depresses. Screen reads PUBLISHED.",
                dialogue: undefined,
                expressionCue: undefined,
                motionCue: "slow push into the key contact moment; hold on screen confirmation",
                durationEstimate: 4,
                mood: "triumphant",
                lightingNote: "Screen light brightens momentarily on PUBLISHED — the first warm white in the film",
            },
            {
                shotNumber: 6,
                cameraAngle: "CLOSE_UP",
                subject: "ARJUN's face post-send",
                action: "ARJUN's face after. Nothing changes. Everything has.",
                dialogue: { character: "ARJUN", text: "It's done." },
                expressionCue: "resting — the stillness that comes after, not before",
                motionCue: "very slow pull back to include PRIYA entering frame behind him",
                durationEstimate: 6,
                mood: "melancholy",
                lightingNote: "Back to ambient lamp; city outside beginning to lighten; a sliver of dawn through blinds",
            },
        ],
        transitionOut: "FADE TO BLACK",
    },
];

// ─── Run mock pipeline ────────────────────────────────────────────────────────

async function runMock(): Promise<void> {
    ensureDir(outputDir);
    const promptLog: Array<{ stage: string; prompt: string; completion: string }> = [];

    console.log("\n\x1b[1m\x1b[33m  🎬  The Headlines Studio — Mock Pipeline Run\x1b[0m");
    console.log(`\x1b[33m  Output: ${outputDir}\x1b[0m\n`);

    // D1 — Real ingestion (no API needed)
    logSection("D1 — Script Ingestion (live parser)");
    const script = ingestScript(SAMPLE_SCRIPT, outputDir, promptLog);

    // D2 — Mock character profiles
    logSection("D2 — Character Profiles (mock)");
    writeJSON(path.join(outputDir, "02_character_profiles.json"), MOCK_CHARACTER_PROFILES);
    log("[CharacterProfiles] Mock profiles written for ARJUN, PRIYA, NAIR.");

    // D3 — Mock scene breakdowns
    logSection("D3 — Scene Breakdowns (mock)");
    writeJSON(path.join(outputDir, "03_scene_breakdowns.json"), MOCK_SCENE_BREAKDOWNS);
    log(`[SceneBreakdown] Mock breakdowns written for ${MOCK_SCENE_BREAKDOWNS.length} scenes.`);

    // D4 — Generate mock video prompts by simulating the routing logic
    logSection("D4 — Video Prompts (mock)");
    const MOCK_VIDEO_PROMPTS: VideoGenerationPrompt[] = MOCK_SCENE_BREAKDOWNS.flatMap((scene) =>
        scene.shots.map((shot) => {
            const isDialogue = !!shot.dialogue;
            const isWide = ["WIDE_SHOT", "HIGH_ANGLE", "LOW_ANGLE"].includes(shot.cameraAngle);
            const model: "kling_2.0" | "seed_2.0" =
                isDialogue && !isWide ? "seed_2.0" : "kling_2.0";
            const shotRef = `scene_${scene.sceneNumber}_shot_${shot.shotNumber}`;
            const characterNames = Object.keys(MOCK_CHARACTER_PROFILES).filter((n) =>
                shot.subject.toUpperCase().includes(n)
            );
            const characterBase = characterNames
                .map((n) => `${n}: ${MOCK_CHARACTER_PROFILES[n].visualPromptSeed}`)
                .join("\n") || undefined;

            return {
                shotRef,
                model,
                characterBase,
                scenePrompt: buildMockScenePrompt(scene, shot, MOCK_CHARACTER_PROFILES),
                negativePrompt:
                    "motion blur, jumpcut, overexposure, watermark, text overlay, distorted faces, unrealistic motion, low resolution, grain, chromatic aberration",
                motionIntensity: deriveMotionIntensity(shot.motionCue),
                aspectRatio: "9:16" as const,
                durationSeconds: shot.durationEstimate,
                styleModifiers: [
                    scene.overallMood,
                    shot.lightingNote.split(";")[0].toLowerCase(),
                    "photorealistic",
                    "cinematic 4K",
                ],
                modelSpecificParams:
                    model === "kling_2.0"
                        ? {
                            cfg_scale: 7.5,
                            camera_movement: shot.motionCue,
                            scene_type: "cinematic",
                        }
                        : {
                            consistency_weight: 0.85,
                            expression_strength: 0.75,
                            lip_sync_ready: isDialogue,
                        },
            } satisfies VideoGenerationPrompt;
        })
    );

    writeJSON(path.join(outputDir, "04_video_prompts.json"), MOCK_VIDEO_PROMPTS);
    log(`[VideoPrompts] ${MOCK_VIDEO_PROMPTS.length} mock prompts written.`);

    // D5 — Real assembly manifest (deterministic, no API)
    logSection("D5 — Assembly Manifest (live builder)");
    buildAssemblyManifest(
        script.title,
        MOCK_SCENE_BREAKDOWNS,
        MOCK_VIDEO_PROMPTS,
        outputDir,
        promptLog
    );

    writeJSON(path.join(outputDir, "00_prompt_log.json"), promptLog);

    logSection("Mock Run Complete ✓");
    log(`All outputs written to: ${outputDir}/`);
    log("Run with a real API key for Claude-generated outputs:");
    log("  export ANTHROPIC_API_KEY=sk-ant-...");
    log("  npx ts-node src/index.ts samples/sample_script.txt outputs/live_run");
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildMockScenePrompt(
    scene: SceneBreakdown,
    shot: Shot,
    profiles: CharacterProfileMap
): string {
    const charNames = Object.keys(profiles).filter((n) =>
        shot.subject.toUpperCase().includes(n)
    );
    const charDesc =
        charNames.length > 0
            ? charNames.map((n) => profiles[n].visualPromptSeed).join("; ")
            : "";

    return (
        `${formatAngle(shot.cameraAngle)} of ${shot.subject}. ` +
        `${shot.action}. ` +
        (charDesc ? `Character: ${charDesc}. ` : "") +
        `Environment: ${scene.environment}. ` +
        `Lighting: ${shot.lightingNote}. ` +
        `Camera: ${shot.motionCue}. ` +
        `Mood: ${shot.mood}. ` +
        `Color palette: ${scene.colorPalette.slice(0, 3).join(", ")}. ` +
        `Cinematic, photorealistic, vertical format.`
    ).trim();
}

function formatAngle(angle: string): string {
    return angle.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function deriveMotionIntensity(motionCue: string): "subtle" | "moderate" | "dynamic" {
    const cue = motionCue.toLowerCase();
    if (cue.includes("very slow") || cue.includes("static")) return "subtle";
    if (cue.includes("fast") || cue.includes("tracking") || cue.includes("handheld")) return "dynamic";
    return "moderate";
}

runMock().catch((err) => {
    console.error("[Mock Error]", err);
    process.exit(1);
});