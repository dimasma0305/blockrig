import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRig } from "blockrig";
import { createKeyTrack, reachHand } from "blockrig/video";

test("CTF: IKControl-style targets place the GripAttachment on the actual key in world space", () => {
  for (const side of ["Left", "Right"]) {
    const rig = createRig({ shape: "child" });
    rig.object.position.set(4, .2, -5);
    rig.object.rotation.y = 2.1;
    rig.object.scale.setScalar(1.25);
    const grip = rig.attachTo(new THREE.Group(), side + "GripAttachment");
    const target = rig.jointPosition(side + "UpperArm").add(new THREE.Vector3(.18, -.9, -.62));
    const error = reachHand(rig, side, target);
    assert.ok(error < 1e-5);
    assert.ok(grip.getWorldPosition(new THREE.Vector3()).distanceTo(target) < 1e-5);
    assert.ok(reachHand(rig, side, target.clone().addScalar(10)) > 10);
    rig.dispose();
  }
});

test("CTF: a key moves with the typing hand and the supplied finger Bone returns to rest on seek", () => {
  const finger = new THREE.Bone(), rest = finger.quaternion.clone();
  const key = i => new THREE.Vector3(i, 3, 0);
  const sample = createKeyTrack([{ at: .2, key: 2 }, { at: .65, key: 1 }], key, { finger: [finger], travel: .025 });
  const press = sample(.2);
  assert.equal(press.key, 2);
  assert.ok(Math.abs(press.depth - .025) < 1e-6);
  assert.ok(press.target.distanceTo(key(2).setY(3 - press.depth)) < 1e-6);
  assert.ok(finger.quaternion.angleTo(rest) > .1);
  const later = sample(.65);
  assert.equal(later.key, 1);
  const hover = sample(.42);
  assert.ok(hover.depth === 0 && hover.target.y > 3 && hover.target.x < 2 && hover.target.x > 1);
  assert.ok(finger.quaternion.angleTo(rest) < 1e-6);
  assert.deepEqual(sample(.2), press);
  assert.ok(sample(2).target.y > 3);
  assert.throws(() => createKeyTrack([], key), RangeError);
});

test("CTF close-up: a tilted hand touches the key with its front edge and clears the display", () => {
  const rig = createRig();
  rig.object.rotation.y = Math.PI;
  const contact = new THREE.Vector3(0, -.15, -.49);
  const marker = rig.weld(new THREE.Group(), "LeftHand", { c0: [...contact.toArray(), 1,0,0, 0,1,0, 0,0,1] });
  const target = new THREE.Vector3(-.68, 2.76, -1.24);
  const orientation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), -.46);
  const error = reachHand(rig, "Left", target, { orientation, contact });
  assert.ok(error < 1e-5);
  assert.ok(marker.getWorldPosition(new THREE.Vector3()).distanceTo(target) < 1e-5);
  const box = new THREE.Box3().setFromObject(rig.parts.LeftHand);
  assert.ok(box.min.z > -1.5 && box.min.y >= 2.759);
  rig.dispose();
});
