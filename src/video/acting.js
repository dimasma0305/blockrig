// Acting on top of the clips: what makes a posed rig read as a person in a scene. A listener turns their head (and a
// little of their chest) to whoever is talking; a speaker's head beats on their words (a small nod into each stressed
// word, a slight turn between phrases). Layered after poseAt, frame-pure (a function of the time and the scene), so
// any clip keeps working underneath. Found 2026-12-04 (examples/sekai): people stood in their idle clip staring
// ahead while someone spoke beside them; only the eyes moved. BlockRig extra.
//
//   poseAt(rig, layers, t);                                   // the clips
//   lookAt(rig, speakerHead, { weight: 0.8 });                // a listener
//   talkBeats(rig, words, t, { seed: 3 });                    // a speaker (words: [{ start, end, word }], seconds)
import * as THREE from "three";
import { facsLive } from "../facs.js";
import { smooth } from "./motion.js";

const _p = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _box = new THREE.Box3();
const signs = new WeakMap();
const headOf = (rig) => rig.head ?? rig.object.getObjectByName("Head");

/** Where `target` is from the head, in the head's own frame: yaw (+ = to its left) and pitch (+ = up), radians. */
function aim(rig, target) {
  const head = headOf(rig); if (!head) return null;
  head.updateWorldMatrix(true, false); _box.setFromObject(head).getCenter(_e);
  const d = _p.copy(target).sub(_e).applyQuaternion(head.getWorldQuaternion(_q).invert()); // the face looks to -Z
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}
/** Which way a nudge turns this rig's head (rigs differ in their joint axes): +1 / -1 per axis, measured once. */
function signsOf(rig) {
  let s = signs.get(rig); if (s) return s;
  const probe = (axis) => {
    const head = headOf(rig); if (!head) return 1;
    rig.object.updateMatrixWorld(true); head.updateWorldMatrix(true, false);
    const before = head.getWorldQuaternion(new THREE.Quaternion()).invert();
    rig.nudgeJoint("Neck", axis === "x" ? 0.2 : 0, axis === "y" ? 0.2 : 0, 0); rig.object.updateMatrixWorld(true);
    const f1 = new THREE.Vector3(0, 0, -1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    rig.nudgeJoint("Neck", axis === "x" ? -0.2 : 0, axis === "y" ? -0.2 : 0, 0); rig.object.updateMatrixWorld(true);
    // in the head's frame before the nudge: did the face move left (+yaw) / up (+pitch)?
    const d = f1.applyQuaternion(before);
    return axis === "y" ? (Math.atan2(-d.x, -d.z) > 0 ? 1 : -1) : (d.y > 0 ? 1 : -1);
  };
  s = { yaw: probe("y"), pitch: probe("x") }; signs.set(rig, s); return s;
}
const clamp = (v, m) => Math.max(-m, Math.min(m, v));

/**
 * Turn a posed rig's head (and `body` of the turn in its chest) towards `target` (a world point), up to `maxYaw` /
 * `maxPitch` radians, by `weight` (0..1). Past `give` radians off to the side it gives up (someone behind them).
 * Call after poseAt each frame.
 */
export function lookAt(rig, target, { weight = 1, maxYaw = 0.85, maxPitch = 0.35, body = 0.3, give = 2.2 } = {}) {
  if (!rig?.nudgeJoint || !target || weight <= 0) return null;
  const a = aim(rig, target); if (!a || Math.abs(a.yaw) > give) return null;
  const s = signsOf(rig), yaw = clamp(a.yaw, maxYaw) * weight, pitch = clamp(a.pitch, maxPitch) * weight;
  if (body > 0) rig.nudgeJoint("UpperTorso", 0, s.yaw * yaw * body, 0);
  rig.nudgeJoint("Neck", s.pitch * pitch, s.yaw * yaw * (1 - body), 0);
  rig.object.updateMatrixWorld(true);
  return { yaw, pitch };
}

/**
 * BlockRig extra. Layer a speaker's nod and sway over the animated neck.
 * https://create.roblox.com/docs/reference/engine/classes/Motor6D#Transform
 * A small nod into each word (bigger on long / stressed ones), a slow sway between
 * phrases. `words`: [{ start, end }] in seconds (the shot's timings); `t`: the shot's time. Call after poseAt (and
 * after lookAt, if both).
 */
export function talkBeats(rig, words, t, { amount = 1, seed = 0 } = {}) {
  if (!rig?.nudgeJoint || !words?.length) return 0;
  const s = signsOf(rig); let nod = 0, talking = 0;
  for (const w of words) {
    const d = t - w.start;
    // Fade inside the speech window. Overlapping words share one sway, even on
    // reverse seeks. A hard stop also moves cameras aimed at FaceCenterAttachment.
    const end = (w.end ?? w.start + .3) + .3;
    talking = Math.max(talking, smooth((d + .1) / .1) * smooth((end - t) / .2));
    if (d < -0.05 || d > 0.5) continue;
    const len = Math.max(0.1, (w.end ?? w.start + 0.25) - w.start), k = Math.min(1.6, 0.6 + len * 2); // a long word is a stressed one
    nod += k * (d < 0.08 ? (d + 0.05) / 0.13 : Math.exp(-(d - 0.08) / 0.16) * smooth((.5 - d) / .14));
  }
  const sway = Math.sin(t * 2.1 + seed) * 0.05 + Math.sin(t * 0.9 + seed * 1.7) * 0.04;
  rig.nudgeJoint("Neck", -s.pitch * Math.min(1, nod) * 0.09 * amount, s.yaw * sway * amount * talking, Math.sin(t * 1.3 + seed) * 0.03 * amount * talking);
  rig.object.updateMatrixWorld(true);
  return nod;
}

// Short inhale before the cue, a response, then a smaller follow-through.
function accent(d) {
  const pulse = (centre, radius) => smooth(1 - Math.abs(d - centre) / radius);
  return -.4 * pulse(-.08, .12) + pulse(.08, .145) - .21 * pulse(.32, .2);
}

/**
 * BlockRig extra. Call once after posing. Cue and clock are seconds. Use a continuous
 * clock for breathing and blinks. Set expression only to drive a dynamic head.
 * Optional stance layers a weight shift on the torso. Only enable arms for free hands.
 * https://create.roblox.com/docs/reference/engine/classes/Motor6D#Transform
 * The eyes find the target before the cue, then the head takes up the turn.
 * https://create.roblox.com/docs/reference/engine/classes/FaceControls
 */
export function actingBeat(rig, t, { clock = t, seed = 0, breath = 1, cue = 0,
  reaction = 0, stance = 0, arms = false, target, attention = .7, expression } = {}) {
  const d = t - cue;
  const phase = clock * (1.52 + .24 * Math.sin(seed * 17)) + seed * 2.4;
  const lift = breath * (.8 * Math.sin(phase) + .2 * Math.sin(phase * 2 - .6));
  const hit = reaction * accent(d);
  const lean = stance * (Math.sin(.63 * phase) * .042 + hit * .056);
  rig.nudgeJoint("UpperTorso", .019 * lift + .092 * hit, -.6 * lean, .011 * lift + lean);
  rig.nudgeJoint("Neck", -.012 * lift + .105 * hit, .34 * lean, -.02 * hit - .64 * lean);
  if (arms && stance) {
    for (const sign of [-1,1]) {
      const side = sign < 0 ? "Left" : "Right";
      const delay = .055 + .025 * sign * Math.sin(seed);
      const trail = (lag) => stance * (.035 * Math.sin(phase - lag * 2) + .13 * reaction * accent(d - lag));
      rig.nudgeJoint(side+"UpperArm", trail(delay), 0, -sign * .48 * lean);
      rig.nudgeJoint(side+"LowerArm", .7 * trail(delay + .05), 0, 0);
      rig.nudgeJoint(side+"Hand", -.52 * trail(delay + .11), 0, sign * lean);
    }
  }
  const turn = smooth((d + .025) / .31);
  if (target) lookAt(rig, target, { weight: attention * turn, body: .18 });
  if (expression !== undefined) {
    const a = target && aim(rig, target);
    const eyes = smooth((d + .16) / .08);
    const look = a && Math.abs(a.yaw) < 1.7 && eyes > 0
      ? { x: -clamp(a.yaw / .6, 1) * eyes, y: clamp(a.pitch / .45, 1) * eyes } : undefined;
    Object.assign(rig.faceControls, facsLive({ expression, t, clock, seed, look }));
    rig.applyFaceControls();
  }
}

/**
 * BlockRig extra. Capture a mounted item's rest transform once. Animate loose hair,
 * garment panels or accessories about a fixed local pivot without accumulating edits.
 * Leave rigid accessories welded normally. Pass unwrapped stride cycles while walking.
 * https://create.roblox.com/docs/reference/engine/classes/Accessory
 */
export function followThrough(item, { pivot = new THREE.Vector3(), seed = 0, amount = 1 } = {}) {
  const rest = item.quaternion.clone(), scaled = pivot.clone().multiply(item.scale);
  const anchor = scaled.clone().applyQuaternion(rest).add(item.position);
  const offset = new THREE.Vector3(), tilt = new THREE.Quaternion(), angles = new THREE.Euler();
  return (seconds, { cycles, wind = 0, cue, weight = 1 } = {}) => {
    const t = seconds + seed * .71;
    const gait = cycles == null ? 0 : 2 * Math.PI * cycles - .65;
    const bounce = cycles == null ? 0 : Math.sin(2 * gait);
    const gust = wind * (.65 + .23 * Math.sin(3.3 * t) + .12 * Math.sin(8.4 * t));
    const lag = cue == null ? 0 : accent(seconds - cue - .085);
    const k = amount * weight;
    angles.set(k * (.025 * bounce - .075 * lag + .008 * Math.sin(2.1 * t)), 0,
      k * (.028 * Math.sin(gait) + .085 * gust));
    item.quaternion.copy(rest).multiply(tilt.setFromEuler(angles));
    item.position.copy(anchor).sub(offset.copy(scaled).applyQuaternion(item.quaternion));
    item.updateMatrixWorld(true);
  };
}
