import {test} from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createPrecipitation,rainCover} from "blockrig/video";

const near=(x,y)=>assert.ok(Math.abs(x-y)<.0001,x+" differs from "+y);
const camera = new THREE.PerspectiveCamera();

test("CTF terminal and shoulders shelter against windblown rain, even over a raised floor",()=>{
  const cover=rainCover();
  cover.roof(-3,0,1,2,7);
  cover.roof(-2,0,2,2,5);
  cover.prepare(.5);
  assert.equal(cover.height(0,0,1),7);
  assert.equal(cover.height(.8,0,1),5);
  assert.equal(cover.height(1.5,0,1),1);
  cover.prepare(-.5);
  assert.equal(cover.height(0,0,1),1);
  cover.clear();
  const actor=new THREE.Group(),head=new THREE.Mesh(new THREE.BoxGeometry(1.2,1,1));
  actor.add(head); head.position.y=4; actor.position.x=8;
  const rig={object:actor,parts:{Head:head}};
  cover.actor(rig);
  assert.equal(cover.height(8.25,0),4.5);
  actor.position.x=-6;
  cover.clear(); cover.actor(rig);
  assert.equal(cover.height(8.25,0),0);
  assert.equal(cover.height(-6,0),4.5);
  actor.visible=false; cover.clear(); cover.actor(rig);
  assert.equal(cover.height(-6,0),0);
});

test("Template local shower makes early ripples exactly where the moving drop strikes a roof",()=>{
  const cover=rainCover();
  cover.roof(9,3,16,16,3);
  const fx=createPrecipitation({drops:32,splashes:32,flakes:32,top:8,area:4,cover});
  const [rain,snow,rings]=fx.root.children.map(o=>o.geometry.attributes);
  const at=new THREE.Vector3(9,1,3);
  const update=t=>fx.update({rain:1,snow:1,wind:.4},t,camera,at);
  let impacts=0;
  update(0);
  for(let f=1;f<=60;f++){
    const before=rain.position.array.slice();
    update(f/120);
    for(let i=0;i<32;i++){
      const y=rain.position.getY(2*i);
      if(snow.position.getY(i)<=3) assert.equal(snow.alpha.getX(i),0);
      if(y>3) continue;
      assert.equal(rain.alpha.getX(2*i),0);
      if(before[i*6+1]<=3) continue;
      impacts++;
      near(rings.position.getY(4*i),3.012);
      near((rings.position.getX(4*i)+rings.position.getX(4*i+2))/2,before[6*i]+.4*.48*(before[i*6+1]-3));
      near((rings.position.getZ(4*i)+rings.position.getZ(4*i+2))/2,before[6*i+2]);
      assert.ok(rings.alpha.getX(4*i)>.17);
    }
  }
  assert.ok(impacts>20);
  const snapshot=()=>fx.root.children.map(o=>o.geometry.attributes.position.array.slice());
  const state=snapshot(); camera.position.x=200;
  update(11); update(.5); assert.deepEqual(snapshot(),state);
  camera.position.x=0;
  cover.clear(); cover.roof(9,3,16,16,13);
  update(.5);
  for(const layer of [rain,snow,rings]) assert.ok(layer.alpha.array.every(a=>a===0));
  fx.dispose();
});
