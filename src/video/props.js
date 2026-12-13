// Props and pictures from the Roblox Creator Store, ready to place: a model (a laptop, a trophy, a chair: a "map" item
// from blockrig/roblox) fitted to a size, and a decal hung as a poster.
//
//   const laptop = robloxProp(rb.maps.propLaptop, { width: 1.6 });     // its base on y = 0, centred
//   const poster = decalPoster(rb.decals.poster1, 2.4);                // 2.4 studs wide, facing +Z
//   fitToScreen(chat, screenSurface(laptop, towardViewer));             // story content on its own screen
import * as THREE from "three";
import { buildRobloxMap } from "./robloxMap.js";

/**
 * BlockRig extra. Build one metres-to-studs converter from a standing adult for an entire set.
 * Use the unposed neck and bare head so hats, emotes and child actors do not resize the scenery.
 * This is an art direction scale. Roblox's physical units stay unchanged.
 * https://create.roblox.com/docs/physics/units
 * https://create.roblox.com/docs/reference/engine/classes/Humanoid#AutomaticScalingEnabled
 * @param {number | import("../index.js").Rig} adult Bare height in studs or a reference rig.
 * @param {number} [metres] Real height represented by this adult.
 */
export function humanScale(adult, metres = 1.75) {
  const height = typeof adult === "number" ? adult :
    (adult.body.neck.pos[1] - adult.body.floor + adult.headBounds().max.y * adult.body.headScale) * adult.object.scale.y;
  if (![height, metres].every(x => Number.isFinite(x) && x > 0)) throw new RangeError("Expected positive adult height and metres");
  const studs = height / metres;
  return length => length * studs;
}

/**
 * A Creator Store model as a prop: its base on y = 0, centred on x / z, scaled to a `height`, `width` (x), `depth` (z)
 * or `longest` side. The fit scale sits on an inner group, so the prop itself can still be scaled per shot.
 * @param {{ data: any, meshes?: object, images?: object, unions?: object }} item a loaded map item (loadRobloxCast(...).maps[name])
 * @param {{ height?: number, width?: number, depth?: number, longest?: number }} [size]
 * @param {object} [o] buildRobloxMap options (pbr, ...)
 */
export function robloxProp(item, size = {}, o = {}) {
  const inner = buildRobloxMap(item.data, { ...item, pbr: o.pbr }, { warn: false, ...o }).group;
  inner.traverse((m) => { if (m.isMesh) { m.castShadow = o.shadows ?? true; m.receiveShadow = true; } });
  const box = new THREE.Box3().setFromObject(inner), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size.height ? size.height / sz.y : size.width ? size.width / sz.x : size.depth ? size.depth / sz.z : size.longest ? size.longest / Math.max(sz.x, sz.y, sz.z) : 1;
  inner.position.set(-c.x, -box.min.y, -c.z);
  const fitted = new THREE.Group(); fitted.add(inner); fitted.scale.setScalar(k);
  const prop = new THREE.Group(); prop.add(fitted); prop.name = "roblox-prop"; prop.userData.size = sz.clone().multiplyScalar(k);
  return prop;
}

/**
 * A Creator Store decal hung as a poster: the image `width` studs wide (its height from the image) on a thin dark
 * board, facing +Z. Rotate and place it on a wall.
 * @param {CanvasImageSource & { width: number, height: number }} img loadRobloxCast(...).decals[name]
 */
export function decalPoster(img, width = 2, { board = "#111111", border = 0.06 } = {}) {
  const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
  const h = width * ((img.naturalHeight || img.height) / (img.naturalWidth || img.width || 1));
  const g = new THREE.Group(); g.name = "decal-poster";
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); face.position.z = 0.03; g.add(face);
  if (board) g.add(new THREE.Mesh(new THREE.BoxGeometry(width + border * 2, h + border * 2, 0.05), new THREE.MeshStandardMaterial({ color: board, roughness: 0.6 })));
  g.userData.size = new THREE.Vector2(width, h);
  return g;
}
