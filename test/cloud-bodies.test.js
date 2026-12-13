import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as THREE from "three";
import { meshFromGeometry, writeMesh } from "../src/index.js";
import { R15_JOINT_OF } from "../src/avatar.js";
import { fetchRoblox, robloxCli } from "../src/roblox/fetch.js";
import { loadRobloxCast } from "../src/roblox/cast.js";
import { writeRbxm } from "./helpers/rbxm-writer.js";

test("Open Cloud R15 bundles keep the classic head and wardrobe, resume limbs and reject partial bodies", async t => {
  const assets = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-body-"));
  const original = process.env.ROBLOX_API_KEY;
  process.env.ROBLOX_API_KEY = "local-test";
  t.after(() => {
    fs.rmSync(assets, { recursive: true, force: true });
    if (original == null) delete process.env.ROBLOX_API_KEY;
    else process.env.ROBLOX_API_KEY = original;
  });
  const manifest = { roblox: { test: { kind: "body", optional: true, bundle: 700 }, hat: { kind: "hair", assetId: 900 } } };
  const run = () => robloxCli(["--open-cloud", "--bodies"], { assets, manifest, log: () => {} });
  const folder = path.join(assets, "roblox"), castFile = path.join(folder, "cast.json");
  const browser = () => fetchRoblox({ assets, manifest: { roblox: { test: manifest.roblox.test, required: { kind: "body", bundle: 999 } } }, log: () => {} });
  assert.deepEqual((await browser()).needs, [{ key: "required/bundle", bundle: 999 }]);
  fs.writeFileSync(castFile, JSON.stringify({ hat: { kind: "hair" } }));
  const box = writeMesh(meshFromGeometry(new THREE.BoxGeometry()), "4.00");
  const parts = Object.keys(R15_JOINT_OF).map((name, i) => ({ className: "MeshPart",
    props: { Name: [1, name], MeshId: [1, `rbxassetid://${100 + i}`], Size: [14, [1, 2, 1]] } }));
  const files = new Map([27, 28, 29, 30, 31].map((id, i) => [id, writeRbxm([
    { className: "Folder", props: { Name: [1, "R15ArtistIntent"] }, children: parts.slice(i * 3, i * 3 + 3) },
  ])]));
  const requested = [];
  let interrupted = true;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.startsWith("https://catalog.roblox.com/")) {
      assert.equal(opts.headers, undefined);
      return Response.json({ items: [27, 28, 29, 30, 31, 41, 79].map(id => ({ id, type: "Asset", assetType: id })) });
    }
    const id = Number(url.split("/").pop());
    if (url.startsWith("https://apis.roblox.com/")) {
      requested.push(id);
      if (interrupted && id === 106) return new Response(null, { status: 403 });
      return Response.json({ location: `https://sc2.rbxcdn.com/${id}` });
    }
    return new Response(files.get(id) ?? box);
  });
  await assert.rejects(run(), /403/);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(castFile))), ["hat"]);
  interrupted = false;
  await run();
  await run();
  assert.deepEqual(requested, [27, 28, 29, 30, 31, 100, 101, 102, 103, 104, 105, 106, 106, 107, 108, 109, 110, 111, 112, 113]);
  const cast = JSON.parse(fs.readFileSync(castFile));
  assert.ok(cast.hat);
  const rb = await loadRobloxCast({ cast: { test: cast.test }, bytes: async p => fs.readFileSync(path.join(assets, p)) });
  assert.equal(Object.keys(rb.bodies.test.parts).length, 14);
  assert.deepEqual(rb.bodies.test.parts.LeftFoot.size, [1, 2, 1]);
  const reused = await browser();
  assert.deepEqual(reused.cast.test, cast.test);
  assert.deepEqual(reused.needs, [{ key: "required/bundle", bundle: 999 }]);
  fs.unlinkSync(path.join(assets, cast.test.parts.LeftFoot.mesh));
  const incomplete = await browser();
  assert.equal(incomplete.cast.test, undefined);
  assert.equal(incomplete.needs.length, 1);
  manifest.roblox.test.bundle = 701;
  await assert.rejects(run(), /different asset/);
  manifest.roblox = { partial: { kind: "body", bundle: 702 } };
  files.set(31, files.get(27));
  await assert.rejects(run(), /Missing.*RightFoot/);
  assert.equal(JSON.parse(fs.readFileSync(castFile)).partial, undefined);
});
