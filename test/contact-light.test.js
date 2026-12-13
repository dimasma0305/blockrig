import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRig } from "../src/index.js";
import * as film from "../src/video/index.js";

test("CTF plaza shoes have independent contact shadows at the surface, including scaled R15 and R6 feet", () => {
  for (const o of [{shape:"child"},{rigType:"R6"}]) {
    const rig = createRig(o);
    const {root, update, dispose} = film.contactShadows([rig]);
    rig.object.scale.setScalar(1.5);
    rig.object.position.set(4,1,0);
    update({ground:1});
    assert.equal(root.count,2);
    const m = new THREE.Matrix4();
    root.getMatrixAt(0,m);
    assert.ok(m.elements[12]>4 && Math.abs(m.elements[13]-1)<.02);
    assert.ok(root.userData.noCollide);
    const alpha = root.geometry.getAttribute("strength").array;
    const initial = alpha[0];
    assert.ok(initial > .3);
    rig.nudgeJoint(o.rigType ? "Left Leg" : "LeftUpperLeg",.8,0,0);
    update({ground:1});
    assert.ok(alpha[0]<initial && alpha[1] === initial);
    rig.object.visible = false; update({ground:1});
    assert.equal(root.count,0);
    rig.object.visible = true; update({ground:1});
    assert.equal(root.count,2);
    rig.object.position.y += 5;
    update({ground:1});
    assert.equal(root.count,0);
    dispose(); rig.dispose();
  }
});

test("CTF street sloped contacts use each shoe's ground and skip seated actors", () => {
  const rig = createRig();
  film.groundRig(rig,0,film.FEET);
  const s = film.contactShadows([rig]);
  s.update({ground:x=>.12*x});
  const m = new THREE.Matrix4();
  for (let i=0;i<2;i++) {
    s.root.getMatrixAt(i,m);
    assert.ok(Math.abs(m.elements[13]-.12*m.elements[12])<.02);
    assert.ok(Math.abs(m.elements[1]-.12*m.elements[0])<.0001);
  }
  rig.object.userData.contact.seated = true;
  s.update();
  assert.equal(s.root.count,0);
  s.dispose(); rig.dispose();
});

test("CTF concrete bounce lifts the underside, resets on a seek, and fades when the sun sets", () => {
  const l = film.createLighting(), time = film.TIMES.day;
  l.update({time});
  const base=l.hemi.groundColor.clone(), sky=l.hemi.color.clone();
  const bounce = {color:"#ff0000",strength:.4};
  l.update({time,bounce});
  assert.ok(l.hemi.groundColor.r>base.r);
  assert.equal(l.hemi.groundColor.b,base.b);
  assert.deepEqual(l.hemi.color,sky);
  l.update({time:{...time,sunDir:[1,-1,0]},bounce});
  assert.deepEqual(l.hemi.groundColor,base);
  l.update({time});
  assert.deepEqual(l.hemi.groundColor,base);
});

test("CTF searchlight volume stays attached to its emitter on arbitrary seeks and clears when off", () => {
  const a = film.lightShaft({length:24,radius:3});
  const from = film.V(2,1,0), toward = film.V(5,5,0);
  const pose = t => {
    a.update(from,toward,t);
    a.root.updateMatrixWorld();
    return [a.root.localToWorld(film.V(0,24,0)),a.root.material.uniforms.seconds.value];
  };
  const first=pose(2);
  assert.ok(first[0].distanceTo(film.V(16.4,20.2,0))<1e-6);
  pose(.4); assert.deepEqual(pose(2),first);
  a.update(from,toward,2,0); assert.equal(a.root.visible,false);
  a.update(from,from,3); assert.equal(a.root.visible,false);
  assert.equal(a.root.userData.noCollide,true);
  a.dispose();
});
