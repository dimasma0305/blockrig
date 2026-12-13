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
 * A speaker's head on their words: a small nod into each word (bigger on long / stressed ones), a slow sway between
 * phrases. `words`: [{ start, end }] in seconds (the shot's timings); `t`: the shot's time. Call after poseAt (and
 * after lookAt, if both).
 */
export function talkBeats(rig, words, t, { amount = 1, seed = 0 } = {}) {
  if (!rig?.nudgeJoint || !words?.length) return 0;
  const s = signsOf(rig); let nod = 0;
  for (const w of words) {
    const d = t - w.start; if (d < -0.05 || d > 0.5) continue;
    const len = Math.max(0.1, (w.end ?? w.start + 0.25) - w.start), k = Math.min(1.6, 0.6 + len * 2); // a long word is a stressed one
    nod += k * (d < 0.08 ? Math.max(0, (d + 0.05) / 0.13) : Math.exp(-(d - 0.08) / 0.16));
  }
  const talking = words.some((w) => t >= w.start - 0.1 && t <= (w.end ?? w.start + 0.3) + 0.3);
  const sway = talking ? Math.sin(t * 2.1 + seed) * 0.05 + Math.sin(t * 0.9 + seed * 1.7) * 0.04 : 0;
  rig.nudgeJoint("Neck", -s.pitch * Math.min(1, nod) * 0.09 * amount, s.yaw * sway * amount, Math.sin(t * 1.3 + seed) * 0.03 * amount * (talking ? 1 : 0));
  rig.object.updateMatrixWorld(true);
  return nod;
}
