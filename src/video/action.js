// Action-movie motion for story shorts: a grappling-hook swing that is a real pendulum (the rope keeps its length, the
// body hangs along it, fastest at the bottom, then a release into a true arc), and the cameras and time tricks of an
// action scene: a chase camera, a camera riding the rope, slow motion that ramps in and out, an FOV punch and a shake
// kick on an impact. All frame-pure (a function of the shot's progress). BlockRig extra.
//
// Found 2026-12-04 (examples/sekai): the swings slid along a straight line with a dip, the body stayed upright under
// the hand, and the cameras sat still while people flew past: the user asked for "a really action movie".
//
//   const s = pendulum(anchor, from, to, u);                 // u: 0..1 through the swing
//   hangFrom(rig, s.grip, anchor, s.heading);                 // after posing the rig (hands up)
//   const cam = chaseCam(s.pos, s.vel, { back: 9, up: 2, side: 3 });
//   const u = speedRamp(p, [{ at: 0.5, width: 0.25, speed: 0.3 }]); // slow motion through the bottom of the swing
import * as THREE from "three";
import { easeInOut } from "./motion.js";

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * A grappling-hook swing from `from` to `to` (the grip, the hand on the rope) under `anchor`: a pendulum in the vertical
 * plane of the travel, the rope's length going smoothly from |from - anchor| to |to - anchor|, the angle easing like a
 * real swing (slow at the ends, fastest at the bottom).
 * @returns {{ grip: THREE.Vector3, pos: THREE.Vector3, vel: THREE.Vector3, rope: THREE.Vector3, heading: number, angle: number, speed: number }}
 *   grip: the hand; pos: the body's middle (1.6 studs down the rope from the hand); vel: studs per unit of u;
 *   rope: unit vector from the hand up to the anchor; heading: the facing for rig.rotation.y (along the travel)
 */
export function pendulum(anchor, from, to, u) {
  const at = (k) => {
    const dir = to.clone().sub(from).setY(0); if (dir.lengthSq() < 1e-9) dir.set(0, 0, 1); dir.normalize();
    const side = new THREE.Vector3().crossVectors(UP, dir);
    const rel = (p) => { const r = p.clone().sub(anchor); return { x: r.dot(dir), y: r.y, s: r.dot(side), L: r.length() }; };
    const a = rel(from), b = rel(to);
    const th0 = Math.atan2(a.x, -a.y), th1 = Math.atan2(b.x, -b.y);
    const e = (1 - Math.cos(Math.PI * clamp01(k))) / 2; // a swing: slow at the ends, fastest in the middle
    const th = th0 + (th1 - th0) * e, L = a.L + (b.L - a.L) * e, s = a.s + (b.s - a.s) * e;
    const flat = Math.sqrt(Math.max(0, L * L - s * s));
    return anchor.clone().addScaledVector(dir, Math.sin(th) * flat).addScaledVector(side, s).add(new THREE.Vector3(0, -Math.cos(th) * flat, 0));
  };
  const k = clamp01(u), grip = at(k), h = 1e-3;
  const vel = at(Math.min(1, k + h)).sub(at(Math.max(0, k - h))).multiplyScalar(1 / (Math.min(1, k + h) - Math.max(0, k - h)));
  const rope = anchor.clone().sub(grip).normalize();
  const travel = to.clone().sub(from);
  const heading = Math.atan2(travel.x, travel.z);
  const th = Math.atan2(grip.clone().sub(anchor).setY(0).dot(travel.clone().setY(0).normalize()), anchor.y - grip.y);
  return { grip, pos: grip.clone().addScaledVector(rope, -1.6), vel, rope, heading, angle: th, speed: vel.length() };
}

/**
 * After the rope lets go: a thrown body's arc from `pos` with velocity `vel` (studs per second), `t` seconds later
 * (gravity `g` studs/s^2, Roblox's 196.2 is too strong for slow motion shots; 60 reads as a movie jump).
 */
export function releaseArc(pos, vel, t, g = 60) {
  return pos.clone().addScaledVector(vel, t).add(new THREE.Vector3(0, -0.5 * g * t * t, 0));
}

/**
 * Hang a posed rig from a rope: its body turned along the rope (the head towards the anchor, leaning with the
 * swing), facing `heading`, moved so its `hand` is on `grip`. Call after posing it (arms up: a swing / hang clip).
 * `lean` scales how far it follows the rope (1 = straight along it).
 */
export function hangFrom(rig, grip, anchor, heading, { hand = "RightHand", lean = 1 } = {}) {
  const o = rig.object ?? rig;
  const rope = anchor.clone().sub(grip).normalize(), up = UP.clone().lerp(rope, lean).normalize();
  const yaw = new THREE.Quaternion().setFromAxisAngle(UP, heading), tilt = new THREE.Quaternion().setFromUnitVectors(UP, up);
  o.quaternion.copy(tilt.multiply(yaw));
  o.updateMatrixWorld(true);
  const h = new THREE.Vector3(); rig.jointPosition(hand, h);
  o.position.add(grip.clone().sub(h)); o.updateMatrixWorld(true);
  return o;
}

/**
 * A chase camera: `back` studs behind a moving subject (against its velocity), `up` above and `side` to its right,
 * looking `ahead` studs in front of it. Built from the velocity's horizontal direction, so it banks with the turn
 * but never flips when the subject goes straight up or down.
 */
export function chaseCam(pos, vel, { back = 8, up = 2, side = 2.5, ahead = 6, fov = 62, roll = 0 } = {}) {
  const d = vel.clone().setY(0); if (d.lengthSq() < 1e-9) d.set(0, 0, 1); d.normalize();
  const r = new THREE.Vector3().crossVectors(d, UP);
  const camPos = pos.clone().addScaledVector(d, -back).addScaledVector(r, side).add(new THREE.Vector3(0, up, 0));
  const climb = vel.lengthSq() > 1e-9 ? vel.clone().normalize().y : 0;
  const target = pos.clone().addScaledVector(d, ahead).add(new THREE.Vector3(0, climb * ahead * 0.5, 0));
  return { pos: camPos, target, fov, shake: 0, roll };
}

/**
 * A camera riding the rope: `along` (0..1) of the way from the anchor down to the hand, pushed `out` studs to the
 * side, looking down the rope at the swinger with the drop below them (the classic swing shot).
 */
export function ropeCam(anchor, grip, body, { along = 0.55, out = 2.2, fov = 58, roll = 0.12 } = {}) {
  const rope = grip.clone().sub(anchor), side = new THREE.Vector3().crossVectors(rope, UP).normalize();
  const pos = anchor.clone().addScaledVector(rope, along).addScaledVector(side, out);
  return { pos, target: body.clone().add(new THREE.Vector3(0, -1.5, 0)), fov, shake: 0, roll };
}

/**
 * Slow motion: shot progress p (0..1) remapped so time runs at `speed` around each ramp's `at` (over `width`, eased
 * in and out), faster elsewhere, still 0..1 overall. Monotonic and smooth: a continuous move, never a jump.
 * @param {number} p
 * @param {{ at: number, width?: number, speed: number }[]} ramps
 */
export function speedRamp(p, ramps = [], steps = 400) {
  const rate = (x) => { let r = 1; for (const { at, width = 0.25, speed } of ramps) { const d = Math.abs(x - at) / (width / 2); const k = d >= 1.4 ? 0 : d <= 0.6 ? 1 : 1 - easeInOut((d - 0.6) / 0.8); r *= 1 + (speed - 1) * k; } return r; };
  const key = JSON.stringify(ramps) + steps; let cum = RAMPS.get(key);
  if (!cum) { cum = new Float64Array(steps + 1); for (let i = 1; i <= steps; i++) cum[i] = cum[i - 1] + (rate((i - 0.5) / steps) / steps); for (let i = 0; i <= steps; i++) cum[i] /= cum[steps]; RAMPS.set(key, cum); }
  const x = clamp01(p) * steps, i = Math.min(steps - 1, Math.floor(x)), f = x - i;
  return cum[i] + (cum[i + 1] - cum[i]) * f;
}
const RAMPS = new Map();

/** An FOV punch at `at` (s): the lens widens by `amount` degrees in a blink and eases back over `decay` s. */
export function fovPunch(t, at, { amount = 14, decay = 0.4 } = {}) {
  const d = t - at; if (d < -0.06 || d > decay) return 0;
  return d < 0 ? amount * (1 + d / 0.06) : amount * (1 - easeInOut(d / decay));
}

/** A shake kick at `at` (s): `amount` studs, dying away over `decay` s (pass it as the Cam's shake). */
export function impactShake(t, at, { amount = 0.35, decay = 0.5 } = {}) {
  const d = t - at; return d < 0 || d > decay ? 0 : amount * (1 - d / decay) ** 2;
}
