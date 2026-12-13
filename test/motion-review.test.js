import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createRig} from "blockrig";
import {walkCycle,poseAt,groundRig,FEET,motionSample,reviewMotion,reachHand,V} from "blockrig/video";

function scene(){
  const camera=new THREE.PerspectiveCamera(45,9/16,.05,300);
  camera.position.set(0,4,11);
  camera.lookAt(0,3,0);
  const rig=createRig(), people=[{name:"actor",rig}];
  new THREE.Group().add(rig.object);
  const walk=walkCycle();
  function plant(d){
    rig.object.position.set(0,0,d);
    poseAt(rig,[walk.layer(rig,d)],0);
    groundRig(rig,0,FEET);
    walk.plant(rig,d,{audit:true});
  }
  const take=(frame,options={})=>({frame,shot:"street",motion:motionSample(camera,people,options)});
  return {rig,camera,take,plant};
}

test("Street Walk: measure real contact, catch gradual sliding and a floating ankle in out-of-order samples",()=>{
  const {rig,take,plant}=scene();
  const valid=[],invalid=[];
  for(const i of [3,1,0,2]){
    plant(.2+.1*i);
    valid.push(take(i));
    rig.object.position.x+=i*.026;
    if(i===2) rig.object.position.y+=.13;
    invalid.push(take(i));
  }
  assert.deepEqual(reviewMotion(valid).issues,[]);
  const {issues}=reviewMotion(invalid);
  assert.ok(issues.some(e=>e.kind==="foot-slide"));
  assert.ok(issues.some(e=>e.kind==="foot-float"));
  assert.deepEqual(reviewMotion(invalid.slice().reverse()).issues,issues);
  assert.deepEqual(valid.map(r=>r.frame),[3,1,0,2]);
});

test("CTF keys: flag a missed grip and an extreme joint without carrying a stale stance into a new pose",()=>{
  const {rig,take,plant}=scene();
  plant(.2);
  poseAt(rig,[],0);
  groundRig(rig,0,FEET);
  rig.setJoint("LeftLowerArm",Math.PI);
  const checks={hands:[{who:"actor",side:"Right",target:V(5,12,3)}]};
  const sample=take(0,checks);
  assert.equal(sample.motion.feet.length,0);
  const issues=reviewMotion([sample]).issues;
  assert.ok(issues.some(e=>e.kind==="joint-extreme" && e.what==="LeftLowerArm"));
  assert.ok(issues.some(e=>e.kind==="hand-miss" && e.who==="actor"));
});

test("CTF camera: distinguish a steady pan, a repeated composition, a reverse cut and alternating shake",()=>{
  const {camera,take}=scene();
  const track=(angles,cut=false)=>angles.map((a,i)=>{
    camera.rotation.set(0,a,0);
    return take(i,{angle:cut && i>=3 ? "reverse":"wide"});
  });
  const check=rows=>reviewMotion(rows,{fps:60});
  const swing=track([0,.045,0,.045,0,.045]);
  assert.ok(check(swing).issues.some(e=>e.kind==="camera-shake"));
  assert.deepEqual(check(track([0,.045,.09,.135,.18,.225])).issues,[]);
  assert.deepEqual(check(track([0,0,0,1,1,1],true)).issues,[]);
  const repeated=track(Array(18).fill(.3)).map((r,i)=>({...r,shot:"s"+Math.floor(i/6)}));
  assert.ok(check(repeated).warnings.some(e=>e.kind==="repeated-framing"));
  assert.equal(check(repeated.slice(0,12)).warnings.length,0);
});

test("CTF keyboard: contact uses the final rendered hand transform",()=>{
  const {rig,take,plant}=scene();
  plant(.25);
  const target=V(.75,2,1), contact=V(0,-.15,-.49);
  const orientation=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.46);
  assert.ok(reachHand(rig,"Left",target,{orientation,contact})<1e-5);
  const check=()=>reviewMotion([take(0,{hands:[{who:"actor",side:"Left",target,contact}]})]);
  assert.ok(!check().issues.some(e=>e.kind==="hand-miss"));
  rig.nudgeJoint("LeftHand",.55);
  assert.ok(check().issues.some(e=>e.kind==="hand-miss"));
});

test("CTF rain follows the lens: a fixed-time camera move catches both offsets and parenting",async()=>{
  const {createPrecipitation,auditWeather}=await import("blockrig/video");
  const {camera}=scene(),field=createPrecipitation({area:10,drops:80,flakes:12,splashes:15});
  const weather={rain:1,snow:.6};
  const draw=cam=>field.update(weather,1.27,cam);
  draw(camera);
  const positions=()=>Array.from(field.root.getObjectByName("Rain").geometry.attributes.position.array);
  const before=positions();
  const check=auditWeather(field.root,camera,draw,{area:10});
  assert.ok(check.particles>0);
  assert.deepEqual(check.issues,[]);
  assert.deepEqual(positions(),before);
  const move=cam=>field.update(weather,1.27,cam,cam.position);
  assert.equal(auditWeather(field.root,camera,move,{area:10}).issues[0].kind,"weather-tracking");
  camera.add(field.root);
  assert.equal(auditWeather(field.root,camera,draw,{area:10}).issues[0].kind,"weather-tracking");
  field.dispose();
});

test("Template shower: a local cloud stays over its subject, without world tiling",async()=>{
  const {createPrecipitation,auditWeather}=await import("blockrig/video");
  const {camera}=scene(),field=createPrecipitation({area:3.2,drops:40});
  const draw=c=>field.update({rain:.9},2.1,c,V(13,2,4));
  const review=auditWeather(field.root,camera,draw,{local:true});
  assert.ok(review.local && review.particles>0);
  assert.deepEqual(review.issues,[]);
  field.dispose();
});

test("Stance checks catch a buried or misplaced foot even on the first frame",()=>{
  const {rig,take,plant}=scene();
  plant(.2);
  rig.object.position.add(V(.11,-.15,0));
  const kinds=reviewMotion([take(0)]).issues.map(e=>e.kind);
  assert.ok(kinds.includes("foot-clip") && kinds.includes("foot-miss"));
  assert.throws(()=>take(0,{jointLimits:{LeftFoot:NaN}}),RangeError);
  assert.throws(()=>take(0,{hands:[{tolerance:NaN}]}),RangeError);
});

test("A failed rain replay restores the view before returning to staging",async()=>{
  const {auditWeather}=await import("blockrig/video");
  const {camera}=scene(),before=camera.position.clone();
  let restored=false;
  assert.throws(()=>auditWeather(new THREE.Group(),camera,view=>{
    restored=view.position.equals(before);
    if(!restored) throw new Error("rain");
  }),/rain/);
  assert.ok(restored && camera.position.equals(before));
});

test("Staging reports sort out-of-order weather frames and reject partial motion logs",async()=>{
  const {motionReports}=await import("../src/cli/motion-reports.mjs");
  const {take}=scene();
  const row=i=>({...take(i),weather:[{local:true,particles:15,drift:1,
    issues:[{kind:"weather-tracking",who:"rain",what:"camera"}]}]});
  assert.equal(motionReports([{frame:1}],60),null);
  assert.throws(()=>motionReports([row(0),{frame:1}],60),/Missing motion/);
  const result=motionReports([row(5),row(1)],60);
  assert.deepEqual(result.issues.map(e=>e.frame),[1,5]);
  assert.deepEqual(result.weather,{fields:2,local:2,particles:30,maxDrift:1});
});
