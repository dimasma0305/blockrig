import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fetchRoblox, robloxCli } from "../src/roblox/fetch.js";
import { selectedDecals } from "../src/roblox/decal-pack.js";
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

test("Decal pack selection includes alternate reaction IDs exactly once", t => {
  const {root}=project(t), assets=path.join(root,"assets");
  const index=[{item:"faces/41"},{item:"faces/42"},{item:"faces/43"}];
  fs.writeFileSync(path.join(assets,"reactions.json"), JSON.stringify({
    smile:{item:"catalogSmile",alternate:"faces/42"},
    laugh:{item:"faces/41",alternate:"faces/42"},
  }));
  assert.deepEqual(selectedDecals(assets,"faces",index),[index[1],index[0]]);
});

function cloudProject(t) {
  const { root, folder, select } = project(t);
  const old = process.env.ROBLOX_API_KEY;
  process.env.ROBLOX_API_KEY = "fake-local-test-key";
  t.after(() => {
    if (old === undefined) delete process.env.ROBLOX_API_KEY;
    else process.env.ROBLOX_API_KEY = old;
  });
  const logs = [], assets = path.join(root, "assets");
  const run = (base = "faces") => robloxCli(["--open-cloud", base], { assets, log: msg => logs.push(msg) });
  return { folder, select, run, logs, cast: path.join(assets, "roblox", "cast.json") };
}

test("Open Cloud Asset Delivery downloads unique Decal textures, resumes and keeps the key off the CDN", async t => {
  const { folder, select, run, logs, cast } = cloudProject(t);
  const decal = id => ({ className: "Decal", props: { Name: [1, "<script>bad()</script>"], Texture: [1, "rbxassetid://" + id] } });
  const model = writeRbxm([decal(41), decal(42), decal(41)]);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  const calls = [];
  let denied = true;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push([url, opts.headers, opts.redirect]);
    const id = Number(new URL(url).pathname.split("/").pop());
    if (url.startsWith("https://apis.roblox.com/")) {
      if (id === 42 && denied) {
        const preview = fs.readFileSync(path.join(folder, "gallery.html"), "utf8");
        assert.match(preview, /src="img-41"/);
        assert.match(preview, /Refresh to see new downloads/);
        return new Response("private", { status: 403 });
      }
      return Response.json({ location: `https://sc2.rbxcdn.com/${id}?token=signed-test-link` });
    }
    return new Response(id === 555 ? model : png);
  });
  const other = { kind: "hair", mesh: "roblox/other/mesh" };
  fs.writeFileSync(cast, JSON.stringify({ other, "faces/99": {} }));
  select("faces/41");
  await assert.rejects(run(), /1 unavailable/);
  const api = id => [`https://apis.roblox.com/asset-delivery-api/v1/assetId/${id}`, { "x-api-key": "fake-local-test-key" }, "error"];
  const cdn = id => [`https://sc2.rbxcdn.com/${id}?token=signed-test-link`, undefined, "error"];
  assert.deepEqual(calls, [api(555), cdn(555), api(41), cdn(41), api(42)]);
  assert.deepEqual(JSON.parse(fs.readFileSync(cast)), { other, "faces/41": { kind: "decal", image: "roblox/faces/img-41" } });
  denied = false;
  calls.length = 0;
  select("faces/42");
  await run();
  assert.deepEqual(calls, [api(42), cdn(42)]);
  assert.deepEqual(JSON.parse(fs.readFileSync(cast)), { other, "faces/42": { kind: "decal", image: "roblox/faces/img-42" } });
  delete process.env.ROBLOX_API_KEY;
  await run();
  assert.equal(calls.length, 2);
  const html = fs.readFileSync(path.join(folder, "gallery.html"), "utf8");
  assert.match(html, /&lt;script&gt;bad/);
  assert.match(html, /src="img-42"/);
  assert.equal(fs.existsSync(path.join(folder, "..", "locations.json")), false);
  for (const f of fs.readdirSync(folder)) assert.doesNotMatch(fs.readFileSync(path.join(folder, f), "utf8"), /fake-local-test-key|signed-test-link/);
  assert.doesNotMatch(logs.join(" "), /fake-local-test-key|signed-test-link/);
});

test("Open Cloud rejects invalid packs, auth errors and untrusted delivery locations without caching them", async t => {
  const { folder, run } = cloudProject(t);
  const replies = [
    new Response("fake-local-test-key", { status: 401 }),
    new Response("private", { status: 403 }),
    Response.json({ location: "https://sc2.rbxcdn.com.example.org/?token=fake-local-test-key" }),
    Response.json({ location: "http://sc2.rbxcdn.com/test" }),
    Response.json({ location: "https://contentdelivery.roblox.com/a" }),
    new Response("not a model"),
  ];
  const mock = t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(run("../faces"), /Usage/);
  await assert.rejects(run("hair"), /decalPack/);
  assert.equal(mock.mock.callCount(), 0);
  await assert.rejects(run(), e => /401/.test(e.message) && !e.message.includes("fake-local-test-key"));
  await assert.rejects(run(), /legacy-asset:manage/);
  await assert.rejects(run(), /Unexpected Roblox delivery host/);
  await assert.rejects(run(), /Unexpected Roblox delivery host/);
  await assert.rejects(run(), /not a Roblox model/);
  assert.deepEqual(fs.readdirSync(folder), []);
});

test("Asset Delivery retries rate limits and continues past an unavailable Decal in a Studio export", async t => {
  const { folder, select, run, cast } = cloudProject(t);
  const decal = id => `<Item class="Decal"><Properties><Content name="Texture"><url>rbxassetid://${id}</url></Content></Properties></Item>`;
  fs.writeFileSync(folder + ".rbxmx", `<roblox version="4">${decal(21)}${decal(22)}</roblox>`);
  select("faces/22");
  const replies = [
    Response.json({ errors: [{ code: 404 }] }),
    new Response(null, { status: 429, headers: { "Retry-After": "1" } }),
    Response.json({ location: "https://contentdelivery.roblox.com/22" }),
    new Response(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64")),
  ];
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => { calls.push(url.split("/").pop()); return replies.shift(); });
  await assert.rejects(run(), /1 unavailable/);
  assert.deepEqual(calls, ["21", "22", "22", "22"]);
  assert.equal(JSON.parse(fs.readFileSync(cast))["faces/22"].image, "roblox/faces/img-22");
});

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
