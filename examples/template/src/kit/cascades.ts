// The renderer supplies Three's optional cascaded shadow implementation.
import type * as THREE from "three";
import { CSM } from "three/examples/jsm/csm/CSM.js";
import { createCascades as build, type CascadeOptions } from "blockrig/video";

export function createCascades(scene: THREE.Scene, camera: THREE.PerspectiveCamera, o?: CascadeOptions) {
  return build(CSM, scene, camera, o);
}
export type Cascades = ReturnType<typeof createCascades>;
