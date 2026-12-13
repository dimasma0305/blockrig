import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fetchRoblox } from "../src/roblox/fetch.js";
import { loadRobloxCast } from "../src/roblox/index.js";
import { writeRbxm } from "./helpers/rbxm-writer.js";

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-pack-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const assets = path.join(root, "assets"), folder = path.join(assets, "roblox", "faces");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(assets, "manifest.json"), JSON.stringify({ roblox: { faces: { kind: "decalPack", assetId: 555 } } }));
  const select = item => fs.writeFileSync(path.join(assets, "reactions.json"), JSON.stringify({ laugh: { item, fallback: "happy" } }));
  const run = () => fetchRoblox({ assets, log: () => {} });
  return { root, folder, select, run };
}

test("Roblox Model containing many Decals indexes every texture and only requests the chosen faces", async t => {
  const { run, folder, select } = project(t);
  assert.deepEqual((await run()).needs.map(n => n.id), [555]);
  const decal = (name, id) => ({ className: "Decal", props: { Name: [1, name], Texture: [1, "rbxassetid://" + id] } });
  fs.writeFileSync(path.join(folder, "item"), writeRbxm([{ className: "Folder", props: { Name: [1, "Comic"] },
    children: [decal("Smile", 41), decal("Smile", 42), decal("Again", 41), decal("Empty", 0),
      { className: "Texture", props: { Texture: [1, "rbxassetid://800"] } }] }]));
  assert.deepEqual((await run()).needs, []);
  const index = JSON.parse(fs.readFileSync(path.join(folder, "index.json")));
  assert.deepEqual(index, [
    { item: "faces/41", textureId: 41, paths: ["Comic/Smile", "Comic/Again"] },
    { item: "faces/42", textureId: 42, paths: ["Comic/Smile"] },
  ]);
  select("faces/42");
  assert.deepEqual((await run()).needs.map(n => n.id), [42]);
  fs.writeFileSync(path.join(folder, "img-42"), Buffer.from([137, 80, 78, 71]));
  const { cast, needs } = await run();
  assert.deepEqual(needs, []);
  const rb = await loadRobloxCast({ cast, image: async file => file });
  assert.deepEqual(rb.decals, { "faces/42": "roblox/faces/img-42" });
  select("faces/99");
  await assert.rejects(run(), /faces\/99.*absent/);
});

test("Roblox Studio XML export resolves Decal.ColorMapContent and validates story references", async t => {
  const { root, run, folder, select } = project(t);
  fs.writeFileSync(folder + ".rbxmx", '<roblox version="4"><Item class="Decal"><Properties><Content name="ColorMapContent"><url>rbxassetid://901</url></Content></Properties></Item></roblox>');
  select("faces/901");
  assert.deepEqual((await run()).needs.map(n => n.id), [901]);
  fs.mkdirSync(path.join(root, "docs"));
  fs.writeFileSync(path.join(root, "docs/story.md"), "## Shots\n### s01 · street\n- min: 1.2\n- faces: hero=laugh");
  const docs = () => spawnSync(process.execPath, [fileURLToPath(new URL("../src/cli/docs.mjs", import.meta.url))], { cwd: root, encoding: "utf8" });
  assert.equal(docs().status, 0);
  select("faces/900");
  assert.match(docs().stdout, /faces\/900.*absent/);
  select("faces/abc");
  assert.equal(docs().status, 1);
});
