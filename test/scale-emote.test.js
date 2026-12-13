import { musicEdit } from "../src/cli/music-edit.mjs";
import { compose } from "../src/cli/music.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRig } from "blockrig";
import { humanScale, auraDance, poseAt } from "blockrig/video";

test("CTF: storefronts follow R15 BodyHeightScale and HeadScale without changing when the actor bends", () => {
  const rig = createRig({ scale: { height: 1.2, head: 0.9 } });
  const m = humanScale(rig);
  const expected = rig.jointPosition("Neck").y + 1.2 * 0.9;
  assert.ok(Math.abs(m(1.75) - expected) < 1e-5);
  rig.nudgeJoint("UpperTorso", -0.8, 0, 0);
  rig.object.position.y = 6;
  assert.equal(humanScale(rig)(3), m(3));
  assert.ok(Math.abs(humanScale(5.1)(0.95) - 2.769) < 0.001);
  assert.throws(() => humanScale(0), RangeError);
  assert.throws(() => humanScale(5, -1), RangeError);
});

test("CTF: R15 aura emote rolls the arms on alternating beats and holds the seated pose on seek", () => {
  const rig = createRig(), clip = auraDance({ bpm: 120 });
  assert.equal(clip.length, 4);
  const wrist = t => {
    poseAt(rig, [{ clip }], t);
    return rig.jointPosition("RightHand").toArray();
  };
  const high = wrist(0.5);
  assert.ok(Math.abs(high[1] - wrist(1)[1]) > 0.5);
  const sit = wrist(3.5);
  assert.ok(Math.abs(rig.jointPosition("RightLowerLeg").z) > 0.6);
  assert.deepEqual(wrist(0.5), high);
  assert.deepEqual(wrist(3.5), sit);
  assert.throws(() => auraDance({ bpm: 0 }), RangeError);
});

test("CTF: export a clean outro or replace just the guide with a cued local track", () => {
  const story = { music: [{ fromShot: "s01" }, { fromShot: "s13" }] };
  assert.equal(musicEdit([], story), null);
  assert.deepEqual(musicEdit(["--track", "s13", "none"], story), { index: 1, suffix: "-clean", file: null });
  const edit = musicEdit(["--track", "s13", "package.json", "--offset", "8.4"], story);
  assert.equal(edit.index, 1);
  assert.equal(edit.offset, 8.4);
  assert.throws(() => musicEdit(["--track", "s11", "none"], story));
  assert.throws(() => musicEdit(["--track", "s13", "package.json", "--offset", "-1"], story));
});

test("CTF: the 130 BPM guide keeps the first hit on the same word and changes the dance tempo", () => {
  const [a] = compose("phonk-130", 2, 4);
  const [b] = compose("phonk", 2, 4);
  assert.deepEqual(a.slice(0, 38400), b.slice(0, 38400));
  const energy = start => a.slice(start, start + 4800).reduce((sum, x) => sum + x * x, 0);
  assert.ok(energy(38400) > 5 * energy(33600));
  assert.notDeepEqual(a.slice(60000), b.slice(60000));
});

test("CTF: the Pacu Jalur R15 dance alternates hands, opens wide and holds the lifted finish on seek", () => {
  const rig = createRig(), clip = auraDance({ bpm: 120, style: "pacu" });
  assert.equal(clip.length, 7);
  function hands(beat) {
    poseAt(rig, [{ clip }], beat / 2);
    return ["LeftHand", "RightHand"].map(j => rig.jointPosition(j).clone());
  }
  const [left, right] = hands(0), [nextLeft, nextRight] = hands(1);
  assert.ok(right.y > left.y + 1 && nextLeft.y > nextRight.y + 1);
  const [a, b] = hands(6);
  assert.ok(a.x - b.x > 4);
  const raised = hands(10);
  assert.ok(rig.rootOffset[1] > 1.8 && raised[1].y > rig.jointPosition("Neck").y);
  assert.deepEqual(hands(0), [left, right]);
  assert.deepEqual(hands(10), raised);
});
