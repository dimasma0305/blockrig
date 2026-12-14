import type * as THREE from "three";

/** BlockRig extra. Time in seconds, centre in UV from bottom left. Radius is a fraction of frame height.
 * Lines, fringe, contrast, ring and heat are strengths in [0,1]. */
export type ImpactOpts = {
  time?: number; center?: readonly [number, number]; lines?: number; fringe?: number;
  contrast?: number; ring?: number; radius?: number; heat?: number;
};
/** BlockRig extra. Strength and musical pulse in [0,1]. Perspective cameras also get depth lighting. */
export type FilmOpts = {
  look?: "sunlight" | "storm" | "triumph" | "stage" | "twilight" | "dawn";
  strength?: number; pulse?: number;
};
export type PostOpts = { ao: number; aoRadius: number; bloom: number; bloomThreshold: number; msaa: number; dof?: number; grade?: number; splitTone?: number; vignette?: number; aoQuality?: "Performance" | "Medium" | "Ultra"; aoHalfRes?: boolean; dofScale?: number };
export const POST_DEFAULTS: PostOpts;
export type Post = { composer: any; film(options?: FilmOpts): void; impact(options?: ImpactOpts): void; set(p: Partial<Omit<PostOpts, "aoQuality" | "aoHalfRes" | "dofScale">>): void; focus(target: THREE.Vector3, camera?: THREE.Camera, subjects?: THREE.Vector3[], pull?: { from: THREE.Vector3; progress: number; range?: number }): void; render(seconds?: number): void; dispose(): void };
export function createPost(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number, o?: Partial<PostOpts>): Post;
/** Inside the ThreeCanvas tree, once: renders the scene through the effects. */
export function usePost(o?: Partial<PostOpts>, enabled?: boolean): Post | null;
