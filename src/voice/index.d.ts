export type Word = { word: string; start: number; end: number };
export type Line = { id?: string; text?: string; narration?: string; emotion?: string; speaker?: string;
  say?: string; intensity?: number; delivery?: "explosive"|"animated"|"teasing"|"restrained"|"tender"|"fading";
  emphasis?:string; breath?: "gasp"|"sigh"|"hesitate"|"none"; connect?:boolean;
  captions?: readonly {highlight?:string}[]; idx?:number; location?:string; locked?:boolean|string; continuity?:string;
};
export type Emotion = { ex: number; cfg: number; tempo: number; gain: number };

/** BlockRig extras. Audition, score and align a performance to a story cut. */
export const DEFAULT_VOICE_ENGINE: "fish-speech";
export function fishPrompt(line:Line,take?:number):string;
export function planPerformance(line:Line,take?:number,base?:Emotion,highTakes?:number):Emotion & {
  mood:string; delivery:NonNullable<Line["delivery"]>; intensity:number; stress:number;
  emphasis:Record<string,number>; breath:NonNullable<Line["breath"]>; duck:number; text:string; span:number;
};
export function scorePerformance(x:Float32Array,sr:number,options:{line:Line;heard:string;refPitch?:number;words?:readonly Word[]}):ReturnType<typeof judgeTake> & {
  pitch:number; span:number; ending:number; stress:number; expression:number;
};
export function dialogueGroups<L extends Line>(lines:readonly L[]):L[][];
export function splitDialogue(x:Float32Array,sr:number,words:readonly Word[],counts:readonly number[]):{x:Float32Array;words:Word[]}[]|null;
export function cueBreath(x:Float32Array,sr:number,words:Word[],kind?:Line["breath"],recording?:Float32Array):{x:Float32Array;words:Word[]};

// ---- text
export function numberWords(n: number): string;
export function spellNumbers(s: string): string;
export function normalizeWords(s: string): string[];
export function matchScore(script: string, heard: string): number;
export function wordCount(s: string | undefined): number;
export function syllables(word: string): number;

// ---- audio (mono Float32 PCM, -1..1)
export function medianPitch(x: Float32Array, sr?: number, o?: { minHz?: number; maxHz?: number; threshold?: number }): number;
export function speechBounds(x: Float32Array, sr: number, o?: { quiet?: number; pad?: number; tail?: number }): { from: number; to: number };
export function trimToSpeech(x: Float32Array, sr: number, words?: Word[], o?: { quiet?: number; pad?: number; tail?: number; fadeIn?: number; fadeOut?: number }): { x: Float32Array; from: number; to: number; duration: number; words: Word[] };
export type PauseOpts = { commaPause?: number; stopPause?: number };
export function pauseAfter(word: string, o?: PauseOpts): number;
export function addPauses(x: Float32Array, sr: number, words: Word[], o?: PauseOpts): { x: Float32Array; words: Word[]; added: number };
/** BlockRig extra. Adjust pauses and emphasis on a copy of a mono take. */
export function directSpeech(samples: Float32Array, sr: number, source: Word[], opts?: {
  starts?: readonly number[]; moves?: readonly {from: number; to: number; duration: number}[]; emphasis?: Record<string,number>;
}): {x: Float32Array; words: Word[]; gain: number};
/** BlockRig extra. End-aligned timestamps of whisper-small.en_timestamped in the JS pipeline. */
export function whisperWords(text: string, chunks: { text: string; timestamp: [number | null,number | null] }[], x: Float32Array, sr: number): Word[];
export function encodeWav(x: Float32Array, sr: number): Uint8Array;

// ---- takes
export const EMOTIONS: Record<string, Emotion>;
export const EMOTION_NAMES: string[];
export const LOUD_EMOTIONS: string[];
export function moodOf(line: Line): string;
export function emotionSettings(mood: string, cfg?: { exaggeration?: number; cfg?: number; [mood: string]: any }): Emotion;
/** Standard dialogue voices: girl, old-man, old-woman (Kokoro voice, pitch, speaking speed). */
export const STANDARD_VOICES: Record<"girl" | "old-man" | "old-woman", { voice: string; pitch: number; tempo: number }>;
/** A docs/audio.md "## Voices" entry ("girl", "old-man 0.95", "af_bella 1.1"). */
export function parseVoice(text: string): { voice: string; pitch: number; tempo?: number; preset?: string };
export function voiceOf(line: Line, voices?: Record<string, unknown>): string;
export function pitchLimit(mood: string, up: boolean): number;
export function maxTakeSeconds(text: string): number;
export function judgeTake(t: { text: string; heard: string; pitch?: number; refPitch?: number; mood?: string; duration?: number }): { score: number; match: number; off: number; limit: number; tooLong: boolean; ok: boolean };
export function alignWords(text: string, chunks: { text?: string; timestamp: [number, number | null] }[] | undefined, duration: number): Word[];
export function estimateWords(text: string, phrases: { start: number; end: number; text?: string }[] | undefined, duration: number): Word[];

// ---- checks
/** BlockRig extra. Music, ambience and effects gain at a time in seconds. */
/** BlockRig extras. Pan a mono source and shape the background independently of speech. */
export function spatialGain(pan?: number, distance?: number): [number,number];
export function backgroundGain(shots: readonly { start: number; audioDuration?: number; duckOffset?: number }[], duckDb?: number, quiet?: readonly {from:number; to:number; fade?:number}[]): (seconds: number) => number;
export function speechGain(shots: readonly { start: number; audioDuration?: number; duckOffset?: number }[], duckDb?: number): (seconds: number) => number;
export function pace(shots: { narration?: string; minSeconds?: number }[], total: number, o?: { target?: number; fast?: number; slow?: number }): { words: number; seconds: number; silent: number; wpm: number; problem?: string };
export function pitchReport(clips: { id: string; pitch: number; mood?: string; speaker?: string }[], voices?: Record<string, unknown>): { medians: Record<string, number>; outliers: { id: string; voice: string; pitch: number; median: number; off: number }[]; problems: string[]; notes: string[] };
export function wordTimeProblems(id: string, clip: { duration: number; words?: Word[]; directed?: boolean } | undefined): string[];
/** The music under a video whose docs list none ("quirky-arp-dream"). */
export const DEFAULT_MUSIC: string;
export function musicSections(story: { fps?: number; voice?: { gapSeconds?: number }; shots: { id: string; minSeconds?: number }[]; music?: { theme: string; fromShot: string }[] }, durations: Record<string, number>): { total: number; sections: { theme: string; index: number; silent: boolean; from: number; to: number }[] };

/** BlockRig extra. Times relative to sample zero, in seconds. No pulse returns null. */
export function musicStructure(samples:ArrayLike<number>, sampleRate:number, grid?:ReturnType<typeof detectBeats>):{kind:"build"|"drop"|"break"|"sustain";time:number; rms:number}[];
export function detectBeats(samples: ArrayLike<number>, sampleRate: number, options?: {minBpm?: number; maxBpm?: number}): {
  bpm: number;
  offset: number;
  coverage: number;
  beats: { time: number; attack: number | null; strength: number }[];
} | null;
