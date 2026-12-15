import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createRig} from "blockrig";
import {V,groundRig,ON_SEAT,fitSeat,createProbe,loadRapier} from "blockrig/video";

function sit(){
  const rig=createRig();
  new THREE.Group().add(rig.object);
  rig.object.position.z=-.39;
  rig.object.rotation.y=-.08;
  for(const side of ["Left","Right"]){
    rig.setJoint(side+"UpperLeg",1.5,0,side==="Left"?-.05:.05);
    rig.setJoint(side+"LowerLeg",-1.5);
  }
  groundRig(rig,1.36,ON_SEAT);
  return rig;
}

test("Santa couch: Seat support allows the hips but catches both shins through a mesh cushion",async()=>{
  const R=await loadRapier(()=>import("@dimforge/rapier3d-compat"));
  const cushion=new THREE.Mesh(new THREE.BoxGeometry(9.6,.58,3.6),new THREE.MeshBasicMaterial());
  cushion.position.y=1.07;
  const probe=createProbe(R,cushion), rig=sit();
  const camera=new THREE.PerspectiveCamera(50,1,.1,100);
  camera.position.set(0,3,8);
  const check=()=>probe.check(camera,[{name:"Santa",rig}],{seatLegs:true}).filter(i=>i.kind==="seat-clip");
  assert.deepEqual(check().map(i=>i.what),["LeftLowerLeg","RightLowerLeg"]);
  const opt={edge:V(0,1.36,1.8),normal:V(0,0,1)};
  const initial=fitSeat(rig,{...opt,fix:false});
  assert.ok(initial.gap < -1.8 && initial.moved===0);
  const fit=fitSeat(rig,opt);
  assert.ok(fit.gap>=.03999 && fit.moved>1.8);
  assert.ok(rig.object.userData.contact.z<1.8);
  assert.deepEqual(check(),[]);
  assert.ok(fitSeat(rig,opt).moved<1e-6);
  probe.free();
  rig.dispose();
});

test("Santa couch: fitSeat handles a rotated, scaled R15 pose and keeps the hip behind the edge",()=>{
  const rig=sit();
  rig.object.rotation.y=Math.PI/2;
  rig.object.scale.setScalar(.8);
  groundRig(rig,1.36,ON_SEAT);
  const opt={edge:V(1,1.36,0),normal:V(1,0,0)};
  assert.ok(fitSeat(rig,opt).gap>.0399);
  assert.ok(rig.jointPosition("LowerTorso").x<1);
  rig.resetPose();
  groundRig(rig,1.36,ON_SEAT);
  assert.ok(fitSeat(rig,opt).gap<0);
  assert.ok(rig.jointPosition("LowerTorso").x<1);
  rig.dispose();
});
