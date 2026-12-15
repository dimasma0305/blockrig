import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRig, meshFromGeometry } from "blockrig";
import { applyCamera, createTimeline, directStory, eyePosition, hideForPOV, povCamera } from "blockrig/video";

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const close = (a, b) => assert.ok(a.distanceTo(b) < 1e-6, a.toArray() + " vs " + b.toArray());

for (const rigType of ["R15", "R6"]) {
  test(rigType + " POV follows Head.FaceCenterAttachment and CFrame.LookVector through the stage and parent", t => {
    const rig = createRig({ rigType, scale: { head: 1.3 } });
    t.after(() => rig.dispose());
    const parent = new THREE.Group();
    parent.add(rig.object);
    parent.rotation.y = .65;
    parent.position.set(4, 1, -3);
    rig.setJoint("Neck", .25, -.55, .4);
    const eyes = new THREE.Group();
    rig.attachTo(eyes, "FaceCenterAttachment");
    const cam = new THREE.PerspectiveCamera();
    const view = povCamera(rig);
    close(view.pos, eyes.getWorldPosition(v()));
    applyCamera(cam, view, 0);
    close(cam.getWorldDirection(v()), v(0, 0, -1).transformDirection(rig.head.matrixWorld));
    assert.ok(Math.abs(v(1, 0, 0).applyQuaternion(cam.quaternion).y) < 1e-6);
    applyCamera(cam, povCamera(rig, { horizon: false }), 0);
    close(v(0, 1, 0).applyQuaternion(cam.quaternion), v(0, 1, 0).transformDirection(rig.head.matrixWorld));
    rig.resetPose();
    parent.rotation.y = 0;
    const straight = povCamera(rig);
    close(straight.target.clone().sub(straight.pos).normalize(), v(0, 0, 1));
  });
}

test("POV uses a custom head attachment, respects scaled offsets and tracks a moving actor without moving the lens", t => {
  const rig = createRig({ scale: { head: 1.4 } }), other = createRig();
  t.after(() => { rig.dispose(); other.dispose(); });
  const g = new THREE.BoxGeometry(1, 1, 1);
  rig.setHead(meshFromGeometry(g), { attachments: { NeckRigAttachment: [0,-.4,0], FaceCenterAttachment: [.1,.2,-.25] } });
  g.dispose();
  const offset = v(.05,.1,-.1);
  other.object.position.set(3, .5, 6);
  const sample = () => povCamera(rig, { target: other, offset });
  const a = sample();
  close(a.pos, rig.head.localToWorld(v(.15,.7,-.35)));
  close(a.target, eyePosition(other));
  other.object.position.x = -2;
  const b = sample();
  close(a.pos, b.pos);
  assert.ok(a.target.distanceTo(b.target) > 4);
  other.object.position.x = 3;
  assert.deepEqual(sample(), a);
  close(offset, v(.05,.1,-.1));
});

test("Camera.FieldOfView uses 70 vertical degrees and clamps to 1..120, POV near plane resets on a normal cut", t => {
  const rig = createRig(), cam = new THREE.PerspectiveCamera();
  t.after(() => rig.dispose());
  const shot = povCamera(rig);
  assert.equal(shot.fov, 70);
  assert.equal(povCamera(rig, { fov: 150 }).fov, 120);
  assert.equal(povCamera(rig, { fov: 0 }).fov, 1);
  const above = shot.pos.clone().add(v(0, 3, 0));
  applyCamera(cam, povCamera(rig, { target: above, near: .04 }), 0);
  close(cam.getWorldDirection(v()), v(0,1,0));
  assert.equal(cam.near, .04);
  applyCamera(cam, { pos: v(0,1,5), target: v(), fov: 50, shake: 0 }, 1);
  assert.equal(cam.near, .3);
  close(cam.up, v(0,1,0));
  assert.throws(() => povCamera(rig, { near: 0 }), RangeError);
  assert.throws(() => povCamera(rig, { target: shot.pos }), RangeError);
  assert.throws(() => povCamera(rig, { fov: NaN }), RangeError);
});

test("POV dialogue holds eye height above captions across vertical FOVs, camera roll and aspect ratios", t => {
  const rig = createRig(), target = v(2, 7, 8);
  t.after(() => rig.dispose());
  for (const aspect of [9 / 16, 16 / 9]) for (const fov of [38, 70, 100]) {
    const cam = new THREE.PerspectiveCamera(fov, aspect);
    const view = povCamera(rig, { target, fov, faceY: .4, roll: .15 });
    close(view.pos, eyePosition(rig));
    applyCamera(cam, view, 0);
    cam.updateMatrixWorld(true);
    const point = target.clone().project(cam);
    assert.ok(Math.abs(point.x) < 1e-6);
    assert.ok(Math.abs((1 - point.y) / 2 - .4) < 1e-6);
  }
  assert.throws(() => povCamera(rig, { faceY: -1 }), RangeError);
});

test("CameraMode.LockFirstPerson keeps the equipped Tool, hides hair and restores original layers after a seek", t => {
  const rig = createRig(), hat = new THREE.Mesh(), tool = new THREE.Group(), handle = new THREE.Mesh();
  t.after(() => rig.dispose());
  rig.attachTo(hat, "HatAttachment");
  tool.add(handle);
  rig.equipTool(tool);
  hat.layers.enable(4);
  const hand = rig.parts.RightHand;
  hand.visible = false;
  const restore = hideForPOV(rig);
  assert.equal(hat.layers.mask, 0);
  assert.equal(hand.layers.mask, 0);
  assert.equal(handle.layers.mask, 1);
  assert.equal(rig.object.visible, true);
  restore();
  assert.equal(hat.layers.mask, 17);
  assert.equal(hand.layers.mask, 1);
  assert.equal(hand.visible, false);
  const reset = hideForPOV(rig, { showBody: true });
  assert.equal(rig.parts.Head.layers.mask, 0);
  assert.equal(hat.layers.mask, 0);
  assert.equal(hand.layers.mask, 1);
  reset();
  assert.equal(rig.parts.Head.layers.mask, 1);
});

test("POV dialogue stages both actors even when only the listener was named in faces", () => {
  const plan = camera => directStory(createTimeline({ fps: 30, width: 1080, height: 1920,
    shots: [{ id: "a", minSeconds: 1, camera, faces: { sister: "angry" } }] })).shots.a;
  const a = plan("POV hero -> sister");
  assert.equal(a.lead, "hero");
  assert.equal(a.pair, true);
  assert.equal(a.pov.target, "sister");
  assert.equal(plan("POV sister +body").pov.showBody, true);
  assert.equal(plan("POV").lead, "sister");
  assert.equal(plan("wide shot").pov, undefined);
  assert.throws(() => plan("POV hero -> hero"), /itself/);
});
