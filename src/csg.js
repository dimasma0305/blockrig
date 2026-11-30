// Decoder for Roblox CSG union meshes: the `MeshData` BinaryString of a PartOperationAsset / UnionOperation
// ("CSGMDL" + u32 version). Layouts follow the rbx_mesh crate (union_graphics/v2, v4, v5) and were checked
// against downloaded union assets.
//
//   v2 / v4: the whole blob after the 10-byte header is XOR-obfuscated with a 31-byte key, indexed by the absolute
//            byte offset (offset % 31; the header itself is obfuscated the same way).
//            hash: 16 ASCII hex chars + 16 unknown bytes
//            u32 vertexCount, u32 vertexStride (84)
//            vertex: f32 pos[3], f32 normal[3], u8 rgba[4], u32 normalId (1..6), f32 uv[2], 16 zero bytes,
//                    f32 tangent[3], 16 unknown bytes
//            u32 indexCount, u32 indices[indexCount]
//            v4 only: u32 n, u32 unknown[n]
//   v5:      only the 10-byte header is obfuscated, the rest is plain:
//            u16 n, f32 positions[n][3]
//            u16 n, u32 byteLen, u16 normals[n][3]       (c - 32767) / 32767
//            u16 n, u8 colors[n][4]
//            u16 n, u8 normalIds[n]
//            u16 n, f32 uvs[n][2]
//            u16 n, u32 byteLen, u16 tangents[n][3]
//            u32 indexCount, u32 byteLen, delta-coded indices[byteLen bytes], u8 m, u32 markers[m]
//              markers split the index stream: [m0, m1) is the mesh to draw; later ranges are kept as extra
//              `lods` entries (in every sample seen they are an exact copy of the first range), so draw lodIndices(mesh, 0).
//
// Vertices are in the union's own frame, in studs, at the size the union had when it was made (its InitialSize):
// draw with  part.CFrame * scale(part.Size / part.InitialSize).
import { Reader, toBytes, latin1 } from "./binary.js";
import { parseRbxm, findInstance } from "./rbxm.js";

/** XOR key of the obfuscated CSGMDL blob, applied as KEY[absoluteOffset % 31]. */
export const CSG_KEY = Uint8Array.of(86, 46, 110, 88, 49, 32, 48, 4, 52, 105, 12, 119, 12, 1, 94, 0, 26, 96, 55, 105, 29, 82, 43, 7, 79, 36, 89, 101, 83, 4, 122);

/** XOR `bytes` with the CSG key starting at absolute offset `offset` (returns a copy; the operation is its own inverse). */
export function csgObfuscate(bytes, offset = 0) {
  const src = toBytes(bytes), out = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = src[i] ^ CSG_KEY[(offset + i) % CSG_KEY.length];
  return out;
}

/**
 * Decode the MeshData of a CSG union into a mesh shaped like parseMesh's result.
 * @param {ArrayBuffer|ArrayBufferView|string} input MeshData bytes (a string is taken as raw bytes if it holds no chars > 0xFF, else UTF-8)
 */
export function decodeCsgMesh(input) {
  const bytes = binary(input);
  if (bytes.length < 10) throw new Error("blockrig: CSG MeshData too short");
  const head = csgObfuscate(bytes.subarray(0, 10));
  if (latin1(head.subarray(0, 6)) !== "CSGMDL") {
    if (latin1(bytes.subarray(0, 4)) === "CSGK") throw new Error("blockrig: CSGK data is the union's physics/collision data, not its render mesh (MeshData)");
    throw new Error("blockrig: not a CSG union mesh (no CSGMDL header)");
  }
  const version = head[6] | (head[7] << 8) | (head[8] << 16) | (head[9] << 24);
  if (version === 2 || version === 4) return readV2(new Reader(csgObfuscate(bytes), 10), version);
  if (version === 5) return readV5(new Reader(bytes, 10));
  throw new Error(`blockrig: unsupported CSG mesh version CSGMDL ${version} (supported: 2, 4, 5)`);
}

function binary(input) {
  if (typeof input !== "string") return toBytes(input);
  let wide = false;
  for (let i = 0; i < input.length && !wide; i++) if (input.charCodeAt(i) > 0xff) wide = true;
  if (wide) return new TextEncoder().encode(input);
  const b = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) b[i] = input.charCodeAt(i);
  return b;
}

function mesh(version, P, N, U, C, ids, I, lods) {
  const vertexCount = P.length / 3, faceCount = I.length / 3; // all LODs, like parseMesh: draw lodIndices(mesh, 0)
  for (let i = 0; i < I.length; i++) if (I[i] >= vertexCount) throw new RangeError(`blockrig: CSG face index ${I[i]} out of range (${vertexCount} vertices)`);
  return { version: `CSGMDL ${version}`, vertexCount, faceCount, positions: P, normals: N, uvs: U, colors: C, normalIds: ids, indices: I, lods, bones: [], skinIndex: null, skinWeight: null, subsets: [], facs: null };
}

function readV2(r, version) {
  r.skip(32); // hash (16 ASCII hex) + 16 unknown bytes
  const n = r.u32(), stride = r.u32();
  if (stride !== 84) throw new Error(`blockrig: unexpected CSG vertex stride ${stride} (expected 84)`);
  r.need(n * stride);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Uint8Array(n * 4), ids = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const s = r.pos;
    for (let k = 0; k < 3; k++) P[i * 3 + k] = r.f32();
    for (let k = 0; k < 3; k++) N[i * 3 + k] = r.f32();
    for (let k = 0; k < 4; k++) C[i * 4 + k] = r.u8();
    ids[i] = r.u32();
    U[i * 2] = r.f32(); U[i * 2 + 1] = r.f32();
    r.pos = s + stride; // zero pad, tangent, unknown tail
  }
  const ni = r.u32();
  if (ni % 3) throw new Error(`blockrig: CSG index count ${ni} is not a multiple of 3`);
  r.need(ni * 4);
  const I = new Uint32Array(ni);
  for (let i = 0; i < ni; i++) I[i] = r.u32();
  if (version === 4) { const k = r.u32(); r.skip(k * 4); }
  return mesh(version, P, N, U, C, ids, I, [0, ni / 3]);
}

function readV5(r) {
  const np = r.u16(); r.need(np * 12);
  const P = new Float32Array(np * 3);
  for (let i = 0; i < P.length; i++) P[i] = r.f32();
  const nn = r.u16(); const nBytes = r.u32();
  if (nBytes !== nn * 6) throw new Error(`blockrig: CSG v5 normal block is ${nBytes} bytes for ${nn} normals`);
  const N = new Float32Array(nn * 3);
  for (let i = 0; i < N.length; i++) N[i] = (r.u16() - 0x7fff) / 0x7fff;
  const nc = r.u16(); const C = r.slice(nc * 4).slice();
  const nid = r.u16(); const ids = r.slice(nid).slice();
  const nu = r.u16(); const U = new Float32Array(nu * 2);
  for (let i = 0; i < U.length; i++) U[i] = r.f32();
  const nt = r.u16(); const tBytes = r.u32();
  if (tBytes !== nt * 6) throw new Error(`blockrig: CSG v5 tangent block is ${tBytes} bytes for ${nt} tangents`);
  r.skip(tBytes);
  if (nn !== np || nu !== np || (nc && nc !== np) || (nid && nid !== np)) throw new Error(`blockrig: CSG v5 attribute counts disagree (${np} positions, ${nn} normals, ${nu} uvs, ${nc} colors)`);
  const count = r.u32(), len = r.u32();
  const all = deltaIndices(r.slice(len), count);
  const nm = r.u8(); const markers = [];
  for (let i = 0; i < nm; i++) markers.push(r.u32());
  if (nm < 2) throw new Error("blockrig: CSG v5 mesh has fewer than two index range markers");
  for (let i = 0; i < nm; i++) if (markers[i] > count || (i && markers[i] < markers[i - 1]) || (markers[i] - markers[0]) % 3) throw new Error(`blockrig: bad CSG v5 index range markers ${markers.join(",")}`);
  const I = all.slice(markers[0], markers[nm - 1]);
  const lods = markers.map((m) => (m - markers[0]) / 3);
  return mesh(5, P, N, U, nc ? C : null, nid ? ids : null, I, lods);
}

function deltaIndices(src, count) {
  const out = new Uint32Array(count);
  let p = 0, idx = 0;
  for (let i = 0; i < count; i++) {
    if (p >= src.length) throw new RangeError("blockrig: CSG v5 index data ended early");
    const v0 = src[p++];
    let d;
    if (v0 < 64) d = v0;
    else if (v0 < 128) d = v0 - 128;
    else { if (p + 2 > src.length) throw new RangeError("blockrig: CSG v5 index data ended early"); d = ((v0 - 128) << 16) | (src[p++] << 8) | src[p++]; }
    idx = (idx + d) & 0x7fffff;
    out[i] = idx;
  }
  if (p !== src.length) throw new Error(`blockrig: CSG v5 index data has ${src.length - p} unused bytes`);
  return out;
}

/** Axis-aligned bounds of a mesh's full-detail triangles. */
export function meshBounds(m) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const end = m.lods.length > 1 ? m.lods[1] * 3 : m.indices.length;
  for (let i = (m.lods[0] || 0) * 3; i < end; i++) {
    const v = m.indices[i] * 3;
    for (let k = 0; k < 3; k++) { const x = m.positions[v + k]; if (x < min[k]) min[k] = x; if (x > max[k]) max[k] = x; }
  }
  if (min[0] === Infinity) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0], center: [0, 0, 0] };
  return { min, max, size: max.map((x, k) => x - min[k]), center: max.map((x, k) => (x + min[k]) / 2) };
}

/**
 * Describe a downloaded union asset (parseRbxm of a PartOperationAsset), or a UnionOperation / NegateOperation
 * that carries its own MeshData.
 * @param {import("./rbxm.js").RbxInstance[]} roots
 */
export function describeUnion(roots) {
  const op = findInstance(roots, (x) => x.props.MeshData != null && /^(PartOperationAsset|UnionOperation|NegateOperation|PartOperation|IntersectOperation)$/.test(x.className));
  if (!op) throw new Error("blockrig: no PartOperationAsset / UnionOperation with MeshData in this model");
  const m = decodeCsgMesh(op.props.MeshData);
  let parts = [];
  const cd = op.props.ChildData;
  if (cd != null && (typeof cd === "string" ? cd.length : cd.byteLength)) {
    try { parts = collectParts(parseRbxm(binary(cd))); } catch { parts = []; }
  }
  return { className: op.className, version: m.version, mesh: m, bounds: meshBounds(m), parts };
}

function collectParts(roots, out = []) {
  for (const x of roots) {
    const p = x.props;
    if (p.CFrame && (p.size || p.Size)) {
      out.push({ className: x.className, name: p.Name ?? "", size: (p.size || p.Size).slice(), cframe: p.CFrame, color: p.Color3uint8 ? p.Color3uint8.slice() : null, brickColor: p.BrickColor ?? null, shape: p.shape ?? null, negate: x.className === "NegateOperation" });
    }
    collectParts(x.children, out);
  }
  return out;
}
