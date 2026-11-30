// A living face painted onto a dynamic head's face texture. Many cute anime dynamic heads paint the whole face (eyes,
// irises, mouth) as one flat picture: FACS moves the head's mesh, but the eyes are only paint, so they never blink or
// glance, and the mouth is a dot with nothing inside, so JawDrop opens onto pale skin (found 2026-11-30: xorQueen's
// "talking" and "blinking" were both invisible). This draws them into a copy of the face texture every frame:
//   - the mouth: a dark mouth with a tongue, as wide and tall as the line's syllables ask;
//   - blinks: each eye squashed shut toward its lower lid, with a closed-eye lash line;
//   - glances: the iris slides inside the eye (the reference shorts' girls look aside between lines);
//   - `iris`: an optional vivid iris colour (the references' glowing red / gold eyes);
//   - `mouths`: mouth pictures (Roblox decals: mouthSet(roblox.decals)) swapped per sound, `set({ mouth: "A" })`, the
//     way 2D animators lip-sync; without a picture for the sound the head's own painted mouth stays.
//
//   const face = paintedFace(rig, { iris: "#ff2d55" })   // once the head is on (browser only; null without a texture)
//   face?.set({ open, round, blink: [l, r], look: { x, y } })   // every frame, e.g. faceState(rig.faceControls)
import * as THREE from "three";

/**
 * How wide each mouth shape is drawn, as a share of the widest (A): mouth packs crop their pictures differently, so
 * every picture is sized by its drawn part. `mouthWidth` (paintedFace) is A's width as a share of the face texture.
 */
export const MOUTH_SIZE = { A: 1, D: 1, E: 0.85, S: 0.8, L: 0.8, O: 0.72, U: 0.5, MBP: 0.7, FV: 0.7, rest: 0.55, smile: 0.65, frown: 0.6 };

/** Find the painted mouth: the darkest opaque spot below the eyes, in the middle of the face (UV 0..1, y down). */
function findMouth(data, w, h) {
  let best = 1e9, at = null;
  for (let y = Math.floor(h * 0.68); y < Math.floor(h * 0.95); y++) for (let x = Math.floor(w * 0.38); x < Math.ceil(w * 0.62); x++) {
    const i = (y * w + x) * 4; if (data[i + 3] < 120) continue;
    const l = data[i] + data[i + 1] + data[i + 2]; if (l < best) { best = l; at = [x / w, y / h]; }
  }
  return best < 450 ? at : null; // nothing dark enough: no painted mouth there
}

/**
 * Find the painted eyes: the box around the dark opaque paint on each side of the face, below the brows (pixels,
 * y down). The brows are thin lines above the eye; the box is grown from the biggest dark rows outwards.
 */
function findEyes(data, w, h) {
  const box = (x0, x1) => {
    const rows = [];
    for (let y = Math.floor(h * 0.4); y < Math.floor(h * 0.85); y++) {
      let n = 0, a = 1e9, b = -1;
      for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; if (data[i + 3] > 120 && data[i] + data[i + 1] + data[i + 2] < 360) { n++; a = Math.min(a, x); b = Math.max(b, x); } }
      rows.push({ y, n, a, b });
    }
    const peak = rows.reduce((m, r) => (r.n > m.n ? r : m), { n: 0 });
    if (peak.n < w * 0.02) return null;
    // the eye: the run of rows around the widest one that still has paint (a gap of a few rows ends it)
    let i0 = rows.indexOf(peak), i1 = i0, gap = 0;
    for (let i = i0 - 1; i >= 0 && gap < h * 0.012; i--) { if (rows[i].n > 2) { i0 = i; gap = 0; } else gap++; }
    gap = 0; for (let i = i1 + 1; i < rows.length && gap < h * 0.012; i++) { if (rows[i].n > 2) { i1 = i; gap = 0; } else gap++; }
    const rs = rows.slice(i0, i1 + 1).filter((r) => r.n > 2);
    const x = Math.min(...rs.map((r) => r.a)), xb = Math.max(...rs.map((r) => r.b)), y = rows[i0].y, yb = rows[i1].y;
    return xb - x > w * 0.04 && yb - y > h * 0.03 ? { x, y, w: xb - x + 1, h: yb - y + 1 } : null;
  };
  const l = box(Math.floor(w * 0.06), Math.floor(w * 0.47)), r = box(Math.ceil(w * 0.53), Math.ceil(w * 0.94));
  return l && r ? [l, r] : null;
}

/** The painted face's inputs from a rig's FaceControls (after facsLive / applyFaceControls). */
export function faceState(fc, mouth = { open: 0, round: 0 }) {
  return { open: mouth.open, round: mouth.round, blink: [fc.LeftEyeClosed ?? 0, fc.RightEyeClosed ?? 0],
    look: { x: (fc.EyesLookRight ?? 0) - (fc.EyesLookLeft ?? 0), y: (fc.EyesLookUp ?? 0) - (fc.EyesLookDown ?? 0) } };
}

/**
 * @param {any} rig a rig with a dynamic head (rig.setHead / bodyParts.Head with a face texture)
 * @param {{ at?: [number, number], size?: number, inside?: string, tongue?: string, line?: string, eyes?: boolean, iris?: string, lash?: string, mouths?: Record<string, CanvasImageSource>, mouthWidth?: number, mouthSizes?: Record<string, number> }} [o]
 *   at: the mouth's UV (found from the texture if left out); size: the mouth's full width as a share of the texture;
 *   eyes: false leaves the painted eyes alone; iris: a colour to tint the irises; lash: the closed-eye line colour;
 *   mouths: a picture per mouth shape (VISEMES names); mouthWidth: the wide-open mouth's width as a share of the face
 *   texture; mouthSizes: each shape's width as a share of that (MOUTH_SIZE by default)
 */
export function paintedFace(rig, { at, size = 0.14, inside = "#5b1a24", tongue = "#e5737f", line = "#2a0c10", eyes: doEyes = true, iris, lash = "#2a1418", mouths = {}, mouthWidth = 0.16, mouthSizes = {} } = {}) {
  if (typeof document === "undefined") return null;
  let layer = null; rig.object.traverse((o) => { if (o.name === "HeadTexture" && o.material?.map?.image) layer = o; });
  const map = layer?.material.map, img = map?.image;
  if (!img || !img.width) return null;
  const W = img.width, H = img.height, base = document.createElement("canvas"); base.width = W; base.height = H;
  const bx = base.getContext("2d", { willReadFrequently: true }); bx.drawImage(img, 0, 0);
  const data = bx.getImageData(0, 0, W, H).data;
  const m = at ?? findMouth(data, W, H), eyes = doEyes ? findEyes(data, W, H) : null;
  if (!m && !eyes) return null;
  // the iris tint is baked into the base once: the eye's inside recoloured, its lines and highlights kept
  if (eyes && iris) for (const e of eyes) {
    bx.save(); bx.beginPath(); bx.ellipse(e.x + e.w / 2, e.y + e.h * 0.56, e.w * 0.36, e.h * 0.4, 0, 0, Math.PI * 2); bx.clip();
    bx.globalCompositeOperation = "color"; bx.fillStyle = iris; bx.fillRect(e.x, e.y, e.w, e.h);
    bx.globalCompositeOperation = "soft-light"; bx.globalAlpha = 0.45; bx.fillStyle = "#ffffff"; bx.fillRect(e.x, e.y, e.w, e.h);
    bx.restore();
  }
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const tmp = document.createElement("canvas"); tmp.width = W; tmp.height = H; const tx = tmp.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  for (const k of ["flipY", "wrapS", "wrapT", "colorSpace", "anisotropy", "magFilter", "minFilter", "generateMipmaps"]) tex[k] = map[k];
  const mat = layer.material; if (mat.emissiveMap === map) mat.emissiveMap = tex; // else the old eyes glow through a blink
  mat.map = tex; mat.needsUpdate = true;
  const clamp = (v) => Math.max(0, Math.min(1, v || 0));
  // each mouth picture's drawn part (its opaque box): the picture is placed with that box's top centre on the mouth
  const pics = {};
  for (const [k, im] of Object.entries(mouths)) {
    const w = im?.width, h = im?.height; if (!w || !h) continue;
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, w, h).data; let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y += 2) for (let xx = 0; xx < w; xx += 2) if (d[(y * w + xx) * 4 + 3] > 40) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 >= 0) pics[k] = { im, w, h, cx: (x0 + x1) / 2, top: y0, bw: Math.max(1, x1 - x0) };
  }
  pics.D ??= pics.A; // the happy open mouth falls back on the wide open one
  const erase = m ? Math.max(3, W * 0.02) : 0; // the head's own painted mouth, covered while a picture shows

  const drawEye = (e, b, look) => {
    const cx = e.x + e.w / 2, cy = e.y + e.h * 0.56;
    // glance: the inside of the eye slides; the lid lines around it stay put
    const dx = Math.max(-1, Math.min(1, look.x)) * e.w * 0.16, dy = -Math.max(-1, Math.min(1, look.y)) * e.h * 0.1;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) {
      x.save(); x.beginPath(); x.ellipse(cx, cy, e.w * 0.33, e.h * 0.36, 0, 0, Math.PI * 2); x.clip();
      x.fillStyle = "#fff8f4"; x.fillRect(e.x, e.y, e.w, e.h);
      x.drawImage(base, e.x, e.y, e.w, e.h, e.x + dx, e.y + dy, e.w, e.h); x.restore();
    }
    // blink: the whole eye squashed toward the lower lid, then a closed "‿" lash line
    if (b > 0.05) {
      const pad = Math.round(e.h * 0.08), sx = e.x - pad, sy = e.y - pad, sw = e.w + 2 * pad, sh = e.h + 2 * pad, low = e.y + e.h * 0.82;
      tx.clearRect(sx, sy, sw, sh); tx.drawImage(c, sx, sy, sw, sh, sx, sy, sw, sh);
      x.clearRect(sx, sy, sw, sh); x.drawImage(base, sx, sy, sw, sh, sx, sy, sw, sh); // the skin and blush around it
      x.clearRect(e.x, e.y, e.w, e.h); // the face texture is see-through to the head's skin colour
      const k = 1 - b, top = low - (low - sy) * k;
      if (k > 0.08) x.drawImage(tmp, sx, sy, sw, low - sy, sx, top, sw, (low - sy) * k);
      x.drawImage(tmp, sx, low, sw, sy + sh - low, sx, low, sw, sy + sh - low);
      if (b > 0.6) {
        x.beginPath(); x.moveTo(e.x + e.w * 0.08, top - e.h * 0.02); x.quadraticCurveTo(cx, top + e.h * 0.22, e.x + e.w * 0.92, top - e.h * 0.02);
        x.lineWidth = Math.max(2, e.h * 0.07); x.lineCap = "round"; x.strokeStyle = lash; x.globalAlpha = Math.min(1, (b - 0.6) / 0.25); x.stroke(); x.globalAlpha = 1;
      }
    }
  };

  let last = "";
  const set = ({ open = 0, round = 0, blink = [0, 0], look = { x: 0, y: 0 }, mouth = null } = {}) => {
    const o = clamp(open), r = clamp(round), bl = [clamp(blink[0]), clamp(blink[1] ?? blink[0])];
    const key = [o, r, bl[0], bl[1], look.x, look.y].map((v) => (+v || 0).toFixed(2)).join(",") + mouth;
    if (key === last) return; last = key;
    x.clearRect(0, 0, W, H); x.drawImage(base, 0, 0);
    // the texture is a front view: the character's left eye is on the image's right
    if (eyes) { drawEye(eyes[0], bl[1], look); drawEye(eyes[1], bl[0], look); }
    const pic = m && mouth ? pics[mouth] : null;
    if (pic) {
      const s = (W * mouthWidth * (mouthSizes[mouth] ?? MOUTH_SIZE[mouth] ?? 0.8)) / pic.bw; // each picture by its drawn width
      x.save(); x.beginPath(); x.ellipse(m[0] * W, m[1] * H, erase * 1.6, erase, 0, 0, Math.PI * 2); x.clip(); x.clearRect(0, 0, W, H); x.restore();
      x.drawImage(pic.im, m[0] * W - pic.cx * s, m[1] * H - erase * 0.6 - pic.top * s, pic.w * s, pic.h * s);
    } else if (m && o > 0.04) {
      // wide and flat on "a"/"e", narrower and rounder on "o"/"u"; it grows down from the painted mouth
      const rx = W * size * 0.5 * (1 - 0.35 * r) * (0.55 + 0.45 * o), ry = H * size * 0.5 * (0.25 + 0.85 * o) * (1 + 0.3 * r);
      const cx = m[0] * W, cy = m[1] * H + ry * 0.35;
      x.save(); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = inside; x.fill();
      x.clip(); x.beginPath(); x.ellipse(cx, cy + ry * 0.75, rx * 0.75, ry * 0.55, 0, 0, Math.PI * 2); x.fillStyle = tongue; x.fill(); x.restore();
      x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.lineWidth = Math.max(2, W * 0.004); x.strokeStyle = line; x.stroke();
    }
    tex.needsUpdate = true;
  };
  set();
  return { set, at: m, mouths: Object.keys(pics), eyes: eyes?.map((e) => ({ x: e.x / W, y: e.y / H, w: e.w / W, h: e.h / H })) ?? null };
}

/** The mouth alone (the eyes left as painted): `.set(open, round)` every frame from mouthAt(t, words). */
export function paintedMouth(rig, o = {}) {
  const f = paintedFace(rig, { ...o, eyes: false });
  return f && f.at ? { set: (open, round = 0) => f.set({ open, round }), at: f.at } : null;
}
