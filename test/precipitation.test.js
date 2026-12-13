import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createPrecipitation } from "blockrig/video";

const storm = { rain: 1, snow: 1, wind: .45 };
const near = (a, b) => assert.ok(Math.abs(a - b) < .00001, a + " differs from " + b);
const positions = fx => fx.root.children.map(o => o.geometry.attributes.position.array.slice());

test("CTF: like ParticleEmitter.LockedToPart=false, rain, rings and snow stay in the plaza during camera moves", () => {
  const fx = createPrecipitation({ drops: 64, flakes: 64, splashes: 64, area: 46 });
  const camera = new THREE.PerspectiveCamera();
  const frame = () => { fx.update(storm, 1.234, camera); return positions(fx); };
  camera.position.set(0, 3, 0);
  const start = frame();
  camera.rotation.set(.6, Math.PI, -.2);
  assert.deepEqual(frame(), start);
  camera.position.set(.85, 4, -.75);
  frame().forEach((vertices, layer) => {
    let stationary = 0;
    for (let i = 0; i < vertices.length; i += 3) {
      const dx = vertices[i] - start[layer][i], dz = vertices[i+2] - start[layer][i+2];
      assert.equal(vertices[i+1], start[layer][i+1]);
      if (!dx && !dz) stationary++;
      // Only distant copies can wrap over the edge of the field.
      else {
        near(dx, 46 * Math.round(dx / 46));
        near(dz, 46 * Math.round(dz / 46));
        assert.ok(Math.hypot(vertices[i] - camera.position.x, vertices[i+2] - camera.position.z) > 21);
      }
    }
    assert.ok(stationary > vertices.length / 6);
  });
  // Straddle the precise tile boundary for one drop. Neither copy should show.
  const rain = fx.root.getObjectByName("Rain").geometry.attributes;
  for (const side of [-.00001, .00001]) {
    camera.position.set(start[0][0] + 23 + side, 3, start[0][2]);
    frame();
    near(rain.position.getX(0), start[0][0] + (side > 0 ? 46 : 0));
    assert.ok(rain.alpha.getX(0) < .000001);
  }
  camera.position.set(46, 3, 0);
  frame().forEach((vertices, layer) => {
    for (let i = 0; i < vertices.length; i++) near(vertices[i], start[layer][i] + (i % 3 ? 0 : 46));
  });
  fx.update(storm, 23, camera);
  camera.position.set(0, 3, 0);
  assert.deepEqual(frame(), start);
  fx.dispose();
});

test("CTF: a windblown streak lands at the centre of a horizontal ripple that grows in place", () => {
  const ground = .02, camera = new THREE.PerspectiveCamera();
  const fx = createPrecipitation({ drops: 1, splashes: 1, flakes: 0, ground });
  const drop = fx.root.getObjectByName("Rain").geometry.attributes.position;
  const ring = fx.root.getObjectByName("Splashes").geometry.attributes.position;
  const update = t => fx.update(storm, t, camera);
  update(0);
  for (let frame = 1; frame < 150; frame++) {
    const x = drop.getX(0), y = drop.getY(0), z = drop.getZ(0);
    const slope = (x - drop.getX(1)) / (drop.getY(1) - y);
    update(frame / 100);
    if (drop.getY(0) <= y) continue;
    near(slope, storm.wind * .48);
    const impact = () => {
      for (let j = 0; j < 4; j++) near(ring.getY(j), ground + .012);
      near((ring.getX(0) + ring.getX(2)) / 2, x + slope * (y - ground));
      near((ring.getZ(0) + ring.getZ(2)) / 2, z);
      return ring.getX(2) - ring.getX(0);
    };
    const diameter = impact();
    update(frame / 100 + .1);
    assert.ok(impact() > diameter);
    fx.dispose();
    return;
  }
  assert.fail("Drop never reached the ground");
});

test("Template shower follows an explicit cloud independently of the camera", () => {
  const fx = createPrecipitation({ area: 3.2, top: 8, drops: 8, flakes: 0, splashes: 2 });
  const camera = new THREE.PerspectiveCamera(), at = new THREE.Vector3(5, 1, 8);
  const scene = new THREE.Scene();
  scene.add(fx.root);
  fx.update(storm, .3, camera, at);
  const before = positions(fx);
  camera.position.set(100, 0, -100);
  fx.update(storm, .3, camera, at);
  assert.deepEqual(positions(fx), before);
  at.x += 2;
  fx.update(storm, .3, camera, at);
  positions(fx).forEach((vertices, layer) => {
    for (let i = 0; i < vertices.length; i += 3) near(vertices[i], before[layer][i] + 2);
  });
  fx.update({}, 1, camera);
  assert.ok(fx.root.children.every(o => !o.visible));
  fx.dispose();
  assert.equal(scene.children.length, 0);
});
