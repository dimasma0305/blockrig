import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { shoot, planShot, cameraIntent, checkFraming } from "../src/video/index.js";

const cam = (c) => { const k = new THREE.PerspectiveCamera(c.fov, 9 / 16, 0.1, 500); k.position.copy(c.pos); k.lookAt(c.target); k.updateMatrixWorld(); return k; };
const person = (x, z, facing) => ({ head: new THREE.Vector3(x, 4.5, z), forward: facing.clone().normalize() });

test("shoot: a close-up passes the framing check (on screen, clear of the captions, facing the camera)", () => {
  const scene = { subjects: { her: person(0, 0, new THREE.Vector3(0, 0, 1)) }, floor: 0 };
  const c = shoot({ type: "close", subject: "her" }, scene);
  assert.ok(c.pos.z > 0, "in front of her");
  assert.deepEqual(checkFraming(cam(c), [{ name: "her", ...scene.subjects.her, speaking: true }]), []);
  assert.deepEqual(c.issues, []);
});

test("shoot: finds an angle around something hiding the face (a laptop lid in front of her)", () => {
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.1)); lid.position.set(0, 4.2, 1.2); lid.updateMatrixWorld();
  const scene = { subjects: { her: person(0, 0, new THREE.Vector3(0, 0, 1)) }, floor: 0, occluders: [lid] };
  const c = shoot({ type: "close", subject: "her" }, scene);
  assert.ok(!c.issues.some((i) => /hidden/.test(i)), c.issues.join(", "));
  const r = new THREE.Raycaster(c.pos, scene.subjects.her.head.clone().sub(c.pos).normalize());
  r.far = c.pos.distanceTo(scene.subjects.her.head) - 0.35;
  assert.equal(r.intersectObject(lid).length, 0, "the lid is not between the camera and her face");
});

test("shoot: never under the floor, even for a low angle on someone sitting", () => {
  const scene = { subjects: { him: { head: new THREE.Vector3(0, 1.6, 0), forward: new THREE.Vector3(0, 0, 1) } }, floor: 0 };
  const c = shoot({ type: "lowAngle", subject: "him" }, scene);
  assert.ok(c.pos.y >= 0.4, `camera at y ${c.pos.y.toFixed(2)}`);
});

test("shoot: a two-shot keeps both faces in; an over-the-shoulder looks from behind the other person", () => {
  const scene = { subjects: { me: person(-1.5, 0, new THREE.Vector3(1, 0, 0.3)), her: person(1.5, 0, new THREE.Vector3(-1, 0, 0.3)) }, floor: 0 };
  const two = shoot({ type: "twoShot", subjects: ["me", "her"] }, scene);
  assert.deepEqual(checkFraming(cam(two), ["me", "her"].map((n) => ({ name: n, ...scene.subjects[n], speaking: true }))).filter((i) => i.problem !== "small"), []);
  const os = shoot({ type: "overShoulder", subject: "her", other: "me" }, scene);
  assert.ok(os.pos.x < -1.5, "behind me (I'm at x -1.5, she is at +1.5)");
  assert.deepEqual(checkFraming(cam(os), [{ name: "her", ...scene.subjects.her, speaking: true }]), []);
});

test("planShot: the camera follows a walking subject and pushes in", () => {
  const at = (p) => ({ subjects: { me: person(-6 + 12 * p, 0, new THREE.Vector3(1, 0, 0)) }, floor: 0 });
  const plan = planShot({ type: "tracking", subject: "me", push: 0.3 }, at);
  const a = plan(0), b = plan(1), h0 = at(0).subjects.me.head, h1 = at(1).subjects.me.head;
  assert.ok(b.pos.x - a.pos.x > 7, "tracked along the walk");
  assert.ok(a.pos.y > h0.y && b.pos.y > h1.y, "a tracking shot looks a little down");
  assert.ok(b.pos.distanceTo(at(1).subjects.me.head) < a.pos.distanceTo(at(0).subjects.me.head), "closer at the end: a push in");
});

test("cameraIntent: story notes become shot intents", () => {
  const names = { me: "hero", her: "xor", him: "dad" };
  assert.deepEqual(cameraIntent("close on her", names), { type: "close", push: 0, subject: "xor" });
  assert.deepEqual(cameraIntent("over my shoulder onto her", names), { type: "overShoulder", subject: "xor", other: "hero", push: 0 });
  assert.deepEqual(cameraIntent("push in on the two of us", names), { type: "twoShot", push: 0.35, subjects: ["hero", "xor"] });
  assert.equal(cameraIntent("tracking beside me", names).type, "tracking");
  assert.equal(cameraIntent("low angle on him", names).subject, "dad");
  assert.equal(cameraIntent("close on the screen", names), null);
});

test("shoot: over the shoulder, the foreground person never hides the face we're looking at", () => {
  const me = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(2, 5, 1.2)); body.position.set(0, 2.5, 0); me.add(body); me.position.set(-2, 0, 0); me.updateMatrixWorld(true);
  const scene = { subjects: { me: { head: new THREE.Vector3(-2, 4.5, 0), forward: new THREE.Vector3(1, 0, 0), root: me }, her: person(2, 0, new THREE.Vector3(-1, 0, 0)) }, floor: 0, occluders: [me] };
  const os = shoot({ type: "overShoulder", subject: "her", other: "me" }, scene);
  assert.ok(!os.issues.some((i) => /her: hidden/.test(i)), os.issues.join(", "));
  const r = new THREE.Raycaster(os.pos, scene.subjects.her.head.clone().sub(os.pos).normalize()); r.far = os.pos.distanceTo(scene.subjects.her.head) - 0.35;
  assert.equal(r.intersectObject(me, true).length, 0, "a clear line past my shoulder to her face");
  assert.ok(os.pos.x < -2, "still from behind me");
});

test("planShot: checks the whole shot, not only its keys: a face passing behind a pillar mid-walk gets a new key", async () => {
  const { shotIssues } = await import("../src/video/index.js");
  const world = new THREE.Group(), pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 10, 1.2)); pillar.position.set(0, 5, 5); world.add(pillar); world.updateMatrixWorld(true);
  const at = (p) => ({ subjects: { me: person(-6 + 12 * p, 0, new THREE.Vector3(0, 0, 1)) }, floor: 0, occluders: [world] });
  const intent = { type: "medium", subject: "me" };
  const plan = planShot(intent, at);
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const c = plan(t);
    assert.ok(!shotIssues(intent, at(t), c).some((x) => /hidden/.test(x)), `hidden behind the pillar at t ${t.toFixed(2)}`);
  }
  assert.ok(plan.keys.length > 2, "a key was added where the pillar got in the way");
});

test("over the shoulder: the shoulder sits at the side, not over the middle; a face turned away gets a camera that sees it", async () => {
  const { shoot, shotIssues } = await import("../src/video/index.js");
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // she walks in from far away towards him: his head never a blob over the middle of the frame
  const far = { subjects: { me: { head: V3(0, 3, 0), forward: V3(0, 0, 1) }, her: { head: V3(0, 4.5, 10), forward: V3(0, 0, -1) } }, floor: 0 };
  const a = shoot({ type: "overShoulder", subject: "her", other: "me" }, far);
  assert.ok(!a.issues.some((x) => /foreground/.test(x)), a.issues.join(", "));
  // she sits beside him facing her desk (+X), away from his shoulder: the camera goes round to her face
  const seated = { subjects: { me: { head: V3(0, 3, 0), forward: V3(1, 0, 0) }, her: { head: V3(0, 3, 3), forward: V3(1, 0, 0) } }, floor: 0 };
  const b = shoot({ type: "overShoulder", subject: "her", other: "me" }, seated);
  assert.ok(!b.issues.some((x) => /her: facing away/.test(x)), b.issues.join(", "));
  assert.deepEqual(shotIssues({ type: "overShoulder", subject: "her", other: "me" }, seated, b).filter((x) => /her:/.test(x) && /away|hidden/.test(x)), []);
});

test("shoot: nobody stands right in front of the lens (a bystander at the next table)", () => {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), room = new THREE.Group();
  const me = { head: V3(0, 4.5, 0), forward: V3(0, 0, 1) };
  const plain = shoot({ type: "medium", subject: "me" }, { subjects: { me }, floor: 0, occluders: [room] });
  // a person-sized box just in front of where the plain camera stands, off the line to the face
  const p = plain.pos.clone().lerp(me.head, 0.2); const guy = new THREE.Mesh(new THREE.BoxGeometry(2, 5, 1)); guy.name = "bystander";
  guy.position.set(p.x + 0.5, p.y - 1.5, p.z); room.add(guy);
  const c = shoot({ type: "medium", subject: "me" }, { subjects: { me }, floor: 0, occluders: [room] });
  assert.ok(!c.issues.some((x) => /in front of the lens/.test(x)), c.issues.join(", "));
  assert.ok(c.pos.distanceTo(plain.pos) > 0.5, "the camera moved");
});
