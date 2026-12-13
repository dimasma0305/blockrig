// Story clips as BlockRig keyframe clips (original). Axes are the character's own: arms/legs +X swing forward,
// knee bend = -X, elbow bend = +X, RightUpperArm +Z / LeftUpperArm -Z out to the side, torso -X leans forward,
// Neck +X looks up. Add a clip here for every new action a shot needs, and check it in the PoseLab composition.
import { flight } from "../direction/cues.js";
import { walkCycle } from "blockrig/video";
import { clips as base } from "blockrig";

const k = (t: number, poses: Record<string, any>, ease = "Cubic", dir = "InOut") => {
  const o: Record<string, any> = {};
  for (const j in poses) o[j] = Array.isArray(poses[j]) ? { r: poses[j], ease, dir } : { ease, dir, ...poses[j] };
  return { t, poses: o };
};
const hold = (name: string, poses: Record<string, any>, priority = "Action") => ({ name, priority, loop: true, length: 1, keyframes: [k(0, poses), k(1, poses)] });
const loop = (name: string, length: number, frames: [number, Record<string, any>][], priority = "Action") => ({ name, priority, loop: true, length, keyframes: frames.map(([t, p]) => k(t, p)) });

export const idle = base.idle;
export const run = base.run;
export const victory = base.victory;

export const steps = walkCycle();
export const walk = steps.clip;
export const jog = walkCycle({ jog: true });
// weight shifting, a glance about; for crowds (offset each person's start time)
export const crowdIdle = loop("crowdIdle", 3.2, [
  [0, { UpperTorso: [0, 0.06, 0], Neck: [0.05, 0.25, 0], LeftUpperArm: [0.05, 0, -0.1], RightUpperArm: [0.05, 0, 0.1], HumanoidRootPart: { p: [0, 0, 0] } }],
  [1.6, { UpperTorso: [0, -0.06, 0.03], Neck: [0.12, -0.3, 0], LeftUpperArm: [0.1, 0, -0.12], RightUpperArm: [0.12, 0, 0.12], HumanoidRootPart: { p: [0, -0.04, 0] } }],
  [3.2, { UpperTorso: [0, 0.06, 0], Neck: [0.05, 0.25, 0], LeftUpperArm: [0.05, 0, -0.1], RightUpperArm: [0.05, 0, 0.1], HumanoidRootPart: { p: [0, 0, 0] } }],
], "Idle");
export const lookUp = hold("lookUp", { Neck: [0.7, 0, 0], UpperTorso: [0.18, 0, 0], LeftUpperArm: [0.1, 0, -0.3], RightUpperArm: [0.1, 0, 0.3] });
export const slump = hold("slump", { Neck: [-0.55, 0, 0], UpperTorso: [-0.3, 0, 0], LowerTorso: [-0.05, 0, 0], LeftUpperArm: [0.05, 0, -0.05], RightUpperArm: [0.05, 0, 0.05], LeftLowerArm: [0.1, 0, 0], RightLowerArm: [0.1, 0, 0], LeftUpperLeg: [0.1, 0, -0.05], RightUpperLeg: [0.05, 0, 0.05] });
export const smug = hold("smug", { LeftUpperArm: [0.15, 0, -0.75], RightUpperArm: [0.15, 0, 0.75], LeftLowerArm: [1.3, 0, 0.9], RightLowerArm: [1.3, 0, -0.9], UpperTorso: [0.1, 0.12, 0], Neck: [0.12, -0.15, 0.06], LeftUpperLeg: [0, 0, -0.12], RightUpperLeg: [0, 0, 0.12] });
// the pros: laptop raised in the right hand like a weapon, left hand bracing, a wide stance
export const aim = loop("aim", 0.6, [
  [0, { RightUpperArm: [1.45, 0, 0.15], RightLowerArm: [0.35, 0, 0], LeftUpperArm: [1.2, 0, -0.35], LeftLowerArm: [0.9, 0, 0.3], UpperTorso: [-0.08, 0.15, 0], Neck: [0.08, -0.1, 0], LeftUpperLeg: [0.18, 0, -0.16], RightUpperLeg: [-0.12, 0, 0.16], LeftLowerLeg: [-0.12, 0, 0], LeftFoot: [-0.06, 0, 0], RightFoot: [0.12, 0, 0] }],
  [0.3, { RightUpperArm: [1.55, 0, 0.12], RightLowerArm: [0.28, 0, 0], LeftUpperArm: [1.25, 0, -0.33], LeftLowerArm: [0.85, 0, 0.3], UpperTorso: [-0.1, 0.15, 0], Neck: [0.06, -0.1, 0], LeftUpperLeg: [0.18, 0, -0.16], RightUpperLeg: [-0.12, 0, 0.16], LeftLowerLeg: [-0.12, 0, 0], LeftFoot: [-0.06, 0, 0], RightFoot: [0.12, 0, 0] }],
  [0.6, { RightUpperArm: [1.45, 0, 0.15], RightLowerArm: [0.35, 0, 0], LeftUpperArm: [1.2, 0, -0.35], LeftLowerArm: [0.9, 0, 0.3], UpperTorso: [-0.08, 0.15, 0], Neck: [0.08, -0.1, 0], LeftUpperLeg: [0.18, 0, -0.16], RightUpperLeg: [-0.12, 0, 0.16], LeftLowerLeg: [-0.12, 0, 0], LeftFoot: [-0.06, 0, 0], RightFoot: [0.12, 0, 0] }],
]);
// hands working a keyboard in front of the chest (IK pins the hands; this keeps the elbows and head right)
export const type = loop("type", 0.4, [
  [0, { LeftUpperArm: [0.9, 0, -0.15], RightUpperArm: [0.95, 0, 0.15], LeftLowerArm: [0.8, 0, 0.2], RightLowerArm: [0.75, 0, -0.2], Neck: [-0.35, 0, 0], UpperTorso: [-0.12, 0, 0] }],
  [0.2, { LeftUpperArm: [0.95, 0, -0.15], RightUpperArm: [0.9, 0, 0.15], LeftLowerArm: [0.75, 0, 0.2], RightLowerArm: [0.8, 0, -0.2], Neck: [-0.33, 0.03, 0], UpperTorso: [-0.12, 0, 0] }],
  [0.4, { LeftUpperArm: [0.9, 0, -0.15], RightUpperArm: [0.95, 0, 0.15], LeftLowerArm: [0.8, 0, 0.2], RightLowerArm: [0.75, 0, -0.2], Neck: [-0.35, 0, 0], UpperTorso: [-0.12, 0, 0] }],
]);
export const cheer = loop("cheer", 0.5, [
  [0, { LeftUpperArm: [2.7, 0, -0.35], RightUpperArm: [2.7, 0, 0.35], LeftLowerArm: [0.3, 0, 0], RightLowerArm: [0.3, 0, 0], Neck: [0.25, 0, 0], HumanoidRootPart: { p: [0, 0, 0] } }],
  [0.25, { LeftUpperArm: [2.9, 0, -0.5], RightUpperArm: [2.9, 0, 0.5], LeftLowerArm: [0.1, 0, 0], RightLowerArm: [0.1, 0, 0], Neck: [0.35, 0, 0], HumanoidRootPart: { p: [0, 0.35, 0] } }],
  [0.5, { LeftUpperArm: [2.7, 0, -0.35], RightUpperArm: [2.7, 0, 0.35], LeftLowerArm: [0.3, 0, 0], RightLowerArm: [0.3, 0, 0], Neck: [0.25, 0, 0], HumanoidRootPart: { p: [0, 0, 0] } }],
]);
// The original cheer is the fallback if the catalog applause is unavailable.
export const applaud = { ...cheer, name: "applaud" };
// Both wrists support the laptop while the head snaps toward the winner.
export const disbelief = hold("disbelief", {
  LeftUpperArm: [.48,0,-.1], RightUpperArm: [.48,0,.1],
  LeftLowerArm: [.91,0,.32], RightLowerArm: [.91,0,-.32],
  UpperTorso: [.06,0,.02], Neck: [.06,0,-.045],
});
export const gasp = hold("gasp", { LeftUpperArm: [1.0, 0, -0.55], RightUpperArm: [1.0, 0, 0.55], LeftLowerArm: [1.6, 0, 0.4], RightLowerArm: [1.6, 0, -0.4], UpperTorso: [0.2, 0, 0], Neck: [0.25, 0, 0], LeftUpperLeg: [-0.15, 0, 0] });
export const handOver = {
  name: "handOver", priority: "Action", loop: false, length: 0.9,
  keyframes: [k(0, { RightUpperArm: [0.1, 0, 0.1] }), k(0.5, { RightUpperArm: [1.35, 0, 0.1], RightLowerArm: [0.2, 0, 0], RightHand: [-0.3, 0, 0], UpperTorso: [-0.12, 0, 0], Neck: [0.05, 0, 0] }, "Cubic", "Out"), k(0.9, { RightUpperArm: [1.35, 0, 0.1], RightLowerArm: [0.2, 0, 0], RightHand: [-0.3, 0, 0], UpperTorso: [-0.12, 0, 0], Neck: [0.05, 0, 0] })],
};
// Wind up and extend, then let the root travel on a parabola. The feet take the
// landing first and the knees soften before the shoulders settle.
const jumpKey = (t: number, lift: number, bend: number, arms: number, lean: number, tuck = 0) => k(t, {
  HumanoidRootPart: { p: [0, lift, 0], ease: "Linear" },
  LeftUpperLeg: [bend + tuck, 0, -0.08], RightUpperLeg: [bend - 0.32 * tuck, 0, 0.08],
  LeftLowerLeg: [-2 * bend - 1.1 * tuck, 0, 0], RightLowerLeg: [-2 * bend - 0.54 * tuck, 0, 0],
  LeftFoot: [bend, 0, 0], RightFoot: [bend, 0, 0],
  UpperTorso: [lean, -0.24 * tuck, 0.08 * tuck], Neck: [-lean - 0.12, 0.12 * tuck, 0],
  LeftUpperArm: [arms * 0.92, 0, -0.27], RightUpperArm: [arms, 0, 0.33],
  LeftLowerArm: [0.42, 0, 0], RightLowerArm: [0.22, 0, 0],
}, "Linear");
export const celebrate = {
  name: "celebrate", priority: "Action2", loop: false, length: 0.98,
  keyframes: [
    jumpKey(0, 0, 0.04, 0, 0),
    jumpKey(0.15, 0, 0.63, -0.48, -0.25),
    ...Array.from({ length: 17 }, (_, i) => {
      const u = i / 16, arc = 4 * u * (1 - u);
      return jumpKey(0.25 + u * flight, 1.13 * arc, 0.06, 1.22 + 1.61 * Math.sin(Math.min(1, 3 * u) * Math.PI / 2), 0.08 * arc, 0.58 * arc);
    }),
    jumpKey(0.86, 0, 0.48, 2.05, -0.18),
    jumpKey(0.98, 0, 0.09, 2.35, 0.02),
  ],
};

// ---- everyday story poses ----
export const armsCrossed = hold("armsCrossed", { LeftUpperArm: [0.55, 0, -0.25], RightUpperArm: [0.55, 0, 0.25], LeftLowerArm: [1.9, 0, 1.25], RightLowerArm: [1.9, 0, -1.25], Neck: [-0.05, 0, 0], UpperTorso: [0.06, 0, 0] });
export const point = hold("point", { RightUpperArm: [1.45, 0, 0.15], RightLowerArm: [0.1, 0, 0], UpperTorso: [-0.05, -0.15, 0], Neck: [0, -0.1, 0] });
export const shrug = hold("shrug", { LeftUpperArm: [0.2, 0, -0.45], RightUpperArm: [0.2, 0, 0.45], LeftLowerArm: [1.3, 0, 0.5], RightLowerArm: [1.3, 0, -0.5], Neck: [0, 0, 0.18], UpperTorso: [0, 0, 0] });
export const sit = hold("sit", { LeftUpperLeg: [1.5, 0, -0.05], RightUpperLeg: [1.5, 0, 0.05], LeftLowerLeg: [-1.5, 0, 0], RightLowerLeg: [-1.5, 0, 0], LeftUpperArm: [0.2, 0, -0.1], RightUpperArm: [0.2, 0, 0.1] });
export const panic = loop("panic", 0.5, [
  [0, { LeftUpperArm: [2.6, 0, -0.6], RightUpperArm: [2.6, 0, 0.6], LeftLowerArm: [0.6, 0, 0], RightLowerArm: [0.6, 0, 0], Neck: [0.2, 0.25, 0] }],
  [0.25, { LeftUpperArm: [2.4, 0, -0.8], RightUpperArm: [2.4, 0, 0.8], LeftLowerArm: [0.9, 0, 0], RightLowerArm: [0.9, 0, 0], Neck: [0.2, -0.25, 0] }],
  [0.5, { LeftUpperArm: [2.6, 0, -0.6], RightUpperArm: [2.6, 0, 0.6], LeftLowerArm: [0.6, 0, 0], RightLowerArm: [0.6, 0, 0], Neck: [0.2, 0.25, 0] }],
]);
export const ALL: Record<string, any> = { idle, run, victory, walk, jog: jog.clip, crowdIdle, lookUp, slump, smug, aim, type, cheer, applaud, gasp, disbelief, handOver, celebrate, armsCrossed, point, shrug, sit, panic };
