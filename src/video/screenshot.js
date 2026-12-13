// A camera on a screen (a laptop, a phone, a monitor, a billboard): the whole screen in the frame, every time. Hand-aimed
// screen shots ("lap + (0.4, 0.4, 0)") missed the screen by a few centimetres once a laptop moved or opened a little
// wider, cutting its text off at the frame's edge (found 2026-12-04, examples/sekai: two laptop shots). This measures
// the screen's own corners in the world and solves the distance and aim so they sit inside the safe part of the frame
// (left of the app's buttons, above the captions). BlockRig extra.
//
//   at the laptop, from a little left of straight on and above, the screen filling 80% of the frame's width:
//   const cam = screenShot(world.myLaptop, { yaw: -0.35, pitch: 0.25, fill: 0.8, p, push: 0.15 });
import * as THREE from "three";
import { ZONES } from "./zones.js";
import { easeInOut } from "./motion.js";
import { shotChoice } from "./choice.js";

const UP = new THREE.Vector3(0, 1, 0);

/** The screen surface of a device / panel / mesh: its 4 world corners, centre and outward normal. */
export function screenRect(obj) {
  const m = obj?.screen ?? obj; m.updateWorldMatrix(true, false);
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox, z = (b.min.z + b.max.z) / 2;
  const corners = [[b.min.x, b.min.y], [b.max.x, b.min.y], [b.max.x, b.max.y], [b.min.x, b.max.y]].map(([x, y]) => new THREE.Vector3(x, y, z).applyMatrix4(m.matrixWorld));
  const centre = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(0.25);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld).normalize();
  return { corners, centre, normal, width: corners[0].distanceTo(corners[1]), height: corners[1].distanceTo(corners[2]) };
}

/** Where a world point lands in a camera (fractions of the frame from the left / top; z: depth). */
function land(q, pos, target, fov, aspect) {
  const f = target.clone().sub(pos).normalize(), r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const d = q.clone().sub(pos), z = d.dot(f), tv = Math.tan((fov * Math.PI) / 360);
  return { x: (d.dot(r) / (z * tv * aspect) + 1) / 2, y: (1 - d.dot(u) / (z * tv)) / 2, z };
}

/**
 * A Cam on a screen: from `yaw` (radians, + = to the screen's right) and `pitch` (+ = above) off its normal, at the
 * distance where the screen fills `fill` of the safe frame (both ways), with the screen's middle at `at` (fractions of
 * the frame, default the middle of the safe area above the captions). `push` (0..1) moves in over p (eased).
 * @param {THREE.Object3D} device an appDevice, an appScreen panel or any mesh whose geometry is the screen (facing +Z)
 * `avoid`: things that may stand in the way (the people): the angle turns (least first) until the screen is seen.
 * @param {{ yaw?: number, pitch?: number, fill?: number, fov?: number, aspect?: number, at?: [number, number],
 *   safe?: { x: [number, number], y: [number, number] }, p?: number, push?: number, avoid?: THREE.Object3D[] }} [o]
 */
export function screenShot(device, o = {}) {
  const { yaw = 0, pitch = 0.15, avoid = [] } = o;
  // whatever stands between the camera and the screen (the person sitting at the laptop): the least turn of the angle
  // (higher first, then to either side) that sees every corner (found 2026-12-04: a laptop shot from straight behind
  // its user showed his back)
  if (avoid.length) {
    const tries = [[0, 0]]; for (let k = 1; k <= 8; k++) { const a = k * 0.12; tries.push([0, a], [a, 0], [-a, 0], [a, a * 0.6], [-a, a * 0.6]); }
    // one angle for the whole shot inside guardShot (blockrig/video choice.js): chosen per frame, a typing hand that
    // crossed the line flipped the camera between two angles and the zoom flickered (found 2026-12-04)
    const angleOf = ([dy, dp]) => ({ ...o, yaw: yaw + dy, pitch: Math.min(1.2, pitch + dp) });
    const k = shotChoice(`screenShot:${device.uuid}:${yaw}:${pitch}`, tries.length, (i) => clear(solve(device, angleOf(tries[i])), avoid));
    if (k >= 0) { const a = angleOf(tries[k]); return { ...solve(device, a), angle: [a.yaw, a.pitch] }; }
  }
  return solve(device, o);
}
const _ray = new THREE.Raycaster();
/** Nothing in `avoid` between the camera and the screen's corners and middle. */
function clear(c, avoid) {
  for (const q of [...c.screen.corners.map((x) => x.clone().lerp(c.screen.centre, 0.08)), c.screen.centre]) {
    const d = q.clone().sub(c.pos), far = d.length() - 0.05; _ray.set(c.pos, d.normalize()); _ray.far = far; _ray.near = 0;
    if (_ray.intersectObjects(avoid.filter((x) => x.visible !== false), true).some((h) => h.object.visible && h.object.isMesh && !h.object.isSprite)) return false;
  }
  return true;
}
function solve(device, o) {
  const { yaw = 0, pitch = 0.15, fill = 0.82, fov = 38, aspect = 9 / 16, p = 0, push = 0 } = o;
  const safe = o.safe ?? { x: [0.04, ZONES.buttons.x[0] - 0.02], y: [ZONES.top + 0.03, ZONES.captions[0] - 0.03] };
  const at = o.at ?? [(safe.x[0] + safe.x[1]) / 2, (safe.y[0] + safe.y[1]) / 2];
  const s = screenRect(device);
  const dir = s.normal.clone().applyAxisAngle(UP, yaw); dir.applyAxisAngle(new THREE.Vector3().crossVectors(dir, UP).normalize(), -pitch).normalize();
  // aim offset so the screen's middle lands at `at`: tilt the view by the angle between the frame's middle and `at`
  const tv = Math.tan((fov * Math.PI) / 360), th = tv * aspect;
  const aimAt = (dist) => {
    const pos = s.centre.clone().addScaledVector(dir, dist), f = s.centre.clone().sub(pos).normalize();
    const r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
    // a point at the screen's depth that is `at` off the frame's middle: look there's opposite
    const dx = (at[0] * 2 - 1) * th * dist, dy = (1 - at[1] * 2) * tv * dist;
    return { pos, target: s.centre.clone().addScaledVector(r, -dx).addScaledVector(u, -dy) };
  };
  // the distance where every corner sits inside `fill` of the safe area (bisection: closer = bigger)
  const fits = (dist) => { const { pos, target } = aimAt(dist); const sx = (safe.x[1] - safe.x[0]) * (1 - fill) / 2, sy = (safe.y[1] - safe.y[0]) * (1 - fill) / 2;
    return s.corners.every((c) => { const q = land(c, pos, target, fov, aspect); return q.z > 0.05 && q.x >= safe.x[0] + sx && q.x <= safe.x[1] - sx && q.y >= safe.y[0] + sy && q.y <= safe.y[1] - sy; }); };
  let lo = 0.05, hi = Math.max(s.width, s.height) * 40;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
  // a push in ends `push` of the way closer (the screen grows past the safe area: the text fills the frame)
  const dist = hi * (1 - push * easeInOut(Math.min(1, Math.max(0, p))));
  const { pos, target } = aimAt(dist);
  return { pos, target, fov, shake: 0, screen: s };
}
