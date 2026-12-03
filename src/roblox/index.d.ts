import type * as THREE from "three";
import type { ParsedMesh, Rig, Clip } from "../index.js";

export interface RobloxBodyPart { mesh: ParsedMesh; size: number[]; attachments: Record<string, number[]>; map?: THREE.Texture }
/** A body: a catalog bundle, or Roblox's default avatar (`default`, with its classic head and R15 compositing meshes). */
export interface RobloxBody {
  parts: Record<string, RobloxBodyPart>; default?: boolean;
  head?: { mesh: ParsedMesh; size: number[]; attachments: Record<string, number[]>; face: any | null };
  composite?: Record<string, ParsedMesh>;
}
export interface RobloxAccessory { mesh: ParsedMesh; map: THREE.Texture | null; attachment: { name: string; cframe: any }; plate?: string | null; scale?: number[]; offset?: number[] }
export interface RobloxHead { mesh: ParsedMesh; map: THREE.Texture | null; size: number[]; attachments: Record<string, number[]>; mood: Clip | null }
export interface RobloxMapItem { data: any; meshes: Record<string, ParsedMesh>; images: Record<string, any>; unions: Record<string, any> }
export interface RobloxCast {
  heads: Record<string, RobloxHead>; hair: Record<string, RobloxAccessory>; faces: Record<string, RobloxAccessory>;
  clothing: Record<string, any>; maps: Record<string, RobloxMapItem>; decals: Record<string, any>;
  animations: Record<string, Clip>; bodies: Record<string, RobloxBody>;
}
/** Load a fetchRoblox cast.json: bytes / image read a file by its path (relative to the assets folder). */
export function loadRobloxCast(io: { bytes(path: string): Promise<Uint8Array>; image(path: string): Promise<any>; cast?: object | string; decodeUnion?: (bytes: Uint8Array) => any }): Promise<RobloxCast>;
/** The skin tone a face accessory's painted plate was made for ("#rrggbb"), or null. Needs a browser canvas. */
export function facePlate(img: CanvasImageSource & { width: number; height: number }): string | null;
/** The face texture with its bare plate (texels within `tolerance` of `plate`) made transparent, so the head under the shell shows and hair covers it. Needs a browser canvas; else returns `img`. */
export function clearPlate(img: any, plate: string | null | undefined, tolerance?: number): any;

/** Roblox's default avatar in a loaded cast, or null. */
export function defaultAvatar(rb: RobloxCast | null | undefined): RobloxBody | null;
/** A strict rig of Roblox meshes only: the default avatar (or a body bundle), a dynamic head or the classic head, Roblox clothing compositing. */
export function avatarRig(o: { avatar?: RobloxBody | null; body?: RobloxBody; head?: { mesh: ParsedMesh; size: number[]; attachments: Record<string, number[]>; map?: any }; skin?: string; bodyColors?: Record<string, any>; clothing?: { shirt?: any; pants?: any; tshirt?: any }; strict?: boolean; [k: string]: any }): Rig;

export interface RobloxAnimationEntry { key: string; id: number; mask?: "upper" | "arms"; weight?: number; loop?: boolean; about?: string }
/** Roblox animations for clip names (idle, walk, sit, cheer, emotions...), with manifest keys and asset ids. `entries()` gives manifest entries. */
export const ROBLOX_ANIMATIONS: Record<string, RobloxAnimationEntry> & { entries(table?: Record<string, RobloxAnimationEntry>): Record<string, { assetId: number; kind: "animation"; loop?: false; about?: string }> };
/** The Roblox animation standing in for your clip (masked, your clip's name and priority), or null. */
export function robloxAnimationFor(clip: { name?: string; priority?: string } | null | undefined, anims: Record<string, Clip> | null | undefined, table?: Record<string, RobloxAnimationEntry>): Clip | null;
/** A poseAt layer with its clip swapped for the Roblox animation, or as it is. */
export function robloxLayer<L extends { clip: any; weight?: number }>(layer: L, anims: Record<string, Clip> | null | undefined, table?: Record<string, RobloxAnimationEntry>): L;
