// Character presets (blockrig/video CHARACTER_PRESETS): a docs/visuals.md Cast row names a preset and gets a finished character.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRig, FACS_EXPRESSIONS } from "../src/index.js";
import { CHARACTER_PRESETS, presetGroups, castPreset, parseCast, checkCast, compileStory } from "../src/video/index.js";

const VISUALS = `# Visuals

## Cast

| Id | Preset | Body | Default face | Accent |
|---|---|---|---|---|
| hero | – | Roblox default blocky avatar | happy | teal #19e3c4 |
| vixen (the rival) | \`fox-baddie\` | | wink | #ff2e88 |
| gramps | grandpa | | | |
| rex | dog | | | |

## Locations

| Id | Preset |
|---|---|
| street | not a cast row |
`;

test("presets cover the asked-for groups: kids, teens, popular, cute, baddies, elders, baby, heroes, pets", () => {
  const g = presetGroups();
  for (const group of ["kids", "teens", "popular", "cute", "baddies", "adults", "elders", "baby", "heroes", "pets"]) assert.ok(g[group]?.length, group);
  for (const name of ["boy", "girl", "teen-boy", "teen-girl", "popular-boy", "popular-girl", "cute-girl", "fox-baddie", "grandpa", "grandma", "baby", "superhero", "superheroine", "dog"]) assert.ok(CHARACTER_PRESETS[name], name);
});

test("The classic noob accepts the cast's resting face instead of forcing the stock decal", () => {
  const actor=castPreset("noob");
  assert.equal(actor.face,"neutral");
  assert.notEqual(actor.roblox?.faces,false);
  assert.equal(actor.bodyColors.HeadColor3,"#f5cd30");
});

test("every human preset is a valid blocky R15 character: Roblox body scales, a known expression, colours", () => {
  for (const [name, p] of Object.entries(CHARACTER_PRESETS)) {
    assert.ok(p.about, `${name}: about`);
    if (p.body === "model") { assert.ok(p.model?.name && p.model.height > 0, `${name}: pet model`); continue; }
    assert.equal(p.body, "blocky", name);
    assert.ok(FACS_EXPRESSIONS[p.face], `${name}: face ${p.face}`);
    assert.ok(p.skin || p.bodyColors, `${name}: skin`);
    for (const k of ["height", "width", "depth", "head"]) assert.ok(p.scale[k] > 0, `${name}: scale.${k}`);
    // a rig builds from the preset's scales and colours
    const rig = createRig({ scale: p.scale, bodyColors: p.bodyColors ?? { HeadColor3: p.skin } });
    assert.ok(rig.object, name);
    for (const a of p.accessories ?? []) assert.ok(rig.bodyAttachments[a.attachment] || rig.headAttachments[a.attachment], `${name}: ${a.kind} on ${a.attachment}`);
  }
});

test("each preset has its own look (no two share skin, shirt, hair and face)", () => {
  const keys = Object.values(CHARACTER_PRESETS).filter((p) => p.body !== "model").map((p) => JSON.stringify([p.skin, p.bodyColors, p.shirt, p.hair, p.face, p.scale]));
  assert.equal(new Set(keys).size, keys.length);
});

test("parseCast reads the Cast table's Preset column, skipping the video's own characters", () => {
  assert.deepEqual(parseCast(VISUALS), [
    { id: "vixen", preset: "fox-baddie", face: "wink", accent: "#ff2e88" },
    { id: "gramps", preset: "grandpa" },
    { id: "rex", preset: "dog" },
  ]);
  assert.deepEqual(parseCast("## Cast\n\n| Id | Body |\n|---|---|\n| hero | blocky |\n"), [], "no Preset column: no rows");
  assert.deepEqual(parseCast(""), []);
});

test("castPreset applies a row's overrides to a fresh copy", () => {
  const p = castPreset({ id: "vixen", preset: "fox-baddie", face: "wink", skin: "#8d5524" });
  assert.equal(p.id, "vixen"); assert.equal(p.name, "fox-baddie"); assert.equal(p.face, "wink"); assert.equal(p.skin, "#8d5524");
  p.accessories.push({ kind: "x", attachment: "HatAttachment" });
  assert.notEqual(CHARACTER_PRESETS["fox-baddie"].accessories.length, p.accessories.length, "the preset itself is untouched");
  assert.equal(castPreset("baby").id, "baby");
  assert.throws(() => castPreset("unicorn"), /unknown character preset "unicorn"/);
});

test("checkCast names unknown presets, faces, poses, colours and duplicate ids", () => {
  const { errors } = checkCast([
    { id: "a", preset: "unicorn" }, { id: "b", preset: "boy", face: "giddy" }, { id: "c", preset: "girl", pose: "moonwalk" },
    { id: "d", preset: "mom", accent: "green" }, { id: "b", preset: "dad" }, { id: "e", preset: "dog", face: "anything" },
  ], { poses: ["idle", "smug"] });
  assert.equal(errors.length, 5, errors.join("\n"));
  assert.match(errors.join("\n"), /unknown preset "unicorn"/);
  assert.match(errors.join("\n"), /face "giddy"/);
  assert.match(errors.join("\n"), /pose "moonwalk"/);
  assert.match(errors.join("\n"), /accent "green"/);
  assert.match(errors.join("\n"), /"b" is listed twice/);
});

test("compileStory with docs/visuals.md puts the preset rows in story.cast and checks them", () => {
  const story = "---\ntitle: T\n---\n### s01 · street\n> Hi there.\n- captions: Hi there\n- camera: wide\n- action: wave\n- emotion: happy\n";
  const ok = compileStory(story, "", { visuals: VISUALS });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.story.cast.map((r) => r.preset), ["fox-baddie", "grandpa", "dog"]);
  assert.equal(compileStory(story, "").story.cast, undefined, "no visuals: story.json unchanged");
  assert.equal(compileStory(story, "", { visuals: "## Cast\n\n| Id | Body |\n|---|---|\n| hero | x |\n" }).story.cast, undefined, "no preset rows: no story.cast");
  const bad = compileStory(story, "", { visuals: VISUALS.replace("grandpa", "grandpaw") });
  assert.match(bad.errors.join("\n"), /unknown preset "grandpaw"/);
});
