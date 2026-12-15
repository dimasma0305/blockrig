// BlockRig extra. An original R15 KeyframeSequence. The Animator still blends it at Movement priority.
// https://create.roblox.com/docs/reference/engine/classes/KeyframeSequence
// https://create.roblox.com/docs/reference/engine/classes/Motor6D#Transform
import { buildBody } from "../body.js";
import { plantFeet } from "./footsteps.js";

const y = (body, name) => body.bind.find((b) => b.name === name).pos[1];
const classic = buildBody();
const thigh = y(classic, "LeftUpperLeg") - y(classic, "LeftLowerLeg");
const shin = y(classic, "LeftLowerLeg") - y(classic, "LeftFoot");
const tau = 2 * Math.PI;
const rotation = (x, y = 0, z = 0) => ({ r: [x, y, z], ease: "Linear" });

/**
 * BlockRig extra. Make once per walk or jog. Pass layer(rig, distance) to poseAt each frame.
 * Distance is travel in world studs, including any easing. Both legs use classic R15 segment
 * proportions. Optional plant(rig, distance, { ground, path, weight, sway, ankleRoll }) after poseAt
 * solves the actual legs. ground is a height or (x,z) => height in studs. On curves, supply
 * path(distance) => {pos, heading} in the same coordinates as the upright rig. Use a
 * uniformly scaled rig under an identity parent. sway scales the lateral weight shift.
 */
export function walkCycle({ jog = false } = {}) {
  const travel = jog ? 5.4 : 3.2, stance = jog ? 0.35 : 0.5, length = jog ? 0.56 : 0.9;
  const keyframes = [];
  for (let i = 0; i <= 80; i++) {
    const phase = i / 80, swing = Math.cos(tau * (phase + (0.5 - stance) / 2));
    const height = jog ? 1.39 - 0.07 * Math.cos(2 * tau * (phase - stance / 2))
      : 1.45 + 0.23 * Math.sin(tau * phase) ** 2;
    const poses = {
      UpperTorso: rotation(jog ? -0.19 : -0.055, 0.1 * swing, 0.035 * Math.sin(tau * phase)),
      Neck: rotation(jog ? 0.14 : 0.04, -0.065 * swing),
    };
    let clearance = Infinity;
    for (const side of ["Left", "Right"]) {
      const left = side === "Left", p = (phase + (left ? 0 : 0.5)) % 1;
      // During contact, move the ankle back exactly as far as the root advances.
      // A smoothstep returns it one stride during swing, matching velocity at both ends.
      const u = Math.max(0, (p - stance) / (1 - stance));
      const forward = travel * (stance / 2 - p + u * u * (3 - 2 * u));
      const lift = Math.sin(Math.PI * u);
      const down = height - (jog ? 0.62 : 0.28) * lift;
      clearance = Math.min(clearance, height - down);
      // Two-link inverse kinematics in the sagittal plane. Cancel the leg rotation at the ankle.
      const cosKnee = (forward ** 2 + down ** 2 - thigh ** 2 - shin ** 2) / (2 * thigh * shin);
      const knee = -Math.acos(Math.max(-1, Math.min(1, cosKnee)));
      const hip = Math.atan2(forward, down) - Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee));
      poses[side + "UpperLeg"] = rotation(hip);
      poses[side + "LowerLeg"] = rotation(knee);
      poses[side + "Foot"] = rotation(-hip - knee - 0.22 * lift);
      const arm = left ? -swing : swing;
      poses[side + "UpperArm"] = rotation(arm * (jog ? 0.77 : 0.43) - (jog ? 0.28 : 0.06), 0, left ? -0.1 : 0.1);
      poses[side + "LowerArm"] = rotation((jog ? 1.05 : 0.32) + 0.12 * arm);
    }
    // During a jog both ankles briefly clear the floor. Carry only their shared lift on the root.
    if (jog) poses.HumanoidRootPart = { p: [0, clearance, 0], ease: "Linear" };
    keyframes.push({ t: phase * length, poses });
  }
  const clip = { name: jog ? "jog" : "walk", priority: "Movement", loop: true, length, keyframes };
  const stride = (rig) => {
    if (rig.rigType !== "R15") throw new Error("walkCycle needs an R15 rig");
    return travel * (y(rig.body, "LeftUpperLeg") - y(rig.body, "LeftFoot")) / (thigh + shin) * rig.object.scale.z;
  };
  return { clip, stride, plant(rig, distance, options) {
    plantFeet(rig, distance, stride(rig), stance, jog, options);
  }, layer(rig, distance) {
    const cycles = distance / stride(rig);
    return { clip, timePosition: (cycles - Math.floor(cycles)) * length };
  } };
}
