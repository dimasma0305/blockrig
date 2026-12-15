// The README names only real things (AGENTS.md "The README"): people and coding agents copy names out of it, so a
// renamed or removed export, method, file or image must fail here, not in someone's video.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as core from "../src/index.js";
import * as video from "../src/video/index.js";
import * as anime from "blockrig/anime";
import * as physics from "blockrig/physics";
import * as voice from "../src/voice/index.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const names = (cell) => [...cell.matchAll(/`([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
/** The rows of the table that follows `marker` in the README, as arrays of cells. */
function rowsAfter(marker) {
  const lines = readme.slice(readme.indexOf(marker)).split("\n");
  const start = lines.findIndex((l) => l.startsWith("|"));
  const rows = [];
  for (const l of lines.slice(start)) { if (!l.startsWith("|")) break; rows.push(l.split("|").slice(1, -1).map((c) => c.trim())); }
  return rows.slice(2); // header and separator
}

for (const [entry, mod] of [["blockrig/video", video], ["blockrig/voice", voice], ["blockrig/physics", physics], ["blockrig/anime", anime]]) {
  test(`README: every export in the ${entry} module table exists`, () => {
    const rows = rowsAfter(`<summary><b><code>${entry}</code></b>`);
    assert.ok(rows.length > 2, `the ${entry} table was not found`);
    const missing = rows.flatMap((r) => names(r[1])).filter((n) => !(n in mod));
    assert.deepEqual(missing, []);
  });
}

test("README: every function and rig method in the API table exists", () => {
  const rows = rowsAfter("## API"), rig = core.createRig(), missing = [];
  for (const [cell] of rows) {
    for (const m of cell.matchAll(/`(rig\.)?([A-Za-z_$][\w$]*)/g)) {
      const [, isRig, n] = m;
      if (isRig || cell.startsWith("`rig.")) { if (!(n in rig)) missing.push(`rig.${n}`); }
      else if (/^[a-z]/.test(n) && n !== "new" && !(n in core)) missing.push(n);
    }
  }
  rig.dispose();
  assert.deepEqual(missing, []);
});

test("README: every relative link and image exists", () => {
  const targets = [...readme.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)|src="([^"]+)"/g)].map((m) => m[1] ?? m[2]).filter((t) => !/^[a-z]+:/.test(t));
  const missing = [...new Set(targets)].filter((t) => !fs.existsSync(path.join(root, t)));
  assert.deepEqual(missing, []);
});
