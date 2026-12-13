// Sound effects (src/cli/sfx.mjs): synthesised, named per shot, mixed by the render.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SFX, parseSfx, sfxCues, ambienceSections } from "../src/cli/sfx.mjs";

test("every effect is real sound: finite, not silent, not clipping, loops long enough to loop", () => {
  for (const [name, s] of Object.entries(SFX)) {
    const [L, R] = s.make(); let peak = 0, sum = 0;
    for (let i = 0; i < L.length; i++) { assert.ok(Number.isFinite(L[i]) && Number.isFinite(R[i]), `${name}: finite`); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); sum += L[i] * L[i]; }
    assert.ok(peak > 0.3 && peak <= 1, `${name}: peak ${peak}`); assert.ok(sum / L.length > 1e-5, `${name}: not silent`);
    if (s.loop) assert.ok(L.length > 48000 * 5, `${name}: a loop of 5 s or more`);
  }
});

test("parseSfx: name, when (a fraction or seconds), volume", () => {
  assert.deepEqual(parseSfx("whoosh@0.2, impact@0.55 x0.8, keys@1.2s, pop"), [
    { name: "whoosh", at: 0.2, seconds: false, gain: 1 }, { name: "impact", at: 0.55, seconds: false, gain: 0.8 },
    { name: "keys", at: 1.2, seconds: true, gain: 1 }, { name: "pop", at: 0, seconds: false, gain: 1 }]);
});

test("sfxCues and ambienceSections: placed on the shots' own times", () => {
  const story = { shots: [{ id: "a", sfx: "whoosh@0.5" }, { id: "b", sfx: "pop@0.25s" }], ambience: [{ fromShot: "a", name: "city" }, { fromShot: "b", name: "none" }] };
  const shots = [{ id: "a", start: 0, end: 60 }, { id: "b", start: 60, end: 90 }];
  assert.deepEqual(sfxCues(story, shots, 30).map((c) => [c.name, c.at]), [["whoosh", 1], ["pop", 2.25]]);
  assert.deepEqual(ambienceSections(story, shots, 30, 3).map((a) => [a.name, a.from, a.to]), [["city", 0, 2]]);
});
