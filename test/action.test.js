// blockrig/video action.js: the swing is a real pendulum, slow motion stays continuous (examples/sekai, 2026-12-04).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { pendulum, speedRamp, fovPunch, impactShake, chaseCam } from "../src/video/index.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

test("pendulum: the rope keeps its length, the bottom is lowest and fastest, the ends are where asked", () => {
  const anchor = V(0, 40, 0), from = V(20, 30, 0), to = V(-20, 30, 0);
  const L = from.distanceTo(anchor);
  for (let u = 0; u <= 1; u += 0.05) assert.ok(Math.abs(pendulum(anchor, from, to, u).grip.distanceTo(anchor) - L) < 1e-6);
  assert.ok(pendulum(anchor, from, to, 0).grip.distanceTo(from) < 1e-6 && pendulum(anchor, from, to, 1).grip.distanceTo(to) < 1e-6);
  const mid = pendulum(anchor, from, to, 0.5), end = pendulum(anchor, from, to, 0.05);
  assert.ok(Math.abs(mid.grip.y - (40 - L)) < 1e-6, "straight under the anchor at the middle");
  assert.ok(mid.speed > end.speed * 3, "fastest through the bottom");
  assert.ok(mid.rope.y > 0.99, "the rope points up to the anchor");
});

test("speedRamp: 0..1, monotonic, slower around the ramp", () => {
  const R = [{ at: 0.5, width: 0.3, speed: 0.25 }];
  assert.equal(speedRamp(0, R), 0); assert.ok(Math.abs(speedRamp(1, R) - 1) < 1e-9);
  let prev = 0, slow = 0, fast = 0;
  for (let i = 1; i <= 100; i++) { const v = speedRamp(i / 100, R); assert.ok(v >= prev); if (i === 50) slow = v - prev; if (i === 10) fast = v - prev; prev = v; }
  assert.ok(slow < fast * 0.4, `slow ${slow} fast ${fast}`);
});

test("fovPunch and impactShake rise at the hit and die away", () => {
  assert.equal(fovPunch(0.5, 1), 0); assert.ok(fovPunch(1.0, 1) > 10); assert.equal(fovPunch(1.5, 1), 0);
  assert.ok(impactShake(1.01, 1) > impactShake(1.3, 1)); assert.equal(impactShake(0.9, 1), 0);
});

test("chaseCam sits behind the subject, looking ahead", () => {
  const c = chaseCam(V(0, 10, 0), V(0, 0, 5), { back: 8, side: 0, up: 2 });
  assert.ok(c.pos.z < -7 && c.target.z > 0);
});
