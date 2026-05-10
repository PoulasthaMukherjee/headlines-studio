// ─── Raw Script Ingestion ────────────────────────────────────────────────────

export interface RawCharacterMention {
    name: string;
    description: string; // stage direction description e.g. "30s, intense, rumpled suit"
}

export interface RawDialogueLine {
    character: string;
    text: string;
    direction?: string; // parenthetical e.g. (quietly)
}

export interface RawScene {
    sceneNumber: number;
    heading: string;        // e.g. "INT. DIMLY LIT OFFICE — NIGHT"
    location: string;       // parsed location
    timeOfDay: string;      // DAY / NIGHT / etc.
    interior: boolean;
    characters: string[];
    stagingNotes: string[];
    dialogue: RawDialogueLine[];
}

export interface IngestedScript {
    title: string;
    characters: RawCharacterMention[];
    scenes: RawScene[];
    rawText: string;
}

// ─── Character Profiles ───────────────────────────────────────────────────────

export interface ExpressionPalette {
    resting: string;
    stressed: string;
    determined: string;
    surprised: string;
    vulnerable: string;
}

export interface CharacterProfile {
    name: string;
    age: string;
    appearance: {
        build: string;
        hairColor: string;
        hairStyle: string;
        skinTone: string;
        eyes: string;
        clothing: string;
        distinctiveFeatures: string[];
    };
    personalityArchetype: string;       // e.g. "The Reluctant Hero"
    personalityTraits: string[];
    speakingStyle: string;
    expressionPalette: ExpressionPalette;
    visualPromptSeed: string;           // stable base prompt for video generation
    voiceTone: string;
}

export interface CharacterProfileMap {
    [characterName: string]: CharacterProfile;
}

// ─── Scene Breakdown ─────────────────────────────────────────────────────────

export type CameraAngle =
    | "CLOSE_UP"
    | "MEDIUM_SHOT"
    | "WIDE_SHOT"
    | "OVER_THE_SHOULDER"
    | "LOW_ANGLE"
    | "HIGH_ANGLE"
    | "POV"
    | "TWO_SHOT"
    | "EXTREME_CLOSE_UP";

export type Mood =
    | "tense"
    | "mysterious"
    | "hopeful"
    | "melancholy"
    | "triumphant"
    | "fearful"
    | "intimate"
    | "chaotic"
    | "calm"
    | "urgent";

export interface Shot {
    shotNumber: number;
    cameraAngle: CameraAngle;
    subject: string;              // who/what is the focus
    action: string;               // what happens physically
    dialogue?: RawDialogueLine;
    expressionCue?: string;       // e.g. "Arjun's jaw tightens; eyes flicker left"
    motionCue: string;            // motion direction for video gen
    durationEstimate: number;     // seconds
    mood: Mood;
    lightingNote: string;
}

export interface SceneBreakdown {
    sceneNumber: number;
    heading: string;
    environment: string;
    timeOfDay: string;
    overallMood: Mood;
    colorPalette: string[];
    soundDesignNote: string;
    shots: Shot[];
    transitionOut: string;        // e.g. "CUT TO:", "FADE OUT"
}

// ─── Video Prompts ────────────────────────────────────────────────────────────

export type VideoModel = "kling_2.0" | "seed_2.0";

export interface VideoGenerationPrompt {
    shotRef: string;              // "scene_1_shot_2"
    model: VideoModel;
    characterBase?: string;       // character visual seed
    scenePrompt: string;          // full generation prompt
    negativePrompt: string;
    motionIntensity: "subtle" | "moderate" | "dynamic";
    aspectRatio: "9:16" | "16:9" | "1:1";
    durationSeconds: number;
    styleModifiers: string[];
    modelSpecificParams: Record<string, unknown>;
}

// ─── Assembly Manifest ────────────────────────────────────────────────────────

export interface SubtitleEntry {
    id: number;
    startMs: number;
    endMs: number;
    text: string;
    speaker: string;
}

export interface LipSyncMarker {
    clipRef: string;
    characterName: string;
    dialogueText: string;
    startMs: number;
    endMs: number;
    audioTrackPath: string;
}

export interface ClipEntry {
    id: string;                   // e.g. "scene_1_shot_2"
    order: number;
    videoPath: string;            // placeholder path or generated path
    startMs: number;
    endMs: number;
    durationMs: number;
    audioTrackPath: string;
    subtitles: SubtitleEntry[];
    lipSyncMarkers: LipSyncMarker[];
    transitionIn: string;
    transitionOut: string;
    colorGrade?: string;
}

export interface AssemblyManifest {
    version: string;
    projectName: string;
    totalDurationMs: number;
    outputPath: string;
    resolution: string;
    frameRate: number;
    audioMaster: string;
    clips: ClipEntry[];
    globalSubtitles: SubtitleEntry[];
    ffmpegFilterGraph?: string;
    createdAt: string;
}

// ─── Pipeline State ───────────────────────────────────────────────────────────

export interface PipelineState {
    inputFile: string;
    outputDir: string;
    ingestedScript?: IngestedScript;
    characterProfiles?: CharacterProfileMap;
    sceneBreakdowns?: SceneBreakdown[];
    videoPrompts?: VideoGenerationPrompt[];
    assemblyManifest?: AssemblyManifest;
    rawPromptLog: Array<{ stage: string; prompt: string; completion: string }>;
}