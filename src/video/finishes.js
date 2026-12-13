import * as THREE from "three";
import { clamp01, rng } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/Lighting#ExposureCompensation
/** Lighting.ExposureCompensation in stops. Multiply linear scene light before tone mapping. */
export function exposureMultiplier(compensation = 0) {
  return 2 ** Math.max(-5, Math.min(5, compensation));
}

// https://create.roblox.com/docs/reference/engine/classes/SurfaceAppearance
/** BlockRig extra. Tile bevels in tangent-space NormalMap and matte grout in RoughnessMap.
 * One square UV repeat holds tiles x tiles pavers. The caller owns both generated textures. */
export function tileRelief({ tiles = 8, repeat = 1, seed = 1 } = {}) {
  if (!Number.isInteger(tiles) || tiles < 1 || tiles > 32) throw new RangeError("Expected 1 to 32 tiles per side");
  const size = tiles * 64, rand = rng(seed);
  const normal = new Uint8Array(size * size * 4), rough = new Uint8Array(normal.length);
  const tone = Array.from({ length: tiles * tiles }, () => 175 + rand() * 37);
  const edge = i => Math.min(i % 64, 63 - i % 64);
  const slope = i => (i % 64 < 32 ? -1 : 1) * Math.max(0, 3 - edge(i)) * .21;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = 4 * (y * size + x), grain = rand() - .5;
    const dx = slope(x) + grain * .045, dy = slope(y) + (rand() - .5) * .045;
    const s = 127.5 / Math.sqrt(1 + dx * dx + dy * dy);
    normal[k] = Math.round(127.5 + s * dx);
    normal[k + 1] = Math.round(127.5 + s * dy);
    normal[k + 2] = Math.round(127.5 + s);
    normal[k + 3] = rough[k + 3] = 255;
    const base = tone[(y >> 6) * tiles + (x >> 6)];
    rough[k + 1] = Math.min(edge(x), edge(y)) === 0 ? 255 : base + grain * 32;
  }
  function map(data) {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  return { normalMap: map(normal), roughnessMap: map(rough) };
}

/** BlockRig extra. Capture a dry surface once and apply absolute wetness (0..1) on each frame.
 * Roughness is the wet target, darken is the absorbed fraction and reflection scales the dry environment. */
export function wetSurface(material, { roughness = .16, darken = .24, reflection = 2.5 } = {}) {
  const dry = material.color.clone(), rough = material.roughness, env = material.envMapIntensity;
  return wetness => {
    const t = clamp01(wetness);
    material.color.copy(dry).multiplyScalar(1 - darken * t);
    material.roughness = rough + (Math.min(roughness, rough) - rough) * t;
    material.envMapIntensity = env * (1 + (reflection - 1) * t);
  };
}

// https://create.roblox.com/docs/reference/engine/classes/SurfaceAppearance
// https://create.roblox.com/docs/reference/engine/classes/Shirt#ShirtTemplate
/** BlockRig extra. Give selected R15 cloth parts a weave while preserving the shirt and pants
 * colour atlas. Apply after dressing and before creating shadows. Caller owns the maps.
 * Defaults assume long sleeves and trousers. Select specific parts for exposed arms or legs. */
export function fabricFinish(rig, { normalMap, roughnessMap }, { strength = .5, parts = [
  "UpperTorso", "LowerTorso", "LeftUpperArm", "RightUpperArm", "LeftLowerArm", "RightLowerArm",
  "LeftUpperLeg", "RightUpperLeg", "LeftLowerLeg", "RightLowerLeg",
] } = {}) {
  const copies = new Map(), bindings = [];
  // Hands can share their sleeve's material. Keep a single separate copy per cloth atlas.
  function woven(source) {
    if (!source?.isMeshStandardMaterial) return source;
    if (copies.has(source)) return copies.get(source);
    const mat = source.clone();
    mat.onBeforeCompile = source.onBeforeCompile;
    mat.customProgramCacheKey = source.customProgramCacheKey;
    if (normalMap) { mat.normalMap = normalMap; mat.normalScale.set(strength, strength); }
    if (roughnessMap) mat.roughnessMap = roughnessMap;
    copies.set(source, mat);
    return mat;
  }
  for (const name of new Set(parts)) {
    const part = rig.parts[name];
    const mesh = part?.userData.clothing ?? part;
    if (!mesh) continue;
    const original = mesh.material;
    const cloth = Array.isArray(original) ? original.map(woven) : woven(original);
    mesh.material = cloth;
    bindings.push({ mesh, original, cloth });
  }
  return { dispose() {
    for (const { mesh, original, cloth } of bindings) if (mesh.material === cloth) mesh.material = original;
    for (const mat of copies.values()) mat.dispose();
    copies.clear(); bindings.length = 0;
  } };
}
