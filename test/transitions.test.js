import { test } from "node:test";
import assert from "node:assert/strict";
import { transitionStyle } from "../src/remotion/transition.js";
import { transitionAt } from "blockrig/video";

const timeline = { FPS: 60, SHOTS: [
  { id: "walk", startFrame: 0, endFrame: 90 },
  { id: "arena", startFrame: 90, endFrame: 120 },
  { id: "home", startFrame: 120, endFrame: 180 },
] };
const cues = [{ to: "arena", kind: "flare", before: .2, after: .4, strength: .8 }];

test("CTF street to arena flare follows both sides of the cut even when sought backwards", () => {
  const sample = frame => transitionAt(timeline, frame, cues);
  const hit = sample(90);
  assert.equal(hit.amount, .8);
  assert.equal(hit.progress, .5);
  assert.equal(sample(102).amount, .4);
  assert.equal(sample(84).amount, .4);
  assert.equal(sample(84).progress, .25);
  assert.equal(sample(102).progress, .75);
  assert.equal(sample(78), null);
  assert.equal(sample(114), null);
  assert.deepEqual(sample(90), hit);
  assert.equal(transitionAt({ ...timeline, FPS: 30 }, 96, cues).amount, .4);
});
test("CTF bedroom blink stays on its adjacent shots and a cut can be incoming only", () => {
  const blink = [{ to: "home", kind: "blink", before: 1 }];
  assert.equal(transitionAt(timeline, 89, blink), null);
  assert.equal(transitionAt(timeline, 120, blink).amount, 1);
  assert.equal(transitionAt(timeline, 180, blink), null);
  const one = [{ to: "arena", kind: "dip", before: 0 }];
  assert.equal(transitionAt(timeline, 89, one), null);
  assert.equal(transitionAt(timeline, 90, one).amount, 1);
  assert.equal(transitionAt(timeline, 90, []), null);
});
test("short cuts use the strongest cover without stacking or modifying the timeline", () => {
  const wipe = { to: "home", kind: "wipe", before: .5, colour: "#abc" };
  const overlay = transitionAt(timeline, 115, [...cues, wipe]);
  assert.equal(overlay.kind, "wipe");
  assert.equal(overlay.colour, "#abc");
  assert.equal(transitionAt(timeline, 93, [...cues, wipe]).kind, "flare");
  assert.equal(transitionAt(timeline, 119, [{ ...wipe, to: "unknown" }]), null);
  assert.equal(timeline.SHOTS[2].startFrame, 120);
});

test("CTF desk wipe covers the first incoming frame and clears from the left", () => {
  const wipe = [{ to: "arena", kind: "wipe", before: .2, after: .2 }];
  const style = frame => transitionStyle(transitionAt(timeline, frame, wipe));
  assert.equal(style(90).opacity, 1);
  assert.equal(style(90).clipPath, "polygon(0% 0,100% 0,100% 100%,-20% 100%)");
  assert.equal(style(96).clipPath, "polygon(60% 0,100% 0,100% 100%,40% 100%)");
  assert.equal(style(84).clipPath, "polygon(0 0,60% 0,40% 100%,0 100%)");
});
