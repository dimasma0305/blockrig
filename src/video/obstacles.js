// The solid things around a spot, as oriented boxes: what can hide a face from the camera (shoot.js) and what a walk
// must go around (walk.js). An object counts when it is visible (with its parents); things smaller than `minSize` never
// count. Plan shots up front (planShots): solved lazily, a shot saw moving things (birds, cars, a crowd) wherever the
// render tab that reached it first had left them, and the end walk flickered between the angles different tabs picked.
// A Roblox map counts by its part boxes (userData.colliders from buildRobloxMap), not by its merged meshes.
import * as THREE from "three";

const _m = new THREE.Matrix4(), _v = new THREE.Vector3();

/**
 * Oriented boxes for the solid things under `roots` within `radius` of `center`: `{ matrix, inverse, half, center,
 * box, owner }` (matrix: box frame to world; half: half sizes; box: its world AABB; owner: the object it came from).
 * Skips objects marked userData.noCollide / noOcclude, sprites, points, lines and see-through materials.
 * @param {THREE.Object3D[]} roots
 * @param {{ center?: THREE.Vector3, radius?: number, skip?: (o: THREE.Object3D) => boolean, minSize?: number, instances?: boolean }} [o]
 */
export function solidBoxes(roots, { center = null, radius = Infinity, skip = null, minSize = 0.6, instances = false } = {}) {
  const out = [];
  const add = (matrix, half, owner, name) => {
    // tiny things (a bird, a confetti piece, a pebble) never count: they move from frame to frame and must not decide a shot
    { const sx = new THREE.Vector3().setFromMatrixColumn(matrix, 0).length(), sy = new THREE.Vector3().setFromMatrixColumn(matrix, 1).length(), sz = new THREE.Vector3().setFromMatrixColumn(matrix, 2).length();
      if (2 * Math.max(half.x * sx, half.y * sy, half.z * sz) < minSize) return; }
    const inverse = matrix.clone().invert(), c = new THREE.Vector3().setFromMatrixPosition(matrix);
    const box = new THREE.Box3();
    for (let i = 0; i < 8; i++) box.expandByPoint(_v.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z).applyMatrix4(matrix));
    if (center && box.distanceToPoint(center) > radius) return;
    out.push({ matrix, inverse, half, center: c, box, owner, ...(name && {name}) });
  };
  for (const root of roots ?? []) {
    if (!root) continue;
    root.updateMatrixWorld(true);
    const walk = (o) => {
      if (!o.visible || o.userData?.noCollide || o.userData?.noOcclude || (skip && skip(o))) return;
      const cols = o.userData?.colliders;
      if (Array.isArray(cols) && cols.length) { // a Roblox map: its part boxes, and nothing below it
        for (const c of cols) add(o.matrixWorld.clone().multiply(c.matrix), new THREE.Vector3(...c.size).multiplyScalar(0.5), o, c.name);
        return;
      }
      if (o.isMesh && !o.isSprite && !o.isPoints && !o.isLine && o.geometry) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!(m && (m.visible === false || (m.transparent && m.opacity < 0.5) || m.colorWrite === false))) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const bb = o.geometry.boundingBox, half = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5), c = bb.getCenter(new THREE.Vector3());
          if (half.lengthSq() > 1e-8) {
            const offset = _m.makeTranslation(c.x, c.y, c.z);
            if (instances && o.isInstancedMesh) {
              const local = new THREE.Matrix4();
              for (let i=0; i<o.count; i++) {
                o.getMatrixAt(i,local);
                add(o.matrixWorld.clone().multiply(local).multiply(offset), half, o);
              }
            } else add(o.matrixWorld.clone().multiply(offset), half, o);
          }
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(root);
  }
  return out;
}

const _o = new THREE.Vector3(), _e = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Ray(), _bx = new THREE.Box3(), _hit = new THREE.Vector3();
/** The first box the segment from `a` to `b` passes through (not owned by anything in `ignore`), or null. */
export function segmentHits(boxes, a, b, ignore = null, near = 0.05, far = 0) {
  const len = a.distanceTo(b) - far; if (len <= near) return null;
  for (const x of boxes) {
    if (ignore && ownedBy(x.owner, ignore)) continue;
    // the segment in the box's own frame (its matrix may scale: the hit is measured back in world space)
    _o.copy(a).applyMatrix4(x.inverse); _d.copy(b).applyMatrix4(x.inverse).sub(_o);
    const L = _d.length(); if (L < 1e-9) continue; _d.multiplyScalar(1 / L);
    _r.set(_o, _d); _bx.min.copy(x.half).negate(); _bx.max.copy(x.half);
    // a box that contains the end point (a seated person's head inside her tall chair's box) can't stand in front of it
    if (_bx.containsPoint(_e.copy(b).applyMatrix4(x.inverse))) continue;
    if (!_r.intersectBox(_bx, _hit)) continue;
    const t = _hit.applyMatrix4(x.matrix).distanceTo(a);
    if (t >= near && t <= len && reallyHit(x.owner, a, b, near, len)) return x;
  }
  return null;
}
function ownedBy(o, set) { for (let p = o; p; p = p.parent) if (set.has(p)) return true; return false; }

// A box is a mesh's bounding box: a parasol's canopy, a tree's cone or an arch fills only part of it (found
// 2026-12-03: a café parasol "hid" two faces it was nowhere near). A box on the line is confirmed against the real
// triangles (both faces) before it counts. Instanced and skinned meshes and Roblox part boxes are taken as boxes.
const _ray = new THREE.Raycaster(), _rd = new THREE.Vector3();
/** Does the segment from `a` to `b` (from `near` to `far` studs along it) cross `owner`'s triangles? */
export function reallyHit(owner, a, b, near = 0, far = a.distanceTo(b)) {
  if (!owner?.isMesh || owner.isInstancedMesh || owner.isSkinnedMesh || owner.userData?.colliders) return true;
  const mats = Array.isArray(owner.material) ? owner.material : [owner.material], sides = mats.map((m) => m?.side);
  for (const m of mats) if (m) m.side = THREE.DoubleSide;
  try { _ray.near = near; _ray.far = far; _ray.set(a, _rd.copy(b).sub(a).normalize()); return _ray.intersectObject(owner, false).length > 0; }
  finally { mats.forEach((m, i) => { if (m) m.side = sides[i]; }); }
}
