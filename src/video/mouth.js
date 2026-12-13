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
 * The painted mouth's whole extent (pixels, y down): the dark lines joined to its darkest spot. A cat-like "w" or a
 * wide smile is much wider than a dot, and a picture drawn over a small erased dot left the head's own mouth showing
 * beside it: two mouths (found 2026-12-03 on a wink). Returns null when the spot isn't part of a line.
 */
function mouthBox(data, w, h, at) {
  const sx = Math.round(at[0] * w), sy = Math.round(at[1] * h);
  const x0 = Math.floor(w * 0.25), x1 = Math.ceil(w * 0.75), y0 = Math.floor(h * 0.6), y1 = Math.min(h - 1, Math.ceil(h * 0.98));
  const dark = (x, y) => { const i = (y * w + x) * 4; return data[i + 3] > 80 && data[i] + data[i + 1] + data[i + 2] < 600; };
  if (!dark(sx, sy)) return null;
  const seen = new Uint8Array(w * h), stack = [sx, sy]; seen[sy * w + sx] = 1;
  let a = sx, b = sx, c = sy, d = sy, n = 0;
  while (stack.length && n < 60000) {
    const y = stack.pop(), x = stack.pop(); n++;
    a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y);
    // 8-connected, and a pixel's gap is bridged (anti-aliased lines break up at low resolution)
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy; if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
      const k = Y * w + X; if (seen[k]) continue; seen[k] = 1; if (dark(X, Y)) stack.push(X, Y);
    }
  }
  const box = { x: a, y: c, w: b - a + 1, h: d - c + 1 };
  // a run into the eyes or the hair is no mouth: then the small erase around the spot stays the only one
  return box.w > w * 0.3 || box.h > h * 0.14 ? null : box;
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
 * `set({ ..., blush })` (0..1) adds a shy pink on the cheeks, under each eye.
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
  const m = at ?? findMouth(data, W, H); let eyes = findEyes(data, W, H);
  // eyewear (masks, glasses, visors) on this head sits on its painted eyes, not where a classic head's are
  if (eyes) fitEyewear(rig, layer, eyes.map((e) => ({ x: (e.x + e.w / 2) / W, y: (e.y + e.h * 0.5) / H })), map.flipY !== false);
  if (!doEyes) eyes = null;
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
  // ...all of it: the box around its lines (a wide smile or a "w" is far bigger than `erase`), padded a little
  const own = m && !at ? mouthBox(data, W, H, m) : null;
  const ownPad = Math.max(2, W * 0.006);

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
  const set = ({ open = 0, round = 0, blink = [0, 0], look = { x: 0, y: 0 }, mouth = null, blush = 0 } = {}) => {
    const o = clamp(open), r = clamp(round), bl = [clamp(blink[0]), clamp(blink[1] ?? blink[0])], bs = clamp(blush);
    const key = [o, r, bl[0], bl[1], look.x, look.y, bs].map((v) => (+v || 0).toFixed(2)).join(",") + mouth;
    if (key === last) return; last = key;
    x.clearRect(0, 0, W, H); x.drawImage(base, 0, 0);
    // the texture is a front view: the character's left eye is on the image's right
    if (eyes) { drawEye(eyes[0], bl[1], look); drawEye(eyes[1], bl[0], look); }
    // a shy blush: soft pink on the cheeks, under and a little outside each eye (never on the eye itself)
    if (eyes && bs > 0.01) for (const [i, e] of eyes.entries()) {
      const out = i === 0 ? -1 : 1, cx = e.x + e.w * (0.5 + 0.12 * out), cy = e.y + e.h * 1.22, rx = e.w * 0.42, ry = e.h * 0.2;
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rx); gr.addColorStop(0, `rgba(255,105,140,${0.55 * bs})`); gr.addColorStop(1, "rgba(255,105,140,0)");
      x.save(); x.translate(cx, cy); x.scale(1, ry / rx); x.translate(-cx, -cy); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    const pic = m && mouth ? pics[mouth] : null;
    if (pic) {
      const s = (W * mouthWidth * (mouthSizes[mouth] ?? MOUTH_SIZE[mouth] ?? 0.8)) / pic.bw; // each picture by its drawn width
      x.save(); x.beginPath(); x.ellipse(m[0] * W, m[1] * H, erase * 1.6, erase, 0, 0, Math.PI * 2); x.clip(); x.clearRect(0, 0, W, H); x.restore();
      if (own) x.clearRect(own.x - ownPad, own.y - ownPad, own.w + 2 * ownPad, own.h + 2 * ownPad);
      // the picture sits where the head's own mouth was: centred on it, its top at the own mouth's top
      const mx = own ? own.x + own.w / 2 : m[0] * W, my = own ? own.y : m[1] * H - erase * 0.6;
      x.drawImage(pic.im, mx - pic.cx * s, my - pic.top * s, pic.w * s, pic.h * s);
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
  return { set, at: m, own: own ? { x: own.x / W, y: own.y / H, w: own.w / W, h: own.h / H } : null, mouths: Object.keys(pics), eyes: eyes?.map((e) => ({ x: e.x / W, y: e.y / H, w: e.w / W, h: e.h / H })) ?? null };
}

/** The mouth alone (the eyes left as painted): `.set(open, round)` every frame from mouthAt(t, words). */
export function paintedMouth(rig, o = {}) {
  const f = paintedFace(rig, { ...o, eyes: false });
  return f && f.at ? { set: (open, round = 0) => f.set({ open, round }), at: f.at } : null;
}

/**
 * Put eyewear on the eyes a head actually has. A mask, glasses or a visor (an accessory on FaceFrontAttachment that is
 * not a whole-head shell) is made for a classic Roblox head, whose eyes sit ~0.2 studs above its middle; an anime
 * dynamic head paints its eyes far lower, and the mask sat on her forehead (found 2026-12-03, a domino mask). This
 * finds the eyes' place on the head mesh (the vertices under the painted eyes' UVs) and moves each such accessory
 * so its front part (the lenses, not the arms) is on that eye line, and in front of the face there. Runs once per accessory (paintedFace calls it).
 * @param {any} rig
 * @param {THREE.Mesh} layer the head's face layer (HeadTexture: the head geometry with the face texture's UVs)
 * @param {{ x: number, y: number }[]} eyes eye centres in the texture (fractions, y down)
 * @param {boolean} [flipY] the texture's flipY (three.js default true: v = 1 - y)
 * @returns {number} how many accessories moved
 */
export function fitEyewear(rig, layer, eyes, flipY = true) {
  const g = layer?.geometry, uv = g?.attributes.uv, pos = g?.attributes.position; if (!uv || !pos || !eyes?.length) return 0;
  // head-local points under each eye: the nearest few vertices in UV (the head geometry is in the head group's space)
  const pts = [];
  for (const e of eyes) {
    const v0 = flipY ? 1 - e.y : e.y, near = [];
    for (let i = 0; i < uv.count; i++) { const d = (uv.getX(i) - e.x) ** 2 + (uv.getY(i) - v0) ** 2; near.push([d, i]); }
    near.sort((a, b) => a[0] - b[0]);
    const k = near.slice(0, 6), p = new THREE.Vector3();
    for (const [, i] of k) p.add(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
    pts.push(p.multiplyScalar(1 / k.length));
  }
  const eye = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  g.computeBoundingBox(); const headH = g.boundingBox.max.y - g.boundingBox.min.y;
  let moved = 0;
  for (const m of rig.accessories ?? []) {
    if (m.name !== "FaceFrontAttachment" || m.userData.eyeFit || !m.geometry) continue;
    m.updateMatrix(); m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrix), h = b.max.y - b.min.y;
    m.userData.eyeFit = true;
    if (h > headH * 0.7) continue; // a face-sized shell, not eyewear
    // the part in front of the face is what sits on the eyes: glasses' arms run back to the ears (and down), so the
    // middle of the whole box was below the lenses (found 2026-12-03: round glasses on her cheeks)
    const front = Math.sign(eye.z - (g.boundingBox.min.z + g.boundingBox.max.z) / 2) || -1, ap = m.geometry.attributes.position, v = new THREE.Vector3();
    const zs = [], P = [];
    for (let i = 0; i < ap.count; i++) { v.fromBufferAttribute(ap, i).applyMatrix4(m.matrix); P.push(v.clone()); zs.push(v.z * front); }
    const zf = Math.max(...zs), zb = Math.min(...zs), cut = zf - Math.max(0.05, 0.3 * (zf - zb));
    let y0 = Infinity, y1 = -Infinity, zc = 0, n = 0;
    P.forEach((q, i) => { if (zs[i] >= cut) { y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); zc += q.z; n++; } });
    const c = new THREE.Vector3(0, (y0 + y1) / 2, zc / n);
    const dy = eye.y - c.y; if (Math.abs(dy) < 0.03 || Math.abs(dy) > headH * 0.5) continue;
    m.position.y += dy;
    // in front of the face at the new height: its front part at least a little before the eyes
    if ((c.z - eye.z) * front < 0.04) m.position.z += eye.z + 0.04 * front - c.z;
    m.userData.eyeFitDy = dy; moved++;
  }
  return moved;
}
