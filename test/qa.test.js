import { test } from "node:test";
import assert from "node:assert/strict";
import { findProblems } from "../src/cli/qa.mjs";

// a 200-frame video at 30 fps: small motion everywhere (diff 2), a shot change at 60
const base = () => { const d = Array(200).fill(2), skip = Array(200).fill(3), luma = Array(200).fill(100); d[0] = 0; skip[0] = skip[199] = Infinity; return { d, skip, luma, starts: [0, 60], fps: 30 }; };

test("qa: a clean video, and the cut at a shot start, pass", () => {
  const v = base(); v.d[60] = 50; v.skip[59] = v.skip[60] = 50;
  assert.deepEqual(findProblems(v), []);
});

test("qa: finds a cut inside a shot, a one-frame flicker, black and frozen frames", () => {
  const v = base();
  v.d[30] = 45; v.skip[29] = v.skip[30] = 45;                // a jump that stays: a cut
  v.d[90] = 40; v.d[91] = 40; v.skip[90] = 3;                // frame 90 pops away and back: flicker
  v.luma[170] = v.luma[171] = 2;                             // black
  for (let i = 110; i < 150; i++) v.d[i] = 0;                // 40 still frames (> 1.2 s at 30 fps)
  const kinds = findProblems(v).map((p) => `${p.kind}@${p.frame}`);
  assert.deepEqual(kinds, ["cut@30", "flicker@90", "frozen@110", "black@170"]);
});

test("qa: a shot that says it cuts is let through", () => {
  const v = base(); v.d[30] = 45;
  assert.deepEqual(findProblems({ ...v, cutOk: (i) => i < 60 }), []);
});
