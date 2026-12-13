import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMesh, lodIndices } from "../src/mesh.js";
import { writeMesh } from "../src/writer.js";
import { makeCoat } from "../src/garment.js";

const coat = makeCoat();
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

function sameGeometry(p, src) {
  assert.equal(p.vertexCount, src.vertexCount);
  assert.equal(p.faceCount, src.faceCount);
  for (let i = 0; i < src.positions.length; i += 7) near(p.positions[i], src.positions[i]);
  for (let i = 0; i < src.normals.length; i += 7) near(p.normals[i], src.normals[i]);
  for (let i = 0; i < src.uvs.length; i += 5) near(p.uvs[i], src.uvs[i]);
  assert.deepEqual(Array.from(p.indices), Array.from(src.indices));
}

for (const v of ["2.00", "3.00", "4.00", "6.00"]) {
  test(`mesh v${v}: geometry round-trips`, () => {
    const p = parseMesh(writeMesh(coat, v));
    assert.equal(p.version, `version ${v}`);
    sameGeometry(p, coat);
    assert.deepEqual(p.lods, [0, coat.faceCount]);
  });
}

for (const v of ["4.00", "6.00"]) {
  test(`mesh v${v}: bones, names and skin weights round-trip`, () => {
    const p = parseMesh(writeMesh(coat, v));
    assert.deepEqual(p.bones.map((b) => b.name), coat.bones.map((b) => b.name));
    assert.deepEqual(p.bones.map((b) => b.parent), coat.bones.map((b) => b.parent));
    p.bones.forEach((b, i) => { b.cframe.pos.forEach((x, k) => near(x, coat.bones[i].cframe.pos[k])); b.cframe.rot.forEach((x, k) => near(x, coat.bones[i].cframe.rot[k])); });
    for (let v2 = 0; v2 < p.vertexCount; v2++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = p.skinWeight[v2 * 4 + k]; sum += w;
        if (w > 0) { // same bone must carry (about) the same weight after the 0..255 quantisation
          const j = [0, 1, 2, 3].find((q) => coat.skinIndex[v2 * 4 + q] === p.skinIndex[v2 * 4 + k] && coat.skinWeight[v2 * 4 + q] > 0);
          assert.notEqual(j, undefined, `vertex ${v2} gained bone ${p.skinIndex[v2 * 4 + k]}`);
          near(w, coat.skinWeight[v2 * 4 + j], 2 / 255);
        }
      }
      near(sum, 1, 1e-5);
    }
  });
}

test("mesh v4: subset-local skin indices resolve to global bone indices", () => {
  // two bones; the subset lists them as [1, 0], so local index 0 means global bone 1
  const tri = { vertexCount: 3, faceCount: 1, positions: new Float32Array(9), normals: new Float32Array(9), uvs: new Float32Array(6), indices: new Uint32Array([0, 1, 2]) };
  const bytes = writeMesh({ ...tri, bones: [
    { name: "A", parent: -1, cframe: { rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [0, 0, 0] } },
    { name: "B", parent: 0, cframe: { rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [0, 1, 0] } }],
  skinIndex: new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), skinWeight: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]) }, "4.00");
  // patch the subset's boneIndices table to [1, 0]
  const buf = Buffer.from(bytes), sub = buf.length - 72;
  buf.writeUInt16LE(1, sub + 20); buf.writeUInt16LE(0, sub + 22);
  const p = parseMesh(buf);
  assert.deepEqual(Array.from(p.skinIndex.subarray(0, 4)), [1, 0, 0, 0]);
  assert.equal(p.bones[p.skinIndex[0]].name, "B");
});

test("mesh v5: FACS block is read and skipped", () => {
  const v4 = Buffer.from(writeMesh(coat, "4.00"));
  const nl = v4.indexOf(10) + 1, facs = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]);
  const hdr = Buffer.alloc(32); v4.copy(hdr, 0, nl, nl + 24); hdr.writeUInt16LE(32, 0); hdr.writeUInt32LE(0, 24); hdr.writeUInt32LE(facs.length, 28);
  const v5 = Buffer.concat([Buffer.from("version 5.00\n"), hdr, v4.subarray(nl + 24), facs]);
  const p = parseMesh(v5);
  assert.equal(p.version, "version 5.00");
  sameGeometry(p, coat);
  assert.deepEqual(Array.from(p.facs), Array.from(facs));
});

test("mesh v7: Draco COREMESH is passed to the decoder hook", () => {
  const payload = Buffer.from([9, 9, 9]);
  const body = Buffer.concat([Buffer.from([3, 0, 0, 0]), payload]);
  const head = Buffer.alloc(16); head.write("COREMESH", 0, "latin1"); head.writeUInt32LE(2, 8); head.writeUInt32LE(body.length, 12);
  const file = Buffer.concat([Buffer.from("version 7.00\n"), head, body]);
  assert.throws(() => parseMesh(file), /decodeDraco/);
  let seen = null;
  const p = parseMesh(file, { decodeDraco: (b) => { seen = Array.from(b); return { positions: new Float32Array(9), indices: new Uint32Array([0, 1, 2]) }; } });
  assert.deepEqual(seen, [9, 9, 9]);
  assert.equal(p.vertexCount, 3); assert.equal(p.faceCount, 1);
});

test("mesh: LOD index ranges", () => {
  const p = parseMesh(writeMesh({ ...coat, lods: [0, 100, coat.faceCount] }, "3.00"));
  assert.equal(lodIndices(p, 0).length, 300);
  assert.equal(lodIndices(p, 1).length, (coat.faceCount - 100) * 3);
});

test("mesh: rejects bad input", () => {
  assert.throws(() => parseMesh(Buffer.from("hello world")), /not a Roblox mesh/);
  assert.throws(() => parseMesh(Buffer.from("version 1.00\n1\n[0,0,0]")), /expected 3/);
  assert.throws(() => parseMesh(Buffer.from("version 9.00\n")), /unsupported/);
  const ok = Buffer.from(writeMesh(coat, "2.00"));
  assert.throws(() => parseMesh(ok.subarray(0, ok.length - 10)), /end of data/);
  const bad = Buffer.from(ok); bad.writeUInt32LE(99999, bad.length - 4);
  assert.throws(() => parseMesh(bad), /out of range/);
});

test("mesh v1.00 / v1.01 (text): positions, normals, flipped UVs, v1.00 half scale", () => {
  const body = "1\n[2,0,0][0,1,0][0.5,0.25,0][0,2,0][0,1,0][0,0,0][0,0,2][0,1,0][1,1,0]";
  const a = parseMesh(Buffer.from(`version 1.00\n${body}`));
  assert.equal(a.vertexCount, 3); assert.equal(a.faceCount, 1);
  assert.deepEqual(Array.from(a.positions), [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  assert.deepEqual(Array.from(a.uvs), [0.5, 0.75, 0, 1, 1, 0]);
  assert.deepEqual(Array.from(a.normals.subarray(0, 3)), [0, 1, 0]);
  const b = parseMesh(Buffer.from(`version 1.01\n${body}`));
  assert.deepEqual(Array.from(b.positions.subarray(0, 3)), [2, 0, 0]);
  assert.throws(() => parseMesh(Buffer.from("version 1.00\n2\n[0,0,0][0,1,0][0,0,0]")), /expected 6/);
});

test("writeMesh: more than 26 bones goes into subsets, and every vertex keeps its bones and FACS", async () => {
  const { writeMesh } = await import("../src/writer.js"), { parseMesh } = await import("../src/mesh.js");
  // a strip of 60 quads, each quad skinned to its own bone (60 bones, like a dynamic head's face bones)
  const N = 60, positions = [], normals = [], uvs = [], indices = [], skinIndex = [], skinWeight = [];
  for (let q = 0; q < N; q++) {
    const b = positions.length / 3;
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { positions.push(q + x, y, 0); normals.push(0, 0, 1); uvs.push(x, y); skinIndex.push(q, (q + 1) % N, 0, 0); skinWeight.push(0.75, 0.25, 0, 0); }
    indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const bones = Array.from({ length: N }, (_, i) => ({ name: `Bone${i}`, parent: -1, culling: 0, cframe: { rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], pos: [i, 0, 0] } }));
  const m = { positions, normals, uvs, indices, vertexCount: positions.length / 3, faceCount: indices.length / 3, bones, skinIndex, skinWeight, facs: new Uint8Array([1, 2, 3, 4]) };
  for (const v of ["4.00", "6.00"]) {
    const r = parseMesh(writeMesh(m, v));
    assert.ok(r.subsets.length > 1, `${v}: split into subsets`);
    assert.ok(r.subsets.every((s) => s.boneIndices.length <= 26));
    assert.equal(r.faceCount, m.faceCount);
    // every vertex: the bone it hangs on most is the quad's own (its x position says which quad)
    for (let i = 0; i < r.vertexCount; i++) {
      const q = Math.round(r.positions[i * 3] - r.uvs[i * 2]); // x = quad + u
      const k = r.skinWeight[i * 4] >= r.skinWeight[i * 4 + 1] ? 0 : 1;
      assert.equal(r.skinIndex[i * 4 + k], q, `${v}: vertex ${i}`);
    }
    if (v === "6.00") assert.deepEqual(Array.from(r.facs), [1, 2, 3, 4], "FACS kept");
  }
});

test("writeMesh: a mesh whose LODs say [0, 0] (a decoded Draco head) is written whole", async () => {
  const { writeMesh } = await import("../src/writer.js"), { parseMesh } = await import("../src/mesh.js");
  const m = { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], uvs: [0, 0, 1, 0, 0, 1], indices: [0, 1, 2], vertexCount: 3, faceCount: 1, lods: [0, 0] };
  for (const v of ["4.00", "6.00"]) assert.equal(parseMesh(writeMesh(m, v)).faceCount, 1, v);
});
