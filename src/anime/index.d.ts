import type { Group, Object3D, Quaternion, Vector3 } from "three";

/** Register before loading VRoid files with primitive-level target names. */
export function animeMorphPlugin(parser:{json:{meshes?:object[]}}):{name:string; beforeRoot():Promise<void>};

export interface AnimePose {
  /** Normalized local XYZ radians or quaternions. */
  bones?: Record<string, [number, number, number] | Quaternion>;
  expressions?: Record<string, number>;
  /** Exact mesh target names, clamped to [0,1] after preset expressions. Missing targets are ignored. */
  morphs?: Record<string, number>;
  grips?: Partial<Record<"left" | "right", number>>;
  /** World wrist position, elbow pole direction and optional world wrist rotation. */
  reaches?: Partial<Record<"left" | "right", {target:Vector3; pole:Vector3; orientation?:Quaternion}>>;
}
export interface AnimeAvatar {
  scene: Object3D;
  meta?: { metaVersion:string };
  humanoid: {
    resetNormalizedPose():void;
    getNormalizedBoneNode(name: string):Object3D | null;
    update():void;
  };
  expressionManager?: {resetValues():void; setValue(name:string, value:number):void; update():void};
  springBoneManager?: {joints: Iterable<{bone:Object3D}>; setInitState():void; reset():void; update(dt:number):void};
}
export interface AnimeActor {
  /** Available glTF morph target names across meshes, in traversal order. */
  readonly morphNames: readonly string[];
  root:Group;
  vrm:AnimeAvatar;
  bone(name:string):Object3D | null;
  pose(sample?:AnimePose):void;
  point(name:string, offset?:Vector3):Vector3;
  bakeSprings(frames:number, fps:number, direct:(seconds:number)=>void):(seconds:number)=>void;
}
export function createAnimeActor(vrm:AnimeAvatar):AnimeActor;
export function loadAnimeAvatar(loader:{loadAsync(url:string):Promise<{userData:Record<string, unknown>}>},url:string):Promise<AnimeActor>;
