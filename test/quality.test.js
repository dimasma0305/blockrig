import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { rackFocus, subjectFocus, subjectLights, compileStory, createTimeline } from "blockrig/video";
import { speechGain } from "blockrig/voice";
import { frameFormat } from "../src/cli/frame-format.mjs";

test("CTF: DepthOfFieldEffect.FocusDistance follows the cast, even with a parented camera", () => {
  const world = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  world.position.z = 7;
  world.add(camera);
  const aim = new THREE.Vector3(0, 0, -20), a = new THREE.Vector3(3, 0, 3), b = new THREE.Vector3(0, 0, -2);
  const both = subjectFocus(camera, aim, [b, a]);
  assert.equal(both.focusDistance, 7);
  assert.ok(both.focusRange >= 6, "both faces stay near the sharp end of the blur ramp");
  assert.deepEqual(subjectFocus(camera, aim, [a]), { focusDistance: 5, focusRange: 2.5 });
  assert.equal(subjectFocus(camera, aim).focusDistance, 27);
  assert.deepEqual(subjectFocus(camera, aim, [a, b]), both);
});

test("CTF: seeking from storm to day restores the subject lights even after a black override", () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), heads = [new THREE.Vector3()];
  const l = subjectLights(scene);
  const original = l.rim.color.clone();
  l.update(camera, heads, { rim: 0 });
  assert.equal(l.rim.color.getHex(), 0);
  l.update(camera, heads, { rim: "#f00" });
  l.update(camera, heads);
  assert.ok(l.rim.color.equals(original));
  l.dispose();
  assert.equal(scene.children.length,0);
});

test("CTF: music and effects dip over speech and recover in the silent reveal, independent of seek order", () => {
  const { story } = compileStory(`### s01 · town
> Hello
### s02 · town
- min: 2`, `## Voice
- duckDb: 6`);
  assert.equal(story.voice.duckDb, 6);
  const t = createTimeline(story, { clips: { s01: { duration: 1, words: [] } } });
  const gain = speechGain(t.SHOTS, story.voice.duckDb);
  assert.equal(gain(1.7), 1);
  assert.equal(gain(0.5), 10 ** (-6 / 20));
  assert.ok(gain(1.2) > gain(1) && gain(1.2) < 1);
  assert.equal(gain(1.7), 1);
  assert.equal(speechGain(t.SHOTS)(0.5), 1);
  assert.equal(speechGain([], 6)(1), 1);
  assert.ok(compileStory("", `## Voice
- duckDb: -3`).errors.some(s => s.includes("duckDb")));
});

test("CTF: speechGain eases in ahead of a line and holds through short gaps without double ducking", () => {
  const gain = speechGain([{ start: 1, audioDuration: 1 }, { start: 2.24, audioDuration: 1 }], 4);
  assert.equal(gain(0.5), 1);
  assert.ok(gain(0.96) < 1 && gain(0.96) > gain(1));
  assert.equal(gain(2.12), gain(1));
  assert.equal(gain(2.24), gain(1));
  assert.equal(gain(4), 1);
});

test("CTF: --hq takes lossless frames through to the final encode and keeps standard segments separate", () => {
  const standard = frameFormat(false), high = frameFormat(true);
  assert.deepEqual(standard.capture, { imageFormat: "jpeg", jpegQuality: 95 });
  assert.deepEqual(high.capture, { imageFormat: "png" });
  assert.ok(high.crf < standard.crf);
  assert.notEqual(standard.suffix, high.suffix);
  assert.equal(high.frameIndex("frame-00123.png"), 123);
  assert.equal(high.frameIndex("frame-00123.jpeg"), undefined);
  assert.equal(standard.frameIndex("frame-00123.jpg"), 123);
});

test("CTF terminal: DepthOfFieldEffect.FocusDistance racks in inverse distance independently of camera aim", () => {
  const camera = new THREE.PerspectiveCamera();
  const near = new THREE.Vector3(0, 0, -2), far = new THREE.Vector3(0, 0, -6);
  assert.deepEqual(rackFocus(camera, near, far, 1.1, .85), { focusDistance: 6, focusRange: .85 });
  const middle = rackFocus(camera, near, far, .5);
  assert.ok(Math.abs(middle.focusDistance - 3) < 1e-6);
  assert.equal(rackFocus(camera, near, far, -.2).focusDistance, 2);
  camera.lookAt(1, 0, -4);
  assert.deepEqual(rackFocus(camera, near, far, .5), middle);
  camera.position.z = 1;
  assert.equal(rackFocus(camera, near, far, 0).focusDistance, 3);
  assert.throws(() => rackFocus(camera, near, far, .5, 0), RangeError);
});
