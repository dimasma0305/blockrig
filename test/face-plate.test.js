// Face accessories are whole-head shells a little larger than the head: a bare skin plate on them pokes out through
// the hair. blockrig/roblox clearPlate makes the plate's skin transparent (the character wears that skin on its head,
// which the hair covers), keeping what is painted on it. loadRobloxCast applies it to every face it loads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { facePlate, clearPlate } from "../src/roblox/index.js";

// a minimal 2D canvas (node has none): getImageData / putImageData over one RGBA buffer
function withCanvas(fn) {
  const prev = globalThis.document;
  globalThis.document = { createElement: () => { const cv = { width: 0, height: 0, data: null, getContext: () => ({
    drawImage: (img) => { cv.data = new Uint8ClampedArray(img.data); },
    getImageData: () => ({ data: cv.data }), putImageData: (d) => { cv.data = d.data; },
  }) }; return cv; } };
  try { return fn(); } finally { if (prev === undefined) delete globalThis.document; else globalThis.document = prev; }
}
// a face texture: mostly plate skin (#f5d0b5), some dark eye texels, a few transparent ones
function face() {
  const w = 16, h = 16, data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const eye = i % 16 >= 4 && i % 16 < 7 && i >> 4 >= 6 && i >> 4 < 9, hole = i >= w * h - 8;
    data.set(eye ? [20, 20, 30, 255] : hole ? [0, 0, 0, 0] : [245, 208, 181, 255], i * 4);
  }
  return { width: w, height: h, data };
}

test("clearPlate: the plate's bare skin turns transparent, the painted face stays", () => withCanvas(() => {
  const img = face(), plate = facePlate(img);
  assert.ok(plate, "a skin plate is found");
  const out = clearPlate(img, plate).data;
  const alpha = (x, y) => out[(y * 16 + x) * 4 + 3];
  assert.equal(alpha(0, 0), 0, "bare plate: transparent, the head (and hair over it) shows");
  assert.equal(alpha(12, 2), 0);
  assert.equal(alpha(5, 7), 255, "eye: kept");
  assert.deepEqual([...out.slice((7 * 16 + 5) * 4, (7 * 16 + 5) * 4 + 3)], [20, 20, 30], "eye colour untouched");
}));

test("clearPlate leaves a face without a plate, or without a canvas, alone", () => {
  const img = face();
  assert.equal(clearPlate(img, null), img);
  assert.equal(clearPlate(img, "#f5d0b5"), img, "no document: unchanged");
});
