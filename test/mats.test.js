import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCascades, treeCanopy, exposureMultiplier, tileRelief, wetSurface } from "blockrig/video";

test("Lighting.ExposureCompensation doubles light per stop before tone mapping", () => {
  assert.equal(exposureMultiplier(), 1);
  assert.deepEqual([-7, -1, 0.5, 1, 6].map(exposureMultiplier), [1/32, .5, Math.SQRT2, 2, 32]);
});

test("CTF plaza: SurfaceAppearance relief has opposing slopes at the wrap seam and rougher grout", () => {
  const { normalMap, roughnessMap } = tileRelief({ tiles: 2, repeat: 3 });
  const { data, width } = normalMap.image, rough = roughnessMap.image.data;
  const row = 4 * width * (width / 4);
  assert.ok(data[row] < 100 && data[row + 4 * (width - 1)] > 155);
  assert.ok(rough[row + 1] > rough[row + width + 1]);
  assert.equal(normalMap.wrapT, THREE.RepeatWrapping);
  assert.deepEqual(roughnessMap.repeat.toArray(), [3, 3]);
  assert.deepEqual(rough, tileRelief({ tiles: 2 }).roughnessMap.image.data);
  assert.notDeepEqual(rough, tileRelief({ tiles: 2, seed: 42 }).roughnessMap.image.data);
  assert.throws(() => tileRelief({ tiles: 0 }), RangeError);
});

test("CTF wet plaza: scrubbing to the street restores all dry material settings", () => {
  const m = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: .74, envMapIntensity: .44 });
  const state = () => [m.color.r, m.roughness, m.envMapIntensity];
  const dry = state(), update = wetSurface(m);
  update(2);
  const wet = state();
  assert.ok(wet[0] < dry[0] && wet[1] < dry[1] && wet[2] > dry[2]);
  update(.4); update(-1); assert.deepEqual(state(), dry);
  update(1); assert.deepEqual(state(), wet);
});

class CSM {
  lights = [];
  lightDirection = new THREE.Vector3();
  setupMaterial(m) {
    this.material = m;
    m.onBeforeCompile = shader => { shader.uniforms.cascade = { value: 1 }; };
  }
  updateFrustums() {}
  update() {}
  remove() {}
  dispose() { if (this.material) delete this.material.onBeforeCompile; }
}

test("CTF trees: backlit leaves and skin keep custom shaders, cascades and current sunlight", () => {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), sun = new THREE.DirectionalLight();
  const tree = treeCanopy(), head = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial());
  const hair = head.clone(); hair.material = head.material.clone(); head.add(hair);
  scene.add(tree, head);
  const original = tree.material.onBeforeCompile = function(shader) { shader.uniforms.old = { value: this }; };
  const key = tree.material.customProgramCacheKey();
  const shadows = createCascades(CSM, scene, cam, { transmission: { foliage: [tree], skin: [head] } });
  shadows.update(sun);
  const compile = m => {
    const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(shader);
    return shader;
  };
  const leaf = compile(tree.material), face = compile(head.material);
  assert.equal(leaf.uniforms.old.value, tree.material);
  assert.equal(leaf.uniforms.cascade.value, 1);
  assert.match(leaf.fragmentShader, /brLeaf/);
  assert.match(face.fragmentShader, /brSkin/);
  assert.doesNotMatch(compile(hair.material).fragmentShader, /brSkin/);
  sun.intensity = 0; shadows.update(sun);
  assert.equal(leaf.uniforms.brEnergy.value.r, 0);
  sun.intensity = 2; shadows.update(sun);
  assert.equal(face.uniforms.brEnergy.value.r, 2);
  shadows.dispose();
  assert.equal(tree.material.onBeforeCompile, original);
  assert.equal(tree.material.customProgramCacheKey(), key);
  const plain = createCascades(CSM, scene, cam);
  plain.update(sun);
  assert.equal(tree.material.onBeforeCompile, original);
  plain.dispose();
});
