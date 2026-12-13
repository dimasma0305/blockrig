// The blockrig command (src/cli): the video pipeline, one copy for every video. These check the dispatcher and the
// project loader without rendering (rendering needs a video project with Remotion installed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src/cli/index.js");
const run = (args, cwd = root) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });

test("blockrig: help lists every pipeline command; an unknown command fails", async () => {
  const help = run(["help"]); assert.equal(help.status, 0);
  for (const c of ["docs", "voice", "beats", "check", "stills", "collide", "render", "make", "preview", "assets", "roblox", "pack", "new"]) assert.ok(help.stdout.includes("  " + c + " "), c);
  const bad = run(["nope"]); assert.equal(bad.status, 1); assert.match(bad.stderr, /unknown command "nope"/);
  assert.ok(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).bin.blockrig === "src/cli/index.js", "package.json bin");
});

test("blockrig: every command file exists; the video's packages load from the project, with a clear error when missing", async () => {
  const src = fs.readFileSync(cli, "utf8");
  for (const [, file] of src.matchAll(/:\s*\["([\w-]+\.mjs)"/g)) assert.ok(fs.existsSync(path.join(root, "src/cli", file)), file);
  const { fromProject } = await import("../src/cli/project.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-cli-")), was = process.cwd();
  try {
    fs.mkdirSync(path.join(tmp, "node_modules/fake-pkg"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "node_modules/fake-pkg/package.json"), JSON.stringify({ name: "fake-pkg", type: "module", exports: { ".": { import: "./main.js" } } }));
    fs.writeFileSync(path.join(tmp, "node_modules/fake-pkg/main.js"), "export const hello = 'from the project';");
    process.chdir(tmp);
    assert.equal((await fromProject("fake-pkg")).hello, "from the project");
    await assert.rejects(() => fromProject("not-installed-anywhere-xyz"), /not installed in this video project/);
  } finally { process.chdir(was); fs.rmSync(tmp, { recursive: true, force: true }); }
});
