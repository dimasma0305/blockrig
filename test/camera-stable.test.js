// Camera fixes from examples/sekai (2026-12-04): laptop shots that cut the screen off, a guard that jumped between
// fixes frame to frame, shake that read as flicker.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { screenShot, screenRect, shakeOffset, guardShot, guardCamera, useDevice, checkFraming, subjectLights } from "../src/video/index.js";

const land = (q, c, aspect = 9 / 16) => {
  const f = c.target.clone().sub(c.pos).normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const d = q.clone().sub(c.pos), z = d.dot(f), tv = Math.tan((c.fov * Math.PI) / 360);
  return { x: (d.dot(r) / (z * tv * aspect) + 1) / 2, y: (1 - d.dot(u) / (z * tv)) / 2, z };
};

test("screenShot: every corner of a turned, tilted laptop screen inside the safe frame", () => {
  // a laptop's screen: 2.2 x 1.38 studs, turned to face -X and leaned back 22 degrees
  const lap = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.38)); lap.position.set(12, 3, -4); lap.rotation.set(-0.38, -Math.PI / 2, 0, "YXZ"); lap.updateMatrixWorld(true);
  for (const [yaw, pitch] of [[0, 0.1], [-0.4, 0.3], [0.5, 0.05]]) {
    const c = screenShot(lap, { yaw, pitch, fill: 0.85 }), qs = screenRect(lap).corners.map((q) => land(q, c));
    for (const q of qs) { assert.ok(q.z > 0); assert.ok(q.x > 0.03 && q.x < 0.85, `x ${q.x}`); assert.ok(q.y > 0.09 && q.y < 0.6, `y ${q.y}`); }
    const w = Math.max(...qs.map((q) => q.x)) - Math.min(...qs.map((q) => q.x)), h = Math.max(...qs.map((q) => q.y)) - Math.min(...qs.map((q) => q.y));
    assert.ok(w > 0.55 || h > 0.4, `the screen fills the frame (${w.toFixed(2)} x ${h.toFixed(2)})`);
  }
});

test("shake is smooth: neighbouring frames move a little, never a jump", () => {
  let worst = 0, prev = shakeOffset(0, 0.1, 3);
  for (let f = 1; f < 300; f++) { const o = shakeOffset(f / 30, 0.1, 3); worst = Math.max(worst, o.distanceTo(prev)); prev = o; }
  assert.ok(worst < 0.03, `largest step between frames ${worst}`);
  assert.ok(shakeOffset(1.3, 0.1, 3).length() > 0);
});

test("guardShot: a crane past a wall gets one continuous fix, not a flip per frame", () => {
  const scene = new THREE.Scene(), wall = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 1), new THREE.MeshBasicMaterial()); wall.position.set(0, 3, 5); wall.name = "wall"; scene.add(wall); scene.updateMatrixWorld(true);
  const sample = (q) => ({ cam: { pos: new THREE.Vector3(-8 + 16 * q, 3, 12), target: new THREE.Vector3(0, 2, 0), fov: 45, shake: 0 }, opts: { solids: [scene] } });
  const at = (p) => guardShot("crane", p, sample).pos;
  // a glide, never a jump: no frame's step differs much from the step before it (a flip was a 5+ stud change)
  const P = Array.from({ length: 91 }, (_, f) => at(f / 90));
  let jerk = 0, step = 0;
  for (let f = 2; f <= 90; f++) { const a1 = P[f].clone().sub(P[f - 1]), a0 = P[f - 1].clone().sub(P[f - 2]); jerk = Math.max(jerk, a1.distanceTo(a0)); step = Math.max(step, a1.length()); }
  assert.ok(jerk < 0.15, `largest change of step ${jerk.toFixed(2)} studs`);
  assert.ok(step < 1, `largest step ${step.toFixed(2)} studs`);
  const mid = guardShot("crane", 0.5, sample);
  assert.ok(mid.guarded?.length, "it did move the camera");
  assert.ok(Math.abs(mid.pos.z - 5) > 0.5 || mid.pos.z < 5, "not left inside the wall");
});

test("screenShot avoid: someone in front of the screen turns the angle until it is seen", () => {
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.38)); scr.position.set(0, 3, 0); scr.updateMatrixWorld(true); // faces +Z
  const user = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3, 1.2), new THREE.MeshBasicMaterial()); user.position.set(0, 3, 3); user.updateMatrixWorld(true);
  const plain = screenShot(scr, { yaw: 0, pitch: 0 }), seen = screenShot(scr, { yaw: 0, pitch: 0, avoid: [user] });
  const rc = new THREE.Raycaster(); rc.set(plain.pos, plain.screen.centre.clone().sub(plain.pos).normalize());
  assert.ok(rc.intersectObject(user).length > 0, "straight on, the user is in the way");
  rc.set(seen.pos, seen.screen.centre.clone().sub(seen.pos).normalize()); rc.far = seen.pos.distanceTo(seen.screen.centre);
  assert.equal(rc.intersectObject(user).length, 0, "the chosen angle sees past them");
  assert.ok(seen.angle, "it says which angle");
});

test("guardShot: a thin obstacle crossed in a few frames is still cleared on every frame", () => {
  const scene = new THREE.Scene(), slab = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 8), new THREE.MeshBasicMaterial()); slab.position.set(0, 6, 6); scene.add(slab); scene.updateMatrixWorld(true);
  // a crane rising through a canopy at y = 6 while looking at a point beyond it
  const sample = (q) => ({ cam: { pos: new THREE.Vector3(0, 3 + 6 * q, 8), target: new THREE.Vector3(0, 8, -6), fov: 45, shake: 0 }, opts: { solids: [scene] } });
  for (let f = 0; f <= 90; f++) {
    const c = guardShot("canopy", f / 90, sample), p = c.pos;
    // inside the slab or closer to it than the near plane (0.3)
    const inside = Math.abs(p.x) < 4.3 && Math.abs(p.y - 6) < 0.45 && Math.abs(p.z - 6) < 4.3;
    assert.ok(!inside, `frame ${f}: the camera is inside the canopy at ${p.toArray().map((x) => x.toFixed(2))}`);
  }
});

test("screenShot avoid inside guardShot: a hand moving in and out of the line keeps one angle for the whole shot", () => {
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.38)); scr.position.set(0, 3, 0); scr.updateMatrixWorld(true);
  // a typing hand that is in front of the screen on every other sample
  const hand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.6), new THREE.MeshBasicMaterial()); hand.position.set(0, 3, 2.5);
  const angles = new Set();
  for (let f = 0; f <= 60; f++) {
    const p = f / 60;
    const view = guardShot("typing-hand", p, (q) => { hand.visible = Math.floor(q * 48) % 2 === 0; hand.updateMatrixWorld(true); return { cam: screenShot(scr, { yaw: 0, pitch: 0, p: q, push: 0.3, avoid: [hand] }) }; });
    angles.add(view.angle ? view.angle.join(",") : "straight");
  }
  assert.equal(angles.size, 1, `one angle, got ${[...angles].join(" | ")}`);
});

test("useDevice: a laptop's screen faces the person using it, the keys under their hands", () => {
  for (const ry of [0, Math.PI / 2, -Math.PI / 2, 2.3]) {
    const o = new THREE.Object3D(); o.rotation.y = ry; o.position.set(5, 0, -3);
    const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), handsAt = o.position.clone().addScaledVector(fwd, 1.2).add(new THREE.Vector3(0, 2.5, 0));
    const rig = { object: o, jointPosition: (_n, t) => t.copy(handsAt) };
    // (a stand-in for appDevice("laptop"), which draws its app on a canvas: its screen faces its +Z)
    const lap = new THREE.Group(); lap.userData.device = "laptop"; useDevice(lap, rig); lap.updateMatrixWorld(true);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(lap.matrixWorld), toUser = o.position.clone().sub(lap.position).setY(0).normalize();
    assert.ok(normal.setY(0).normalize().dot(toUser) > 0.9, `the screen faces them (ry ${ry})`);
    assert.ok(lap.position.distanceTo(handsAt) < 0.6, "under their hands");
  }
});

test("guardCamera faces: the whole head in the frame, not just its middle on the edge", () => {
  const face = new THREE.Vector3(0, 5, 0);
  // a close camera whose aim leaves the face near the top edge
  const cam = { pos: new THREE.Vector3(0, 3.5, 4), target: new THREE.Vector3(0, 3.4, 0), fov: 52, shake: 0 };
  const g = guardCamera(cam, { faces: [face] });
  const q0 = land(face, cam); assert.ok(q0.y > 0 && q0.y < 0.19, "before: the face's middle is in, the top of the head is not");
  const q = land(face, g), tv = Math.tan((52 * Math.PI) / 360), half = 0.75 / (2 * q.z * tv);
  assert.ok(q.y - half > 0.05, `the top of the head is inside (face at ${q.y.toFixed(2)}, half ${half.toFixed(2)})`);
});

test("checkFraming: a head cut by the frame's top is reported", () => {
  const camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.1, 100); camera.position.set(0, 3.5, 4); camera.lookAt(0, 3.2, 0); camera.updateMatrixWorld(true);
  const head = new THREE.Vector3(0, 5.15, 0);
  const issues = checkFraming(camera, [{ name: "me", head, important: true }]);
  assert.ok(issues.some((i) => i.problem === "cut"), JSON.stringify(issues));
});

test("subjectLights: the key on the camera's side of the subject, the rim behind them, off with no subject", () => {
  const scene = new THREE.Scene(), l = subjectLights(scene);
  const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 100); camera.position.set(0, 5, 10); camera.lookAt(0, 4, 0); camera.updateMatrixWorld(true);
  const head = new THREE.Vector3(0, 4.5, 0);
  l.update(camera, [head], { night: true });
  assert.ok(l.key.position.z > head.z + 2, "key in front"); assert.ok(l.rim.position.z < head.z - 2, "rim behind");
  assert.ok(l.key.intensity > 0 && l.rim.intensity > l.key.intensity, "night: a strong rim");
  l.update(camera, []); assert.equal(l.key.intensity + l.rim.intensity + l.fill.intensity, 0);
});
