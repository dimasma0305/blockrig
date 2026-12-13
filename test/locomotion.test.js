import { test } from "node:test";
import assert from "node:assert/strict";
import { createRig } from "../src/index.js";
import { poseAt, groundRig, FEET, walkCycle } from "../src/video/index.js";

test("CTF street: AnimationTrack.TimePosition keeps the planted R15 foot still as the walker accelerates", () => {
  for (const jog of [false, true]) {
    const cycle = walkCycle({ jog });
    for (const shape of ["classic", "tall", "child"]) {
      const rig = createRig({ shape });
      rig.object.scale.setScalar(1.2);
      const stride = cycle.stride(rig);
      const foot = (p) => {
        rig.object.position.set(0, 0, p * stride);
        poseAt(rig, [cycle.layer(rig, p * stride)], 99);
        groundRig(rig, 0, FEET);
        return rig.jointPosition("LeftFoot");
      };
      const start = foot(0);
      for (const phase of [0.15, 0.01, 0.31, 0.09, jog ? 0.34 : 0.49, 0.15]) {
        assert.ok(foot(phase).distanceTo(start) < 0.006, shape + " drift at " + phase);
      }
      if (jog) {
        foot(0.425);
        groundRig(rig, 0, FEET, { preserveLift: true });
        for (const side of ["Left", "Right"]) assert.ok(rig.jointPosition(side + "Foot").y > 0.5);
      }
      assert.ok(foot(0.75).y > start.y + 0.1);
      assert.ok(Math.abs(foot(1).z - start.z - stride) < 1e-6);
      rig.dispose();
    }
  }
});

test("CTF victory: groundRig can preserve a jump without lifting the landing or counting HipHeight twice", () => {
  const rig = createRig();
  rig.hipHeight += 0.2;
  rig.object.scale.setScalar(1.5);
  const clip = { length: 1, keyframes: [-0.3, 1.6, 0].map((y, i) => ({ t: i / 2, poses: { HumanoidRootPart: { p: [0, y, 0] } } })) };
  for (const [t, lift] of [[0.5, 2.4], [0.9, 0.0768], [0, 0], [0.5, 2.4]]) {
    poseAt(rig, [{ clip }], t);
    groundRig(rig, 2, FEET, { preserveLift: true });
    assert.ok(Math.abs(rig.jointPosition("LeftFoot").y - 0.45 - 2 - lift) < 1e-6);
    assert.equal(rig.object.userData.contact.ground, 2);
    groundRig(rig, 2, FEET);
    assert.ok(Math.abs(rig.jointPosition("LeftFoot").y - 0.45 - 2) < 1e-6);
  }
  rig.dispose();
});
