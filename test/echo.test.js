import {test} from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {poseEcho} from "blockrig/video";

test("CTF afterimages preserve earlier world poses and recover the present after random seeks",()=>{
  const actor=new THREE.Group(), stage=new THREE.Group();
  stage.position.set(5,0,4); stage.add(actor);
  const torso=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
  const arm=torso.clone(); torso.add(arm); actor.add(torso);
  const prop=new THREE.Mesh(torso.geometry,torso.material); actor.add(prop);
  const echo=poseEcho(actor,{spacing:.125,depthBias:1.3});
  const pose=t=>{
    actor.position.z=t*2;
    arm.rotation.x=t;
    prop.visible=t>.85;
  };
  const state=()=>{
    echo.update(1,.55,pose);
    const [a,b]=echo.root.children;
    assert.equal(a.children[0].material.depthTest,true);
    assert.equal(a.children[0].material.depthWrite,false);
    assert.equal(a.children[0].material.uniforms.depthBias.value,1.3);
    assert.equal(a.children[0].matrix.elements[14],5.75);
    assert.equal(b.children[0].matrix.elements[14],5.5);
    assert.ok(Math.abs(a.children[1].matrix.elements[5]-Math.cos(.875))<1e-9);
    assert.equal(a.children.filter(x=>x.visible).length,3);
    assert.equal(b.children.filter(x=>x.visible).length,2);
    assert.equal(actor.position.z,2);
    assert.equal(arm.rotation.x,1);
    return echo.root.children.flatMap(g=>g.children.filter(m=>m.visible).map(m=>m.matrix.toArray()));
  };
  const first=state();
  echo.update(.19,.8,pose);
  assert.equal(echo.root.children[1].visible,false);
  echo.update(8,1,pose);
  assert.deepEqual(state(),first);
  echo.update(9,0,()=>assert.fail("Should not sample on an inactive frame"));
  assert.equal(echo.root.visible,false);
  assert.throws(()=>echo.update(3,1,t=>{
    if(t!==3) throw new Error("bad pose");
    pose(t);
  }),/bad pose/);
  assert.equal(actor.position.z,6);
  assert.equal(echo.root.visible,false);
  let freed=false;
  torso.geometry.addEventListener("dispose",()=>{freed=true;});
  stage.add(echo.root); echo.dispose();
  assert.equal(echo.root.parent,null);
  assert.equal(freed,false);
  assert.throws(()=>poseEcho(actor,{spacing:0}),RangeError);
  assert.throws(()=>poseEcho(actor,{depthBias:-1}),RangeError);
});
