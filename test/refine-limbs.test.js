import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createRig} from "blockrig";
import {poseAt, groundRig, FEET, reachHand, refineLimbs, walkCycle, motionSample, reviewMotion, V} from "blockrig/video";

const person = () => ({name:"Santa",rig:createRig()});

test("Santa lookback: roll back a grip correction that folds the elbow",()=>{
  const actor=person(), {rig}=actor;
  const target=rig.jointPosition("LeftUpperArm").add(V(-.13,.4,0));
  reachHand(rig,"Left",target,{pole:target.clone().add(V(.4,-1,.1))});
  const bones=["LeftUpperArm","LeftLowerArm","LeftHand"].map(n=>rig.bones[n]);
  const pose=bones.map(b=>b.quaternion.clone());
  const result=refineLimbs([actor]).find(r=>r.what==="LeftHand");
  assert.equal(result.status,"review");
  assert.ok(bones.every((b,i)=>b.quaternion.equals(pose[i])));
});

test("Santa POV: catch one-frame wrist snaps and foot jumps without crossing cuts",()=>{
  const actor=person(), {rig}=actor, camera=new THREE.PerspectiveCamera(50,1,.05,100);
  camera.position.z=9;
  const sample=(frame,shot,angle)=>{
    rig.resetPose();
    rig.setJoint("LeftHand",angle);
    rig.setJoint("LeftUpperLeg",angle);
    const limbs=refineLimbs([actor],{fix:false});
    return {frame,shot,motion:motionSample(camera,[actor],{limbs})};
  };
  const first=sample(0,"wave",0), second=sample(1,"wave",1.3), cut=sample(2,"run",0);
  const {limbs,warnings}=reviewMotion([cut,second,first]);
  assert.equal(limbs.checked,12);
  assert.equal(limbs.review,1);
  assert.ok(warnings.every(w=>w.frame===1));
  assert.deepEqual(warnings.map(w=>w.kind).sort(),["limb-bend","limb-jump","limb-turn"]);
  assert.equal(reviewMotion([first,{...second,frame:6}]).warnings.length,1);
});

test("Santa toes: reject an ankle correction which would bury a sole",()=>{
  const actor=person(), {rig}=actor;
  rig.setJoint("LeftFoot",1.5);
  groundRig(rig,0,FEET);
  const before=rig.bones.LeftFoot.quaternion.clone();
  const result=refineLimbs([actor]);
  assert.equal(result.find(r=>r.what==="LeftFoot").status,"review");
  assert.ok(before.equals(rig.bones.LeftFoot.quaternion));
});

test("Santa rail: a folded R15 wrist straightens without moving the GripAttachment",()=>{
  const actor=person(), {rig}=actor;
  const marker=rig.attachTo(new THREE.Group(),"LeftGripAttachment");
  const target=rig.jointPosition("LeftUpperArm").add(V(.4,.45,.7));
  reachHand(rig,"Left",target,{pole:target.clone().add(V(.5,-1,0))});
  const before=rig.bones.LeftHand.quaternion.clone();
  assert.equal(refineLimbs([actor],{fix:false}).find(l=>l.what==="LeftHand").status,"review");
  assert.ok(before.equals(rig.bones.LeftHand.quaternion));
  const row=refineLimbs([actor]).find(l=>l.what==="LeftHand");
  assert.equal(row.status,"fixed");
  assert.ok(row.before>55 && row.after<=55);
  assert.ok(marker.getWorldPosition(V(0,0,0)).distanceTo(target)<1e-5);
});

test("Santa keyboard: explicit orientation, locked hands and stance stay put on seeks",()=>{
  const actor=person(), {rig}=actor;
  poseAt(rig,[],0);
  const q=new THREE.Quaternion();
  reachHand(rig,"Right",rig.jointPosition("RightUpperArm").add(V(.2,.4,.65)),{orientation:q});
  rig.setJoint("LeftHand",2);
  const before=["RightHand","LeftHand"].map(n=>rig.bones[n].quaternion.clone());
  const result=refineLimbs([actor],{locked:(_,joint)=>joint==="LeftHand"});
  assert.ok(result.filter(r=>r.status==="protected").length===2);
  assert.ok(rig.bones.RightHand.quaternion.equals(before[0]) && rig.bones.LeftHand.quaternion.equals(before[1]));
  poseAt(rig,[],0);
  rig.setJoint("RightHand",2);
  assert.equal(refineLimbs([actor]).find(l=>l.what==="RightHand").status,"fixed");
  assert.throws(()=>refineLimbs([actor],{wrist:NaN}),RangeError);
  rig.object.visible=false;
  assert.deepEqual(refineLimbs([actor]),[]);
  assert.deepEqual(refineLimbs([{name:"R6",rig:createRig({rigType:"R6"})}]),[]);
});

test("Santa bridge: correct the folded swing foot and preserve the planted sole",()=>{
  const actor=person(), {rig}=actor, cycle=walkCycle({jog:true});
  const d=.55*cycle.stride(rig);
  poseAt(rig,[cycle.layer(rig,d)],0);
  groundRig(rig,0,FEET);
  cycle.plant(rig,d);
  const right=rig.bones.RightFoot.quaternion.clone();
  const foot=refineLimbs([actor]).find(l=>l.what==="LeftFoot");
  assert.equal(foot.status,"fixed");
  assert.ok(foot.after<=60 && rig.bones.RightFoot.quaternion.equals(right));
  assert.ok(rig.bones.LeftFoot.localToWorld(V(0,.3,.5)).y>=0);
});
