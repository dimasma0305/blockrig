import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCascades, treeCanopy, heroAura, createTimeline, parseStory } from "blockrig/video";
import { musicSections } from "blockrig/voice";
import { compose, THEME_NAMES } from "../src/cli/music.mjs";

test("CTF: CastShadow covers every foliage instance and keeps tree variation stable across render tabs", () => {
  const a = treeCanopy({ seed: 17 }), b = treeCanopy({ seed: 17 }), c = treeCanopy({ seed: 23 });
  assert.ok(a.material.isMeshStandardMaterial && a.receiveShadow && a.castShadow);
  assert.deepEqual(a.instanceMatrix.array, b.instanceMatrix.array);
  assert.deepEqual(a.instanceColor.array, b.instanceColor.array);
  assert.notDeepEqual(a.instanceMatrix.array, c.instanceMatrix.array);
  assert.ok(a.instanceColor.array.every(Number.isFinite));
});

test("CTF: distant trees and a late actor get cascades even on their first frame, without doubling sunlight", () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), sun = new THREE.DirectionalLight();
  const tree = treeCanopy(), actor = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  scene.add(sun, tree);
  const seen = [];
  class CSM {
    constructor(o) { this.lightDirection = o.lightDirection; this.lights = [new THREE.DirectionalLight()]; }
    setupMaterial(m) { seen.push(m); }
    updateFrustums() { this.fov = camera.fov; }
    update() {}
    remove() {}
    dispose() {}
  }
  sun.castShadow = true;
  const shadows = createCascades(CSM, scene, camera);
  shadows.update(sun);
  assert.deepEqual(seen, [tree.material]);
  assert.equal(sun.visible, false);
  camera.fov = 33; sun.intensity = 0.7;
  shadows.update(sun, [actor]);
  assert.deepEqual(seen, [tree.material, actor.material]);
  assert.equal(shadows.csm.fov, 33);
  assert.equal(shadows.csm.lights[0].intensity, 0.7);
  shadows.dispose();
  assert.ok(sun.visible && sun.castShadow);
});

test("CTF: the aura can be sought backwards and switches off outside its shot", () => {
  const aura = heroAura(), scene = new THREE.Scene();
  scene.add(aura.root);
  const snapshot = t => {
    aura.update(t);
    const values = [];
    aura.root.traverse(m => {
      if (m.isInstancedMesh) values.push(...m.instanceMatrix.array);
      else if (m.isMesh) values.push(...m.geometry.attributes.position.array);
    });
    assert.ok(values.every(Number.isFinite));
    return values;
  };
  const first = snapshot(0.8);
  assert.notDeepEqual(first, snapshot(1.16));
  aura.update(-1);
  assert.equal(aura.root.visible, false);
  assert.deepEqual(first, snapshot(0.8));
  aura.dispose();
  assert.equal(aura.root.parent, null);
  assert.equal(parseStory("### s01 · park\n- aura: 0").shots[0].aura, 0);
  assert.equal(parseStory("### s01 · park\n- aura: no").errors.length, 1);
});

test("CTF: the phonk downbeat stays on the video frame after fractional-length voice takes", () => {
  const shots = Array.from({ length: 18 }, (_, i) => ({ id: String(i), narration: "Hello" }));
  const story = { shots, fps: 60, voice: { gapSeconds: 0 }, music: [{ fromShot: "16", theme: "phonk" }] };
  const clips = Object.fromEntries(shots.map(({ id }) => [id, { duration: id === "0" ? 0.2 : 1.008 }]));
  const music = musicSections(story, Object.fromEntries(shots.map(s => [s.id, clips[s.id].duration])));
  const timeline = createTimeline(story, { clips });
  assert.equal(music.sections[0].from, timeline.SHOTS[16].start);
  assert.equal(music.total, timeline.TOTAL);
});

test("CTF: the phonk cue has a quiet pickup then a stereo drop on the third beat", () => {
  assert.ok(THEME_NAMES.includes("phonk"));
  const [l, r] = compose("phonk", 2, 12);
  assert.equal(l.length, 96000);
  assert.deepEqual(l, compose("phonk", 2, 12)[0]);
  assert.notDeepEqual(l, r);
  const energy = t => l.slice(t * 48000, t * 48000 + 4800).reduce((a, x) => a + x * x, 0);
  assert.ok(energy(0.8) > 5 * energy(0.7));
  for (const ch of [l, r]) {
    assert.ok(ch.every(v => Number.isFinite(v) && Math.abs(v) < 1));
    assert.ok(ch[0] === 0 && ch.at(-1) === 0);
  }
});
