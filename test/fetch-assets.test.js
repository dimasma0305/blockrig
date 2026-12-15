import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/cli/index.js", import.meta.url));
const starter = JSON.parse(fs.readFileSync(new URL("../examples/template/assets/manifest.json", import.meta.url)));
const track = "assets/audio/music/lost-kitten.mp3";

function project(t, manifest) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-assets-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const file = name => path.join(cwd, name);
  function write(name, data) {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    fs.writeFileSync(file(name), data);
  }
  write("assets/manifest.json", JSON.stringify(manifest));
  write("mock.mjs", `
    import fs from "node:fs";
    globalThis.fetch = async url => {
      fs.appendFileSync("requests", "fetch\\n");
      if (String(url).startsWith("https://example.test/track?")) return new Response(fs.readFileSync("response"));
      if (String(url).endsWith("/files/stone")) return Response.json({Rough:{ "1k":{ jpg:{url:"https://example.test/rough"} } }});
      if (String(url) === "https://example.test/rough") return new Response("restored");
      throw new Error("Unexpected network access");
    };
  `);
  const run = (args, source = "") => spawnSync(process.execPath, ["--import", "./mock.mjs", cli, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, BLOCKRIG_LOST_KITTEN: source, BLOCKRIG_MUSIC_CACHE: file("cache") },
  });
  return { file, write, run };
}

test("Santa CTF: restore a missing Lost Kitten track once, without copying its private URL to credits", t => {
  const { file, write, run } = project(t, { music: starter.music });
  const tone = spawnSync("ffmpeg", ["-v","error","-f","lavfi","-i","sine=duration=0.1","-f","mp3","pipe:1"]);
  if (tone.error?.code === "ENOENT") return t.skip("ffmpeg unavailable");
  assert.equal(tone.status, 0);
  write("response", tone.stdout);
  const args = ["assets", "--only", "music"], url = "https://example.test/track?private=123";
  const first = run(args, url);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(fs.readFileSync(file(track)), tone.stdout);
  const credits = fs.readFileSync(file("assets/credits.json"), "utf8");
  assert.match(credits, /Metric/);
  assert.doesNotMatch(credits + first.stdout, /private=123/);
  assert.equal(run(args, url).status, 0);
  assert.equal(fs.readFileSync(file("requests"), "utf8"), "fetch\n");
  write(track, "");
  const local = run(args, file("response"));
  assert.equal(local.status, 0, local.stderr);
  assert.deepEqual(fs.readFileSync(file(track)), tone.stdout);
  // The next project has neither a configured source nor a local copy.
  write(track, "");
  write("assets/manifest.json", JSON.stringify({ $autoFetch: true, music: starter.music }));
  const restored = run(["assets", "--auto"]);
  assert.equal(restored.status, 0, restored.stderr);
  assert.deepEqual(fs.readFileSync(file(track)), tone.stdout);
  assert.equal(fs.readFileSync(file("requests"), "utf8"), "fetch\n");
});

test("An optional song never blocks a clean project or caches a download error as music", t => {
  const { file, write, run } = project(t, { music: starter.music });
  const args = ["assets", "--only", "music"];
  const skipped = run(args);
  assert.equal(skipped.status, 0);
  assert.match(skipped.stdout, /BLOCKRIG_LOST_KITTEN/);
  write("response", "<html>Sign in</html>");
  const bad = run(args, "https://example.test/track?private=123");
  assert.notEqual(bad.status, 0);
  assert.doesNotMatch(bad.stderr, /private=123/);
  assert.equal(fs.existsSync(file(track)), false);
  assert.equal(fs.existsSync(file("cache/lost-kitten.mp3")), false);
  const requested = run(["render", "--audio-only", "--track", "s01", track]);
  assert.match(requested.stderr, /BLOCKRIG_LOST_KITTEN/);
});

test("An existing credits file cannot hide missing textures, and warm assets work offline", t => {
  const { file, write, run } = project(t, { $autoFetch: true, textures: { wall: { id: "stone" } }, polypizza: { bird: { id: "bird" } } });
  write("assets/credits.json", JSON.stringify({ "polypizza/bird": { licence: "CC-BY", author: "Original" } }));
  write("assets/polypizza/bird.glb", "model");
  for (const map of ["diff","nor_gl"]) write("assets/textures/wall/" + map + ".jpg", "original");
  const result = run(["assets", "--auto"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(file("assets/textures/wall/rough.jpg"), "utf8"), "restored");
  assert.equal(run(["assets", "--auto"]).status, 0);
  assert.equal(fs.readFileSync(file("requests"), "utf8"), "fetch\nfetch\n");
  assert.match(fs.readFileSync(file("assets/credits.json"), "utf8"), /Original/);
});
