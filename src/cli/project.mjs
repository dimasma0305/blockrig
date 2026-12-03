// The video project the command runs in (the current folder), and the packages only it installs. The commands live
// in BlockRig (src/cli), but Remotion, the voice models (Kokoro, Transformers.js, onnxruntime) and draco3d are the
// video's own dependencies: a bare import from here would look in BlockRig's folders, not the video's, so they are
// loaded from the project's node_modules by path. BlockRig extra.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** This folder (src/cli): the commands, their Python helpers (voice/) and the Node voice (voice-js/). */
export const CLI_DIR = path.dirname(fileURLToPath(import.meta.url));
/** BlockRig's own src/ (hashed into the video's bundle key: a library change rebuilds the bundle). */
export const LIB_SRC = path.resolve(CLI_DIR, "..");
/** The template the videos are made from, in a BlockRig checkout (absent from an installed package). */
export const TEMPLATE = path.resolve(CLI_DIR, "../../examples/template");

/** The file a package's import resolves to (its exports' node / import / default entry, else module / main). */
function entryOf(dir) {
  const pj = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const pick = (x) => (typeof x === "string" ? x : x && typeof x === "object" ? pick(x.node) ?? pick(x.import) ?? pick(x.default) ?? pick(x.require) : undefined);
  let e = pj.exports; if (e && typeof e === "object" && "." in e) e = e["."];
  const rel = pick(e) ?? pj.module ?? pj.main ?? "index.js";
  return path.join(dir, rel);
}
/** Import a package installed in the video project (node_modules in the current folder or a parent). */
export async function fromProject(name) {
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    const dir = path.join(d, "node_modules", ...name.split("/"));
    if (fs.existsSync(path.join(dir, "package.json"))) return import(pathToFileURL(entryOf(dir)).href);
    if (path.dirname(d) === d) throw new Error(`${name} is not installed in this video project (${process.cwd()}): run npm install there`);
  }
}
