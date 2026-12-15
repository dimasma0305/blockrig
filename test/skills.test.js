// Keep the starter's task references aligned with the public package, including optional peers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { inventory } from "../src/cli/guide.mjs";
import { createRig, clips, gestures, Animator, AnimationTrack, Signal } from "blockrig";
import { Plan } from "blockrig/video";

const root = fileURLToPath(new URL("../", import.meta.url));
const template = "examples/template";
const skills = template + "/.agents/skills";
const guide = skills + "/blockrig-api";
const read = file => readFileSync(path.resolve(root, file), "utf8").replaceAll("\r\n", "\n");
const list = dir => readdirSync(path.resolve(root, dir));
const pkg = JSON.parse(read("package.json"));
const references = list(guide + "/references").filter(f => f.endsWith(".md"))
  .map(f => guide + "/references/" + f);
const run = (args, input) => execFileSync(process.execPath, args, { cwd: root, encoding: "utf8", input });

test("blockrig-api covers each public export, command, starter script and composition exactly once", async () => {
  const expected = new Map();
  const entries = new Map();
  const index = read(guide + "/SKILL.md");
  for (const [key, target] of Object.entries(pkg.exports)) {
    const name = pkg.name + key.slice(1);
    if (key === "./umd" || key === "./package.json") {
      assert.ok(index.includes("`" + name + "`"), "Document " + name);
      continue;
    }
    assert.ok(target.default && target.types, "Review the new package entry " + name);
    entries.set(path.normalize(target.default), name);
  }
  // Bundle local re-exports in memory. React, Remotion and the video dependencies stay external.
  const { metafile } = await build({
    absWorkingDir: root, entryPoints: [...entries.keys()], packages: "external", bundle: true,
    platform: "node", format: "esm", outdir: "out", write: false, metafile: true,
  });
  for (const output of Object.values(metafile.outputs)) {
    if (!output.entryPoint) continue;
    const name = entries.get(path.normalize(output.entryPoint));
    assert.ok(name, output.entryPoint);
    expected.set(name, output.exports);
  }
  assert.equal(expected.size, entries.size);
  for (const [key, target] of Object.entries(pkg.exports)) {
    if (!target.types) continue;
    const declarations = read(target.types);
    const name = pkg.name + key.slice(1);
    const types = Array.from(declarations.matchAll(/\bexport (?:type|interface) (\w+)/g), m => m[1]);
    if (types.length) expected.set(name + " types", types);
    const values = Array.from(declarations.matchAll(/\bexport (?:function |const |class |\{ )(\w+)/g), m => m[1]);
    const missing = expected.get(name).filter(key => !values.includes(key));
    assert.deepEqual(missing, [], "Add missing declarations to " + target.types + " for " + missing.join(", "));
  }
  const rig = createRig();
  expected.set("Rig", Object.getOwnPropertyNames(rig));
  rig.dispose();
  for (const type of [Animator, AnimationTrack, Signal, Plan]) {
    expected.set(type.name, Object.getOwnPropertyNames(type.prototype).filter(k => k !== "constructor" &&
      !k.startsWith("_") && typeof Object.getOwnPropertyDescriptor(type.prototype, k).value === "function"));
  }
  expected.set("clips", Object.keys(clips).filter(k => !(k in gestures)));
  expected.set("gestures", Object.keys(gestures));
  const help = run([pkg.bin.blockrig, "help"]);
  expected.set("blockrig CLI", ["help", ...Array.from(help.matchAll(/^  (\S+)\s+/gm), m => m[1])]);
  expected.set("template scripts", Object.keys(JSON.parse(read(template + "/package.json")).scripts));
  const source = read(template + "/src/Root.tsx");
  expected.set("compositions", Array.from(source.matchAll(/<Composition\b[^>]*?\bid="([^"]+)"/g), m => m[1]));

  const actual = new Map();
  for (const {group,name} of inventory()) {
    if (!actual.has(group)) actual.set(group, []);
    actual.get(group).push(name);
  }
  const issues = [];
  for (const group of new Set([...expected.keys(), ...actual.keys()])) {
    const want = expected.get(group) ?? [], have = actual.get(group) ?? [];
    for (const key of want) if (!have.includes(key)) issues.push(group + " missing " + key);
    for (const [i, key] of have.entries()) {
      if (!want.includes(key)) issues.push(group + " stale " + key);
      if (have.indexOf(key) !== i) issues.push(group + " duplicate " + key);
    }
  }
  assert.equal(issues.length, 0, "Update " + guide + "/references\n" + issues.join("\n"));
});

test("root rules, template stages and feature references link to each other", () => {
  assert.ok(read("AGENTS.md").includes(guide + "/SKILL.md"));
  assert.ok(read("AGENTS.md").includes("npm run check:skills"));
  assert.ok(read("AGENTS.md").includes(guide + "/workflows.md"));
  assert.ok(pkg.files.includes(guide), "Ship the guide used by the installed CLI");
  assert.ok(read(template + "/AGENTS.md").includes(".agents/skills/blockrig-api/SKILL.md"));
  const main = guide + "/SKILL.md", index = read(main);
  const files = [main, guide+"/workflows.md", ...references];
  assert.ok(index.includes("](workflows.md)"));
  for (const file of references) assert.ok(index.includes(file.slice(guide.length + 1)), file);
  for (const stage of list(skills)) {
    const file = skills + "/" + stage + "/SKILL.md";
    if (stage === "blockrig-api" || !existsSync(path.resolve(root, file))) continue;
    assert.ok(index.includes("../" + stage + "/SKILL.md"), "Route to " + stage);
    assert.ok(read(file).includes("](../blockrig-api/"), "Add feature guidance to " + stage);
    files.push(file);
  }
  for (const file of files) {
    for (const [, link] of read(file).matchAll(/\]\(([^)#]+\.md)(?:#[^)]*)?\)/g)) {
      if (link.includes("://")) continue;
      assert.ok(existsSync(path.resolve(root, path.dirname(file), link)), file + " links to " + link);
    }
  }
});

test("feature guide JavaScript examples run offline against public entry points", () => {
  for (const file of references) {
    for (const [, code] of read(file).matchAll(/```js\n([\s\S]*?)\n```/g)) {
      assert.doesNotThrow(() => run(["--input-type=module"], code), file);
    }
  }
});
