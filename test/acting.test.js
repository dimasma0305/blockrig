import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRig } from "../src/rig.js";
import { lookAt, talkBeats } from "../src/video/acting.js";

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
