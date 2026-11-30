import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRbxm, robloxClip, animationsIn, animationRigType } from "../src/index.js";
import { writeRbxm } from "./helpers/rbxm-writer.js";

const S = 0x01, F = 0x04, E = 0x12, CF = 0x10, D = 0x05, B = 0x02, I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const pose = (name, children = [], rot = I3) => ({ className: "Pose", props: { Name: [S, name], CFrame: [CF, { rot, pos: [0, 0, 0] }], Weight: [F, 1], EasingStyle: [E, 0], EasingDirection: [E, 0] }, children });
const kf = (t, root) => ({ className: "Keyframe", props: { Name: [S, "Keyframe"], Time: [F, t] }, children: [root] });
const c = Math.cos(0.5), s = Math.sin(0.5), RX = [1, 0, 0, 0, c, -s, 0, s, c];
const r6 = (t) => kf(t, pose("HumanoidRootPart", [pose("Torso", [pose("Right Arm", [], RX), pose("Head")])]));
const r15 = (t) => kf(t, pose("HumanoidRootPart", [pose("LowerTorso", [pose("UpperTorso", [pose("RightUpperArm", [], RX), pose("Head")])])]));
const seq = (frames) => parseRbxm(writeRbxm([{ className: "KeyframeSequence", props: { Name: [S, "Anim"], Loop: [B, true], Priority: [E, 1000] }, children: frames }]));

test("robloxClip: detects R6 animations and retargets them to the R15 rig", () => {
  const roots = seq([r6(0), r6(1)]);
  assert.equal(animationRigType(roots), "R6");
  const clip = robloxClip(roots, { name: "salute" });
  assert.equal(clip.name, "salute");
  assert.ok(clip.keyframes[0].poses.RightUpperArm && clip.keyframes[0].poses.UpperTorso && clip.keyframes[0].poses.Neck);
  assert.ok(!clip.keyframes[0].poses["Right Arm"]);
  assert.ok(robloxClip(roots, { rig: "R6" }).keyframes[0].poses["Right Arm"], "kept as R6 for an R6 rig");
});

test("robloxClip: R15 plays as it is; loop, priority and speed overrides", () => {
  const roots = seq([r15(0), r15(2)]);
  assert.equal(animationRigType(roots), "R15");
  const clip = robloxClip(roots, { loop: false, priority: "Action", speed: 2 });
  assert.equal(clip.loop, false); assert.equal(clip.priority, "Action");
  assert.equal(clip.length, 1); assert.equal(clip.keyframes[1].t, 1);
  assert.ok(clip.keyframes[0].poses.RightUpperArm && clip.keyframes[0].poses.LowerTorso);
  assert.equal(robloxClip(roots).loop, true, "the file's own Loop by default");
});

test("animationsIn: an emote or animation pack item points at its animations", () => {
  const anim = (name, id, w) => ({ className: "Animation", props: { Name: [S, name], AnimationId: [S, `rbxassetid://${id}`] }, children: w == null ? [] : [{ className: "NumberValue", props: { Name: [S, "Weight"], Value: [D, w] } }] });
  const roots = parseRbxm(writeRbxm([{ className: "StringValue", props: { Name: [S, "idle"], Value: [S, ""] }, children: [anim("Animation1", 111, 1), anim("Animation2", 222, 9)] }]));
  const list = animationsIn(roots);
  assert.deepEqual(list.map((a) => [a.id, a.slot, a.weight]), [[222, "idle", 9], [111, "idle", 1]]);
});

test("maskClip: an emote layered on a seated character moves only the upper body", async () => {
  const { maskClip, UPPER_BODY } = await import("../src/index.js");
  const clip = { name: "e", length: 1, keyframes: [{ t: 0, poses: { UpperTorso: { r: [0, 0, 0] }, LeftUpperLeg: { r: [1, 0, 0] }, RightUpperArm: { r: [1, 0, 0] } }, faces: { JawDrop: { v: 1 } } }] };
  const m = maskClip(clip);
  assert.deepEqual(Object.keys(m.keyframes[0].poses).sort(), ["RightUpperArm", "UpperTorso"]);
  assert.ok(m.keyframes[0].faces, "face keys stay");
  assert.deepEqual(Object.keys(maskClip(clip, UPPER_BODY.filter((j) => /Arm/.test(j))).keyframes[0].poses), ["RightUpperArm"]);
});
