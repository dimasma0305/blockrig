// Where a device's display is: the screen surface of a laptop, monitor, TV or phone model, so story content (a chat,
// a scoreboard) can be laid flush on it instead of floating in front.
//
//   const s = screenSurface(laptopModel, towardViewer);   // the largest flat face turned towards the viewer
//   fitToScreen(chatPlane, s, { inset: 0.9 });            // sits on it, centred, as large as fits, upright
import * as THREE from "three";

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();

/**
 * The screen of a device model: the largest flat surface (triangles of one plane, any meshes under `object`) whose
 * normal points towards `facing` (world space, e.g. from the device to the viewer). On a laptop that is the inside of
 * the lid, on a monitor its front. Returns its centre, normal, in-plane axes (u horizontal, v up the screen) and size,
 * in world space, or null.
 * @param {THREE.Object3D} object
 * @param {THREE.Vector3} facing
 * @param {{ minDot?: number }} [o] how squarely a face must turn to `facing` (0..1)
 */
export function screenSurface(object, facing, { minDot = 0.35 } = {}) {
  object.updateWorldMatrix(true, true);
  const f = facing.clone().normalize(), planes = new Map();
  object.traverse((m) => {
    if (!m.isMesh || !m.visible || !m.geometry?.attributes?.position) return;
    const pos = m.geometry.attributes.position, idx = m.geometry.index, tris = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < tris; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      _a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld); _b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld); _c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      _n.subVectors(_b, _a).cross(_c.clone().sub(_a)); const area = _n.length() / 2; if (area < 1e-8) continue; _n.normalize();
      if (_n.dot(f) < minDot) continue;
      // one plane: the same normal (to ~5 degrees) and the same offset along it (to 0.02 studs)
      const key = `${Math.round(_n.x * 12)},${Math.round(_n.y * 12)},${Math.round(_n.z * 12)},${Math.round(_n.dot(_a) / 0.02)}`;
      let p = planes.get(key); if (!p) planes.set(key, (p = { area: 0, n: new THREE.Vector3(), pts: [] }));
      p.area += area; p.n.addScaledVector(_n, area); p.pts.push(_a.clone(), _b.clone(), _c.clone());
    }
  });
  let best = null; for (const p of planes.values()) if (!best || p.area > best.area) best = p;
  if (!best) return null;
  const normal = best.n.normalize(), up = Math.abs(normal.y) > 0.95 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(up, normal).normalize(), v = new THREE.Vector3().crossVectors(normal, u).normalize();
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; const o = best.pts[0];
  for (const q of best.pts) { const d = q.clone().sub(o), x = d.dot(u), y = d.dot(v); u0 = Math.min(u0, x); u1 = Math.max(u1, x); v0 = Math.min(v0, y); v1 = Math.max(v1, y); }
  const center = o.clone().addScaledVector(u, (u0 + u1) / 2).addScaledVector(v, (v0 + v1) / 2);
  return { center, normal, u, v, width: u1 - u0, height: v1 - v0 };
}

/**
 * Lay a flat display (a plane facing +Z in its own frame, `width` x `height` studs before scaling) on a screen surface:
 * centred, upright, a hair in front of it, and scaled evenly to the largest size that fits inside `inset` of it.
 * The plane is placed in world space: give it a parent at the world origin.
 */
export function fitToScreen(plane, surface, { inset = 0.9, lift = 0.01, width, height } = {}) {
  // its own size, unscaled and unrotated (a plane mesh's geometry, or every mesh under it)
  let size = new THREE.Vector3();
  if (plane.geometry) { plane.geometry.computeBoundingBox(); plane.geometry.boundingBox.getSize(size); }
  else { const q = plane.quaternion.clone(), s0 = plane.scale.clone(), p0 = plane.position.clone(); plane.quaternion.identity(); plane.scale.setScalar(1); plane.position.set(0, 0, 0); plane.updateMatrixWorld(true); new THREE.Box3().setFromObject(plane).getSize(size); plane.quaternion.copy(q); plane.scale.copy(s0); plane.position.copy(p0); }
  const w0 = width ?? size.x, h0 = height ?? size.y;
  const k = Math.min((surface.width * inset) / w0, (surface.height * inset) / h0);
  plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(surface.u, surface.v, surface.normal));
  plane.position.copy(surface.center).addScaledVector(surface.normal, lift);
  plane.scale.setScalar(k);
  return plane;
}
