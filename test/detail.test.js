import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { fabricFinish, beveledBox, keyBank, windowBlinds, setCanvasFactory } from "blockrig/video";

test("CTF counter bevel preserves BasePart.Size, planar centres, winding and continuous corner normals", () => {
  const geo = beveledBox(3, 1, 2, .1);
  geo.computeBoundingBox();
  assert.deepEqual(geo.boundingBox.getSize(new THREE.Vector3()).toArray(), [3, 1, 2]);
  const { position, normal, uv } = geo.attributes;
  const vec = (a, i) => new THREE.Vector3().fromBufferAttribute(a, i);
  const seen = new Map();
  for (let i = 0; i < position.count; i++) {
    const p = vec(position,i), n = vec(normal,i), k = p.toArray().join();
    assert.ok(Math.abs(n.length()-1) < 1e-5);
    if (seen.has(k)) assert.ok(n.distanceTo(seen.get(k)) < 1e-6);
    seen.set(k,n);
    if (p.y === .5) assert.equal(n.y,1);
    assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1);
  }
  assert.ok(seen.size < position.count && seen.size > 24);
  for (let i = 0; i < geo.index.count; i += 3) {
    const [a,b,c] = [0,1,2].map(j => vec(position,geo.index.getX(i+j)));
    assert.ok(b.sub(a).cross(c.sub(a)).dot(a)>0);
  }
  assert.throws(() => beveledBox(1, 0, 1, .1), RangeError);
  assert.throws(() => beveledBox(1, 1, 1, .51), RangeError);
});

test("CTF typing: key legends and contact surfaces follow the same press and return on a reverse seek", () => {
  const drawn = [];
  setCanvasFactory((width,height) => ({ width, height, getContext: () => ({ fillText(t) { drawn.push(t); } }) }));
  const board = keyBank({ columns: 2, rows: 2, labels: ["Q","W","A","S"], thickness: .05 });
  assert.deepEqual(drawn, ["Q","W","A","S"]);
  const { caps, legends } = board;
  const y = i => caps.instanceMatrix.array[16*i+13];
  const snapshot = () => [Array.from(caps.instanceMatrix.array), Array.from(legends.geometry.attributes.position.array), Array.from(caps.instanceColor.array)];
  const dry = snapshot();
  board.press([{key:2,depth:.03}]);
  const active = snapshot();
  assert.ok(Math.abs(y(2)+.005)<1e-6 && Math.abs(y(1)-.025)<1e-6);
  for (let i=0;i<4;i++) assert.ok(Math.abs(legends.geometry.attributes.position.getY(i*4) - (y(i)+.026))<1e-6);
  board.press([]);
  assert.deepEqual(snapshot(),dry);
  board.press([{key:2,depth:.03}]);
  assert.deepEqual(snapshot(),active);
  board.press([{key:0,depth:5}]);
  assert.ok(y(0)>-.025);
  board.dispose();
});

test("CTF school: window slats turn in place and stay inside the opening on seeks", () => {
  const blind = windowBlinds(3,2,{count:8});
  blind.set(.3);
  const initial = blind.mesh.instanceMatrix.array.slice();
  blind.set(1);
  assert.notDeepEqual(initial,blind.mesh.instanceMatrix.array);
  blind.set(.3);
  assert.deepEqual(initial,blind.mesh.instanceMatrix.array);
  for(let i=0;i<8;i++) assert.ok(Math.abs(initial[16*i+13])<=.875);
  assert.ok(blind.mesh.castShadow && blind.mesh.receiveShadow);
  blind.dispose();
});

test("CTF sleeve weave keeps shirt artwork and never spreads onto a hand using the same atlas", () => {
  const original = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
  const mesh = () => new THREE.Mesh(new THREE.BoxGeometry(), original);
  const parts = { RightUpperArm: mesh(), RightLowerArm: mesh(), RightHand: mesh(), Head: mesh() };
  const normalMap = new THREE.Texture(), roughnessMap = new THREE.Texture();
  const finish = fabricFinish({ parts }, { normalMap, roughnessMap }, { strength: .62 });
  const sleeve = parts.RightUpperArm.material;
  assert.equal(sleeve, parts.RightLowerArm.material);
  assert.equal(sleeve.map, original.map);
  assert.equal(sleeve.normalMap, normalMap);
  assert.equal(sleeve.normalScale.y, .62);
  assert.equal(sleeve.roughnessMap, roughnessMap);
  assert.equal(parts.RightHand.material.normalMap, null);
  assert.equal(parts.Head.material, original);
  finish.dispose();
  assert.equal(parts.RightUpperArm.material, original);
});
