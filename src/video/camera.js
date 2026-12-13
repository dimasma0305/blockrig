// Camera recipes for story shorts. Each returns a Cam (position, look-at, lens, shake) for progress p (0..1)
// through the shot. Aim a little BELOW a head when a name tag floats above it, or the caption covers the face.
// BlockRig extra (Roblox's Camera is game-driven; these are film framings).
import * as THREE from "three";
import { easeInOut, rng } from "./motion.js";

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a.clone().lerp(b, t);

/** Move from one framing [pos, target] to another (dolly, crane, push-in, pull-back), eased. */
export const move = (from, to, p, fov = 50, shake = 0) => {
  const e = easeInOut(p); return { pos: mix(from[0], to[0], e), target: mix(from[1], to[1], e), fov, shake };
};
/** Push in on a subject: from `far` to `near` studs along `dir` (from the subject towards the camera). */
export const pushIn = (subject, dir, far, near, p, fov = 45, lift = 0.6) => {
  const d = dir.clone().normalize(), e = easeInOut(p), dist = far + (near - far) * e;
  return { pos: subject.clone().addScaledVector(d, dist).add(V(0, lift, 0)), target: subject.clone(), fov, shake: 0 };
};
/** Orbit a point from angle a0 to a1 (radians, 0 = +Z) at a radius and height. */
export const orbit = (center, radius, a0, a1, height, p, fov = 50) => {
  const a = a0 + (a1 - a0) * easeInOut(p);
  return { pos: V(center.x + Math.sin(a) * radius, center.y + height, center.z + Math.cos(a) * radius), target: center.clone(), fov, shake: 0 };
};
/** Follow a moving subject from a fixed offset (chase cam), looking slightly ahead. */
export const follow = (subject, offset, ahead = V(0, 1.5, 0), fov = 52) => ({ pos: subject.clone().add(offset), target: subject.clone().add(ahead), fov, shake: 0 });
/** Low hero angle: the camera near the ground looking up at a subject. */
export const lowAngle = (subject, dir, dist = 7, fov = 55) => ({ pos: subject.clone().addScaledVector(dir.clone().normalize(), dist).setY(0.8), target: subject.clone().add(V(0, 1.5, 0)), fov, shake: 0 });
/** Top-down (god view) over a point, for crowds and establishing shots. */
export const topDown = (center, height = 26, tilt = 6, fov = 50) => ({ pos: center.clone().add(V(0, height, tilt)), target: center.clone(), fov, shake: 0 });

// ---- framings from viral Roblox story shorts (docs/reference-shorts.md) ----
/**
 * Over the shoulder: the camera behind and to one side of `listener` (head positions), looking at `speaker`. The
 * listener's head and shoulder fill a corner of the foreground. `side` 1 = over the right shoulder, -1 = left;
 * `back` studs behind the listener, `out` studs to the side, `up` above their head line. Pushes in a little over the shot.
 */
export const overShoulder = (speaker, listener, p = 0, { side = 1, back = 2.2, out = 1.1, up = 0.25, fov = 40, push = 0.4 } = {}) => {
  const f = speaker.clone().sub(listener).setY(0).normalize(), r = V(-f.z, 0, f.x).multiplyScalar(side);
  const pos = listener.clone().addScaledVector(f, -back + push * easeInOut(p)).addScaledVector(r, out).add(V(0, up, 0));
  return { pos, target: speaker.clone().add(V(0, -0.25, 0)), fov, shake: 0 };
};
/** Tracking shot: alongside (`side` 1 right, -1 left) a walker moving along `heading`, at `dist` studs, a little ahead. */
export const tracking = (subject, heading, { side = 1, dist = 6, height = 1.2, lead = 1.2, fov = 48 } = {}) => {
  const h = heading.clone().setY(0).normalize(), r = V(-h.z, 0, h.x).multiplyScalar(side);
  return { pos: subject.clone().addScaledVector(r, dist).addScaledVector(h, lead).add(V(0, height, 0)), target: subject.clone().addScaledVector(h, lead * 0.5).add(V(0, 1.2, 0)), fov, shake: 0 };
};
/**
 * Never a dead frame: a slow handheld drift on any Cam, the same on every render (`seed`). `t` in seconds; the
 * camera sways up to `amount` studs and rolls up to `roll` radians, a few seconds per sway, like a hand-held phone.
 */
export const drift = (c, t, { amount = 0.12, roll = 0.012, seed = 0 } = {}) => {
  const w = (f, ph) => Math.sin(t * f + ph + seed * 1.7) * 0.6 + Math.sin(t * f * 2.3 + ph * 1.9 + seed) * 0.4;
  const pos = c.pos.clone().add(V(w(0.9, 0.3), w(0.7, 1.1) * 0.6, w(0.8, 2.2)).multiplyScalar(amount));
  return { ...c, pos, roll: (c.roll ?? 0) + w(0.5, 0.7) * roll };
};
/** Dutch angle: the same Cam rolled (radians; ~0.15 uneasy, ~0.3 something is very wrong). */
export const dutch = (c, angle = 0.15) => ({ ...c, roll: (c.roll ?? 0) + angle });

/**
 * BlockRig extra. Choose DepthOfFieldEffect.FocusDistance in studs from the nearest and farthest
 * featured points. With no subjects, focus on the camera's aim point (e.g. a screen insert).
 * https://create.roblox.com/docs/reference/engine/classes/DepthOfFieldEffect
 * The post renderer has a smooth blur ramp instead of Roblox's hard InFocusRadius. Keep both
 * extremes within its first sixth (under 8% blur) and leave room for the depth of a head.
 * @param {THREE.Camera} camera
 * @param {THREE.Vector3} target
 * @param {THREE.Vector3[]} [subjects] world positions, typically the featured heads
 */
export function subjectFocus(camera, target, subjects = []) {
  const origin = camera.getWorldPosition(new THREE.Vector3());
  let near = Infinity, far = 0;
  for (const point of subjects.length ? subjects : [target]) {
    const d = origin.distanceTo(point);
    near = Math.min(near, d);
    far = Math.max(far, d);
  }
  const focusDistance = (near + far) / 2;
  return { focusDistance, focusRange: Math.max(2.5, focusDistance * 0.35, (far - near) * 3) };
}

const tmp = new THREE.Vector3();
/**
 * A camera shake offset at time t (s): smooth value noise per axis, three octaves (about 1.5, 4 and 9 Hz, the larger
 * slower), up to `amount` studs. Continuous in t, so a moving shot never jumps between frames.
 */
export function shakeOffset(t, amount, seed = 0, out = new THREE.Vector3()) {
  const smooth = (x) => x * x * (3 - 2 * x);
  const hash = (i, k) => { const r = rng(((i * 7919 + k * 104729 + seed * 1299709) >>> 0) + 1); return r() * 2 - 1; };
  const noise = (x, k) => { const i = Math.floor(x), f = smooth(x - i); return hash(i, k) * (1 - f) + hash(i + 1, k) * f; };
  const axis = (k) => noise(t * 1.5, k) * 0.6 + noise(t * 4, k + 10) * 0.3 + noise(t * 9, k + 20) * 0.1;
  return out.set(axis(1), axis(2), axis(3) * 0.5).multiplyScalar(amount);
}
/** Apply a Cam to a three.js camera. Shake is seeded by frame, so it is the same on every render. */
export function applyCamera(cam, c, frame) {
  cam.position.copy(c.pos);
  // shake is a smooth handheld wobble (a few hertz, the same every render), never a new random spot each frame: that
  // jumped the whole background every frame and read as flicker (found 2026-12-04, a close-up with shake 0.05)
  if (c.shake > 0) cam.position.add(shakeOffset(frame / (c.fps ?? 30), c.shake, c.shakeSeed ?? 0, tmp));
  // near 0.3 (not 0.1): 3x the depth precision, so close surfaces don't flicker far away
  cam.fov = c.fov; cam.near = 0.3; cam.far = 2000; cam.updateProjectionMatrix();
  cam.up.set(0, 1, 0); cam.lookAt(c.target);
  if (c.roll) cam.rotateZ(c.roll);
}
