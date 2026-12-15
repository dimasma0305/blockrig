import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import Rapier from "@dimforge/rapier3d-compat";
import {createRig} from "blockrig";
import {poseAt,groundRig,FEET,reachHand,refineLimbs,guardBodies} from "blockrig/video";
import {bakePhysics,samplePhysics,applyPhysics,captureBody,physicsActor,applyRagdoll} from "blockrig/physics";

await Rapier.init();
const bake=(bodies,opts={})=>bakePhysics(Rapier,{duration:1,bodies,...opts});
const near=(actual,expected,tol=.003)=>assert.ok(Math.abs(actual-expected)<tol,actual+" vs "+expected);
const cube={id:"box",size:[1,1,1]};
const floor={id:"floor",anchored:true,size:[50,1,50],p:[0,-.5,0]};
const pin={id:"pin",anchored:true,radius:.1};

test("Workspace.Gravity and AssemblyLinearVelocity use studs, seconds and positive Y up",()=>{
  const c=bake([cube]);
  const f=samplePhysics(c,"box",.5);
  near(f.v[1],-98.1);
  near(f.a[1],-196.2,.01);
  near(f.p[1],-24.525,.25);
  assert.deepEqual(f.com,f.p);
});

test("BasePart.AssemblyMass, AssemblyCenterOfMass, inertia and ApplyImpulseAtPosition",()=>{
  const parts=[{size:[1,1,1],mass:1,offset:[-1,0,0]},{size:[1,1,1],density:3,offset:[1,0,0]}];
  const c=bake([{id:"bar",parts}],{gravity:0,impulses:[{time:.25,id:"bar",impulse:[0,4,0],point:[1.5,0,0]}]});
  const p=c.properties.bar;
  near(p.mass,4);
  near(p.center[0],.5);
  near(Math.min(...p.inertia),4/6);
  near(Math.max(...p.inertia),4/6+3);
  near(c.tracks.bar[30].v[1],0);
  near(c.tracks.bar[31].v[1],1);
  near(c.tracks.bar[31].w[2],4/(4/6+3));
});

test("Force and torque are integrated once per tick without accumulating across ticks",()=>{
  const c=bake([{...cube,mass:2,loads:t=>t<.5?{force:[4,0,0],torque:[0,0,1]}:null}],{gravity:0});
  near(c.tracks.box.at(-1).v[0],1);
  near(c.tracks.box.at(-1).w[2],1.5);
});

test("Momentum transfers at impact and Elasticity controls the bounce",()=>{
  const ball={radius:.3,mass:1,elasticity:1};
  const c=bake([{...ball,id:"a",velocity:[4,0,0]},{...ball,id:"b",p:[2,0,0]}],{gravity:0});
  const a=c.tracks.a.at(-1),b=c.tracks.b.at(-1);
  assert.ok(c.events.some(e=>e.impulse>3));
  near(a.v[0]+b.v[0],4);
  assert.ok(b.v[0]>3.7);
  for(const elasticity of [0,.9]){
    const d=bake([{...floor,elasticity},{id:"drop",p:[0,2,0],radius:.3,elasticity}],{gravity:10});
    const rebound=Math.max(...d.tracks.drop.map(f=>f.v[1]));
    assert.ok(elasticity?rebound>4:rebound<.4,rebound);
  }
});

test("Friction holds under a light load then switches to kinetic sliding",()=>{
  function run(force,friction){
    const surface={friction,staticFriction:.85};
    const c=bake([{...floor,...surface},{...cube,...surface,p:[0,.5,0],loads:t=>({force:[t>.15?force:0,0,0]})}],{gravity:10});
    return c.tracks.box.at(-1).p[0];
  }
  near(run(3,.1),0,.02);
  assert.ok(run(11,.1)>run(11,.7)+.5);
});

test("A high impulse tips the same tower a low impulse leaves standing",()=>{
  const roll=point=>Math.max(...bake([floor,{id:"box",p:[0,2,0],size:[1,4,1],mass:1}],{
    duration:2,gravity:10,impulses:[{id:"box",time:.1,point,impulse:[1.45,0,0]}]
  }).tracks.box.map(f=>Math.abs(f.q[2])));
  assert.ok(roll([0,.1,0])<.15);
  assert.ok(roll([0,3.95,0])>.6);
});

test("WeldConstraint, HingeConstraint, SpringConstraint and RopeConstraint restrict motion",()=>{
  const run=joint=>bake([pin,{...cube,p:[0,-2,0],velocity:[2,0,0]}],{
    gravity:10,joints:[{a:"pin",b:"box",...joint}]
  }).tracks.box;
  const welded=run({type:"WeldConstraint",anchorB:[0,2,0]});
  near(welded.at(-1).p[0],0);
  near(welded.at(-1).p[1],-2);
  const hinge=run({type:"HingeConstraint",anchorB:[0,2,0],axis:[0,0,1],limits:[-10,10]});
  const angle=Math.max(...hinge.map(f=>2*Math.asin(Math.abs(f.q[2]))));
  assert.ok(angle>.12&&angle<.19,angle);
  const spring=run({type:"SpringConstraint",freeLength:1,stiffness:40,damping:4});
  assert.ok(Math.min(...spring.map(f=>Math.hypot(...f.p)))<1.2);
  near(Math.hypot(...spring.at(-1).p),1.25,.2);
  const rope=run({type:"RopeConstraint",length:2.35});
  near(Math.max(...rope.map(f=>Math.hypot(...f.p))),2.35,.03);
});

test("R15 protected hand moves a prop without the prop changing its grip",()=>{
  const rig=createRig();
  const actor=physicsActor("Kai",t=>{
    poseAt(rig,[],t);
    groundRig(rig,0,FEET);
    reachHand(rig,"Left",new T.Vector3(1.5,3,.4+t));
    refineLimbs([{rig,name:"Kai"}]);
    guardBodies([{rig,name:"Kai"}]);
    return captureBody(rig);
  });
  const c=bake([...actor.bodies,{id:"ball",radius:.15,p:[1.5,3.15,1.22]}],{gravity:0});
  assert.ok(c.events.some(e=>e.a==="Kai.LeftHand"&&e.b==="ball"));
  assert.ok(c.tracks.ball.at(-1).p[2]>1.55);
  near(c.tracks["Kai.LeftHand"].at(-1).p[2],captureBody(rig).LeftHand.p[2]);
  rig.dispose();
});

for(const rigType of ["R6","R15"])test(rigType+" BallSocketConstraint ragdoll replays every posed part in random order",()=>{
  const rig=createRig({rigType});
  rig.object.position.y=4;
  rig.object.scale.setScalar(.9);
  rig.object.rotation.set(.23,.05,.1);
  const actor=physicsActor("fall",()=>captureBody(rig),{ragdoll:true});
  assert.equal(actor.joints.length,rigType==="R6"?5:14);
  const c=bake([floor,...actor.bodies],{joints:actor.joints});
  assert.ok(c.events.length>0);
  for(const t of [.95,.18,.7,0,.95]){
    applyRagdoll(rig,"fall",c,t);
    for(const [name,{p,q}] of Object.entries(captureBody(rig))){
      const target=samplePhysics(c,"fall."+name,t);
      near(Math.hypot(...p.map((v,i)=>v-target.p[i])),0);
      near(new T.Quaternion().fromArray(q).angleTo(new T.Quaternion().fromArray(target.q)),0);
    }
  }
  rig.dispose();
});

test("Independent bakes, JSON round trip and out-of-order renders reproduce the same prop motion",()=>{
  const run=()=>bake([floor,{...cube,p:[0,3,0],angularVelocity:[0,2,1]}]);
  const c=JSON.parse(JSON.stringify(run()));
  assert.deepEqual(c,JSON.parse(JSON.stringify(run())));
  const parent=new T.Group(),o=new T.Group();
  parent.position.set(-1,3,1);parent.rotation.y=.7;parent.scale.setScalar(2);parent.add(o);
  for(const t of [.327,1,.125,0,.327]){
    applyPhysics(c,t,{box:o});
    const frame=samplePhysics(c,"box",t);
    near(o.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(...frame.p)),0);
    near(o.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion(...frame.q)),0);
    frame.p[0]=999;
    assert.notEqual(samplePhysics(c,"box",t).p[0],999);
  }
  assert.throws(()=>bake([cube,cube]),/Duplicate/);
  assert.throws(()=>bake([cube],{hz:0}),/frequency/);
  assert.throws(()=>bake([{...cube,size:[-1,2,3]}]),/size/);
});
