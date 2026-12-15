import type * as THREE from "three";
import type { Rig } from "../index.js";

/** BlockRig extra. Fit a classic cylindrical decal to Head. Pass a full-face
 * image to account for transparent margins. Omit for mouth-only decals. */
export function faceDecalFit(rig: Rig, image?: CanvasImageSource | {width: number; height: number; data: Uint8Array}): { arc: number; radius: number; height: number; y: number };
export interface VisualFitOptions {
  hair?: THREE.Mesh[]; headwear?: THREE.Mesh[]; faces?: Record<string, THREE.Mesh[]>; cheeks?: THREE.Mesh[];
  /** Disable corrections for comparison, or preserve individual authored placements. */
  apply?: boolean; locks?: THREE.Mesh[];
  /** Fractions of Head height, then radians per joint. */
  maxLift?: number; maxCheekShift?: number; maxTurn?: number;
}
export interface VisualPoseOptions { lockedArms?: ("Left" | "Right")[]; protectFace?: boolean }
export interface ArmScore { hidden: number; penetration: number; cost: number }
export interface VisualReport {
  samples: number; blocked: number; issues: string[];
  arms: { side: string; before: ArmScore; after: ArmScore; swing: number; bend: number }[];
}
/** BlockRig extra. Fit once before followThrough. Select an expression, sample the
 * authored pose afresh, then update once with the final camera each frame. */
export function createVisualRefiner(rig: Rig, options?: VisualFitOptions): {
  fit: {
    accessories: { name: string; before: number; after: number; shift: number }[];
    cheeks: Record<string, { painted?: boolean; before: number; after: number; shift: number }>;
    issues: string[];
  };
  /** Fit a newly mounted hairstyle once, including hidden wardrobe alternatives. */
  addHair(mesh: THREE.Mesh): void;
  /** Returns redundant overlays to omit from this expression's visible set. */
  expression(name: string): THREE.Mesh[];
  update(camera: THREE.Camera, options?: VisualPoseOptions): VisualReport;
};

// ---- motion
export function rng(seed: number): () => number;
export function clamp01(x: number): number;
export function smooth(x: number): number;
export function easeInOut(x: number): number;
export function easeOut(x: number): number;
export function lerp(a: number, b: number, t: number): number;

/** BlockRig extra. Progress at normalized time with smooth acceleration and braking. */
export function travelProgress(t: number, o?: { start?: number; stop?: number }): number;

// ---- timeline
export type Word = { word: string; start: number; end: number };
export type StoryShot = {
  staging?:string; style?:string; locked?:string | boolean; wardrobe?:string; prop?:string; continuity?:string;
  id: string; narration: string; captions?: { text: string; highlight?: string }[]; location?: string;
  action?: string; camera?: string; faces?: Record<string, string>; weather?: string; mood?: string; minSeconds?: number;
  /** who says the line in a dialogue shot (a cast key); the narrator when absent */
  speaker?: string;
  /** how the narrator says it (blockrig/voice moods) */ emotion?: string;
  /** BlockRig extras. Per-line controls when expressive takes are enabled. */
  intensity?: number; delivery?: "explosive"|"animated"|"teasing"|"restrained"|"tender"|"fading";
  breath?: "gasp"|"sigh"|"hesitate"|"none"; emphasis?: string; connect?: boolean;
  instruct?:string; tones?:string; inflection?:"rise"|"fall"|"level";
  /** how a name is pronounced (same word count) */ say?: string;
  /** BlockRig extra. Start the hero aura this many seconds into the shot. */ aura?: number;
  /** on-screen explainer */ note?: string;
  /** lighting preset */ light?: string;
  /** time of day, "a -> b" across the shot */ time?: string;
};
export type StoryFile = {
  title: string; slug: string; fps: number; width: number; height: number;
  voice?: { engine?: string; gapSeconds?: number; duckDb?: number; [k: string]: unknown }; music?: { theme: string; fromShot: string }[]; shots: StoryShot[]; cast?: CastRow[];
};
export type Foley = {file:string; quiet:{from:number; to:number; fade?:number}[]; key:string};
export type Timings = { foley?: Foley; clips: Record<string, { duration: number; words: Word[]; directed?: boolean; sourceWords?: Word[] }>; music: { file: string | null; from: number; to: number; theme: string; loop?: boolean; gain?: number }[]; total: number };
export type Shot = StoryShot & {
  /** Measured seconds of narration, excluding the hold after a line. */
  audioDuration?: number;
  /** BlockRig extras. Seconds from cut and relative sidechain attenuation in dB. */
  voiceCue?: number; duckOffset?: number;
  idx: number; faces: Record<string, string>; start: number; end: number; dur: number; startFrame: number; endFrame: number; audio: string | null;
  /** 0..999 from the shot id: for clocks and randomness that stay the same wherever the shot sits */
  seed: number;
};
export type CaptionBox = {left:number; right:number; top:number; bottom:number};
export type CaptionLayout = {scale?:number; highlightRange?:[number,number]; lines:string[]; boxes:CaptionBox[]; size:number; center:number; top:number};
export type CaptionOptions = {width?:number; height?:number; size?:number; top?:number; speaker?:string; time?:number; holdHighlight?:boolean; emphasis?:boolean};
export function captionLayout(caption: {text:string; highlight?:string; wordStarts?:number[]}, measure:(text:string)=>number, options?:CaptionOptions): CaptionLayout;
export type Caption = { wordStarts?: number[]; text: string; highlight: string; start: number; end: number; shot: string; speaker: string | null };
export type SpeakerTag = { name: string; colour: string };
export interface Timeline {
  story: StoryFile; FPS: number; WIDTH: number; HEIGHT: number; SHOTS: Shot[]; TOTAL: number; TOTAL_FRAMES: number;
  shotAt(time: number): { shot: Shot; local: number; p: number };
  byId(id: string): Shot;
  CAPTIONS: Caption[];
  captionAt(time: number): Caption | null;
  MUSIC: Timings["music"];
  FOLEY?: Foley;
}
export type CutDirection = {
  /** BlockRig extra. The lead is the POV viewer. */
  pov?: { target?: "hero" | "sister"; showBody: boolean };
  film?:{look:"sunlight"|"triumph"|"stage"|"storm"|"twilight"|"dawn"; crown:boolean};
  style:string; lead:"hero"|"sister"; pair:boolean; crowd:boolean; authored:boolean; locked:boolean;
  fov:number; elevation:number; push:number; face:string; power:number; beats:number[]; cue:number;
  steps:number[]; shutters:number[]; wide:boolean; close:boolean;
};
export type MusicAnalysis = {start:number; end:number; grid?:{coverage:number; beats:{time:number; attack?:number|null}[]} | null; structure?:{kind:string; time:number}[]};
/** BlockRig extras. Timed direction and scene dressing. */
export function directStory(T:Timeline,options?:{sections?:MusicAnalysis[];film?:boolean}):{
  shots:Record<string,CutDirection>; transitions:TransitionCue[]; notes:{shot:string;reason:string}[];
  events:{shot:string;at:number;sound:string;gain:number;space:string}[]; delivery:Record<string,{emphasis:Record<string,number>}>;
};
export function editAt(plan:CutDirection,local:number,duration:number):{pulse:number;push:number;aura:number};
export function chooseDressing<T extends {size:{x:number;y:number;z:number}}>(choices:T[],slot:{x:number;y:number;z:number}):T | undefined;
export type TransitionCue = {
  /** Incoming shot id. Durations in seconds, default .14 before and .22 after the cut. */
  to: string; loop?: boolean; kind: "flare" | "dip" | "blink" | "wipe";
  before?: number; after?: number; strength?: number; colour?: string;
};
/** BlockRig extra. Progress passes .5 at the cut. Amount peaks there. */
export function transitionAt(timeline: Pick<Timeline, "FPS" | "SHOTS">, frame: number, cues: readonly TransitionCue[]):
  { kind: TransitionCue["kind"]; colour?: string; amount: number; progress: number } | null;
export function createTimeline(story: StoryFile, timings?: Timings | null, options?: {captionWords?:boolean}): Timeline;
export function seedOf(str: string): number;
/** Seconds into the shot plus its seed: animation that looks the same wherever the shot sits. */
export function shotClock(shot: Shot, local: number): number;
export function speakersOf<T extends SpeakerTag>(timeline: Timeline, roster: Record<string, T>): Record<string, T>;

// ---- precipitation
/** BlockRig extra. Index top faces in world space. Call clear before repopulating for a frame. */
export function rainCover(): {
  roof(x: number, z: number, width: number, depth: number, y: number): void;
  object(prop: THREE.Object3D): void;
  actor(rig: Pick<import("../index.js").Rig,"object"|"parts">): void;
  prepare(slope: number): void;
  height(x: number, z: number, floor?: number): number;
  clear(): void;
};
/** BlockRig extra. Transparent water film on the local XY plane. */
export function wetGlass(o: {width: number; height: number; border?: number; seed?: number}): {
  mesh: THREE.Mesh;
  update(seconds: number, wetness: number): void;
  dispose(): void;
};
/** BlockRig extra. World-space precipitation. Set at for one cloud with its base at that point. */
export function createPrecipitation(o?: {area?: number; top?: number; drops?: number; flakes?: number; splashes?: number; scale?: number; ground?: number; cover?: ReturnType<typeof rainCover>}): {
  root: THREE.Group;
  update(weather: { rain?: number; wind?: number; snow?: number; wet?: number }, seconds: number, camera: THREE.Camera, at?: THREE.Vector3): void;
  dispose(): void;
};

// ---- camera
/** BlockRig extra. Shot-local seconds and a lens accent on the last stressed word. */
export function shotAccent(shot: Pick<Shot,"id"|"start"|"dur">, captions: readonly Caption[], local:number): {cue:number|undefined; weight:number; frame(cam:Cam,amount?:number):Cam};
export type Cam = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; shake: number; roll?: number; fps?: number; shakeSeed?: number; near?: number; up?: THREE.Vector3 };
/** BlockRig extra. World-space eye midpoint with an optional head-local offset in studs. */
export function eyePosition(rig: import("../index.js").Rig, offset?: THREE.Vector3): THREE.Vector3;
/** BlockRig extra. Sample the posed head or track a world point or another character. */
export function povCamera(rig: import("../index.js").Rig, options?: {
  offset?: THREE.Vector3; target?: THREE.Vector3 | import("../index.js").Rig; horizon?: boolean;
  fov?: number; roll?: number; near?: number; focusDistance?: number; faceY?: number;
}): Cam;
/** BlockRig extra. Returns a cleanup function for the end of this view. */
export function hideForPOV(rig: import("../index.js").Rig, options?: { showBody?: boolean }): () => void;
export function V(x: number, y: number, z: number): THREE.Vector3;
export function move(from: [THREE.Vector3, THREE.Vector3], to: [THREE.Vector3, THREE.Vector3], p: number, fov?: number, shake?: number): Cam;
export function pushIn(subject: THREE.Vector3, dir: THREE.Vector3, far: number, near: number, p: number, fov?: number, lift?: number): Cam;
/** BlockRig extra. Camera track with vertical field of view in degrees or visible height in studs at the target. */
export function cameraPath(keys: readonly ({ t: number; pos: THREE.Vector3; target: THREE.Vector3; roll?: number } & ({ fov?: number; span?: never } | { span: number; fov?: never }))[], time: number): Cam;
export function matchCut(cam: Cam, anchor: THREE.Vector3, options?: {x?: number; y?: number; aspect?: number}): Cam;
export function cameraKick(cam: Cam, elapsed: number, options?: {amount?: number; roll?: number; duration?: number}): Cam;
export function whipPan(cam: Cam, side: "in" | "out", seconds: number, options?: {angle?: number; duration?: number}): Cam;
/** BlockRig extra. Sample a continuous polar move. Angles are radians, height and aim are Y offsets in studs. */
export function orbitPath(center: THREE.Vector3, keys: readonly { t: number; angle: number; radius: number; height?: number; aim?: number; fov?: number; roll?: number }[], time: number): Cam;
export function orbit(center: THREE.Vector3, radius: number, a0: number, a1: number, height: number, p: number, fov?: number): Cam;
export function follow(subject: THREE.Vector3, offset: THREE.Vector3, ahead?: THREE.Vector3, fov?: number): Cam;
export function lowAngle(subject: THREE.Vector3, dir: THREE.Vector3, dist?: number, fov?: number): Cam;
export function topDown(center: THREE.Vector3, height?: number, tilt?: number, fov?: number): Cam;
/**
 * The last word on any camera (call after drift, before applyCamera): never inside a wall, a car or a person, nothing
 * solid between it and its target (it moves in front, or rises over when too close), and faces just off the frame
 * turned into it. `solids`: the world; `people`: rigs (only being inside one counts); `faces`: head points the shot
 * is about. Returns the Cam (with `guarded`: what changed) or the same Cam when nothing did.
 */
export function guardCamera<C extends Cam>(cam: C, o?: { solids?: THREE.Object3D[]; people?: THREE.Object3D[]; faces?: (THREE.Vector3 | { head: THREE.Vector3; forward?: THREE.Vector3 })[]; aspect?: number; margin?: number; protectLens?: boolean; keep?: number; minDistance?: number; maxTurn?: number; frame?: { x: [number, number]; y: [number, number] }; near?: { x: [number, number]; y: [number, number] }; turn?: [number, number]; noTurn?: boolean; head?: number }): C & { guarded?: string[] };
/** Over the listener's shoulder at the speaker (head positions); side 1 right, -1 left; pushes in a little over p. */
export function overShoulder(speaker: THREE.Vector3, listener: THREE.Vector3, p?: number, o?: { side?: number; back?: number; out?: number; up?: number; fov?: number; push?: number }): Cam;
/** Alongside a walker moving along heading, a little ahead. */
export function tracking(subject: THREE.Vector3, heading: THREE.Vector3, o?: { side?: number; dist?: number; height?: number; lead?: number; fov?: number }): Cam;
/** A slow, seeded handheld drift (and a little roll) on any Cam; t in seconds. */
export function drift(c: Cam, t: number, o?: { amount?: number; roll?: number; seed?: number }): Cam;
/** The Cam rolled by angle radians. */
export function dutch(c: Cam, angle?: number): Cam;
export function applyCamera(cam: THREE.PerspectiveCamera, c: Cam, frame: number): void;
/** BlockRig extra. World-space distances in studs for the post renderer. */
export function subjectFocus(camera: THREE.Camera, target: THREE.Vector3, subjects?: THREE.Vector3[]): { focusDistance: number; focusRange: number };
/** BlockRig extra. Ease between world points over progress 0..1, with blur range in studs. */
export function rackFocus(camera: THREE.Camera, from: THREE.Vector3, to: THREE.Vector3, progress: number, range?: number): ReturnType<typeof subjectFocus>;
/** A smooth camera-shake offset at t seconds (value noise, ~1.5 / 4 / 9 Hz), up to `amount` studs. */
export function shakeOffset(t: number, amount: number, seed?: number, out?: THREE.Vector3): THREE.Vector3;
/** guardCamera for a whole shot: one detour for the shot and a smooth correction (no flip between frames). `sample(q)` poses the scene at q and returns its Cam and guard options. */
/** One choice for a whole shot (inside guardShot every sample votes; outside, the first option that works now). -1: none. */
export function shotChoice(name: string, count: number, ok: (i: number) => boolean): number;
export function withChoices<T>(c: { votes?: Map<string, boolean[][]>; fixed?: Map<string, number> }, fn: () => T): T;
export function resolveChoices(votes: Map<string, boolean[][]>): Map<string, number>;
export function guardShot<C extends Cam>(key: string, p: number, sample: (q: number) => { cam: C; opts?: Parameters<typeof guardCamera>[1] }, o?: { samples?: number; cuts?: readonly number[] }): C & { guarded?: string[] };
export type ScreenRect = { corners: THREE.Vector3[]; centre: THREE.Vector3; normal: THREE.Vector3; width: number; height: number };
export function screenRect(device: THREE.Object3D): ScreenRect;
/** A Cam with a device's whole screen in the safe frame: from yaw / pitch off its normal, filling `fill`, pushing in `push` over p. */
export function screenShot(device: THREE.Object3D, o?: { yaw?: number; pitch?: number; fill?: number; fov?: number; aspect?: number; at?: [number, number]; safe?: { x: [number, number]; y: [number, number] }; p?: number; push?: number; avoid?: THREE.Object3D[] }): Cam & { screen: ScreenRect; angle?: [number, number] };
/** A Roblox-style overhead name (a sprite; null outside the browser). */
export function nameTag(text: string, o?: { color?: string; height?: number; pill?: boolean; icon?: string; font?: string }): THREE.Sprite | null;
/** Put a name tag over a rig's head, popping in at `from` s (frame-pure). */
export function placeTag(tag: THREE.Sprite | null, rig: any, t: number, o?: { from?: number; lift?: number }): void;
export function tagPop(t: number, from?: number): number;
// ---- action (blockrig/video action.js)
export type Swing = { grip: THREE.Vector3; pos: THREE.Vector3; vel: THREE.Vector3; rope: THREE.Vector3; heading: number; angle: number; speed: number };
/** A grappling-hook swing as a real pendulum under `anchor`, from `from` to `to` (the hand), u 0..1. */
export function pendulum(anchor: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, u: number): Swing;
export function releaseArc(pos: THREE.Vector3, vel: THREE.Vector3, t: number, g?: number): THREE.Vector3;
/** Turn a posed rig along a rope and put its hand on the grip. */
export function hangFrom(rig: any, grip: THREE.Vector3, anchor: THREE.Vector3, heading: number, o?: { hand?: string; lean?: number }): THREE.Object3D;
export function chaseCam(pos: THREE.Vector3, vel: THREE.Vector3, o?: { back?: number; up?: number; side?: number; ahead?: number; fov?: number; roll?: number }): Cam;
export function ropeCam(anchor: THREE.Vector3, grip: THREE.Vector3, body: THREE.Vector3, o?: { along?: number; out?: number; fov?: number; roll?: number }): Cam;
/** Slow motion around each ramp's `at`; p stays 0..1, monotonic and smooth. */
export function speedRamp(p: number, ramps?: { at: number; width?: number; speed: number }[], steps?: number): number;
export function fovPunch(t: number, at: number, o?: { amount?: number; decay?: number }): number;
export function impactShake(t: number, at: number, o?: { amount?: number; decay?: number }): number;
export type FrameOpts = {
  /** direction from the subjects towards the camera (y tilts it) */ from?: THREE.Vector3; fov?: number; aspect?: number;
  /** where faces sit, from the top (0..1) */ faceY?: number;
  /** allowed face x range and y range (fractions) */ x?: [number, number]; y?: [number, number];
  /** bands faces must stay out of (the captions) */ avoid?: [number, number][];
  minDistance?: number; maxDistance?: number;
  /** fraction of the frame height a 1.2-stud head covers (0.1 = medium) */ size?: number;
  /** > 1 backs off further */ wide?: number;
  /** studs either side of each face kept inside the margins (shoulders, arms); default 1.6 */ body?: number;
};
export function frame(faces: THREE.Vector3[], o?: FrameOpts): Cam & { distance: number; screen: { x: number; y: number; z: number }[]; fits: boolean };
export function screenOf(points: THREE.Vector3[], pos: THREE.Vector3, forward: THREE.Vector3, fov: number, aspect: number): { x: number; y: number; z: number }[];

// ---- pose
export type Layer = { clip: any; timePosition?: number; at?: number; fade?: number; weight?: number; speed?: number };
export type Contacts = [string, number][];
export function poseAt(rig: any, layers: Layer[], t: number): void;
export function groundRig(rig: any, ground: number, contacts: Contacts, options?: { preserveLift?: boolean }): void;
export const FEET: Contacts;
export const KNEEL: Contacts;
export const SEAT: Contacts;
export const ON_SEAT: Contacts;
export type SurfaceHit = { y: number; name: string; material?: number; object: THREE.Object3D };
export interface Surfaces { at(x: number, z: number, o?: { below?: number; skip?: (o: THREE.Object3D) => boolean }): SurfaceHit | null }
/** A downward probe of the surfaces under root: Roblox map part boxes and solid meshes (noCollide things skipped). */
export function surfaces(root: THREE.Object3D): Surfaces;
/** Rest a rig on the surface under (x, z) (feet, or hips with ON_SEAT), sunk by its softness (restOn). */
export function placeOn(rig: any, ground: Surfaces, x: number, z: number, contacts?: Contacts, o?: { below?: number; skip?: (o: THREE.Object3D) => boolean }): SurfaceHit | null;
/** BlockRig extra. Fit hanging R15 legs past a straight seat edge after grounding. Returns world studs. */
export function fitSeat(rig:import("../index.js").Rig, o:{edge:{x:number;z:number};normal:{x:number;z:number};clearance?:number;fix?:boolean}): {gap:number;moved:number};


// ---- surfaces
export type Surface = { name: string; sink: number };
export function surfaceOf(label: string, material?: number): Surface;
export function restOn(top: number, what: string, material?: number): number;

// ---- lighting
export type Daylight = { top: string; horizon: string; ground: string; sun: string; sunIntensity: number; sunDir: [number, number, number]; fill: number; exposure: number; stars: number };
export type RenderQuality = "draft" | "high" | "cinematic" | "ultra";
/** BlockRig extra. Shadow and post sampling settings for a whole render. */
export function renderQuality(level?: RenderQuality): {
  shadows: {cascades: number; mapSize: number};
  post: {aoQuality: "Performance" | "Medium" | "Ultra"; aoHalfRes: boolean; dofScale: number};
};
export const LOOK: { toneMapping: THREE.ToneMapping; exposure: number; shadowMap: THREE.ShadowMapType; env: number; fill: number; avatar: number; sun: number };
/** BlockRig extra. Convert a loaded panorama to a sky cube before rendering. */
export function createSkyCache(renderer: THREE.WebGLRenderer): {get(source: THREE.Texture): THREE.CubeTexture; dispose(): void};
export function applyLook(gl: THREE.WebGLRenderer): void;
export function avatarAmbient(obj: THREE.Object3D, amount?: number): void;
export const TIMES: Record<string, Daylight>;
export function daylight(name: string | undefined): Daylight;
export function mixDaylight(a: Daylight, b: Daylight, t: number): Daylight;
/** BlockRig extra. A ray-marched shaft in the air. Position in parent coordinates, dimensions in studs. */
export function lightShaft(o?: {length?: number; radius?: number; color?: THREE.ColorRepresentation}): {
  root: THREE.Mesh;
  update(from: THREE.Vector3, toward: THREE.Vector3, seconds: number, intensity?: number): void;
  dispose(): void;
};
/** BlockRig extra. Put the +Z face of mesh on the receiver. Render before the main view. */
export function localReflection(o: ({width: number; height: number; shape?:never} | {shape:THREE.Shape; width?:never; height?:never})
  & {instances?:boolean; resolution?: number; blur?: number}): {
  mesh: THREE.Mesh;
  update(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, roots: readonly THREE.Object3D[],
    opts?: {strength?: number; ripple?: number; seconds?: number; puddles?: number; weight?:(root:THREE.Object3D)=>number}): void;
  dispose(): void;
};
/** BlockRig extra. Add root in world space and update after posing every rig. */
export function contactShadows(rigs: readonly import("../index.js").Rig[]): {
  root: THREE.InstancedMesh;
  update(opts?: {ground?: number | ((x: number, z: number) => number); opacity?: number}): void;
  dispose(): void;
};
export type Lighting = {
  root: THREE.Group; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; sky: THREE.Mesh;
  /** Apply a time of day (blend two with `mixDaylight`), overcast amount and lightning flash; focus = where shadows matter. */
  update(o: { time: Daylight; overcast?: number; flash?: number; focus?: THREE.Vector3; bounce?: {color: THREE.ColorRepresentation; strength?: number} }): void;
};
/** BlockRig extra. Full-frame eclipse backdrop, animated wings and fragments. */
export function eclipseAura(o?: { bpm?: number; seed?: number }): {
  root: THREE.Group;
  update(seconds: number, camera: THREE.PerspectiveCamera, o?: { position?: THREE.Vector3; spread?: number; fire?: number; halo?: number; lightning?: number; wave?: number; yaw?: number; roll?: number }): void;
  dispose(): void;
};
/** BlockRig extra. R15 celebration with root lift. Eight beats by default, fourteen for the Pacu Jalur routine. */
export function auraDance(o?: { bpm?: number; style?: "pacu" }): import("../index.js").Clip;
/** BlockRig extra. Attach root to the scene. Pass world head centre in studs, strengths in [0,1]. */
export function victoryCrown(o?: { seed?:number; color?:THREE.ColorRepresentation; jewel?:THREE.ColorRepresentation }): {
  root: THREE.Group;
  update(seconds:number,o:{head:THREE.Vector3; camera?:THREE.Camera; strength?:number; pulse?:number}):void;
  dispose():void;
};
/** BlockRig extra. Seek a world-space halo, streamers, shockwaves and embers from an absolute time. */
export function heroAura(o?: { color?: THREE.ColorRepresentation; accent?: THREE.ColorRepresentation; height?: number; bpm?: number; seed?: number }): {
  root: THREE.Group;
  update(seconds: number, o?: { position?: THREE.Vector3; camera?: THREE.Camera; strength?: number; lift?: number }): void;
  dispose(): void;
};
/** Lighting.ExposureCompensation. Multiply linear light before tone mapping. */
export function exposureMultiplier(compensation?: number): number;
/** BlockRig extra. Returned data textures belong to the caller. */
export function tileRelief(opts?: { tiles?: number; repeat?: number; seed?: number }): { normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture };
/** BlockRig extra. Apply absolute wetness from 0 to 1. */
export function wetSurface(material: THREE.MeshStandardMaterial, opts?: { roughness?: number; darken?: number; reflection?: number }): (wetness: number) => void;
/** BlockRig extra. Apply after dressing. Texture maps belong to the caller. */
export function fabricFinish(rig: Pick<import("../index.js").Rig, "parts">, maps: {
  normalMap?: THREE.Texture | null; roughnessMap?: THREE.Texture | null;
}, opts?: { strength?: number; parts?: readonly string[] }): { dispose(): void };
export type CascadeOptions = {
  maxFar?: number; cascades?: number; mapSize?: number;
  /** BlockRig extra. Tag standard materials by tree root or exposed skin mesh. Includes shared materials. */
  transmission?: { foliage?: readonly THREE.Object3D[]; skin?: readonly THREE.Mesh[] };
};
/** BlockRig extra. Pass three's CSM constructor from the video. */
export function createCascades<T>(CSM: new (options: any) => T, scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts?: CascadeOptions): {
  csm: T; update(sun: THREE.DirectionalLight, extraRoots?: THREE.Object3D[]): void; dispose(): void;
};
/** BlockRig extra. Add to a tree rooted at y=0, measured in studs. */
export function treeCanopy(opts?: { height?: number; base?: number; radius?: number; seed?: number; shade?: THREE.ColorRepresentation; sunlit?: THREE.ColorRepresentation }): THREE.InstancedMesh;
export function createLighting(o?: { shadowSize?: number; shadowMap?: number; sky?: boolean }): Lighting;
/** The cinematic warm haze (indoor / dim / outdoor presets); call every frame after the world's own fog. */
export const HAZE: Record<"indoor" | "dim" | "outdoor", { color: string; density: number }>;
export function applyHaze(scene: THREE.Scene, haze?: { color: string; density: number }): void;
/** Warm light through a high window: a soft-shadow spot from `from` onto `to` plus light shafts in the air. */
export function sunbeam(from: THREE.Vector3, to: THREE.Vector3, o?: { color?: string; intensity?: number; angle?: number; shafts?: [number, number, number][]; opacity?: number }): THREE.Group;
/** A talking mouth painted onto a dynamic head's face texture (cute heads paint the mouth as a dot, so JawDrop alone
 *  shows nothing): call set(open, round) every frame with mouthAt(t, words). Browser only; null without a texture. */
export type PaintedFaceState = { open?: number; round?: number; blink?: [number, number]; look?: { x: number; y: number }; mouth?: string | null };
/** A dynamic head's painted eyes and mouth brought to life on its face texture (blinks, glances, a talking mouth). Browser only. */
export function paintedFace(rig: any, o?: { at?: [number, number]; size?: number; inside?: string; tongue?: string; line?: string; eyes?: boolean; iris?: string; lash?: string; mouths?: Record<string, CanvasImageSource>; mouthWidth?: number; mouthSizes?: Record<string, number> }): { set(s?: PaintedFaceState): void; at: [number, number] | null; mouths: string[]; eyes: { x: number; y: number; w: number; h: number }[] | null } | null;
/** paintedFace's inputs from a rig's FaceControls, plus the mouth from mouthAt. */
export function faceState(faceControls: Record<string, number>, mouth?: { open: number; round: number }): PaintedFaceState;
/** BlockRig extra. Fit glasses to normalized texture eye centres (y down). Returns the number moved. */
export function fitEyewear(rig: import("../index.js").Rig, layer: THREE.Mesh, eyes: readonly { x: number; y: number }[], flipY?: boolean): number;
export function paintedMouth(rig: any, o?: { at?: [number, number]; size?: number; inside?: string; tongue?: string; line?: string }): { set(open: number, round?: number): void; at: [number, number] } | null;

// ---- Roblox maps
export type MapPart = {
  cls: string; name?: string; model?: string | null; size: number[]; cframe: { rot: number[]; pos: number[] }; color: number[]; material: number;
  transparency: number; reflectance: number; shape: number | null; mesh?: number; texture?: number; initialSize?: number[]; union?: number;
  modifier?: { cls: string; type: number; scale: number[]; offset: number[]; mesh?: number; texture?: number; vertexColor: number[] };
  decals?: { cls: string; face: number; image: number; transparency: number; color: number[]; studsU: number; studsV: number; offsetU: number; offsetV: number }[];
};
export type MapLight = { cls: string; at: number[]; rot: number[]; color: number[]; brightness: number; range: number; face: number; angle: number };
export type MapData = { parts: MapPart[]; lights: MapLight[] };
export type MapAssets = {
  /** asset id -> parsed .mesh (parseMesh) */
  meshes: Record<string, any>;
  /** asset id -> image (decals, textures, mesh textures) */
  images: Record<string, any>;
  /** a PBR set by name ("planks", "concrete", "grass", "asphalt"): its normal, roughness and colour maps are used */
  pbr?: (name: string) => THREE.MeshStandardMaterial;
};
export type MapOpts = {
  maxLights?: number; lightScale?: number; shadows?: boolean; skip?: (p: MapPart) => boolean;
  /** desk / table top unions drawn as one box over furniture: "trim" (default) to the part that clears it, "skip", or "box" (keep) */
  unions?: "trim" | "skip" | "box";
  /** false: don't console.warn about dropped unions */
  warn?: boolean;
};
export type MapCollider = { size: number[]; matrix: THREE.Matrix4; name: string; material?: number };
export type MaterialLook = { set?: string; tile?: number; rough: number; metal?: number; neon?: boolean; glass?: boolean };
export interface RobloxMap {
  group: THREE.Group; box: THREE.Box3; colliders: MapCollider[];
  /** unions left out because their box swallowed another model's furniture */
  dropped: { part: MapPart; box: THREE.Box3; standIn: MapPart | null }[];
  find(re: RegExp): THREE.Box3;
  names(): [string, number][];
}
export function buildRobloxMap(data: MapData, assets: MapAssets, o?: MapOpts): RobloxMap;
export function partGeometry(p: MapPart): THREE.BufferGeometry;
export function facePlane(size: number[], face: number): { g: THREE.PlaneGeometry; dims: [number, number] };
export function materialLook(material: number): MaterialLook;
export function swallowingUnions(parts: MapPart[]): MapPart[];
export function trimUnion(u: MapPart, parts: MapPart[]): MapPart | null;

// ---- staging check
/** BlockRig extra. Shift a walker's entire straight route clear of occupied intervals, in studs. */
export function laneStart(preferred: number, travel: number, occupied: readonly (readonly [number, number])[]): number;
/** BlockRig extras. Re-evaluate at absolute seconds with a world-space horizontal wind. */
export type WindUpdate = (seconds: number, wind: THREE.Vector3) => void;
export function windMotion(mesh: THREE.InstancedMesh, opts?: { seed?: number; flex?: number; pivot?: "instance" | "root" }): WindUpdate;
export function leafSpray(crown: THREE.InstancedMesh, opts?: { count?: number; size?: number; seed?: number }): {
  mesh: THREE.InstancedMesh; update: WindUpdate; dispose(): void;
};
export function treeWind(crowns: readonly THREE.InstancedMesh[], opts?: { seed?: number; count?: number }): { update: WindUpdate; dispose(): void };
export function grassPatch(source: THREE.Object3D, positions: readonly THREE.Vector3[], opts?: { seed?: number; height?: number }): {
  mesh: THREE.InstancedMesh; update: WindUpdate; dispose(): void;
};
export function driftCloud(cloud: THREE.Object3D, opts?: { width?: number; depth?: number }): WindUpdate;
export function dustMotes(opts?: { width?: number; height?: number; depth?: number; count?: number; seed?: number; color?: THREE.ColorRepresentation; size?: number }): {
  points: THREE.Points; update(seconds: number, wind: THREE.Vector3, amount?: number): void; dispose(): void;
};
/** BlockRig extra. Road runs along Z. Position at the centre of its top surface. */
export function streetTrim(opts?: {
  width?: number; length?: number; rise?: number; crossing?: number; paint?: boolean; seed?: number;
}): { root: THREE.Group; dispose(): void };
/** BlockRig extra. Absolute seconds on a level path. Wheel pivots must rotate around local X. */
export function vehiclePass(model: THREE.Object3D, opts: {
  start: THREE.Vector3; end: THREE.Vector3; speed: number; at?: number; radius?: number;
  wheels?: readonly THREE.Object3D[] | ((part: THREE.Object3D) => boolean);
}): (seconds: number) => void;
/** BlockRig extra. Box geometry with an inward radius in studs. */
export function beveledBox(width: number, height: number, depth: number, radius: number): THREE.BoxGeometry;
/** BlockRig extra. A slatted blind facing +Z with absolute openness 0..1. */
export function windowBlinds(width: number, height: number, opts?: { count?: number; color?: THREE.ColorRepresentation }): {
  mesh: THREE.InstancedMesh; set(openness: number): void; dispose(): void;
};
/** BlockRig extra. Centred keys on X/Z. Press depths and pitches are in studs. */
export function keyBank(opts?: {
  columns?: number; rows?: number; pitchX?: number; pitchZ?: number; thickness?: number; gap?: number;
  labels?: readonly string[]; color?: THREE.ColorRepresentation; active?: THREE.ColorRepresentation; ink?: THREE.ColorRepresentation;
}): {
  root: THREE.Group; caps: THREE.InstancedMesh; legends: THREE.Mesh | null;
  press(keys?: readonly { key: number; depth: number }[]): void; dispose(): void;
};
export type AssetRule = {
  width?: readonly [number, number]; height?: readonly [number, number]; depth?: readonly [number, number];
  lit?: boolean; shadows?: boolean;
};
/** BlockRig extra. Scan visible static models tagged with userData.asset against metre ranges. */
export function auditAssets(root: THREE.Object3D, metres: (length: number) => number, rules: Record<string, AssetRule>): Issue[];
export type WeatherReview = {issues: Issue[]; local:boolean; particles:number; drift:number};
export function auditWeather(root: THREE.Object3D, camera: THREE.Camera, draw:(camera: THREE.Camera)=>void, options?:{area?:number;local?:boolean}): WeatherReview;
export type HandCheck = {who:string; side:"Left"|"Right"; target:THREE.Vector3; contact?:THREE.Vector3; tolerance?:number};
/** BlockRig extra. Call after posing and IK. Angles are relative to bind, in degrees. */
export function refineLimbs(people: readonly {name:string;rig:import("../index.js").Rig}[], options?:{
  wrist?:number; ankle?:number; fix?:boolean; locked?:(who:string,joint:string)=>boolean;
}):{who:string;what:string;status:"ok"|"fixed"|"protected"|"review";before:number;after:number;pos:number[];rotation:number[]}[];
export type MotionSample = {
  limbs?:ReturnType<typeof refineLimbs>;
  angle:string; camera:{pos:number[]; rotation:number[]; fov:number}; extent:number;
  joints:number; hands:number; issues:Issue[];
  feet:{who:string;what:string;id:number;pos:number[];target:number[]}[];
};
export function motionSample(camera: THREE.PerspectiveCamera,people: readonly {name:string;rig:import("../index.js").Rig}[],options?:{
  angle?:string; hands?:readonly HandCheck[]; jointLimits?:Record<string,number>; limbs?:ReturnType<typeof refineLimbs>;
}):MotionSample;
export function reviewMotion(samples:readonly {frame:number;shot:string;motion:MotionSample}[],options?:{
  fps?:number;slide?:number;gap?:number;shake?:number;
}):{frames:number;joints:number;hands:number;feet:number;comparisons:number;maxSlide:number;maxGap:number;maxShake:number;
  limbs:{checked:number;fixed:number;protected:number;review:number;events:(Omit<ReturnType<typeof refineLimbs>[number],"pos"|"rotation"> & {frame:number;shot:string})[]};
  shots:{shot:string;frame:number;angle:string;fov:number;extent:number;pos:number[];rotation:number[]}[];
  issues:(Issue & {frame:number;shot:string})[];warnings:(Issue & {frame:number;shot:string})[]};
export type Issue = { kind: "body-clip" | "seat-clip" | "limb-jump" | "limb-turn" | "limb-bend" | "foot-slide" | "foot-float" | "foot-miss" | "foot-clip" | "hand-miss" | "joint-extreme" | "camera-shake" | "repeated-framing" | "weather-invalid" | "weather-tracking" | "asset-empty" | "asset-scale" | "asset-material" | "asset-shadow" | "camera-inside" | "hidden" | "inside" | "floating" | "sunk" | "stiff" | "overlap" | "caption-over-face"; who: string; what: string; amount?: number };
/** Mark deliberate flight with airborne. This skips only the floating warning. */
export type Probed = { name: string; airborne?: boolean; rig: { object: THREE.Object3D; jointPosition(n: string, t?: THREE.Vector3): THREE.Vector3 } };
export interface Probe {
  free(): void;
  colliders: number;
  solidAt(at: THREE.Vector3, exceptModel?: string | null): string | null;
  /** `captions`: the caption band as fractions of the frame height from the top, e.g. [0.62, 0.78] */
  /** BlockRig extra. Skip the POV viewer's own face while checking the body and the lens. */
  check(camera: THREE.PerspectiveCamera, people: Probed[], o?: { seatLegs?: boolean; captions?: [number, number]; captionBoxes?: CaptionBox[]; viewer?: Probed["rig"] }): Issue[];
}
/** `R`: the `@dimforge/rapier3d-compat` namespace, initialised. */
export function createProbe(R: any, root: THREE.Object3D): Probe;
export function loadRapier<R = any>(importer: () => Promise<any>): Promise<R>;

// ---- boards
type Ctx = CanvasRenderingContext2D;
type Img = { width: number; height: number } | null | undefined;
export const BOARD_FONT: string;
export type Panel = THREE.Mesh & { set(key?: string, p?: number): boolean; canvas: HTMLCanvasElement };
export function setCanvasFactory(f: (w: number, h: number) => HTMLCanvasElement | OffscreenCanvas | any): void;
export function createCanvas(w: number, h: number): HTMLCanvasElement;
export function panel(w: number, h: number, px: number, draw: (g: Ctx, W: number, H: number, key: string, p: number) => void, o?: { emissive?: boolean }): Panel;
export function fill(g: Ctx, colour: string, W: number, H: number): void;
export function text(g: Ctx, s: string, x: number, y: number, size: number, colour: string, maxW?: number, o?: { align?: CanvasTextAlign; weight?: number; font?: string }): void;
export function coverFit(iw: number, ih: number, x: number, y: number, w: number, h: number, crop?: number): { x: number; y: number; w: number; h: number };
export function pic(g: Ctx, img: Img, x: number, y: number, w: number, h: number, o?: { round?: boolean; crop?: number; missing?: string }): void;
export function videoCard(g: Ctx, card: { thumb: Img; avatar: Img; title: string; channel: string; duration?: string; dark?: boolean; verified?: boolean }, x: number, y: number, w: number): number;
export function browserWindow(g: Ctx, W: number, H: number, tabs: string[], active?: number): { x: number; y: number; w: number; h: number };
export function banner(lines: string[], w: number, h: number, o?: { bg?: string; fg?: string; accent?: string; glow?: boolean }): Panel;
export function poster(img: Img, w: number, h: number, o?: { caption?: string; bg?: string; glow?: boolean }): Panel;
export function standee(art: CanvasImageSource & { width: number; height: number }, o?: { height?: number; border?: number; board?: string; foot?: string }): THREE.Group;

// ---- images
export function loadImage(src: string, o?: { Image?: any }): Promise<HTMLImageElement | null>;
export function loadImages<K extends string>(files: Record<K, string>, resolve?: (file: string) => string, o?: { Image?: any }): Promise<Record<K, HTMLImageElement | null>>;

// ---- layout plan
export type Shape = { type: "polygon"; points: [number, number][] };
export type PlanItem = { name: string; kind: "zone" | "area" | "footprint"; shape: Shape; color?: string; except?: string[] };
export function polygon(pts: [number, number][]): Shape;
export function rect(cx: number, cz: number, w: number, d: number, angle?: number): Shape;
export function circle(cx: number, cz: number, r: number, n?: number): Shape;
export function points(s: Shape): [number, number][];
export function inside(s: Shape, x: number, z: number): boolean;
export function intersects(a: Shape, b: Shape): boolean;
export class Plan {
  items: PlanItem[];
  blocked(shape: Shape, except?: string[]): PlanItem | undefined;
  zone(name: string, shape: Shape, color?: string): Shape;
  area(name: string, shape: Shape, color?: string): Shape;
  free(shape: Shape, except?: string[]): boolean;
  place(name: string, shape: Shape, o?: { force?: boolean; except?: string[]; color?: string }): boolean;
  scatter(area: Shape, o: { count: number; radius: number; gap?: number; rng: () => number; tries?: number; name?: string }): [number, number][];
  along(a: [number, number], b: [number, number], step: number, radius?: number): [number, number][];
  conflicts(): string[];
}

// ---- ground layers
export const LAYER_STEP: number;
export function layer<T extends THREE.Mesh>(mesh: T, n: number, base?: number): T;
export function groundConflicts(root: THREE.Object3D): string[];
export function checkGround(root: THREE.Object3D): void;

// ---- lights per location
export function lightsByLocation(root: THREE.Object3D, locations: Record<string, { x: number; z: number }>): { lamps: { light: THREE.Light; at: string }[]; show(location: string): void };

// ---- story documents
export const WEATHER_NAMES: string[];
export const LIGHT_PRESET_NAMES: string[];
export type StoryCheckOpts = { expressions?: string[]; weather?: string[]; times?: string[]; emotions?: string[]; lights?: string[]; themes?: string[]; visuals?: string; poses?: string[] };
export function parseStory(md: string): { front: Record<string, string>; shots: (StoryShot & Record<string, any>)[]; errors: string[] };
export function parseAudio(md: string): { voice: StoryFile["voice"] & Record<string, any>; music: { theme: string; fromShot: string }[] };
export function checkStory(story: { shots: (StoryShot & Record<string, any>)[]; music?: { theme: string; fromShot: string }[] }, o?: StoryCheckOpts): { errors: string[]; warnings: string[]; words: number };
export function compileStory(storyMd: string, audioMd?: string, o?: StoryCheckOpts): { story: StoryFile; errors: string[]; warnings: string[]; words: number };

// ---- character presets (docs/visuals.md "Cast" Preset column; BlockRig extra)
export type BodyScale = { height?: number; width?: number; depth?: number; head?: number };
export type PresetPart = { kind: string; colour: string; accent?: string; print?: string; shoe?: string; belt?: string; long?: boolean };
export type PresetAccessory = { kind: string; colour?: string; attachment: string; /** manifest key of a catalog accessory that replaces the drawn one once downloaded */ roblox?: string };
export type CharacterPreset = {
  group: string; about: string; body?: "blocky" | "model"; scale?: BodyScale; skin?: string; bodyColors?: Record<string, string>;
  look?: "boy" | "girl"; face?: string; pose?: string; accent?: string;
  shirt?: PresetPart; pants?: PresetPart; hair?: { style: string; colour: string; tie?: string } | null; accessories?: PresetAccessory[];
  roblox?: { hair?: string; shirt?: string; pants?: string; faces?: Record<string, string[]> | false };
  model?: { name: string; height: number; clip?: string };
};
/** A cast row from docs/visuals.md that names a preset (story.cast). */
export type CastRow = { id: string; preset: string; face?: string; pose?: string; skin?: string; accent?: string };
export const CHARACTER_PRESETS: Record<string, CharacterPreset>;
export function presetGroups(presets?: Record<string, CharacterPreset>): Record<string, string[]>;
/** A preset with the row's overrides applied (a fresh copy), plus its `name` and the row's `id`. */
export function castPreset(row: CastRow | string, presets?: Record<string, CharacterPreset>): CharacterPreset & { name: string; id: string };
export function parseCast(visualsMd: string): CastRow[];
export function checkCast(rows: CastRow[], o?: { presets?: Record<string, CharacterPreset>; expressions?: string[]; poses?: string[] }): { errors: string[] };

// ---- frame zones of a vertical short
export const ZONES: { captions: [number, number]; buttons: { x: [number, number]; y: [number, number] }; bottom: number; top: number };
/** The band a watched face must stay out of while a caption shows. */
export function captionBand(top?: number): [number, number];

/** Mouth pictures from images named `<prefix><shape>` (Roblox decals "mouthA", "mouthO", ...): `{ A, O, ... }`. */
export function mouthSet(images?: Record<string, CanvasImageSource>, prefix?: string): Record<string, CanvasImageSource>;
/** Where the pupils point to look at a world point or object: x toward her left (the texture's right), y up; null if behind. */
export function gazeToward(rig: any, target: any, o?: { maxYaw?: number; maxPitch?: number }): { x: number; y: number; yaw: number } | null;
/**
 * A cute character's face alive in one call per frame: expression, blinks, pupils that look at the speaker or at
 * what is in front of her, and a lip-synced mouth from mouth pictures (Roblox decals). Browser only for the painting.
 */
export function liveFace(rig: any, o?: { mouths?: Record<string, CanvasImageSource>; iris?: string; seed?: number; gazeRange?: number; mouthWidth?: number; mouthSizes?: Record<string, number>; painted?: boolean }): {
  painted: ReturnType<typeof paintedFace>;
  readonly looking: any;
  update(o: { t: number; clock?: number; expression?: string; amount?: number; words?: { word: string; start: number; end: number }[]; sees?: any[]; speaker?: any; look?: { x: number; y: number } | null }): { shape: string; looking: any };
};
/** Each mouth shape's width as a share of the wide-open A. */
export const MOUTH_SIZE: Record<string, number>;
/** The shapes that stand in for a missing mouth picture, nearest first. */
export const MOUTH_FALLBACK: Record<string, string[]>;

/** A device's screen: the largest flat face (in world space) turned towards `facing`. */
export interface ScreenSurface { center: THREE.Vector3; normal: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; width: number; height: number }
/** The screen of a laptop / monitor / TV / phone model: the largest flat surface facing `facing` (world space), or null. */
export function screenSurface(object: THREE.Object3D, facing: THREE.Vector3, o?: { minDot?: number }): ScreenSurface | null;
/** Lay a flat display (facing +Z in its own frame) on a screen surface: centred, upright, just in front, as large as fits inside `inset`. */
export function fitToScreen<T extends THREE.Object3D>(plane: T, surface: ScreenSurface, o?: { inset?: number; lift?: number; width?: number; height?: number }): T;

/** BlockRig extra. Convert metres to studs relative to one adult for the whole set. */
export function humanScale(adult: number | import("../index.js").Rig, metres?: number): (length: number) => number;
/** A Creator Store model (a loaded "map" item) as a prop: base on y = 0, centred, fitted to a size. */
export function robloxProp(item: { data: any; meshes?: Record<string, any>; images?: Record<string, any>; unions?: Record<string, any> }, size?: { height?: number; width?: number; depth?: number; longest?: number }, o?: Record<string, any>): THREE.Group;
/** A Creator Store decal hung as a poster `width` studs wide, facing +Z. */
export function decalPoster(img: CanvasImageSource & { width: number; height: number }, width?: number, o?: { board?: string | null; border?: number }): THREE.Group;

export interface FramingSubject { name: string; head: THREE.Vector3; forward?: THREE.Vector3; root?: THREE.Object3D; speaking?: boolean; important?: boolean }
/** A rig's face position and facing (world space), for checkFraming. */
export function rigSubject(rig: any, name?: string): FramingSubject;
/** BlockRig extra. Normalized bounds for the face regions in a rendered preview. */
export function reviewFaces(camera:THREE.PerspectiveCamera, subjects:readonly FramingSubject[], radius?:number):(CaptionBox & {name:string})[];
/** Problems with a shot's framing: speakers / important subjects behind the camera, off screen, under the captions, too small, or facing away. */
export function checkFraming(camera: THREE.PerspectiveCamera, subjects: FramingSubject[], o?: { minSize?: number; away?: number; avoid?: [number, number][]; margin?: number; occluders?: THREE.Object3D[] | null }): { name: string; problem: "behind" | "offscreen" | "cut" | "captions" | "small" | "away" | "hidden"; detail: string }[];

export interface ShotIntent { type: "close" | "medium" | "wide" | "establishing" | "twoShot" | "overShoulder" | "reaction" | "tracking" | "lowAngle" | string; subject?: string | null; other?: string | null; subjects?: string[]; push?: number; size?: number; faceY?: number; from?: THREE.Vector3 }
export interface ShotScene { subjects: Record<string, { head: THREE.Vector3; forward?: THREE.Vector3; root?: THREE.Object3D }>; floor?: number; bounds?: THREE.Box3; occluders?: THREE.Object3D[] }
export interface SolvedCam { pos: THREE.Vector3; target: THREE.Vector3; fov: number; shake: number; score: number; issues: string[]; params: Record<string, any> }
/** Shot intents and their rules (head size, face height, lens, tilt and angle ranges). */
export const SHOT_TYPES: Record<string, { size: number; faceY: number; fov: number; pitch: [number, number]; yaw: [number, number] }>;
/** The best camera for one moment of a shot: scored on framing, faces turned to the camera, occlusion, the floor and room, and the 180-degree line. */
export function shoot(intent: ShotIntent, scene: ShotScene, o?: { aspect?: number; side?: number; prev?: any; steps?: number; sizeScale?: number }): SolvedCam;
/** A whole shot: solved at its start, end and keys, following its subjects in between, with an optional push in. Returns (p) => Cam. */
export function planShot(intent: ShotIntent, sceneAt: (p: number) => ShotScene, o?: { keys?: number[]; aspect?: number; side?: number }): ((p: number) => { pos: THREE.Vector3; target: THREE.Vector3; fov: number; shake: number }) & { keys: any[] };
/** Score a camera for a shot (lower is better) and list what is wrong with it. */
export function scoreShot(cam: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }, need: boolean[], o: Record<string, any>): { score: number; issues: string[] };
/** A story camera note ("close on her", "over my shoulder onto her", "push in on the two of us") as a shot intent, or null for a shot of a thing. */
export function cameraIntent(note: string, names?: Record<string, string>): ShotIntent | null;

export interface SolidBox { name?: string; matrix: THREE.Matrix4; inverse: THREE.Matrix4; half: THREE.Vector3; center: THREE.Vector3; box: THREE.Box3; owner: THREE.Object3D }
/** The solid things near a spot as oriented boxes (Roblox maps by their part boxes): visible ones, at least minSize studs (default 0.6). */
export function solidBoxes(roots: THREE.Object3D[], o?: { center?: THREE.Vector3; radius?: number; skip?: (o: THREE.Object3D) => boolean; minSize?: number; instances?: boolean }): SolidBox[];
export interface BodyClip {
  kind: "body-clip"; who: string; part: string; what: string; amount: number;
  object?: string; other?: string; otherPart?: string;
}
/** BlockRig extra. Conservative part bounds after animation and IK. Distances in world studs. */
export function guardBodies(people: readonly { name: string; rig: import("../index.js").Rig }[], options?: {
  solids?: THREE.Object3D[]; boxes?: readonly SolidBox[]; tolerance?: number; fix?: boolean; maxMove?: number;
  allow?: (hit: BodyClip) => boolean; locked?: (who: string, part: string) => boolean;
}): { checked: number; solids: number; fixed: BodyClip[]; contacts: BodyClip[]; issues: BodyClip[] };
/** The first box the segment from a to b passes through (not owned by anything in ignore), or null. */
export function segmentHits(boxes: SolidBox[], a: THREE.Vector3, b: THREE.Vector3, ignore?: Set<THREE.Object3D> | null, near?: number, far?: number): SolidBox | null;
/** A walking path from `from` to `to` around tables, chairs and walls (A* on a floor grid, straightened). */
export function walkPath(from: THREE.Vector3, to: THREE.Vector3, o?: { obstacles?: THREE.Object3D[]; boxes?: SolidBox[]; radius?: number; cell?: number; margin?: number; low?: number; high?: number; ignore?: THREE.Object3D[] }): THREE.Vector3[];
/** BlockRig extra. Sort by arrival time. Head and tail are path fractions. */
export function strikeTrack<E extends {time: number}>(events: readonly E[], opts?: {travel?: number; tail?: number; life?: number}):
  (seconds: number) => {index: number; event: E; age: number; head: number; tail: number}[];
/** BlockRig extra. World contact to post.impact() parameters. */
export function shockAt(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, point: THREE.Vector3, age: number,
  opts?: {speed?: number; life?: number; strength?: number}): {time: number; center: [number,number]; radius: number; ring: number; heat: number} | undefined;
interface TimedEffect<M extends THREE.Mesh> {root: M; update(seconds: number): void; dispose(): void}
/** BlockRig extra. Smoothed flash strength from strike times and shot time in seconds. */
export function lightningAt(strikes: readonly number[], local: number): number;
/** BlockRig extra. Fixed endpoints in parent space, update with strike age. */
export function forkedBolt(from: THREE.Vector3, to: THREE.Vector3, opts?: {
  segments?: number; branches?: number; seed?: number; width?: number; color?: THREE.ColorRepresentation;
  intensity?: number; range?: number;
}): TimedEffect<THREE.InstancedMesh>;
/** BlockRig extra. World-sized GPU particles with optional trail in seconds. */
export function particleBurst(opts?: {
  count?: number; seed?: number; speed?: number; up?: number; spread?: number; delay?: number;
  life?: number; size?: number; trail?: number; colors?: readonly THREE.ColorRepresentation[];
  atlas?: THREE.Texture; acceleration?: THREE.Vector3;
}): TimedEffect<THREE.Mesh>;
/** BlockRig extra. Authored fragment releases and a flat landing surface. */
export function shardFall(chips: readonly {time: number; position: THREE.Vector3; velocity: THREE.Vector3}[], opts?: {
  seed?: number; gravity?: number; ground?: number; thickness?: number; radius?: number; color?: THREE.ColorRepresentation;
}): TimedEffect<THREE.InstancedMesh>;
/** BlockRig extra. Sample rigid poses at earlier times and restore the present with the supplied callback. */
export function poseEcho(source: THREE.Object3D, opts?: {spacing?: number; depthBias?: number; colors?: readonly THREE.ColorRepresentation[]}): {
  root: THREE.Group;
  update(seconds: number, strength: number, pose: (seconds: number) => void): void;
  dispose(): void;
};
/** BlockRig extra. Find half-cycle contacts in [0,duration) on a monotone gait clock. */
export function stepTimes(duration: number, cyclesAt: (seconds: number) => number): number[];
/** BlockRig extra. Fit a monotone travel curve through alternating plant times in seconds, starting on the left. */
export function footfallTrack(times: readonly number[], opts?: {movingStart?: boolean}): {
  (seconds: number): number;
  /** Return the time a cycle is reached, clamped to the marked interval. */
  timeAt(cycle: number): number;
};
/** BlockRig extra. Attack and release are in seconds. */
export function accentTrack(cues: readonly {time: number; strength?: number}[], opts?: {attack?: number; release?: number}): (seconds: number) => number;
/** BlockRig extra. Reuse one R15 cycle and pass the distance traveled in world studs to layer. */
export function walkCycle(options?: { jog?: boolean }): {
  clip: import("../index.js").Clip;
  stride(rig: import("../index.js").Rig): number;
  /** BlockRig extra. Apply once after poseAt. Path samples use distance in studs. */
  plant(rig: import("../index.js").Rig, distance: number, options?: {
    ground?: number | ((x: number, z: number) => number);
    path?: (distance: number) => { pos: {x: number; z: number}; heading: number };
    weight?: number; sway?: number; audit?: boolean;
    /** Lift the trailing heel in swing and restore a flat sole at contact. */
    ankleRoll?: boolean;
    /** Raise the heel to clear thick lower legs on level ground. */
    shinClearance?: boolean;
  }): void;
  layer(rig: import("../index.js").Rig, distance: number): Layer;
};
/** Position and heading along a path at t (0..1), turning smoothly. */
export function walkAlong(path: THREE.Vector3[], t: number, o?: { ahead?: number }): { pos: THREE.Vector3; heading: number; length: number };
/** Plan every shot's camera up front (once, before frames render), so every render tab gets the same cameras. */
export function planShots(shots: { id: string; intent: ShotIntent | null; sceneAt: (p: number) => ShotScene; keys?: number[] }[], o?: { keys?: number[]; aspect?: number }): Map<string, ReturnType<typeof planShot>>;
/** What is wrong with a camera for a shot at one moment (the solver's own rules), e.g. ["her: hidden"]; empty is good. */
export function shotIssues(intent: ShotIntent, scene: ShotScene, cam: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }, o?: Record<string, any>): string[];
/** Half a body's width on the floor (shoulders and arms), times its scale. */
export function bodyRadius(rig: any): number;
/** Push overlapping people apart on the floor; seated people stay put. Returns how far each moved. */
export function keepApart(rigs: any[], o?: { gap?: number; iterations?: number; fixed?: (rig: any) => boolean; radius?: (rig: any) => number }): Map<any, number>;

// ---------------------------------------------------------------- ui: app screens that look like the real thing
/** A picture in a screen: an image / canvas (a render of the scene), a draw function, or a colour. */
export type UiMedia = CanvasImageSource | string | ((g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void);
export type UiPerson = string | { name?: string; handle?: string; avatar?: CanvasImageSource; color?: string; headline?: string };
export type UiMessage = { from: "me" | string; text?: string; time?: string; read?: boolean | string; image?: UiMedia; avatar?: CanvasImageSource; color?: string };
export type UiPost = {
  name?: string; handle?: string; avatar?: CanvasImageSource; verified?: boolean | "gold" | "grey"; time?: string; text?: string;
  image?: UiMedia; imageRatio?: number; likes?: number | string; comments?: number | string; shares?: number | string; reposts?: number | string;
  views?: number | string; liked?: boolean; headline?: string; degree?: string; location?: string; subreddit?: string; title?: string; join?: boolean;
};
type UiCommon = { dark?: boolean; reveal?: boolean; zoom?: number; key?: string };
/** A bug bounty report: status "new" | "triaged" | "needs-more-info" | "resolved" | "informative" | "duplicate" | "n/a" | "spam"; severity "critical" | "high" | "medium" | "low" | "none". */
export type UiReport = { id?: string; title?: string; status?: string; severity?: string; score?: number; priority?: number; program?: string; reporter?: string; asset?: string; weakness?: string; bounty?: number | string; currency?: string; disclosed?: boolean; submitted?: string; summary?: string;
  timeline?: { who?: string; action?: string; target?: string; time?: string; text?: string; status?: string; bounty?: number | string }[] };
export type AppSpec = UiCommon & (
  | { app: "windows" | "mac" | "linux"; windows?: { x?: number; y?: number; w?: number; h?: number; title?: string; icon?: string; dark?: boolean; content: AppSpec }[]; apps?: string[]; active?: string; time?: string; date?: string; appName?: string; menus?: string[]; dock?: boolean }
  | { app: "terminal"; os?: "windows" | "mac" | "linux"; shell?: "powershell" | "cmd" | "zsh" | "bash"; user?: string; host?: string; cwd?: string; title?: string; lines?: ({ cmd: string; cwd?: string } | { out: string; color?: string })[]; banner?: string[] | false; cols?: number; fontSize?: number; cursor?: boolean; prompt?: boolean }
  | { app: "browser" | "chrome" | "edge" | "firefox" | "safari"; browser?: "chrome" | "edge" | "firefox" | "safari"; os?: "windows" | "mac" | "linux"; url?: string; tabs?: { title: string; favicon?: string }[]; active?: number; page?: AppSpec; draw?: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: number) => void; profile?: UiPerson }
  | { app: "iphone" | "android"; screen?: AppSpec; time?: string; battery?: number; frame?: boolean; carrier?: string; barColor?: string }
  | { app: "camera"; os?: "ios" | "android"; selfie?: boolean; mode?: "PHOTO" | "VIDEO" | "PORTRAIT"; recording?: number; image?: UiMedia; last?: UiMedia; zoom?: number }
  | { app: "lockscreen"; os?: "ios" | "android"; time?: string; date?: string; wallpaper?: UiMedia; notifications?: { app?: string; color?: string; title?: string; text?: string; time?: string }[] }
  | { app: "call"; os?: "ios" | "android"; name?: string; label?: string; caller?: CanvasImageSource; state?: "incoming" | "active"; seconds?: number; video?: boolean; image?: UiMedia; self?: UiMedia }
  | { app: "whatsapp" | "telegram" | "imessage" | "discord"; layout?: "web" | "mobile"; title?: string; status?: string; avatar?: CanvasImageSource; typing?: boolean; group?: boolean; messages?: UiMessage[]; chats?: { name: string; last?: string; time?: string; unread?: number; active?: boolean; avatar?: CanvasImageSource }[]; me?: UiPerson; theme?: "light"; server?: string; servers?: string[]; channels?: string[]; online?: string[]; members?: boolean; u?: number }
  | { app: "x" | "facebook" | "instagram" | "linkedin" | "reddit"; layout?: "web" | "mobile"; post?: UiPost; posts?: UiPost[]; bar?: boolean; me?: UiPerson; view?: "post"; active?: string; trends?: [string, string, string][]; contacts?: string[]; stories?: UiMedia[]; news?: [string, string][]; about?: string; viewport?: number }
  | { app: "hackerone" | "bugcrowd"; layout?: "web" | "mobile"; report?: UiReport; viewport?: number; u?: number }
  | { app: "payout"; layout?: "web" | "mobile"; platform?: "hackerone" | "bugcrowd"; view?: "awarded" | "earnings"; amount?: number; currency?: string; program?: string; report?: string; title?: string; reporter?: string; balance?: number; total?: number; resolved?: number; history?: { program: string; amount: number; date: string; status?: string }[]; viewport?: number; u?: number }
  | { app: "custom"; draw: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: number) => void }
);
/** Bug bounty report states: [label, pill colour]. */
export const REPORT_STATUS: Record<string, [string, string]>;
/** Every app drawApp knows. */
export const APPS: string[];
/** Font stacks per platform (the real UI font first). */
export const UI_FONTS: Record<string, string>;
/**
 * Draw an app screen into `r` (the whole canvas by default) at p (0..1 through the shot). Specs nest: a terminal in a
 * desktop window, an app inside a phone, a page in a browser. On a wide area the social and chat apps draw their web /
 * desktop version, on a tall one their phone app (`layout` to choose). BlockRig extra.
 */
export function drawApp(g: CanvasRenderingContext2D, spec: AppSpec, p?: number, r?: { x: number; y: number; w: number; h: number } | null): void;
/** A glowing 3D screen `w` by `h` studs showing an app spec; `show(spec, p)` redraws when the spec or p changes. */
export function appScreen(w: number, h: number, spec?: AppSpec | null, o?: { px?: number; emissive?: boolean }): Panel & { show(spec: AppSpec, p?: number): void };
/** A window frame by system (title bar, buttons); returns the client area. */
export function windowFrame(g: CanvasRenderingContext2D, os: "windows" | "mac" | "linux", x: number, y: number, w: number, h: number, u: number, o?: { title?: string; dark?: boolean; bar?: boolean; icon?: string | null }): { x: number; y: number; w: number; h: number; rad: number };
/** Device sizes in studs: the screen, the body, how a phone wraps a plain app spec. */
export const DEVICES: Record<"iphone" | "android" | "tablet" | "laptop" | "monitor" | "tv", { screen: [number, number]; body: [number, number, number]; radius: number; wrap: string | null; handheld?: boolean; base?: [number, number, number]; stand?: boolean }>;
/** A device that shows an app spec, facing +Z (a laptop or monitor standing on y = 0); a phone wraps a plain app in its system bars. */
export function appDevice(kind: "iphone" | "android" | "tablet" | "laptop" | "monitor" | "tv", spec?: AppSpec | null, o?: { px?: number; color?: string; open?: number; detailed?: boolean }): THREE.Group & { screen: Panel & { show(spec: AppSpec, p?: number): void }; show(spec: AppSpec, p?: number): void };
/** Hold a device up at a rig's hand (frame-pure: after posing), turned to the camera or to the holder. */
export function holdDevice(device: THREE.Object3D, rig: { object: THREE.Object3D; jointPosition(name: string, target?: THREE.Vector3): THREE.Vector3 } | THREE.Object3D, o?: { hand?: string; toward?: "camera" | "self"; up?: number; out?: number; side?: number; tilt?: number }): THREE.Object3D;
/** A laptop / tablet in use: keyboard under both hands, screen turned to the rig (its yaw = the rig's + 180 degrees). */
export function useDevice(device: THREE.Object3D, rig: { object: THREE.Object3D; jointPosition(name: string, target?: THREE.Vector3): THREE.Vector3 } | THREE.Object3D, o?: { scale?: number; drop?: number; out?: number; hands?: [string, string] }): THREE.Object3D;
/** An app on a model's own display (screenSurface + fitToScreen); add the model to the scene first. Null when it has no screen. */
export function appScreenOn(model: THREE.Object3D, spec: AppSpec, facing: THREE.Vector3, o?: { inset?: number; px?: number }): (Panel & { show(spec: AppSpec, p?: number): void }) | null;

/** A key, fill and coloured rim light on the faces a shot is about, following the camera (frame-pure, no shadows). */
export const SUBJECT_LIGHT: { day: { key: number; rim: number; fill: number }; night: { key: number; rim: number; fill: number } };
export function subjectLights(scene: THREE.Object3D, o?: { keyColour?: THREE.ColorRepresentation; rimColour?: THREE.ColorRepresentation }): {
  key: THREE.SpotLight; rim: THREE.SpotLight; fill: THREE.SpotLight;
  update(camera: THREE.Camera, heads: THREE.Vector3[], o?: { night?: boolean; strength?: number; rim?: THREE.ColorRepresentation; key?: THREE.ColorRepresentation; side?: number }): void;
  dispose(): void;
};

/** Turn a posed rig's head (and some of its chest) towards a world point; call after poseAt. */
export function lookAt(rig: any, target: THREE.Vector3, o?: { weight?: number; maxYaw?: number; maxPitch?: number; body?: number; give?: number }): { yaw: number; pitch: number } | null;
/** BlockRig extra. Layer a nod and smoothly weighted phrase sway after poseAt. Use the same clock for t and the words. */
export function talkBeats(rig: any, words: { start: number; end?: number }[], t: number, o?: { amount?: number; seed?: number }): number;
/** BlockRig extra. Pose once per frame before applying timed attention, breath and a response. */
export function actingBeat(rig: import("../index.js").Rig, t: number, o?: {
  clock?: number; seed?: number; breath?: number; cue?: number; reaction?: number; stance?:number; arms?:boolean;
  target?: THREE.Vector3; attention?: number; expression?: string;
}): void;
/** BlockRig extra. Capture a mounted object's rest transform and return a frame-pure update. */
export function followThrough(item: THREE.Object3D, o?: { pivot?: THREE.Vector3; seed?: number; amount?: number }):
  (seconds: number, motion?: { cycles?: number; wind?: number; cue?: number; weight?: number }) => void;
/** BlockRig extra. Set a grip point after posing. Returns residual error in studs. */
export function reachHand(rig: import("../index.js").Rig, side: "Left" | "Right", target: THREE.Vector3,
  o?: { pole?: THREE.Vector3; contact?: THREE.Vector3 } &
    ({ followForearm: true; orientation?: never } | { followForearm?: false; orientation?: THREE.Quaternion })): number;
/** BlockRig extra. One timed sequence per hand, sampled in seconds. */
export function createKeyTrack(presses: { at: number; key: number }[], keyPosition: (key: number) => THREE.Vector3,
  o?: { travel?: number; lift?: number; finger?: THREE.Bone[]; curl?: number }):
  (t: number) => { key: number; depth: number; target: THREE.Vector3 };
