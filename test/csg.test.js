import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeCsgMesh, describeUnion, meshBounds, csgObfuscate, CSG_KEY } from "../src/csg.js";
import * as api from "../src/index.js";
import { lodIndices } from "../src/mesh.js";
import { parseRbxm } from "../src/rbxm.js";
import { writeRbxm } from "./helpers/rbxm-writer.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

// A 1 x 2 x 4 box: 24 vertices (4 per face), 12 triangles, CCW from outside.
function box(sx = 1, sy = 2, sz = 4) {
  const faces = [ // normal, u axis, v axis, NormalId
    [[1, 0, 0], [0, 0, -1], [0, 1, 0], 1], [[0, 1, 0], [1, 0, 0], [0, 0, -1], 2], [[0, 0, 1], [1, 0, 0], [0, 1, 0], 3],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 4], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 5], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 6],
  ];
  const h = [sx / 2, sy / 2, sz / 2], P = [], N = [], U = [], C = [], ids = [], I = [];
  faces.forEach(([n, u, v, id], f) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      for (let k = 0; k < 3; k++) P.push((n[k] + a * u[k] + b * v[k]) * h[k]);
      N.push(...n); U.push(a * 0.5, b * 0.25); C.push(10 * f, 20 + f, 200, 255); ids.push(id);
    }
    const o = f * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { P, N, U, C, ids, I };
}

const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };
const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v); return b; };
const f32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeFloatLE(x, i * 4)); return b; };
const header = (version) => Buffer.concat([Buffer.from("CSGMDL", "latin1"), u32(version)]);

/** v2 / v4: obfuscated, 84-byte vertices. */
function encodeV2(m, version = 2) {
  const n = m.P.length / 3, verts = [];
  for (let i = 0; i < n; i++) {
    const v = Buffer.concat([f32(...m.P.slice(i * 3, i * 3 + 3)), f32(...m.N.slice(i * 3, i * 3 + 3)), Buffer.from(m.C.slice(i * 4, i * 4 + 4)), u32(m.ids[i]),
      f32(...m.U.slice(i * 2, i * 2 + 2)), Buffer.alloc(16), f32(1, 0, 0), Buffer.alloc(16)]);
    assert.equal(v.length, 84); verts.push(v);
  }
  const parts = [header(version), Buffer.from("0123456789abcdef", "latin1"), Buffer.alloc(16, 7), u32(n), u32(84), ...verts, u32(m.I.length), ...m.I.map(u32)];
  if (version === 4) parts.push(u32(2), u32(5), u32(9));
  return csgObfuscate(Buffer.concat(parts));
}

function deltaEncode(idx) {
  const out = []; let prev = 0;
  for (const x of idx) {
    const raw = (x - prev) & 0x7fffff, s = raw >= 0x400000 ? raw - 0x800000 : raw;
    if (s >= 0 && s < 64) out.push(s);
    else if (s < 0 && s >= -64) out.push(s + 128);
    else out.push(128 + (raw >> 16), (raw >> 8) & 255, raw & 255);
    prev = x;
  }
  return Buffer.from(out);
}

const q = (x) => Math.round(x * 32767 + 32767);

/** v5: plain after an obfuscated header, quantized normals, delta-coded indices split by markers. */
function encodeV5(m, { prefix = [], lods = [] } = {}) {
  const n = m.P.length / 3;
  const all = [...prefix, ...m.I, ...lods.flat()];
  const markers = [prefix.length, prefix.length + m.I.length];
  for (const l of lods) markers.push(markers.at(-1) + l.length);
  const idx = deltaEncode(all);
  return Buffer.concat([csgObfuscate(header(5)),
    u16(n), f32(...m.P),
    u16(n), u32(n * 6), ...m.N.map((x) => u16(q(x))),
    u16(n), Buffer.from(m.C),
    u16(n), Buffer.from(m.ids),
    u16(n), f32(...m.U),
    u16(n), u32(n * 6), ...m.N.map(() => u16(q(0))),
    u32(all.length), u32(idx.length), idx, Buffer.from([markers.length]), ...markers.map(u32)]);
}

function sameMesh(d, m, eps = 1e-6) {
  assert.equal(d.vertexCount, m.P.length / 3);
  m.P.forEach((x, i) => near(d.positions[i], x));
  m.N.forEach((x, i) => near(d.normals[i], x, eps));
  m.U.forEach((x, i) => near(d.uvs[i], x));
  assert.deepEqual([...d.colors], m.C);
  assert.deepEqual([...d.normalIds], m.ids);
  assert.deepEqual([...lodIndices(d, 0)], m.I);
}

test("csg: the 31-byte key un-hides the header and is its own inverse", () => {
  assert.equal(CSG_KEY.length, 31);
  const obf = csgObfuscate(header(2));
  assert.deepEqual([...obf.subarray(0, 4)], [0x15, 0x7d, 0x29, 0x15]);
  assert.equal(Buffer.from(csgObfuscate(obf)).toString("latin1", 0, 6), "CSGMDL");
  const long = Buffer.alloc(100, 0x41), o = csgObfuscate(long.subarray(40), 40);
  assert.deepEqual([...o], [...csgObfuscate(long).subarray(40)]);
});

for (const version of [2, 4]) {
  test(`csg v${version}: an obfuscated 84-byte-vertex mesh round-trips`, () => {
    const m = box(), d = decodeCsgMesh(encodeV2(m, version));
    assert.equal(d.version, `CSGMDL ${version}`);
    assert.equal(d.faceCount, 12);
    assert.deepEqual(d.lods, [0, 12]);
    assert.ok(d.indices instanceof Uint32Array && d.positions instanceof Float32Array);
    sameMesh(d, m);
  });
}

test("csg v5: quantized normals, delta-coded indices and LOD ranges", () => {
  // 300 unused vertices in front of the box, so indices jump by more than 63 (the 3-byte delta form) both ways
  const pad = 300, b = box(), m = {
    P: [...Array(pad * 3).fill(0.25), ...b.P], N: [...Array(pad).fill([0, 0, -1]).flat(), ...b.N], U: [...Array(pad * 2).fill(0), ...b.U],
    C: [...Array(pad * 4).fill(1), ...b.C], ids: [...Array(pad).fill(6), ...b.ids],
    // shuffled triangle order: 1-byte deltas up and down
    I: [11, 0, 5, 3, 10, 1, 8, 2, 9, 4, 7, 6].flatMap((t) => b.I.slice(t * 3, t * 3 + 3)).map((i) => i + pad),
  };
  const lod1 = [0, 1, 2, pad, pad + 4, pad + 8];
  const enc = encodeV5(m, { prefix: [0, 1, 2], lods: [lod1] });
  const d = decodeCsgMesh(enc);
  assert.equal(d.version, "CSGMDL 5");
  assert.deepEqual(d.lods, [0, 12, 14]);
  assert.equal(d.faceCount, 14);
  sameMesh(d, m, 1e-4);
  assert.deepEqual([...lodIndices(d, 1)], lod1);
  // deltas wrap modulo 2^23
  assert.equal(deltaEncode([5, 300000, 2, 0x7fffff, 0]).length, 1 + 3 + 3 + 1 + 1);
});

test("csg: bounds, string input and clear errors", () => {
  const m = box(1, 2, 4), bytes = encodeV2(m);
  assert.deepEqual(meshBounds(decodeCsgMesh(bytes)), { min: [-0.5, -1, -2], max: [0.5, 1, 2], size: [1, 2, 4], center: [0, 0, 0] });
  near(decodeCsgMesh(Buffer.from(bytes).toString("latin1")).positions[0], m.P[0]);
  assert.throws(() => decodeCsgMesh(Buffer.from("version 2.00\nxxxxxxxx")), /CSGMDL/);
  assert.throws(() => decodeCsgMesh(Buffer.from("CSGK1234567890")), /physics/);
  assert.throws(() => decodeCsgMesh(csgObfuscate(Buffer.concat([header(3), Buffer.alloc(40)]))), /unsupported CSG mesh version CSGMDL 3/);
  const bad = box(); bad.I[5] = 99;
  assert.throws(() => decodeCsgMesh(encodeV2(bad)), /out of range/);
  assert.throws(() => decodeCsgMesh(encodeV2(box()).subarray(0, 300)), /unexpected end/);
});

test("csg: describeUnion reads a PartOperationAsset's mesh and source parts", () => {
  const S = 0x01, V3 = 0x0e, CF = 0x10;
  const child = writeRbxm([
    { className: "Part", props: { Name: [S, "A"], size: [V3, [1, 2, 4]], CFrame: [CF, { rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [0, 0, 0] }] } },
    { className: "NegateOperation", props: { Name: [S, "Hole"], size: [V3, [0.5, 0.5, 0.5]], CFrame: [CF, { rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [0, 1, 0] }] } },
  ]);
  const asset = writeRbxm([{ className: "PartOperationAsset", props: { Name: [S, "Instance"], MeshData: [S, encodeV5(box())], ChildData: [S, child] } }]);
  const u = api.describeUnion(parseRbxm(asset));
  assert.equal(u.className, "PartOperationAsset");
  assert.equal(u.version, "CSGMDL 5");
  assert.equal(u.mesh.faceCount, 12);
  assert.deepEqual(u.bounds.size, [1, 2, 4]);
  assert.deepEqual(u.parts.map((p) => [p.name, p.negate, p.size]), [["A", false, [1, 2, 4]], ["Hole", true, [0.5, 0.5, 0.5]]]);
  assert.throws(() => describeUnion(parseRbxm(writeRbxm([{ className: "Folder", props: { Name: [S, "x"] } }]))), /no PartOperationAsset/);
  assert.equal(api.decodeCsgMesh, decodeCsgMesh);
});
