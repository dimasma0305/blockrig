import { test } from "node:test";
import assert from "node:assert/strict";
import { frameFormat } from "../src/cli/frame-format.mjs";
import * as video from "../src/video/index.js";

test("CTF default shadow and depth-of-field budgets survive adding optional presets", () => {
  const high = video.renderQuality();
  assert.deepEqual(high, video.renderQuality("high"));
  assert.deepEqual(high.shadows, {cascades:3,mapSize:2048});
  assert.deepEqual(high.post,{aoQuality:"Medium",aoHalfRes:true,dofScale:.5});
  assert.throws(() => video.renderQuality("toString"),RangeError);
});

test("CTF draft to ultra raises detail without changing the lens, grade or exposure", () => {
  const levels = ["draft","high","cinematic","ultra"].map(video.renderQuality);
  let last = 0;
  for (const {shadows,post} of levels) {
    const budget = shadows.mapSize**2 * shadows.cascades;
    assert.ok(budget > last);
    last = budget;
    for (const key of ["dof","grade","exposure","fov","ao","bloom"]) assert.ok(!(key in post));
  }
  assert.equal(levels[2].post.aoHalfRes,false);
  assert.equal(levels[3].post.dofScale,1);
  levels[3].shadows.mapSize = 1;
  assert.ok(video.renderQuality("ultra").shadows.mapSize > 2048);
});

test("CTF ultra renders never reuse draft segments or overwrite the normal HQ export", () => {
  assert.equal(frameFormat(true).suffix,"-hq");
  assert.equal(frameFormat(true,"ultra").suffix,"-ultra-hq");
  assert.notEqual(frameFormat(false,"draft").suffix,frameFormat(false,"high").suffix);
  assert.throws(() => frameFormat(false,""),RangeError);
});
