import type { TransitionCue, CaptionLayout, CaptionOptions, Caption, Timeline, SpeakerTag } from "../video/index.js";

export const ZONES: { captions: [number, number]; buttons: { x: [number, number]; y: [number, number] }; bottom: number; top: number };
export const CAPTION_TOP: number;
// Components are typed loosely so the library needs no React types; they return Remotion / React elements.
type Component<P> = (props: P) => any;
export function useCaptionLayout(timeline: Timeline, font: {fontFamily:string; waitUntilDone:()=>Promise<unknown>}, options?: Pick<CaptionOptions,"top"|"size"|"holdHighlight"|"emphasis"> & {speakers?:Record<string,SpeakerTag>}): CaptionLayout | null | undefined;
export const Captions: Component<{ captions: Caption[]; layout?: CaptionLayout | null; top?: number; highlight?: string; size?: number; speakers?: Record<string, SpeakerTag>; fontFamily?: string }>;
export const Soundtrack: Component<{ timeline: Timeline; musicVolume?: number; voiceVolume?: number }>;
export const Vignette: Component<{ strength?: number }>;
export const Scanlines: Component<{ alpha?: number }>;
export const GlitchCut: Component<{ timeline: Timeline; shots: string[]; colours?: [string, string] }>;
export const ShotTransition: Component<{ timeline: Timeline; cues: readonly TransitionCue[] }>;
export const FlashCut: Component<{ timeline: Timeline; shots: string[] }>;
/** Anime speed lines from the edges towards `focus` (fractions); strength 0..1. */
export const SpeedLines: Component<{ strength?: number; focus?: [number, number]; count?: number; colour?: string; seed?: number }>;
export const ScreenFlash: Component<{ amount: number; colour?: string }>;
export const DebugOverlay: Component<{ timeline: Timeline; extra?: string[] }>;
