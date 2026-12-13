import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { auditAssets, humanScale } from "blockrig/video";

const metres = humanScale(5.25);
const car = { width: [1.72, 1.85], height: [1.25, 1.7], depth: [3.5, 4.5], lit: true, shadows: true };

test("CTF Model.GetBoundingBox: a turned parked car keeps its own width and includes the scene scale", () => {
  const street = new THREE.Group(), vehicle = new THREE.Group(), body = new THREE.Mesh(
    new THREE.BoxGeometry(1.76, 1.48, 4), new THREE.MeshStandardMaterial());
  body.castShadow = body.receiveShadow = true;
  street.add(vehicle); vehicle.add(body);
  vehicle.userData.asset = body.userData.asset = "car";
  vehicle.position.set(100, 0, -100);
  street.scale.setScalar(3);
  street.rotation.y = 1.1;
  vehicle.rotation.y = Math.PI / 3;
  const scan = () => auditAssets(street, metres, { car });
  assert.deepEqual(scan(), []);
  body.scale.x = 2;
  const problems = scan();
  assert.equal(problems.length, 1);
  assert.equal(problems[0].kind, "asset-scale");
  assert.match(problems[0].what, /width/);
  assert.ok(Math.abs(problems[0].amount - 3.52) < .0001);
});

test("CTF trees: detect a missing material, unlit foliage or CastShadow on any component", () => {
  const tree = new THREE.Group(), leaves = new THREE.Mesh(new THREE.BoxGeometry()), trunk = new THREE.Mesh(new THREE.BoxGeometry());
  tree.userData.asset = "tree";
  leaves.name = "crown";
  trunk.material = null; trunk.castShadow = trunk.receiveShadow = true;
  tree.add(trunk, leaves);
  const scan = () => auditAssets(tree, metres, { tree: { lit: true, shadows: true } });
  assert.deepEqual(scan().map(i => i.kind).sort(), ["asset-material", "asset-material", "asset-shadow"]);
  leaves.material = trunk.material = new THREE.MeshStandardMaterial();
  leaves.castShadow = true;
  assert.match(scan()[0].what, /receive/);
  leaves.receiveShadow = true;
  assert.deepEqual(scan(), []);
  leaves.visible = false; leaves.material = null;
  assert.deepEqual(scan(), []);
});

test("CTF keycap bank: scale checks include the last instance and flag empty assets", () => {
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(.145, .055, .11), new THREE.MeshStandardMaterial(), 11);
  keys.userData.asset = "keys";
  for (let i = 0; i < keys.count; i++) keys.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i*.17, 0, 0));
  const scan = () => auditAssets(keys, metres, { keys: { width: [.55, .65] } });
  assert.deepEqual(scan(), []);
  keys.count = 1;
  assert.equal(scan()[0].kind, "asset-scale");
  keys.count = 0;
  assert.equal(scan()[0].kind, "asset-empty");
  assert.deepEqual(auditAssets(keys, metres, {}), []);
});
