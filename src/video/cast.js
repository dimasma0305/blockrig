// Ready-made characters a video's cast can name: docs/visuals.md "Cast" gets a Preset column, `blockrig docs` copies
// the rows into story.json (`story.cast`), and the video builds each one from its preset. BlockRig extra: Roblox has
// no character presets; each preset is a plain description (Roblox body scales, BodyColors, classic Shirt / Pants,
// hair, accessories on Roblox's attachment names, a default FACS expression and pose) that the video turns into a rig.
//
//   | Id | Preset | Default face |          in docs/visuals.md "## Cast"
//   |---|---|---|
//   | vixen | fox-baddie | smug |
//
//   const rows = parseCast(read("docs/visuals.md"));           // [{ id: "vixen", preset: "fox-baddie", face: "smug" }]
//   const p = castPreset(rows[0]);                              // the preset with the row's overrides applied
//
// What a preset holds (all optional except `group` and `about`):
//   body        "blocky" (Roblox's default blocky R15 avatar) or "model" (an animated glTF model, for pets; no rig)
//   scale       Roblox's BodyHeightScale / BodyWidthScale / BodyDepthScale / HeadScale as { height, width, depth, head }
//   skin        one skin colour, or bodyColors (Roblox BodyColors: HeadColor3, TorsoColor3, Left/RightArmColor3, ...)
//   look        "boy" | "girl": which set of face accessories the video gives the character
//   face, pose  the default expression (FACS_EXPRESSIONS) and the name of the video's clip it stands in (the
//               template has idle, crowdIdle, armsCrossed, smug, stoop, victory...; a video without it plays idle)
//   accent      the colour repeated in clothes, hair ties and props
//   shirt/pants a drawn classic Shirt / Pants: { kind, colour, accent?, print? } (kinds are the video's wardrobe)
//   hair        a drawn hair style: { style, colour, tie? } (styles are the video's)
//   accessories [{ kind, colour?, attachment, roblox? }]: extras worn on a Roblox attachment (fox ears, a cape...),
//               drawn until the manifest key `roblox` names a downloaded catalog accessory, which then replaces it
//   roblox      manifest keys of downloaded catalog items that replace the drawn parts: { hair, shirt, pants, faces }
//   model       body "model" only: the asset name, its height in studs and its idle clip
import { FACS_EXPRESSIONS } from "../facs.js";

const BOY = "boy", GIRL = "girl";
// Roblox's default blocky avatar at Roblox's own body scale limits (BodyHeightScale 0.9-1.05, BodyWidthScale 0.7-1,
// HeadScale 0.95-1), and past them for the ages Roblox's sliders don't reach (a baby, a big superhero)
const KID = { height: 0.9, width: 0.75, depth: 0.75, head: 1 };
const TEEN = { height: 0.97, width: 0.8, depth: 0.8, head: 0.97 };
const ADULT = { height: 1.05, width: 0.9, depth: 0.9, head: 0.95 };

/** The presets, by name. Each is a finished character; a cast row can still override face, pose, skin and accent. */
export const CHARACTER_PRESETS = {
  // ---- kids
  boy: {
    group: "kids", about: "a regular kid: red hoodie, jeans, messy brown hair",
    body: "blocky", scale: KID, skin: "#f1c27d", look: BOY, face: "happy", pose: "idle", accent: "#e63946",
    shirt: { kind: "hoodie", colour: "#e63946", accent: "#ffffff", print: ":)" }, pants: { kind: "jeans", colour: "#2f4f7f" },
    hair: { style: "messy", colour: "#5a3a22" }, roblox: { hair: "n0Hair", shirt: "n2Shirt", pants: "n2Pants" },
  },
  girl: {
    group: "kids", about: "a regular kid: yellow tee, purple shorts, pigtails",
    body: "blocky", scale: KID, skin: "#f5d0b5", look: GIRL, face: "happy", pose: "idle", accent: "#ffd166",
    shirt: { kind: "tee", colour: "#ffd166", print: "☀" }, pants: { kind: "shorts", colour: "#6a4c93" },
    hair: { style: "pigtails", colour: "#3b2414", tie: "#ff7eb6" }, roblox: { hair: "n1Hair" },
  },
  // ---- teens
  "teen-boy": {
    group: "teens", about: "an emo-ish teen: black hoodie, dark jeans, headphones, swept fringe",
    body: "blocky", scale: TEEN, skin: "#e0ac69", look: BOY, face: "smug", pose: "crowdIdle", accent: "#8338ec",
    shirt: { kind: "hoodie", colour: "#22232b", accent: "#8338ec", print: "///" }, pants: { kind: "jeans", colour: "#1f2a3a" },
    hair: { style: "swept", colour: "#16161a" }, accessories: [{ kind: "headphones", colour: "#8338ec", attachment: "HairAttachment", roblox: "headphones" }],
    roblox: { hair: "h6Hair", shirt: "n0Shirt", pants: "n0Pants" },
  },
  "teen-girl": {
    group: "teens", about: "a teen with headphones: cropped purple top, pink trousers",
    body: "blocky", scale: TEEN, skin: "#ffdbac", look: GIRL, face: "neutral", pose: "crowdIdle", accent: "#b5179e",
    shirt: { kind: "crop", colour: "#7b2cbf", accent: "#ffffff" }, pants: { kind: "jeans", colour: "#ff8fab", shoe: "#ffffff" },
    hair: { style: "bun", colour: "#141414" }, roblox: { hair: "g5Hair", shirt: "n1Shirt", pants: "n1Pants" },
  },
  // ---- popular kids
  "popular-boy": {
    group: "popular", about: "the cool kid: denim jacket over a white hoodie, black jeans, fluffy hair, arms crossed",
    body: "blocky", scale: TEEN, skin: "#f1c27d", look: BOY, face: "smug", pose: "armsCrossed", accent: "#4ea8de",
    shirt: { kind: "jacket", colour: "#4a6fa5", accent: "#ffffff", print: "#1" }, pants: { kind: "jeans", colour: "#1b1b1b", shoe: "#ffffff" },
    hair: { style: "swept", colour: "#6b4423" }, roblox: { hair: "n2Hair", shirt: "heroShirt", pants: "heroPants" },
  },
  "popular-girl": {
    group: "popular", about: "the it-girl: y2k top, skirt and boots, two-tone hair",
    body: "blocky", scale: TEEN, skin: "#fcf3f0", look: GIRL, face: "smug", pose: "smug", accent: "#ff4d8d",
    shirt: { kind: "crop", colour: "#ff4d8d", accent: "#ffffff" }, pants: { kind: "skirt", colour: "#1b1b1b", shoe: "#2b2b2b" },
    hair: { style: "swept", colour: "#e9c46a" }, roblox: { hair: "n3Hair", shirt: "n3Shirt", pants: "n3Pants" },
  },
  "cute-girl": {
    group: "cute", about: "soft pastels, a big bow, a shy blush",
    body: "blocky", scale: KID, skin: "#fcf3f0", look: GIRL, face: "embarrassed", pose: "idle", accent: "#ffafcc",
    shirt: { kind: "tee", colour: "#ffc8dd", print: "♥" }, pants: { kind: "skirt", colour: "#cdb4db", shoe: "#ffffff" },
    hair: { style: "pigtails", colour: "#c98b5a", tie: "#ffafcc" }, accessories: [{ kind: "bow", colour: "#ff8fab", attachment: "HatAttachment", roblox: "hairBow" }],
    roblox: { hair: "sisterHair", shirt: "sisterShirt", pants: "sisterPants", faces: { neutral: ["faceHearts"], happy: ["faceHearts"] } },
  },
  // ---- baddies
  "fox-baddie": {
    group: "baddies", about: "a fox girl baddie: black fox ears and tail, black crop top, skirt, sharp eyes",
    body: "blocky", scale: TEEN, skin: "#f5d0b5", look: GIRL, face: "smug", pose: "smug", accent: "#ff7b00",
    shirt: { kind: "crop", colour: "#141414", accent: "#ff7b00" }, pants: { kind: "skirt", colour: "#2b2b2b", shoe: "#141414" },
    hair: { style: "swept", colour: "#141414" },
    accessories: [{ kind: "foxEars", colour: "#ff7b00", attachment: "HatAttachment", roblox: "foxEars" }, { kind: "foxTail", colour: "#ff7b00", attachment: "WaistBackAttachment", roblox: "foxTail" }],
    roblox: { hair: "h4Hair", shirt: "n0Shirt", pants: "n3Pants", faces: { neutral: ["faceSharpEyes"], smug: ["faceSharpEyes"] } },
  },
  "fox-girl": {
    group: "baddies", about: "a cute kitsune girl: white fox ears, fanned white tails, long blonde hair, white top and a red hakama, a smug :3 look",
    body: "blocky", scale: TEEN, skin: "#fcf3f0", look: GIRL, face: "smug", pose: "idle", accent: "#d62828",
    shirt: { kind: "crop", colour: "#fbfbfb", accent: "#d62828" }, pants: { kind: "skirt", colour: "#d62828", shoe: "#fbfbfb", long: true },
    hair: { style: "pigtails", colour: "#f1d58a", tie: "#d62828" },
    accessories: [{ kind: "foxEars", colour: "#f4f1ea", attachment: "HatAttachment", roblox: "whiteFoxEars" }, { kind: "foxTail", colour: "#f4f1ea", attachment: "WaistBackAttachment", roblox: "kitsuneTail" }],
    roblox: { hair: "foxGirlHair", faces: { neutral: ["faceFang"], smug: ["faceFang"], happy: ["faceSmile"] } },
  },
  // ---- types
  nerd: {
    group: "kids", about: "the smart kid: striped polo, big glasses, neat parting",
    body: "blocky", scale: KID, skin: "#ffdbac", look: BOY, face: "determined", pose: "idle", accent: "#2a9d8f",
    shirt: { kind: "tee", colour: "#2a9d8f", print: "π" }, pants: { kind: "slacks", colour: "#8d6e4f" },
    hair: { style: "slick", colour: "#3b2414" }, accessories: [{ kind: "glasses", colour: "#111111", attachment: "FaceFrontAttachment", roblox: "nerdGlasses" }],
    roblox: { hair: "h5Hair" },
  },
  noob: {
    group: "classic", about: "the classic Roblox noob: yellow head and arms, blue torso, green legs, no clothes",
    body: "blocky", scale: { height: 1, width: 1, depth: 1, head: 1 }, look: BOY, face: "happy", pose: "idle", accent: "#0d69ac",
    bodyColors: { HeadColor3: "#f5cd30", LeftArmColor3: "#f5cd30", RightArmColor3: "#f5cd30", TorsoColor3: "#0d69ac", LeftLegColor3: "#a4bd47", RightLegColor3: "#a4bd47" },
    roblox: { faces: false },
  },
  // ---- grown-ups
  dad: {
    group: "adults", about: "a dad: blue polo, khakis, short hair",
    body: "blocky", scale: ADULT, skin: "#c68642", look: BOY, face: "neutral", pose: "idle", accent: "#3a86ff",
    shirt: { kind: "polo", colour: "#3a86ff", accent: "#ffffff" }, pants: { kind: "slacks", colour: "#b59f7b" },
    hair: { style: "buzz", colour: "#1a1a1a" }, roblox: { hair: "h7Hair" },
  },
  mom: {
    group: "adults", about: "a mom: green cardigan, jeans, hair in a bun",
    body: "blocky", scale: ADULT, skin: "#e0ac69", look: GIRL, face: "happy", pose: "idle", accent: "#2d6a4f",
    shirt: { kind: "cardigan", colour: "#40916c", accent: "#ffffff" }, pants: { kind: "jeans", colour: "#2f4f7f" },
    hair: { style: "bun", colour: "#5a3a22" }, roblox: { hair: "g6Hair" },
  },
  // ---- old people
  grandpa: {
    group: "elders", about: "a grandpa: brown cardigan, slacks, grey buzz cut, glasses, a cane and a stoop",
    body: "blocky", scale: { height: 0.95, width: 0.95, depth: 0.95, head: 0.95 }, skin: "#e8b58f", look: BOY, face: "sleepy", pose: "stoop", accent: "#8d6e4f",
    shirt: { kind: "cardigan", colour: "#8d6e4f", accent: "#e9e3d5" }, pants: { kind: "slacks", colour: "#5b5b5b" },
    hair: { style: "buzz", colour: "#d9d9d9" }, roblox: { hair: "grandpaHair" },
    accessories: [{ kind: "glasses", colour: "#6b4a2b", attachment: "FaceFrontAttachment", roblox: "readingGlasses" }, { kind: "cane", colour: "#5a3a22", attachment: "RightGripAttachment", roblox: "cane" }],
  },
  grandma: {
    group: "elders", about: "a grandma: lilac cardigan, long skirt, white bun, round glasses",
    body: "blocky", scale: { height: 0.92, width: 0.9, depth: 0.9, head: 0.95 }, skin: "#f1c9a5", look: GIRL, face: "happy", pose: "idle", accent: "#b892ff",
    shirt: { kind: "cardigan", colour: "#b892ff", accent: "#ffffff" }, pants: { kind: "skirt", colour: "#6c584c", shoe: "#3b2414", long: true },
    hair: { style: "bun", colour: "#efefef" }, roblox: { hair: "grandmaHair" }, accessories: [{ kind: "glasses", colour: "#c0c0c0", attachment: "FaceFrontAttachment", roblox: "readingGlasses" }],
  },
  // ---- baby
  baby: {
    group: "baby", about: "a bald baby: a big head on a tiny body, a blue onesie, a pacifier",
    body: "blocky", scale: { height: 0.55, width: 0.6, depth: 0.6, head: 1.15 }, skin: "#ffdbac", look: GIRL, face: "happy", pose: "idle", accent: "#8ecae6",
    shirt: { kind: "onesie", colour: "#8ecae6", print: "★" }, pants: { kind: "onesie", colour: "#8ecae6" },
    hair: null, accessories: [{ kind: "pacifier", colour: "#ff8fab", attachment: "FaceFrontAttachment", roblox: "pacifier" }],
  },
  // ---- superheroes
  superhero: {
    group: "heroes", about: "a caped superhero: blue suit, red cape and boots, a mask, a hero stance",
    body: "blocky", scale: { height: 1.05, width: 1, depth: 1, head: 0.95 }, skin: "#f1c27d", look: BOY, face: "determined", pose: "victory", accent: "#e63946",
    shirt: { kind: "suit", colour: "#1d4ed8", accent: "#e63946", print: "S" }, pants: { kind: "tights", colour: "#1d4ed8", shoe: "#e63946", belt: "#ffd166" },
    hair: { style: "slick", colour: "#141414" }, roblox: { hair: "heroHair" },
    accessories: [{ kind: "cape", colour: "#e63946", attachment: "NeckAttachment", roblox: "heroCape" }, { kind: "mask", colour: "#e63946", attachment: "FaceFrontAttachment", roblox: "heroMask" }],
  },
  superheroine: {
    group: "heroes", about: "a superheroine: purple suit, gold cape, a mask, a ponytail",
    body: "blocky", scale: { height: 1.02, width: 0.9, depth: 0.9, head: 0.95 }, skin: "#c68642", look: GIRL, face: "determined", pose: "victory", accent: "#ffd166",
    shirt: { kind: "suit", colour: "#7209b7", accent: "#ffd166", print: "★" }, pants: { kind: "tights", colour: "#7209b7", shoe: "#ffd166", belt: "#ffd166" },
    hair: { style: "pigtails", colour: "#2b1a10", tie: "#ffd166" }, roblox: { hair: "g6Hair" },
    accessories: [{ kind: "cape", colour: "#ffd166", attachment: "NeckAttachment", roblox: "heroineCape" }, { kind: "mask", colour: "#3c096c", attachment: "FaceFrontAttachment", roblox: "heroMask" }],
  },
  supervillain: {
    group: "heroes", about: "a supervillain: black and green suit, a high-collared cape, slicked hair, an evil grin",
    body: "blocky", scale: { height: 1.05, width: 1, depth: 1, head: 0.95 }, skin: "#a5683f", look: BOY, face: "grin", pose: "armsCrossed", accent: "#38b000",
    shirt: { kind: "suit", colour: "#141414", accent: "#38b000", print: "V" }, pants: { kind: "tights", colour: "#141414", shoe: "#38b000", belt: "#38b000" },
    hair: { style: "slick", colour: "#0b0b0b" }, roblox: { hair: "h7Hair", faces: { neutral: ["faceRanker"], grin: ["faceFang"] } },
    accessories: [{ kind: "cape", colour: "#2b9348", attachment: "NeckAttachment", roblox: "villainCape" }],
  },
  // ---- pets (no rig: BlockRig's rigs are R15 / R6 humanoids; a pet is an animated glTF model)
  dog: {
    group: "pets", about: "a Shiba Inu (the template's animated poly.pizza model, CC0): walks, idles, eats",
    body: "model", model: { name: "dog", height: 2.6, clip: "Idle" }, pose: "Idle", accent: "#e09f3e",
  },
};

/** The preset names, grouped: `{ kids: ["boy", "girl", "nerd"], ... }`. */
export function presetGroups(presets = CHARACTER_PRESETS) {
  const out = {};
  for (const [name, p] of Object.entries(presets)) (out[p.group] ??= []).push(name);
  return out;
}

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * A preset with a cast row's overrides applied (face, pose, skin, accent), as a fresh copy. Takes a row from
 * parseCast / story.cast, or a preset name. Throws on an unknown preset.
 */
export function castPreset(row, presets = CHARACTER_PRESETS) {
  const r = typeof row === "string" ? { id: row, preset: row } : row;
  const base = presets[r.preset];
  if (!base) throw new Error(`blockrig: unknown character preset "${r.preset}" (try ${Object.keys(presets).join(", ")})`);
  const p = { ...clone(base), name: r.preset, id: r.id ?? r.preset };
  if (r.face) p.face = r.face;
  if (r.pose) p.pose = r.pose;
  if (r.skin && HEX.test(r.skin) && p.body !== "model") { p.skin = r.skin; delete p.bodyColors; }
  if (r.accent && HEX.test(r.accent)) p.accent = r.accent;
  return p;
}

const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/`/g, ""));
const EMPTY = new Set(["", "-", "–", "—", "none", "custom"]);
// table headers -> row fields (the Cast table's own words)
const COLUMNS = { id: "id", preset: "preset", "default face": "face", face: "face", pose: "pose", skin: "skin", accent: "accent" };

/**
 * docs/visuals.md -> the cast rows that name a preset: `[{ id, preset, face?, pose?, skin?, accent? }]`. Reads the
 * first table under "## Cast"; its header needs Id and Preset columns (Default face, Pose, Skin and Accent override
 * the preset). Rows with "–" as the preset are the video's own characters and are left out.
 */
export function parseCast(md) {
  md = (md ?? "").replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "");
  const sec = /^## Cast[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(md);
  if (!sec) return [];
  const lines = sec[1].split("\n"), start = lines.findIndex((l) => l.trim().startsWith("|"));
  if (start < 0) return [];
  const head = cells(lines[start]).map((h) => COLUMNS[h.toLowerCase()]);
  if (!head.includes("id") || !head.includes("preset")) return [];
  const rows = [];
  for (const l of lines.slice(start + 2)) {
    if (!l.trim().startsWith("|")) break;
    const row = {};
    cells(l).forEach((c, i) => { const k = head[i]; if (k && !EMPTY.has(c.toLowerCase())) row[k] = k === "id" ? c.split(/\s+/)[0] : k === "preset" ? c.toLowerCase() : c; });
    if (row.id && row.preset) rows.push(row);
  }
  return rows;
}

/**
 * Check cast rows: `{ errors }` for unknown presets, faces that aren't expressions, poses the video doesn't have
 * (`poses`, unchecked if not given) and ids used twice.
 */
export function checkCast(rows, o = {}) {
  const presets = o.presets ?? CHARACTER_PRESETS, expressions = o.expressions ?? Object.keys(FACS_EXPRESSIONS), errors = [], seen = new Set();
  for (const r of rows ?? []) {
    if (seen.has(r.id)) errors.push(`cast: "${r.id}" is listed twice`); seen.add(r.id);
    const p = presets[r.preset];
    if (!p) { errors.push(`cast: "${r.id}" names an unknown preset "${r.preset}" (${Object.keys(presets).join(", ")})`); continue; }
    if (r.face && p.body !== "model" && !expressions.includes(r.face)) errors.push(`cast: "${r.id}" face "${r.face}" is not a face expression (${expressions.join(", ")})`);
    if (r.pose && o.poses && p.body !== "model" && !o.poses.includes(r.pose)) errors.push(`cast: "${r.id}" pose "${r.pose}" is not one of the video's clips (${o.poses.join(", ")})`);
    for (const k of ["skin", "accent"]) if (r[k] && !HEX.test(r[k])) errors.push(`cast: "${r.id}" ${k} "${r[k]}" should be a colour like #f1c27d`);
  }
  return { errors };
}
