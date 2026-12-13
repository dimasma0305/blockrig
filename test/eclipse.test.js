import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { eclipseAura } from "blockrig/video";

test("CTF: eclipse wings and debris match when a render tab seeks backwards", () => {
  const scene = new THREE.Scene(), fx = eclipseAura(), camera = new THREE.PerspectiveCamera(52, 9/16);
  camera.position.set(2, 4, 12);
  scene.add(fx.root);
  function pose(seconds, fire) {
    fx.update(seconds, camera, { position: new THREE.Vector3(0, 3, 1), fire, spread: seconds / 4 });
    fx.root.updateMatrixWorld(true);
    const values = [];
    fx.root.traverse(o => {
      values.push(...o.matrixWorld.elements);
      if (o.isInstancedMesh) values.push(...o.instanceMatrix.array);
    });
    assert.ok(values.every(Number.isFinite));
    return values;
  }
  const early = pose(0.25, 0);
  assert.notDeepEqual(early, pose(4, 1));
  fx.update(-1, camera);
  assert.equal(fx.root.visible, false);
  assert.deepEqual(pose(0.25, 0), early);
  fx.dispose();
  assert.equal(fx.root.parent, null);
});

test("CTF: the solar halo, lightning and shock front clear on a seek before the wing reveal", () => {
  const fx = eclipseAura(), camera = new THREE.PerspectiveCamera();
  const { uniforms } = fx.root.children[0].material;
  function cue(t, options) {
    fx.update(t, camera, options);
    return [uniforms.halo.value, uniforms.lightning.value, uniforms.wave.value];
  }
  assert.deepEqual(cue(5, { halo: 2, lightning: .25, wave: .6 }), [1, .25, .6]);
  assert.deepEqual(cue(1), [0, 0, 0]);
  assert.deepEqual(cue(5, { halo: 1, lightning: .25, wave: .6 }), [1, .25, .6]);
  fx.dispose();
});
