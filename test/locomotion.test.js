import { test } from "node:test";
import assert from "node:assert/strict";
import { createRig } from "../src/index.js";
import { poseAt, groundRig, FEET, walkCycle, travelProgress } from "../src/video/index.js";

test("Santa bridge run: R15 ankleRoll raises the trailing heel without toe clipping or sliding at stance", () => {
  const cycle = walkCycle({ jog: true });
  for (const shape of ["classic", "tall", "child"]) {
    const rig = createRig({ shape });
    rig.object.rotation.y = Math.PI;
    const part = rig.body.parts.find(p => p.bone === "LeftFoot");
    const foot = rig.bones.LeftFoot;
    let planted;
    for (const i of [55, ...Array.from({length: 101}, (_, i) => i)]) {
      const d = i / 100 * cycle.stride(rig);
      rig.object.position.set(0, 0, -d);
      poseAt(rig, [cycle.layer(rig, d)], 0);
      cycle.plant(rig, d, { ankleRoll: true });
      const edge = sign => foot.localToWorld(foot.position.clone().set(0, part.size[1], sign * part.size[2] / 2));
      const toe = edge(1), heel = edge(-1);
      assert.ok(toe.y >= -1e-5, shape + " toe at " + i);
      if (i === 0) planted = toe;
      if (i <= 35) assert.ok(toe.distanceTo(planted) < 1e-5);
      if (i <= 35 || i === 100) assert.ok(Math.abs(toe.y) + Math.abs(heel.y) < 1e-5);
      if (i === 55) assert.ok(heel.y - toe.y > .78 * part.size[2]);
    }
    rig.dispose();
  }
});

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

test("CTF Street Walk: IKControl-style ankle targets stay fixed on a curved ramp during acceleration and reverse seeks", () => {
  const cycle = walkCycle(), rig = createRig({ shape: "child" });
  rig.object.scale.setScalar(1.15);
  const stride = cycle.stride(rig);
  const path = d => ({ pos: { x: 8 * (1 - Math.cos(d / 8)), z: 8 * Math.sin(d / 8) }, heading: d / 8 });
  const ground = (x, z) => .08 * z + .1 * x;
  const sole = rig.jointPosition("LeftFoot").y;
  function frame(p) {
    const d = stride * p, { pos, heading } = path(d);
    rig.object.position.set(pos.x, 0, pos.z);
    rig.object.rotation.y = heading;
    poseAt(rig, [cycle.layer(rig, d)], 0);
    cycle.plant(rig, d, { ground, path });
    return rig.jointPosition("LeftFoot");
  }
  const start = frame(0);
  const normal = start.clone().set(-.1, 1, -.08).normalize();
  assert.ok(Math.abs(start.dot(normal) - sole) < 1e-6);
  // The R15 foot bone has a 180-degree X bind rotation.
  const foot = rig.bones.LeftFoot;
  const axis = start.clone().set(0, -1, 0).applyQuaternion(foot.getWorldQuaternion(foot.quaternion.clone()));
  assert.ok(axis.distanceTo(normal) < 1e-6);
  for (const p of [.04, .28, .49, .05, .3]) assert.ok(frame(p).distanceTo(start) < 1e-6);
  const swing = frame(.75);
  assert.ok(swing.y - sole - ground(swing.x, swing.z) > .1);
  assert.ok(frame(1).distanceTo(start) > .8 * stride);
  assert.ok(frame(.75).distanceTo(swing) < 1e-6);
  frame(.25);
  assert.ok(rig.jointPosition("LowerTorso").x > rig.object.position.x);
  frame(.75);
  assert.ok(rig.jointPosition("LowerTorso").x < rig.object.position.x);
  rig.dispose();
});

test("CTF: planted R15 soles meet separate curb heights and clear the pavement together in flight", () => {
  const rig = createRig(), cycle = walkCycle(), run = walkCycle({ jog: true });
  poseAt(rig, [cycle.layer(rig, 0)], 0);
  cycle.plant(rig, 0, { ground: x => x > 0 ? .245 : .02 });
  assert.ok(Math.abs(rig.jointPosition("LeftFoot").y - .545) < 1e-6);
  assert.ok(Math.abs(rig.jointPosition("RightFoot").y - .32) < 1e-6);
  const d = run.stride(rig) * .425;
  poseAt(rig, [run.layer(rig, d)], 0);
  run.plant(rig, d);
  for (const side of ["Left", "Right"]) assert.ok(rig.jointPosition(side + "Foot").y > .46);
  rig.dispose();
});

test("CTF approach: smooth velocity ramps meet the cruise without jumps or overshoot", () => {
  const distance = t => travelProgress(t, { start: .18, stop: .24 });
  const speed = t => (distance(t + .00001) - distance(t - .00001)) / .00002;
  assert.equal(distance(-1), 0);
  assert.equal(distance(2), 1);
  for (const t of [0, 1]) assert.ok(speed(t) < 1e-6);
  for (const t of [.18, .5, .76]) assert.ok(Math.abs(speed(t) - 1/.79) < 1e-6);
  assert.equal(travelProgress(.4, { start: 0, stop: 0 }), .4);
  assert.throws(() => travelProgress(.4, { start: .8, stop: .5 }), RangeError);
});
