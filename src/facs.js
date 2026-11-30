// Roblox dynamic heads: the FACS block of a head mesh and the FaceControls that drive it.
//
// A dynamic head is a skinned MeshPart whose face bones carry, for each FACS control, the offset that bone
// takes at full strength. FaceControls has one property per control (0..1); the head's pose is the sum of
// every control's offsets times its value, plus corrective poses for pairs and triples of controls whose
// weight is the product of their controls' values. Layout of the mesh's FACS data (v5 header block or v6/v7
// "FACS" chunk), as read here:
//   u32 boneNamesSize, u32 controlNamesSize, u64 transformsSize, u32 twoPoseSize, u32 threePoseSize
//   boneNames (NUL-separated), controlNames (NUL-separated)
//   six QuantizedMatrix: px, py, pz, rx, ry, rz -- rows = face bones, cols = controls + 2-pose + 3-pose
//     u16 version, u32 rows, u32 cols; v1: f32[rows*cols]; v2: f32 min, f32 max, u16[rows*cols]
//   twoPose: u16 pairs, threePose: u16 triples (control indices)

/** FACS control codes in head meshes -> FaceControls property names. */
export const FACS_CODES = {
  c_COR: "Corrugator", c_CR: "ChinRaiser", c_CRUL: "ChinRaiserUpperLip", c_ELD: "EyesLookDown", c_ELL: "EyesLookLeft",
  c_ELR: "EyesLookRight", c_ELU: "EyesLookUp", c_FN: "Funneler", c_FP: "FlatPucker", c_JD: "JawDrop", c_JL: "JawLeft",
  c_JR: "JawRight", c_LLS: "LowerLipSuck", c_LP: "LipPresser", c_LPT: "LipsTogether", c_ML: "MouthLeft", c_MR: "MouthRight",
  c_PK: "Pucker", c_TD: "TongueDown", c_TO: "TongueOut", c_TU: "TongueUp", c_ULS: "UpperLipSuck",
};
for (const [s, side] of [["l", "Left"], ["r", "Right"]]) Object.assign(FACS_CODES, {
  [`${s}_BL`]: `${side}BrowLowerer`, [`${s}_CHP`]: `${side}CheekPuff`, [`${s}_CHR`]: `${side}CheekRaiser`, [`${s}_DM`]: `${side}Dimpler`,
  [`${s}_EC`]: `${side}EyeClosed`, [`${s}_EULR`]: `${side}EyeUpperLidRaiser`, [`${s}_IBR`]: `${side}InnerBrowRaiser`,
  [`${s}_LCD`]: `${side}LipCornerDown`, [`${s}_LCP`]: `${side}LipCornerPuller`, [`${s}_LLD`]: `${side}LowerLipDepressor`,
  [`${s}_LS`]: `${side}LipStretcher`, [`${s}_NW`]: `${side}NoseWrinkler`, [`${s}_OBR`]: `${side}OuterBrowRaiser`, [`${s}_ULR`]: `${side}UpperLipRaiser`,
});
/** The 50 FaceControls properties. */
export const FACE_CONTROLS = Object.values(FACS_CODES);

/**
 * Parse a head mesh's FACS bytes (ParsedMesh.facs).
 * @returns {{ bones: string[], controls: string[], codes: string[], twoPose: number[][], threePose: number[][],
 *            rows: number, cols: number, px: Float32Array, py: Float32Array, pz: Float32Array,
 *            rx: Float32Array, ry: Float32Array, rz: Float32Array }}
 *   `controls` are FaceControls names (codes this table doesn't know are kept as they are); matrices are
 *   row-major [bone * cols + column], studs for p and as stored for r.
 */
export function parseFacs(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes.buffer || bytes, bytes.byteOffset || 0, bytes.byteLength);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let o = 0;
  const u16 = () => { const v = dv.getUint16(o, true); o += 2; return v; }, u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  const f32 = () => { const v = dv.getFloat32(o, true); o += 4; return v; };
  const names = (n) => { let s = ""; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[o + i]); o += n; return s.split("\0").filter(Boolean); };
  const nBones = u32(), nCtrl = u32(); u32(); u32(); const n2 = u32(), n3 = u32();
  const bones = names(nBones), codes = names(nCtrl), out = { bones, codes, controls: codes.map((c) => FACS_CODES[c] || c) };
  for (const k of ["px", "py", "pz", "rx", "ry", "rz"]) {
    const ver = u16(), rows = u32(), cols = u32(), a = new Float32Array(rows * cols);
    if (ver === 1) for (let i = 0; i < a.length; i++) a[i] = f32();
    else if (ver === 2) { const mn = f32(), mx = f32(), k2 = (mx - mn) / 65535; for (let i = 0; i < a.length; i++) a[i] = mn + u16() * k2; }
    else throw new Error(`blockrig: FACS matrix version ${ver} not supported`);
    out[k] = a; out.rows = rows; out.cols = cols;
  }
  out.twoPose = []; for (let i = 0; i < n2 / 4; i++) out.twoPose.push([u16(), u16()]);
  out.threePose = []; for (let i = 0; i < n3 / 6; i++) out.threePose.push([u16(), u16(), u16()]);
  if (out.cols !== codes.length + out.twoPose.length + out.threePose.length) throw new Error(`blockrig: FACS has ${out.cols} columns for ${codes.length} controls and ${out.twoPose.length + out.threePose.length} correctives`);
  return out;
}

/**
 * Column weights for a set of FaceControls values: each control's value (clamped to 0..1), then each
 * corrective's product of its controls' values.
 */
export function facsWeights(facs, values) {
  const w = new Float32Array(facs.cols), n = facs.controls.length;
  for (let c = 0; c < n; c++) { const v = values[facs.controls[c]]; w[c] = v > 0 ? Math.min(1, v) : 0; }
  facs.twoPose.forEach(([a, b], i) => { w[n + i] = w[a] * w[b]; });
  facs.threePose.forEach(([a, b, c], i) => { w[n + facs.twoPose.length + i] = w[a] * w[b] * w[c]; });
  return w;
}

/** Offset of every face bone for these FaceControls values: Float32Array [x, y, z] per FACS bone (studs). */
export function facsBoneOffsets(facs, values, out = new Float32Array(facs.rows * 3)) {
  const w = facsWeights(facs, values), { rows, cols, px, py, pz } = facs;
  out.fill(0);
  for (let c = 0; c < cols; c++) {
    const k = w[c]; if (!k) continue;
    for (let r = 0; r < rows; r++) { const i = r * cols + c; out[r * 3] += k * px[i]; out[r * 3 + 1] += k * py[i]; out[r * 3 + 2] += k * pz[i]; }
  }
  return out;
}

// ---- expressions as FaceControls, for dynamic heads ----
// Named sets of FaceControls values (a BlockRig convenience: Roblox has the controls, not the names), so a story can
// say "sad". Values follow FACS: a smile is LipCornerPuller + CheekRaiser, sadness is InnerBrowRaiser +
// LipCornerDown, surprise is brows up + UpperLidRaiser + JawDrop, anger is BrowLowerer + Corrugator + LipPresser.
const both = (name, v) => ({ [`Left${name}`]: v, [`Right${name}`]: v });
export const FACS_EXPRESSIONS = {
  neutral: {},
  happy: { ...both("LipCornerPuller", 0.7), ...both("CheekRaiser", 0.35) },
  grin: { ...both("LipCornerPuller", 1), ...both("CheekRaiser", 0.6), ...both("LipStretcher", 0.3), JawDrop: 0.15 },
  laugh: { ...both("LipCornerPuller", 1), ...both("CheekRaiser", 0.8), ...both("EyeClosed", 0.6), JawDrop: 0.5 },
  smug: { RightLipCornerPuller: 0.8, RightCheekRaiser: 0.3, ...both("EyeClosed", 0.25), ...both("BrowLowerer", 0.2), EyesLookRight: 0.2 },
  wink: { ...both("LipCornerPuller", 0.7), LeftEyeClosed: 1, LeftCheekRaiser: 0.5 },
  determined: { ...both("BrowLowerer", 0.6), Corrugator: 0.3, LipPresser: 0.5, ChinRaiser: 0.3 },
  angry: { ...both("BrowLowerer", 1), Corrugator: 1, LipPresser: 0.7, ...both("NoseWrinkler", 0.5), ...both("UpperLipRaiser", 0.2) },
  furious: { ...both("BrowLowerer", 1), Corrugator: 1, ...both("NoseWrinkler", 0.8), ...both("UpperLipRaiser", 0.6), ...both("LipStretcher", 0.6), JawDrop: 0.25 },
  roar: { ...both("BrowLowerer", 1), Corrugator: 1, ...both("NoseWrinkler", 1), ...both("UpperLipRaiser", 0.8), JawDrop: 0.9 },
  shocked: { ...both("InnerBrowRaiser", 1), ...both("OuterBrowRaiser", 1), ...both("EyeUpperLidRaiser", 0.9), JawDrop: 0.7, Funneler: 0.2 },
  scared: { ...both("InnerBrowRaiser", 1), ...both("OuterBrowRaiser", 0.4), ...both("EyeUpperLidRaiser", 0.8), ...both("LipStretcher", 0.7), Corrugator: 0.3, JawDrop: 0.2 },
  sad: { ...both("InnerBrowRaiser", 0.9), Corrugator: 0.4, ...both("LipCornerDown", 0.8), ChinRaiser: 0.4, EyesLookDown: 0.3, ...both("EyeClosed", 0.15) },
  hurt: { ...both("InnerBrowRaiser", 0.8), Corrugator: 0.6, ...both("EyeClosed", 0.5), ...both("LipStretcher", 0.5), ...both("LipCornerDown", 0.4) },
  sleepy: { ...both("EyeClosed", 0.75), ...both("InnerBrowRaiser", 0.2), JawDrop: 0.1 },
  embarrassed: { ...both("LipCornerPuller", 0.35), ...both("InnerBrowRaiser", 0.5), EyesLookDown: 0.6, EyesLookLeft: 0.3, LipPresser: 0.3 },
  dazed: { ...both("EyeClosed", 0.35), EyesLookUp: 0.3, EyesLookLeft: 0.2, JawDrop: 0.3, ...both("InnerBrowRaiser", 0.3) },
};
/** FaceControls values for an expression name (0 for every control it doesn't use). Unknown names give neutral. */
export function facsExpression(name, amount = 1) {
  const out = Object.fromEntries(FACE_CONTROLS.map((c) => [c, 0]));
  for (const [c, v] of Object.entries(FACS_EXPRESSIONS[name] ?? {})) out[c] = Math.min(1, v * amount);
  return out;
}

// ---- a living face: blinks, glances and a talking mouth on top of an expression ----
// From the cute characters of viral Roblox shorts (user's references, 2026-11-29): their anime dynamic heads blink
// every few seconds, their pupils drift and dart between glances, and the mouth opens and closes with the words while
// the expression (shocked, nervous, smug) holds for the whole beat. The main character keeps a classic face decal
// swapped per beat ("the main character just uses the template"): this is for dynamic heads only.
// Pure function of time, seeded: the same frame always gives the same face (Remotion renders frames out of order).
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The eyelids at time `t`: 0 open .. 1 shut. Blinks every 2.2-5.5 s (one in five a double blink), 0.16 s each. */
export function blinkAt(t, seed = 0) {
  let at = 0.4 + hash(seed * 7.3) * 2, i = 0;
  while (at <= t + 0.5 && i < 100000) {
    const d = t - at;
    if (d >= 0 && d < 0.16) return d < 0.06 ? smooth(d / 0.06) : 1 - smooth((d - 0.06) / 0.1);
    const dbl = hash(seed + i * 3.1) < 0.2;
    if (dbl) { const d2 = t - at - 0.24; if (d2 >= 0 && d2 < 0.16) return d2 < 0.06 ? smooth(d2 / 0.06) : 1 - smooth((d2 - 0.06) / 0.1); }
    at += 2.2 + hash(seed + i * 1.7 + 0.5) * 3.3 + (dbl ? 0.24 : 0); i++;
  }
  return 0;
}

/** Where the pupils look at `t`: `{ x, y }` in -1..1 (x right, y up). Holds a glance 0.7-2.4 s, darts in 0.07 s. */
export function gazeAt(t, seed = 0, range = 0.35) {
  const target = (k) => k === 0 ? { x: 0, y: 0 } : { x: (hash(seed * 3 + k * 5.3) * 2 - 1) * range, y: (hash(seed * 5 + k * 9.1) * 2 - 1) * range * 0.5 };
  let at = 0, k = 0;
  for (;;) { const hold = 0.7 + hash(seed + k * 2.9) * 1.7; if (t < at + hold || k > 100000) break; at += hold; k++; }
  const a = target(Math.max(0, k - 1)), b = target(k), f = k === 0 ? 1 : smooth((t - at) / 0.07);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

const syllables = (w) => Math.max(1, (String(w).toLowerCase().replace(/[^a-z]/g, "").replace(/e$/, "").match(/[aeiouy]+/g) ?? []).length);
/**
 * How open the mouth is at `t` (0..1) while speaking `words` (`[{ word, start, end }]`, seconds): one open-close per
 * syllable, wider on stressed (first) syllables and on "o"/"u" a rounder shape (`round`). Shut between words.
 */
export function mouthAt(t, words = []) {
  for (const w of words) {
    if (t < w.start || t >= w.end) continue;
    const n = syllables(w.word), p = ((t - w.start) / Math.max(0.05, w.end - w.start)) * n, i = Math.floor(p), f = p - i;
    const open = Math.sin(Math.PI * f) ** 2 * (i === 0 ? 0.9 : 0.7); // wide enough to read on a small anime mouth (0.55 barely showed)
    const vowels = (String(w.word).toLowerCase().match(/[aeiouy]+/g) ?? [""])[Math.min(i, n - 1)] ?? "";
    return { open, round: /[ou]/.test(vowels) ? open : 0 };
  }
  return { open: 0, round: 0 };
}

/**
 * FaceControls for a living dynamic head at time `t`: `expression` (a FACS_EXPRESSIONS name, `amount`), plus blinks,
 * glances (`gaze: false` to hold still, or `look: { x, y }` to aim) and, while `words` are spoken, the mouth.
 * `seed` makes each character blink and glance on their own beat. Expressions that already close the eyes or open the
 * jaw keep them (the larger value wins).
 * @param {{ t: number, expression?: string, amount?: number, words?: { word: string, start: number, end: number }[],
 *           seed?: number, blink?: boolean, gaze?: boolean, look?: { x: number, y: number }, gazeRange?: number }} o
 */
export function facsLive(o) {
  // `clock` drives the blinks and glances (default `t`): pass the video's time when `t` restarts every shot, or a
  // 1.5 s close-up never reaches its first blink or glance (found 2026-11-30: xorQueen's eyes never moved)
  const { t, clock = t, expression = "neutral", amount = 1, words = [], seed = 0, blink = true, gaze = true, look, gazeRange = 0.35 } = o;
  const out = facsExpression(expression, amount);
  if (blink) { const b = blinkAt(clock, seed); for (const s of ["Left", "Right"]) out[`${s}EyeClosed`] = Math.max(out[`${s}EyeClosed`], b); }
  const g = look ?? (gaze ? gazeAt(clock, seed, gazeRange) : null);
  if (g) {
    out.EyesLookRight = Math.min(1, out.EyesLookRight + Math.max(0, g.x)); out.EyesLookLeft = Math.min(1, out.EyesLookLeft + Math.max(0, -g.x));
    out.EyesLookUp = Math.min(1, out.EyesLookUp + Math.max(0, g.y)); out.EyesLookDown = Math.min(1, out.EyesLookDown + Math.max(0, -g.y));
  }
  const m = mouthAt(t, words);
  if (m.open) { out.JawDrop = Math.max(out.JawDrop, m.open); out.Funneler = Math.max(out.Funneler, m.round * 0.6); out.LipsTogether = 0; out.LipPresser = 0; }
  return out;
}

// ---- Mouth shapes from the words (visemes) ---------------------------------------------------------------------
// A talking mouth that matches the text, the way 2D animators do it: every sound gets one of a few mouth pictures
// (Preston Blair's set) and the picture is swapped, not blended. `visemeAt(t, words)` says which picture shows at
// `t`; blockrig/video draws them (mouthSprites) and paints them on a cute head (paintedFace / liveFace).
//   rest   closed, relaxed           smile  closed, corners up        frown  closed, corners down
//   MBP    lips pressed (m b p)      FV     top teeth on lip (f v)    L      open, tongue up (l t d n th)
//   E      open, teeth (e i y)       S      teeth together (s z c k g j r x h ch sh)                A  wide open (a)
//   O      round (o)                 U      small round (u w q oo)    D      happy open "D" (a/o when smiling)
export const VISEMES = ["rest", "smile", "frown", "MBP", "FV", "L", "S", "E", "A", "O", "U", "D"];
const LETTER = { a: "A", e: "E", i: "E", y: "E", o: "O", u: "U", w: "U", q: "U", m: "MBP", b: "MBP", p: "MBP", f: "FV", v: "FV",
  l: "L", t: "L", d: "L", n: "L", s: "S", z: "S", c: "S", k: "S", g: "S", j: "S", r: "S", x: "S", h: "S" };
const VOWEL = new Set(["A", "E", "O", "U"]);

/** The mouth shapes of one word, in order, each with a weight (its share of the word's time): vowels hold longer. */
export function visemesOf(word) {
  let w = String(word).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!w) return [];
  if (/^\d+$/.test(w)) w = "nnaa".repeat(w.length); // a number is said as a few syllables
  if (w.length > 3) w = w.replace(/e$/, ""); // a silent final e
  const out = [];
  for (let i = 0; i < w.length; i++) {
    const two = w.slice(i, i + 2);
    let v;
    if (two === "th") { v = "L"; i++; } else if (two === "ch" || two === "sh") { v = "S"; i++; } else if (two === "oo" || two === "ou") { v = "U"; i++; }
    else if (two === "ee" || two === "ea") { v = "E"; i++; } else v = LETTER[w[i]] ?? "L";
    const last = out[out.length - 1];
    if (last && last.v === v) { last.weight += VOWEL.has(v) ? 0.5 : 0.2; continue; } // a doubled letter is one sound
    out.push({ v, weight: VOWEL.has(v) ? 1 : v === "MBP" ? 0.55 : 0.45 });
  }
  return out;
}

/** The closed mouth an expression rests on between words. */
export function restMouth(expression = "neutral") {
  if (/happy|grin|laugh|smug|wink|goofy|love|excited|proud/.test(expression)) return "smile";
  if (/sad|sob|hurt|cry|angry|annoyed|deadpan|nervous|scared|panic/.test(expression)) return "frown";
  if (/shock|gasp|surprise/.test(expression)) return "O";
  return "rest";
}

/**
 * Which mouth picture shows at `t` while `words` (`[{ word, start, end }]`, seconds) are spoken: each word's time is
 * split over its sounds (visemesOf), and between words the mouth rests (`rest`, e.g. restMouth(expression)). A
 * smiling speaker opens into the happy "D" on a and o. Returns a VISEMES name.
 */
export function visemeAt(t, words = [], { rest = "rest" } = {}) {
  for (const w of words) {
    if (t < w.start || t >= w.end) continue;
    const vs = visemesOf(w.word);
    if (!vs.length) return rest;
    const total = vs.reduce((s, x) => s + x.weight, 0);
    let at = ((t - w.start) / Math.max(0.03, w.end - w.start)) * total;
    for (const x of vs) { if (at < x.weight) return rest === "smile" && (x.v === "A" || x.v === "O") ? "D" : x.v; at -= x.weight; }
    return vs[vs.length - 1].v;
  }
  return rest;
}

/** FaceControls for a mouth picture, for real FACS heads (whose mouths are modelled, not painted). */
export function visemeFacs(v) {
  const f = {
    rest: {}, smile: { LeftLipCornerPuller: 0.5, RightLipCornerPuller: 0.5 }, frown: { LeftLipCornerDown: 0.5, RightLipCornerDown: 0.5 },
    MBP: { LipsTogether: 1, LipPresser: 0.4 }, FV: { JawDrop: 0.08, LowerLipSuck: 0.6 }, L: { JawDrop: 0.3, TongueUp: 0.6 },
    E: { JawDrop: 0.3, LeftLipStretcher: 0.5, RightLipStretcher: 0.5 }, S: { JawDrop: 0.06, LeftLipStretcher: 0.6, RightLipStretcher: 0.6 }, A: { JawDrop: 0.75 }, O: { JawDrop: 0.45, Funneler: 0.7 },
    U: { JawDrop: 0.15, Pucker: 0.8 }, D: { JawDrop: 0.6, LeftLipCornerPuller: 0.6, RightLipCornerPuller: 0.6 },
  }[v] ?? {};
  return f;
}
