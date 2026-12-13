// Writer for Roblox `.mesh` files (versions 2.00, 3.00, 4.00, 6.00; 6.00 keeps a dynamic head's FACS). Useful for tests, tooling and for
// exporting procedurally generated garments in the same format the reader accepts.

class Writer {
  constructor(size = 1024) { this.buf = new Uint8Array(size); this.view = new DataView(this.buf.buffer); this.pos = 0; }
  grow(n) { if (this.pos + n <= this.buf.length) return; let s = this.buf.length * 2; while (s < this.pos + n) s *= 2; const b = new Uint8Array(s); b.set(this.buf); this.buf = b; this.view = new DataView(b.buffer); }
  u8(v) { this.grow(1); this.buf[this.pos++] = v; }
  i8(v) { this.grow(1); this.view.setInt8(this.pos++, v); }
  u16(v) { this.grow(2); this.view.setUint16(this.pos, v, true); this.pos += 2; }
  u32(v) { this.grow(4); this.view.setUint32(this.pos, v, true); this.pos += 4; }
  f32(v) { this.grow(4); this.view.setFloat32(this.pos, v, true); this.pos += 4; }
  bytes(b) { this.grow(b.length); this.buf.set(b, this.pos); this.pos += b.length; }
  ascii(s) { for (let i = 0; i < s.length; i++) this.u8(s.charCodeAt(i)); }
  done() { return this.buf.slice(0, this.pos); }
}

const enc = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
const utf8 = (s) => (enc ? enc.encode(s) : Uint8Array.from(s, (c) => c.charCodeAt(0)));

function verts(w, m, withColor = true) {
  for (let i = 0; i < m.vertexCount; i++) {
    for (let k = 0; k < 3; k++) w.f32(m.positions[i * 3 + k]);
    for (let k = 0; k < 3; k++) w.f32(m.normals[i * 3 + k]);
    w.f32(m.uvs[i * 2]); w.f32(m.uvs[i * 2 + 1]);
    w.i8(0); w.i8(0); w.i8(-127); w.i8(127); // tangent
    if (withColor) for (let k = 0; k < 4; k++) w.u8(m.colors ? m.colors[i * 4 + k] : 255);
  }
}
function faces(w, m) { for (let i = 0; i < m.indices.length; i++) w.u32(m.indices[i]); }

// float weights (0..1) -> bytes summing to 255
function weightBytes(ws) {
  const b = ws.map((x) => Math.round(x * 255)); let d = 255 - b.reduce((a, c) => a + c, 0);
  if (ws.some((x) => x > 0)) { const k = ws.indexOf(Math.max(...ws)); b[k] += d; } return b;
}
function skin(w, m) {
  for (let v = 0; v < m.vertexCount; v++) {
    const ws = [0, 1, 2, 3].map((k) => m.skinWeight[v * 4 + k]);
    for (let k = 0; k < 4; k++) w.u8(ws[k] > 0 ? m.localIndex[v * 4 + k] : 0); // subset-local bone indices
    for (const b of weightBytes(ws)) w.u8(b);
  }
}

/**
 * A skinned mesh laid out in subsets of at most 26 bones (the format's limit per subset): faces grouped greedily so
 * each group's bones fit, each group's vertices copied into its own range, skin indices made local to the group.
 * One subset holding every bone when there are 26 or fewer. Found 2026-12-04: a Roblox dynamic head (a cat avatar's,
 * dozens of face bones) could not be saved after its Draco mesh was decoded ("writer supports up to 26 bones").
 */
function inSubsets(m) {
  const all = m.bones.map((_, i) => i);
  if (m.bones.length <= 26) return { ...m, localIndex: m.skinIndex, subsets: [{ facesBegin: 0, facesLength: m.faceCount, vertsBegin: 0, vertsLength: m.vertexCount, bones: all }] };
  const boneSet = (v) => { const o = []; for (let k = 0; k < 4; k++) if (m.skinWeight[v * 4 + k] > 0) o.push(m.skinIndex[v * 4 + k]); return o; };
  const groups = []; let cur = null;
  for (let f = 0; f < m.faceCount; f++) {
    const fb = new Set([m.indices[f * 3], m.indices[f * 3 + 1], m.indices[f * 3 + 2]].flatMap(boneSet));
    if (!cur || [...fb].filter((b) => !cur.bones.has(b)).length + cur.bones.size > 26) { cur = { bones: new Set(), faces: [] }; groups.push(cur); }
    for (const b of fb) cur.bones.add(b); cur.faces.push(f);
  }
  const pos = [], nor = [], uv = [], col = m.colors ? [] : null, sIdx = [], lIdx = [], sW = [], idx = [], subsets = [];
  for (const g of groups) {
    const bones = [...g.bones], local = new Map(bones.map((b, i) => [b, i])), remap = new Map(), vertsBegin = pos.length / 3, facesBegin = idx.length / 3;
    for (const f of g.faces) for (let c = 0; c < 3; c++) {
      const v = m.indices[f * 3 + c];
      if (!remap.has(v)) {
        remap.set(v, pos.length / 3);
        for (let k = 0; k < 3; k++) { pos.push(m.positions[v * 3 + k]); nor.push(m.normals[v * 3 + k]); }
        uv.push(m.uvs[v * 2], m.uvs[v * 2 + 1]); if (col) for (let k = 0; k < 4; k++) col.push(m.colors[v * 4 + k]);
        for (let k = 0; k < 4; k++) { const w = m.skinWeight[v * 4 + k], b = m.skinIndex[v * 4 + k]; sW.push(w); sIdx.push(b); lIdx.push(w > 0 ? local.get(b) : 0); }
      }
      idx.push(remap.get(v));
    }
    subsets.push({ facesBegin, facesLength: g.faces.length, vertsBegin, vertsLength: pos.length / 3 - vertsBegin, bones });
  }
  return { ...m, positions: pos, normals: nor, uvs: uv, colors: col, indices: idx, skinIndex: sIdx, skinWeight: sW, localIndex: lIdx,
    vertexCount: pos.length / 3, faceCount: idx.length / 3, lods: [0, idx.length / 3], subsets };
}
function names(m) { const parts = [], offs = []; let o = 0; for (const b of m.bones) { const e = utf8(b.name); offs.push(o); parts.push(e, new Uint8Array([0])); o += e.length + 1; } const blob = new Uint8Array(o); let p = 0; for (const x of parts) { blob.set(x, p); p += x.length; } return { blob, offs }; }
function bones(w, m, offs) {
  m.bones.forEach((b, i) => {
    w.u32(offs[i]); w.u16(b.parent < 0 ? 0xffff : b.parent); w.u16(0xffff); w.f32(b.culling || 0);
    for (const r of b.cframe.rot) w.f32(r);
    for (const p of b.cframe.pos) w.f32(p);
  });
}
function subsets(w, m) {
  for (const s of m.subsets) {
    w.u32(s.facesBegin); w.u32(s.facesLength); w.u32(s.vertsBegin); w.u32(s.vertsLength); w.u32(s.bones.length);
    for (let k = 0; k < 26; k++) w.u16(k < s.bones.length ? s.bones[k] : 0xffff);
  }
}

/**
 * Encode a mesh ({ positions, normals, uvs, indices, vertexCount, faceCount, bones?, skinIndex?, skinWeight?, lods? }).
 * @param {"2.00"|"3.00"|"4.00"|"6.00"} version
 * @returns {Uint8Array}
 */
export function writeMesh(m, version = "4.00") {
  const skinned = !!(m.skinIndex && m.bones && m.bones.length);
  // more than 26 bones: the mesh's first LOD in subsets of up to 26 (the other LODs are dropped: their face ranges no
  // longer hold once faces are regrouped)
  if (skinned && m.bones.length > 26) {
    // (a decoded Draco mesh can say [0, 0]: an empty first LOD means the whole mesh)
    const l = m.lods && m.lods.length > 1 && m.lods[1] > m.lods[0] ? m.lods : [0, m.faceCount];
    if (l[0] !== 0 || l[1] !== m.faceCount) m = { ...m, indices: Array.from(m.indices).slice(l[0] * 3, l[1] * 3), faceCount: l[1] - l[0], lods: [0, l[1] - l[0]] };
  }
  if (skinned) m = inSubsets(m);
  const w = new Writer(64 + m.vertexCount * 48 + m.faceCount * 12);
  const lods = m.lods && m.lods.length > 1 && m.lods[1] > m.lods[0] ? m.lods : [0, m.faceCount];
  w.ascii(`version ${version}\n`);
  if (version === "2.00") { w.u16(12); w.u8(40); w.u8(12); w.u32(m.vertexCount); w.u32(m.faceCount); verts(w, m); faces(w, m); }
  else if (version === "3.00") { w.u16(16); w.u8(40); w.u8(12); w.u16(4); w.u16(lods.length); w.u32(m.vertexCount); w.u32(m.faceCount); verts(w, m); faces(w, m); lods.forEach((l) => w.u32(l)); }
  else if (version === "4.00") {
    const { blob, offs } = names(skinned ? m : { bones: [] });
    w.u16(24); w.u16(0); w.u32(m.vertexCount); w.u32(m.faceCount); w.u16(lods.length); w.u16(skinned ? m.bones.length : 0); w.u32(blob.length); w.u16(skinned ? m.subsets.length : 0); w.u8(0); w.u8(0);
    verts(w, m); if (skinned) skin(w, m); faces(w, m); lods.forEach((l) => w.u32(l));
    if (skinned) { bones(w, m, offs); w.bytes(blob); subsets(w, m); }
  } else if (version === "6.00") {
    const chunk = (type, fill) => { const c = new Writer(); fill(c); const d = c.done(); w.ascii(type.padEnd(8, "\0")); w.u32(1); w.u32(d.length); w.bytes(d); };
    chunk("COREMESH", (c) => { c.u32(m.vertexCount); verts(c, m); c.u32(m.faceCount); faces(c, m); });
    chunk("LODS", (c) => { c.u16(0); c.u8(0); c.u32(lods.length); lods.forEach((l) => c.u32(l)); });
    if (skinned) chunk("SKINNING", (c) => { c.u32(m.vertexCount); skin(c, m); c.u32(m.bones.length); const { blob, offs } = names(m); bones(c, m, offs); c.u32(blob.length); c.bytes(blob); c.u32(m.subsets.length); subsets(c, m); });
    // a dynamic head's face expressions (FACS), kept as they came
    if (m.facs && m.facs.length) chunk("FACS", (c) => { c.u32(m.facs.length); c.bytes(m.facs); });
  } else throw new Error(`blockrig: writer does not support version ${version}`);
  return w.done();
}
