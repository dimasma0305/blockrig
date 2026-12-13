// blockrig/video devices: appDevice, holdDevice, appScreenOn (the app screens in the 3D scene, with BlockRig rigs).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { appDevice, holdDevice, appScreenOn, setCanvasFactory } from "../src/video/index.js";
import { createRig } from "../src/index.js";

const texts = [];
setCanvasFactory((w, h) => {
  const state = { font: "10px a" };
  const g = new Proxy({}, { get(_, k) { if (k === "canvas") return { width: w, height: h }; if (k === "fillText") return (s) => texts.push(String(s)); if (k === "measureText") return (s) => ({ width: String(s).length * 5 });
    if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} }); if (k in state) return state[k]; return () => {}; }, set(_, k, v) { state[k] = v; return true; } });
  return { width: w, height: h, getContext: () => g };
});

test("appDevice: a phone wraps a plain app in its system bars; a laptop stands on its base with the screen up", () => {
  texts.length = 0;
  const phone = appDevice("iphone", { app: "x", post: { name: "Leo", text: "gm" } });
  assert.ok(texts.includes("9:41") && texts.includes("Leo"), "iPhone bars around the X app");
  assert.ok(phone.userData.noCollide, "a handheld device never blocks the staging check");
  texts.length = 0; phone.show({ app: "whatsapp", title: "Mom", messages: [{ from: "them", text: "dinner" }] }, 1); assert.ok(texts.includes("Mom"));
  const laptop = appDevice("laptop", { app: "terminal", os: "linux", lines: [{ cmd: "id" }] }); laptop.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(laptop); assert.ok(b.min.y > -0.01 && b.max.y > 1.2, "on y = 0, the lid up");
  const sp = new THREE.Vector3(); laptop.screen.getWorldPosition(sp); assert.ok(sp.y > 0.5, "the screen on the open lid");
  assert.throws(() => appDevice("toaster"), /no device "toaster"/);
});

test("CTF: optional laptop keycaps keep the screen at the original hand anchor", () => {
  const base = appDevice("laptop");
  const detailed = appDevice("laptop", null, { detailed: true });
  assert.ok(!base.getObjectByName("Keycaps"));
  assert.equal(detailed.getObjectByName("Keycaps").count, 65);
  assert.deepEqual(base.screen.getWorldPosition(new THREE.Vector3()), detailed.screen.getWorldPosition(new THREE.Vector3()));
});

test("holdDevice: at the hand, turned to the camera or to the holder, following the rig", () => {
  const rig = createRig({}), phone = appDevice("iphone", { app: "instagram" });
  rig.object.position.set(5, 0, 2); rig.object.rotation.y = Math.PI / 2; rig.object.updateMatrixWorld(true);
  holdDevice(phone, rig); const hand = rig.jointPosition("RightHand", new THREE.Vector3());
  assert.ok(phone.position.distanceTo(hand) < 1.6, "near the hand");
  assert.ok(phone.position.x > hand.x, "out in front (the rig faces +X here)");
  assert.equal(phone.rotation.y, Math.PI / 2, "the screen faces out");
  holdDevice(phone, rig, { toward: "self" }); assert.ok(Math.abs(phone.rotation.y - (Math.PI / 2 + Math.PI)) < 1e-9, "turned to the holder");
});

test("appScreenOn: an app laid flush on a model's own display", () => {
  const scene = new THREE.Scene(), monitor = new THREE.Group(); scene.add(monitor);
  const panelMesh = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 0.1)); panelMesh.position.set(0, 2, 0); monitor.add(panelMesh);
  const screen = appScreenOn(monitor, { app: "windows" }, new THREE.Vector3(0, 0, 1));
  assert.ok(screen, "found the display"); assert.ok(screen.parent === scene, "in the scene, in world space");
  assert.ok(Math.abs(screen.position.y - 2) < 1e-6 && screen.position.z > 0.05, "centred on the front face, just in front");
  assert.equal(appScreenOn(new THREE.Group(), { app: "x" }, new THREE.Vector3(0, 0, 1)), null, "no display: null");
});
