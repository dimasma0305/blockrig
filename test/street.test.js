import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { streetTrim, vehiclePass, laneStart } from "blockrig/video";

test("CTF school: segmented curbs, drains and worn paint follow the road with a clear crossing", () => {
  const setup = seed => streetTrim({ width: 12, length: 120, crossing: -23, seed });
  const a = setup(7), b = setup(7), c = setup(8);
  const part = (set, name) => set.root.getObjectByName(name);
  const curb = part(a, "Curb"), grate = part(a, "Drain"), line = part(a, "Centre line");
  assert.ok(curb.castShadow && curb.receiveShadow && grate.count > 2 && line.count > 6);
  assert.deepEqual(curb.instanceColor.array, part(b, "Curb").instanceColor.array);
  assert.notDeepEqual(curb.instanceColor.array, part(c, "Curb").instanceColor.array);
  for (let i = 0; i < line.count; i++) {
    const z = line.instanceMatrix.array[i*16+14];
    assert.ok(Math.abs(z + 23) > 5);
  }
  for (let i = 0; i < grate.count; i++) assert.ok(Math.abs(grate.instanceMatrix.array[16*i+12]) < 6);
  const street = new THREE.Group();
  street.add(a.root);
  a.dispose(); b.dispose(); c.dispose();
  assert.equal(street.children.length, 0);
  assert.throws(() => streetTrim({ width: -2 }), RangeError);
});

test("CTF traffic: wheel angle follows actual travel in either direction, independent of render order", () => {
  const taxi = new THREE.Group(), wheel = new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.2));
  wheel.rotation.x = .3;
  taxi.add(wheel);
  const start = new THREE.Vector3(3,.03,10), end = new THREE.Vector3(3,.03,-30);
  const pass = vehiclePass(taxi, { start, end, speed: 10, at: 1, wheels: [wheel], radius: .5 });
  const snapshot = () => [taxi.visible, ...taxi.position.toArray(), ...taxi.quaternion.toArray(), ...wheel.quaternion.toArray()];
  pass(0);
  assert.equal(taxi.visible,false);
  pass(2);
  const a = snapshot();
  assert.ok(taxi.visible);
  assert.deepEqual(taxi.position.toArray(),[3,.03,0]);
  assert.ok(taxi.getWorldDirection(new THREE.Vector3()).z < -.999);
  const expected = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), .3 + 20);
  assert.ok(wheel.quaternion.angleTo(expected)<1e-6);
  pass(7);
  assert.equal(taxi.visible,false);
  pass(2);
  assert.deepEqual(snapshot(),a);
  assert.throws(() => vehiclePass(taxi, { start, end: start, speed: 2 }), RangeError);
});

test("Template: imported wheels use their fitted radius and skip the back spare", () => {
  const car = new THREE.Group(), wheel = new THREE.Mesh(new THREE.BoxGeometry(.18, .5, .5));
  wheel.name = "wheel-front-left"; car.add(wheel); car.scale.setScalar(2);
  const start = new THREE.Vector3(), end = new THREE.Vector3(0,0,12);
  const pass = vehiclePass(car,{ start,end,speed: Math.PI*.5, wheels: part=>part.name.startsWith("wheel-") });
  pass(.5);
  assert.ok(Math.abs(wheel.rotation.x-Math.PI/2)<.0001);
  assert.throws(() => vehiclePass(car,{ start,end,speed:1,wheels:()=>false }), RangeError);
});

test("CTF sidewalk: a walker never vanishes partway through a shot to avoid the bakery or another actor", () => {
  const occupied = [[-2,2], [-8,-4], [7,10]];
  assert.equal(laneStart(12,5,occupied),12);
  assert.equal(laneStart(-3,7,occupied),-15);
  assert.equal(laneStart(1,-6,occupied),-8);
  assert.equal(laneStart(-3,7,occupied.reverse()),-15);
  assert.throws(() => laneStart(0,1,[[3,1]]),RangeError);
});
