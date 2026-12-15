import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRig } from "../src/rig.js";
import { lookAt, talkBeats, actingBeat, followThrough } from "../src/video/acting.js";

const faceDir = (rig) => { rig.object.updateMatrixWorld(true); const h = rig.object.getObjectByName("Head") ?? rig.parts.Head; return new THREE.Vector3(0, 0, -1).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion())); };
const headPos = (rig) => new THREE.Box3().setFromObject(rig.parts.Head).getCenter(new THREE.Vector3());

test("acting: lookAt turns the head towards a point to the side, and up", () => {
  for (const side of [1, -1]) {
    const rig = createRig(); rig.object.updateMatrixWorld(true);
    const h = headPos(rig), f0 = faceDir(rig);
    const right = new THREE.Vector3().crossVectors(f0, new THREE.Vector3(0, 1, 0)).normalize();
    const target = h.clone().addScaledVector(f0, 4).addScaledVector(right, 3 * side).add(new THREE.Vector3(0, 1.2, 0));
    const before = faceDir(rig).dot(target.clone().sub(h).normalize());
    assert.ok(lookAt(rig, target));
    const f1 = faceDir(rig), after = f1.dot(target.clone().sub(headPos(rig)).normalize());
    assert.ok(after > before + 0.1, `side ${side}: ${before} -> ${after}`);
    assert.ok(f1.y > f0.y, "looks up a little");
  }
});

test("acting: lookAt gives up on someone behind; talkBeats nods on a word only", () => {
  const rig = createRig(); rig.object.updateMatrixWorld(true);
  const h = headPos(rig), f0 = faceDir(rig);
  assert.equal(lookAt(rig, h.clone().addScaledVector(f0, -5)), null);
  const words = [{ start: 1, end: 1.4 }];
  assert.equal(talkBeats(rig, words, 0.2), 0);
  assert.ok(talkBeats(createRig(), words, 1.1) > 0.5);
});

test("Santa CTF: Motor6D neck sway and nod release without a POV jump after Me!", () => {
  const rig = createRig();
  const sample = (t, words = [{ start: 0 }]) => {
    rig.resetPose();
    talkBeats(rig, words, t, { amount: 1.04 });
    return rig.head.getWorldQuaternion(new THREE.Quaternion());
  };
  const after = sample(37 / 60);
  assert.ok(sample(36 / 60).angleTo(after) < .01, "frames 392–393");
  assert.ok(sample(.5).angleTo(sample(.5 + 1e-6)) < 1e-5, "nod tail");
  const phrase = [{ start: 1, end: 1.2 }, { start: 1.3, end: 1.7 }];
  for (const t of [.9, 1.5, 2]) {
    assert.ok(sample(t - 1e-6, phrase).angleTo(sample(t + 1e-6, phrase)) < 1e-5, "continuous at " + t);
  }
  assert.ok(sample(.08).angleTo(after) > .07, "retain the emphasis");
  assert.deepEqual(sample(37 / 60).toArray(), after.toArray(), "seek independently of the prior frame");
  rig.dispose();
});

test("CTF crowd: FaceControls eyes anticipate the head, settle on the target and blink on a separate clock", () => {
  const rig = createRig();
  rig.object.updateMatrixWorld(true);
  const target = headPos(rig).add(new THREE.Vector3(2, 0, 4));
  const sample = (t, clock = 0) => {
    rig.resetPose();
    actingBeat(rig, t, { target, cue: 1, breath: 0, expression: "neutral", clock, seed: 4 });
    const { EyesLookLeft, LeftEyeClosed } = rig.faceControls;
    return [faceDir(rig).x, EyesLookLeft, LeftEyeClosed];
  };
  const anticipation = sample(.95);
  assert.ok(Math.abs(anticipation[0]) < 1e-5 && anticipation[1] > .4);
  assert.ok(sample(1.45)[0] > .18);
  assert.deepEqual(sample(.95), anticipation);
  let blink = 0;
  for (let frame = 0; frame < 180; frame++) blink = Math.max(blink, sample(1, frame / 60)[2]);
  assert.ok(blink > .9);
  rig.dispose();
});

test("CTF rank reveal: the body prepares, recoils and settles independently of render order", () => {
  const rig = createRig();
  const sample = (t, seed = 3, breath = 0) => {
    rig.resetPose();
    actingBeat(rig, t, { cue: 1, reaction: 1, seed, breath });
    return faceDir(rig).toArray();
  };
  const peak = sample(1.08);
  assert.ok(sample(.92)[1] * peak[1] < 0);
  assert.ok(Math.abs(sample(2)[1]) < 1e-6);
  assert.deepEqual(sample(1.08), peak);
  assert.notDeepEqual(sample(.1, 4, 1), sample(.1, 3, 1));
  rig.dispose();
});

test("CTF hair and loose clothes: attachment pivot stays fixed through a gust, stride and reverse seek", () => {
  const item = new THREE.Group(), pivot = new THREE.Vector3(.3,.65,-.4);
  item.position.set(2, 3, 1);
  item.rotation.set(.7, .1, .2);
  item.scale.set(1, .75, .9);
  // Three r128 reads matrixWorld directly in localToWorld.
  item.updateMatrixWorld(true);
  const origin = item.localToWorld(pivot.clone()), rest = item.quaternion.clone();
  const update = followThrough(item, { pivot });
  update(.8, { wind: .7, cycles: .41, cue: .72 });
  assert.ok(item.localToWorld(pivot.clone()).distanceTo(origin) < 1e-6);
  const q = item.quaternion.clone();
  assert.ok(rest.angleTo(q) > .005);
  update(9, { weight: 0 });
  assert.ok(rest.angleTo(item.quaternion) < 1e-6);
  update(.8, { wind: .7, cycles: .41, cue: .72 });
  assert.ok(item.quaternion.angleTo(q) < 1e-6);
});
