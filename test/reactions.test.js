import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFace } from "../src/index.js";
import { showExpression } from "../examples/template/src/cast/reactions.js";

const assets = new URL("../examples/template/assets/", import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, assets), "utf8"));

test("blockrig docs accepts the template reaction names only with Roblox face or decal IDs", t => {
  const reactions = read("reactions.json"), manifest = read("manifest.json");
  const ids = Object.values(reactions).map(({ item, eyes }) => {
    const [base, texture] = item.split("/");
    if (eyes) assert.equal(manifest.roblox[eyes].kind, "face");
    if (!texture) return manifest.roblox[base].assetId;
    assert.equal(manifest.roblox[base].kind, "decalPack");
    assert.match(texture, /^[1-9]\d*$/);
    return Number(texture);
  });
  assert.equal(new Set(ids).size, ids.length);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-reactions-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const docs = fileURLToPath(new URL("../src/cli/docs.mjs", import.meta.url));
  const run = () => spawnSync(process.execPath, [docs], { cwd, encoding: "utf8" });
  for (const dir of ["assets", "docs"]) fs.mkdirSync(path.join(cwd, dir));
  const write = (name, obj) => fs.writeFileSync(path.join(cwd, "assets", name), JSON.stringify(obj));
  write("manifest.json", manifest);
  write("reactions.json", reactions);
  const shots = Object.entries(reactions).map(([name, { fallback }], i) =>
    `### s${i + 1} · street\n- min: 1.2\n- faces: hero=${name}, sister=${fallback}`);
  fs.writeFileSync(path.join(cwd, "docs/story.md"), "## Shots\n" + shots.join("\n\n"));
  const ok = run();
  assert.equal(ok.status, 0, ok.stderr + ok.stdout);
  const parsed = JSON.parse(fs.readFileSync(path.join(cwd, "src/generated/story.json")));
  assert.deepEqual(parsed.shots.map(shot => shot.faces.hero), Object.keys(reactions));
  manifest.roblox[reactions.toothy.item] = { kind: "hair", assetId: 123 };
  write("manifest.json", manifest);
  const bad = run();
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /toothy.*Roblox face or decal/);
});

test("Roblox Head.face full-face Decal never overlaps a face accessory after seeking backwards", () => {
  const eyes = {}, sticker = {}, decal = {};
  const face = createFace({ images: { sideeye: {}, plotting: {} } });
  const lead = { face, decal, rig: { updateFace: () => face.update() },
    faceSets: { neutral: [eyes], embarrassed: [eyes, sticker] } };
  showExpression(lead, "embarrassed");
  assert.deepEqual([decal.visible, eyes.visible, sticker.visible], [false, true, true]);
  for (const name of ["sideeye", "plotting", "sideeye"]) {
    showExpression(lead, name);
    assert.equal(face.name, name);
    assert.deepEqual([decal.visible, eyes.visible, sticker.visible], [true, false, false]);
  }
  showExpression(lead);
  assert.deepEqual([decal.visible, eyes.visible, sticker.visible], [false, true, false]);
});

test("Mika keeps the paired eyes only with her mouth decal, including out-of-order frames", () => {
  const eyes = {}, blush = {}, smile = {}, decal = {};
  const face = createFace({ images: { pout: {}, goofy: {} } });
  const lead = { face, decal, rig: { updateFace: () => face.update() },
    layeredDecals: new Set(["pout"]), faceSets: { pout: [eyes, blush], happy: [smile], neutral: [smile] } };
  const sample = name => {
    showExpression(lead, name);
    return [decal.visible, eyes.visible, blush.visible, smile.visible];
  };
  assert.deepEqual(sample("pout"), [true, true, true, false]);
  assert.deepEqual(sample("goofy"), [true, false, false, false]);
  assert.deepEqual(sample("happy"), [false, false, false, true]);
  assert.deepEqual(sample("pout"), [true, true, true, false]);
  assert.equal(face.name, "pout");
});
