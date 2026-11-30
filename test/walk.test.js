import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { walkPath, walkAlong, solidBoxes, shoot } from "../src/video/index.js";

const box = (w, h, d, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); (parent ?? new THREE.Group()).add(m); return m; };

test("walkPath: goes around a table standing between the start and the end, never through it", () => {
  const room = new THREE.Group(), table = box(6, 2.6, 3, 0, 1.3, 0, room);
  const from = new THREE.Vector3(-8, 0, 0.3), to = new THREE.Vector3(8, 0, -0.2);
  const path = walkPath(from, to, { obstacles: [room], radius: 1.1 });
  assert.ok(path.length > 2, "a detour");
  assert.ok(path[0].equals(from) && path[path.length - 1].equals(to));
  const tb = new THREE.Box3().setFromObject(table);
  for (let t = 0; t <= 1; t += 0.01) {
    const { pos } = walkAlong(path, t), q = new THREE.Vector3(pos.x, 1.3, pos.z);
    assert.ok(tb.distanceToPoint(q) >= 1.0, `inside the table at t ${t.toFixed(2)} (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)})`);
  }
});

test("walkPath: a rug on the floor doesn't block; walkAlong faces the way it walks", () => {
  const room = new THREE.Group(); box(8, 0.05, 8, 0, 0.025, 0, room);
  const path = walkPath(new THREE.Vector3(-8, 0, 0), new THREE.Vector3(8, 0, 0), { obstacles: [room] });
  assert.equal(path.length, 2, "straight over the rug");
  const w = walkAlong(path, 0.5);
  assert.ok(Math.abs(w.pos.x) < 1e-6 && Math.abs(w.heading - Math.PI / 2) < 1e-6, "halfway, facing +X");
  assert.equal(w.length, 16);
});

test("solidBoxes / planShots: small moving things never decide a shot; every tab gets the same plans", async () => {
  const { planShots } = await import("../src/video/index.js");
  const town = new THREE.Group(), bird = box(0.4, 0.2, 0.4, 0, 4.5, 3, town); box(6, 6, 1, 0, 3, -6, town);
  assert.equal(solidBoxes([town]).length, 1, "the bird is too small to count");
  const scene = () => ({ subjects: { me: { head: new THREE.Vector3(0, 4.5, 0), forward: new THREE.Vector3(0, 0, 1) } }, floor: 0, occluders: [town] });
  const a = shoot({ type: "medium", subject: "me" }, scene()); bird.position.x = 0.3; town.updateMatrixWorld(true);
  const b = shoot({ type: "medium", subject: "me" }, scene());
  assert.ok(a.pos.distanceTo(b.pos) < 1e-9, "the bird moved, the camera stayed");
  const plans = planShots([{ id: "s1", intent: { type: "medium", subject: "me" }, sceneAt: scene }, { id: "s2", intent: null, sceneAt: scene }]);
  assert.ok(plans.has("s1") && !plans.has("s2"));
  town.visible = false; assert.equal(solidBoxes([town]).length, 0, "hidden: not there");
});

test("keepApart: two people walking side by side never stand inside each other; a seated one stays put", async () => {
  const { keepApart, bodyRadius } = await import("../src/video/index.js");
  const { createRig } = await import("../src/index.js");
  const a = createRig({}), b = createRig({}), c = createRig({});
  assert.ok(Math.abs(bodyRadius(a) - 2) < 0.01, "a blocky body is ~4 studs across");
  a.object.position.set(0, 0, 0); b.object.position.set(0, 0, 1.7);
  keepApart([a, b]);
  assert.ok(a.object.position.distanceTo(b.object.position) >= 4.2 - 1e-9);
  assert.ok(Math.abs(a.object.position.z + b.object.position.z - 1.7) < 1e-9, "they share the move");
  c.object.position.set(10, 0, 0); c.object.userData.contact = { seated: true }; a.object.position.set(9, 0, 0);
  keepApart([a, c]);
  assert.equal(c.object.position.x, 10, "the seated one stays");
  assert.ok(Math.abs(a.object.position.x - (10 - 4.2)) < 1e-9);
});

test("segmentHits: a box around the face (a tall chair behind a seated head) is not in front of it", async () => {
  const { segmentHits } = await import("../src/video/index.js");
  const g = new THREE.Group(); box(2, 6, 2, 0, 3, -0.5, g); const wall = box(4, 4, 0.3, 0, 4, 3, g);
  const face = new THREE.Vector3(0, 4.5, 0), cam = new THREE.Vector3(0, 4.5, 10);
  assert.equal(segmentHits(solidBoxes([g]), cam, face, null, 0.05, 0.35)?.owner, wall, "the wall in front still hides it");
  wall.visible = false;
  assert.equal(segmentHits(solidBoxes([g]), cam, face, null, 0.05, 0.35), null, "her own chair does not");
});
