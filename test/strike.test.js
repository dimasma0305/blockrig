import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { lightningAt, strikeTrack, shockAt, particleBurst, shardFall, forkedBolt } from "blockrig/video";

const V=(...v)=>new T.Vector3(...v);
test("CTF Beam reaches Attachment1 exactly as the ripple and spark start, including simultaneous hits",()=>{
  const b={time:1,p:V(1,4,0)},a={time:.5,p:V(0,3,0)};
  const volley=strikeTrack([b,a,b],{travel:.25,tail:.125,life:.75});
  assert.deepEqual(volley(.125),[]);
  assert.equal(volley(.375)[0].head,.5);
  const contact=volley(.5)[0];
  assert.equal(contact.age,0);
  assert.equal(contact.head,1);
  assert.equal(contact.tail,0);
  assert.equal(contact.event,a);
  assert.equal(volley(.5625)[0].tail,.5);
  const thunder=strikeTrack([{time:1.6}]);
  assert.equal(thunder(949/60-853/60)[0].age,0);
  const pose=volley(1);
  assert.deepEqual(pose.map(x=>x.index),[1,0,2]);
  assert.equal(pose[0].tail,1);
  assert.deepEqual(volley(2),[]);
  assert.deepEqual(volley(1),pose);
  assert.throws(()=>strikeTrack([],{travel:0}),RangeError);
});

test("Vault shock centre follows a world point through a pan, falls off with distance and skips behind the lens",()=>{
  const cam=new T.PerspectiveCamera(90,.5,.1,100);
  cam.updateMatrixWorld();
  const p=V(0,0,-10);
  assert.equal(shockAt(cam,p,-.1),undefined);
  assert.equal(shockAt(cam,V(0,0,1),.1),undefined);
  const a=shockAt(cam,p,.125,{speed:16});
  assert.deepEqual(a.center,[.5,.5]);
  assert.ok(Math.abs(a.radius-.1)<1e-6);
  cam.position.set(1,1,10); cam.updateMatrixWorld();
  const b=shockAt(cam,p,.125,{speed:16});
  assert.ok(b.center[0]<.5 && b.center[1]<.5);
  assert.ok(Math.abs(b.radius-.05)<1e-6);
  assert.equal(shockAt(cam,p,1),undefined);
});

test("ParticleEmitter acceleration, Trail lifetime and seeded GPU burst survive out-of-order frames",()=>{
  const atlas=new T.Texture();
  const opts={count:20,seed:52,life:.5,delay:.1,trail:.05,atlas,acceleration:V(0,-16,0)};
  const a=particleBurst(opts), b=particleBurst(opts);
  const g=a.root.geometry;
  assert.equal(g.instanceCount,20);
  assert.equal(g.attributes.launch.array[0],0);
  for(const key of ["velocity0","tint","launch"]) assert.deepEqual(g.attributes[key].array,b.root.geometry.attributes[key].array);
  const u=a.root.material.uniforms;
  assert.equal(u.acceleration.value.y,-16);
  assert.equal(u.trail.value,.05);
  a.update(.52); assert.ok(a.root.visible);
  a.update(1); assert.ok(!a.root.visible);
  a.update(-1); assert.ok(!a.root.visible);
  a.update(.52); assert.equal(u.age.value,.52);
  atlas.addEventListener("dispose",()=>assert.fail("caller owns atlas"));
  a.dispose(); b.dispose();
  assert.throws(()=>particleBurst({life:0}),RangeError);
});

test("Vault fragments tumble, land flush on the plaza and stay through the rank reveal",()=>{
  const chips=shardFall([{time:1,position:V(0,2,0),velocity:V(2,0,1)}],{gravity:4,ground:.25,thickness:.1});
  const m=new T.Matrix4(),mesh=chips.root;
  const read=t=>{ chips.update(t); mesh.getMatrixAt(0,m); return m.clone(); };
  read(0); assert.equal(mesh.count,0);
  const airborne=read(1.5);
  assert.equal(mesh.count,1);
  assert.equal(airborne.elements[13],1.5);
  const settled=read(10);
  assert.ok(Math.abs(settled.elements[13]-.3)<1e-6);
  assert.ok(Math.abs(settled.elements[12]-2*Math.sqrt(.85))<1e-6);
  assert.equal(settled.elements[6],0);
  assert.deepEqual(read(50),settled);
  assert.deepEqual(read(1.5),airborne);
  chips.dispose();
});

test("Template storm Beam branches keep their endpoints and shape across cuts",()=>{
  const from=V(2,12,0),to=V(-3,4,1);
  const arc=forkedBolt(from,to,{segments:16,branches:4,seed:42});
  const mesh=arc.root,m=new T.Matrix4();
  arc.update(.02);
  assert.ok(mesh.count>16);
  mesh.getMatrixAt(0,m);
  assert.ok(V(0,-.5,0).applyMatrix4(m).distanceTo(from)<1e-5);
  mesh.getMatrixAt(15,m);
  assert.ok(V(0,.5,0).applyMatrix4(m).distanceTo(to)<1e-5);
  const fade=mesh.material.opacity;
  arc.update(2); assert.ok(!mesh.visible);
  arc.update(.02); assert.equal(mesh.material.opacity,fade);
  arc.dispose();
});

test("Template: lightning illuminates the rain without a one-frame white cut, even on reverse seeks",()=>{
  const strikes=[.25,.9], sample=t=>lightningAt(strikes,t);
  assert.equal(sample(0),0);
  assert.equal(sample(2),0);
  assert.ok(sample(.25)>.54 && sample(.25)<.56);
  assert.ok(sample(.42)>sample(.37));
  for(let f=120;f>0;f--) assert.ok(Math.abs(sample(f/60)-sample((f-1)/60))<.12);
  assert.equal(sample(.25),lightningAt([.25],.25));
  assert.equal(sample(.9),lightningAt([.9],.9));
});
