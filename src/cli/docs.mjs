// Compile docs/story.md + docs/audio.md (the source of truth) into src/generated/story.json, which the code
// and the voice script read, and check it. Never edit the generated file; edit the docs and run `npm run docs`.
//   blockrig docs          compile + check (exits 1 on errors, prints warnings)
// The parsing and the checks live in BlockRig (blockrig/video compileStory, tested there): captions must cover the
// line, `say:` must keep the word count, silent shots need a `min`, and faces, weather, times, emotions, lighting
// presets and music themes must exist.
import fs from "node:fs";
import path from "node:path";
import { FACS_EXPRESSIONS } from "blockrig";
import { compileStory } from "blockrig/video";
import { THEME_NAMES } from "./music.mjs";
import { SFX, SFX_NAMES, parseSfx } from "./sfx.mjs";

const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
// Catalog faces have project-specific names. Dynamic heads keep the built-in FaceControls presets.
const reactions = JSON.parse(read("assets/reactions.json") || "{}");
const expressions = [...Object.keys(FACS_EXPRESSIONS), ...Object.keys(reactions)];
const { story: compiled, errors, warnings, words } = compileStory(read("docs/story.md"), read("docs/audio.md"), {
  themes: THEME_NAMES, visuals: read("docs/visuals.md"), expressions,
});
if (Object.keys(reactions).length) {
  const items = JSON.parse(read("assets/manifest.json") || "{}").roblox ?? {};
  const packs = new Map();
  function checkReaction(name, key, alternate = false) {
    const ref = /^([\w-]+)\/([1-9]\d*)$/.exec(key);
    const source = ref && items[ref[1]];
    if (source?.kind === "decalPack" && Number.isSafeInteger(source.assetId) && source.assetId > 0 && Number.isSafeInteger(Number(ref[2]))) {
      const pack = ref[1];
      if (!packs.has(pack)) {
        const index = read(`assets/roblox/${pack}/index.json`);
        packs.set(pack, index ? new Set(JSON.parse(index).map(row => row.item)) : null);
      }
      const known = packs.get(pack);
      if (known && !known.has(key)) errors.push(`${key} is absent from ${pack}/index.json`);
      if (!known) warnings.push(`${key}: run blockrig roblox to index ${pack}`);
      return;
    }
    if (alternate) {
      errors.push(`assets/reactions.json: "${name}" needs a Roblox decal pack alternate`);
      return;
    }
    const item = items[key];
    if (!["face", "decal"].includes(item?.kind) || !Number.isSafeInteger(item.assetId) || item.assetId <= 0)
      errors.push(`assets/reactions.json: "${name}" needs a Roblox face or decal asset in assets/manifest.json`);
  }
  for (const [name, reaction] of Object.entries(reactions)) {
    checkReaction(name, reaction?.item);
    if (reaction?.alternate !== undefined) checkReaction(name, reaction.alternate, true);
  }
}

// sound effects (blockrig/src/cli/sfx.mjs): every cue and ambience names an effect that exists
for (const s of compiled.shots) for (const c of parseSfx(s.sfx)) if (c.bad || !SFX[c.name]) errors.push(`${s.id}: sfx "${c.name}" is not a sound effect (${SFX_NAMES.join(", ")})`);
for (const a of compiled.ambience ?? []) if (a.name !== "none" && !SFX[a.name]?.loop) errors.push(`ambience ${a.fromShot}: "${a.name}" is not a looped sound (${SFX_NAMES.filter((n) => SFX[n].loop).join(", ")}, none)`);
const story = { $generated: "from docs/ by blockrig docs - edit the docs, not this file", ...compiled };
fs.mkdirSync("src/generated", { recursive: true });
fs.writeFileSync("src/generated/story.json", JSON.stringify(story, null, 2) + "\n");
// placeholder timings so a fresh copy renders before any voice exists (npm run voice replaces it)
if (!fs.existsSync("assets/audio/timings.json")) { fs.mkdirSync("assets/audio", { recursive: true }); fs.writeFileSync("assets/audio/timings.json", JSON.stringify({ placeholder: true, clips: {}, music: [], total: 0 })); }

console.log(`docs -> ${path.join("src", "generated", "story.json")}: "${story.title}", ${story.shots.length} shots, ${words} words (~${(words / 2.7).toFixed(1)} s of narration at 2.7 words/s)`);
for (const w of warnings) console.log(`  warning: ${w}`);
for (const e of errors) console.log(`  ERROR: ${e}`);
if (errors.length) process.exit(1);
