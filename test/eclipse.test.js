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
