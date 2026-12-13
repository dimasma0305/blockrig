import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { treeCanopy, grassPatch, treeWind, windMotion, leafSpray, driftCloud, dustMotes } from "blockrig/video";

test("CTF trees: GlobalWind bends differently turned crowns in the same world direction and resets on seek", () => {
  const sample = yaw => {
    const tree = new THREE.Group(), crown = treeCanopy({ seed: 2 });
    tree.rotation.y = yaw; tree.add(crown);
    const breeze = windMotion(crown, { seed: 3, flex: .3, pivot: "root" });
    const winds = new THREE.Vector3(12,0,0);
    const snapshot = () => crown.instanceMatrix.array.slice();
    const rest = snapshot();
    breeze(1.7,winds);
    const gust = snapshot();
    breeze(5.3,winds);
    assert.notDeepEqual(snapshot(), gust);
    breeze(1.7,winds);
    assert.deepEqual(snapshot(), gust);
    breeze(9,new THREE.Vector3());
    assert.deepEqual(snapshot(), rest);
    return new THREE.Vector3(gust[12]-rest[12], gust[13]-rest[13], gust[14]-rest[14]).applyQuaternion(tree.quaternion);
  };
  for (const yaw of [0, 1.3, Math.PI]) {
    const delta = sample(yaw);
    assert.ok(delta.x > .03 && Math.abs(delta.z) < .00001);
  }
});

test("CTF grass remains rooted and individual leaves follow their clump through gusts", () => {
  const turf = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial(),2);
  for (let i=0;i<2;i++) turf.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i*4,0,0));
  const rest = turf.instanceMatrix.array.slice();
  const drive = windMotion(turf);
  const air = new THREE.Vector3(4,0,3);
  drive(2,air);
  assert.notDeepEqual(turf.instanceMatrix.array,rest);
  for (let i=0;i<2;i++) assert.equal(turf.instanceMatrix.array[i*16+12],i*4);
  const canopy = treeCanopy();
  const leaves = leafSpray(canopy,{ seed: 14, count: 48 });
  const off = leaves.mesh.instanceMatrix.array.slice();
  const bend = windMotion(canopy, { pivot:"root" });
  bend(2,air); leaves.update(2,air);
  const gust = leaves.mesh.instanceMatrix.array.slice();
  assert.notDeepEqual(gust,off);
  // Each root remains just beneath its assigned convex face, even as the limb moves.
  const pos = canopy.geometry.attributes.position;
  const v = i => new THREE.Vector3().fromBufferAttribute(pos,i);
  const frame = new THREE.Matrix4(), point = new THREE.Vector3();
  for (let i=0;i<leaves.mesh.count;i++) {
    canopy.getMatrixAt(i%canopy.count,frame);
    point.fromArray(gust,i*16+12).applyMatrix4(frame.invert());
    let dist = -Infinity;
    for (let j=0;j<pos.count;j+=3) dist = Math.max(dist,
      new THREE.Plane().setFromCoplanarPoints(v(j),v(j+1),v(j+2)).distanceToPoint(point));
    assert.ok(dist < 0 && dist > -.01);
  }
  const calm = new THREE.Vector3();
  bend(9,calm); leaves.update(9,calm);
  assert.deepEqual(leaves.mesh.instanceMatrix.array,off);
  assert.ok(leaves.mesh.receiveShadow && leaves.mesh.castShadow);
  leaves.dispose();
  assert.equal(leaves.mesh.parent,null);
});

test("Template clouds and CTF dust use absolute wind displacement in world space", () => {
  const cloud = new THREE.Group(); cloud.position.set(3,30,9);
  const drive = driftCloud(cloud,{width:40,depth:40});
  const wind = new THREE.Vector3(3,0,-1);
  drive(2,wind);
  assert.deepEqual(cloud.position.toArray(), [9,30,7]);
  drive(28,wind); drive(2,wind);
  assert.deepEqual(cloud.position.toArray(), [9,30,7]);
  drive(0,wind);
  assert.deepEqual(cloud.position.toArray(), [3,30,9]);
  const dust = dustMotes({ count: 100, seed: 81 });
  dust.update(2,wind,.4);
  const sample = () => dust.points.geometry.attributes.position.array.slice();
  const before = sample();
  dust.update(4,wind,.8);
  assert.notDeepEqual(sample(),before);
  dust.update(2,wind,.4);
  assert.deepEqual(sample(),before);
  dust.update(3,wind,0);
  assert.equal(dust.points.visible,false);
  dust.dispose();
});

test("CTF importing grass does not change the template geometry or leave tree movement after teardown", () => {
  const source = new THREE.Mesh(new THREE.BoxGeometry(2,3,1));
  const v = source.geometry.attributes.position.array.slice();
  const grass = grassPatch(source,[new THREE.Vector3(3,0,2)]);
  grass.mesh.geometry.computeBoundingBox();
  assert.equal(grass.mesh.geometry.boundingBox.min.y,0);
  assert.deepEqual(source.geometry.attributes.position.array,v);
  const crown = treeCanopy(), rest = crown.instanceMatrix.array.slice();
  const trees = treeWind([crown]);
  const wind = new THREE.Vector3(15,0,0);
  trees.update(2,wind); grass.update(2,wind);
  assert.notDeepEqual(crown.instanceMatrix.array,rest);
  assert.equal(grass.mesh.instanceMatrix.array[12],3);
  trees.dispose(); grass.dispose();
  assert.deepEqual(crown.instanceMatrix.array,rest);
  assert.equal(crown.children.length,0);
});
