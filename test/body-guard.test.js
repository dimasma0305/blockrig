import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createRig} from "blockrig";
import {guardBodies,groundRig,FEET,reachHand,V,solidBoxes,poseAt,walkCycle,refineLimbs,motionSample} from "blockrig/video";

import {motionReports} from "../src/cli/motion-reports.mjs";

function actor(name,x=0,rigType="R15"){
  const rig=createRig({rigType});
  rig.object.position.x=x;
  if(rigType==="R15") groundRig(rig,0,FEET);
  return {name,rig};
}
function box(p,size=[.12,.2,.3]){
  const o=new T.Mesh(new T.BoxGeometry(...size),new T.MeshBasicMaterial());
  o.name="Rail";
  o.position.copy(p);
  return o;
}

test("Santa bridge: a thin rail crossing a hand is found and cleared without moving planted feet",()=>{
  const a=actor("Santa"), hand=a.rig.jointPosition("LeftHand");
  const rail=box(hand.clone().add(V(0,-.12,.46)),[1,.15,.12]);
  const feet=a.rig.jointPosition("LeftFoot");
  const before=guardBodies([a],{solids:[rail],fix:false});
  assert.ok(before.issues.some(i=>i.part==="LeftHand" && i.object==="Rail"));
  const result=guardBodies([a],{solids:[rail]});
  assert.ok(result.fixed.length);
  assert.deepEqual(result.issues,[]);
  assert.ok(a.rig.jointPosition("LeftFoot").distanceTo(feet)<1e-6);
  assert.deepEqual(guardBodies([a],{solids:[rail]}).issues,[]);
});

test("Santa and Kai: separate two actors whose arms overlap without a torso overlap",()=>{
  const a=actor("Santa"), b=actor("Kai",3.87);
  const r=guardBodies([a,b]);
  assert.ok(r.fixed.some(hit=>hit.other==="Kai"));
  assert.deepEqual(r.issues,[]);
  assert.deepEqual(guardBodies([a,b],{fix:false}).issues,[]);
});

test("WorldRoot:GetPartBoundsInBox uses posed oriented bounds and distinct instances",()=>{
  const a=actor("Santa",0,"R6"), b=actor("Kai",12);
  b.rig.object.visible=false;
  const o=new T.InstancedMesh(new T.BoxGeometry(.2,.25,.2),new T.MeshBasicMaterial(),2);
  o.name="Rail";
  o.setMatrixAt(0,new T.Matrix4().makeTranslation(20,20,20));
  o.setMatrixAt(1,new T.Matrix4().makeTranslation(1.45,0,0));
  a.rig.object.scale.setScalar(1.4);
  const p=a.rig.bones["Left Arm"].getWorldPosition(new T.Vector3());
  o.position.copy(p).add(V(-.88,-1,0));
  const boxes=solidBoxes([o],{instances:true,minSize:0});
  const report=guardBodies([a,b],{boxes,fix:false});
  assert.equal(report.checked,6);
  assert.ok(report.issues.some(i=>i.part==="Left Arm"));
  o.visible=false;
  assert.equal(guardBodies([a],{solids:[o]}).issues.length,0);
  assert.equal(guardBodies([a],{boxes,allow:h=>h.object==="Rail"}).contacts.length,report.issues.length);
});

test("Santa's keyboard hand stays pinned and reports the frame for a blocked correction",()=>{
  const a=actor("Kai"), rig=a.rig;
  reachHand(rig,"Left",V(1.5,3,1.15));
  const grip=rig.jointPosition("LeftHand");
  const desk=box(grip,[.18,.22,.2]);
  const body=guardBodies([a],{solids:[desk]});
  assert.ok(body.issues.some(i=>i.part==="LeftHand"));
  assert.ok(rig.jointPosition("LeftHand").distanceTo(grip)<1e-8);
  const motion=motionSample(new T.PerspectiveCamera(),[a]);
  const report=motionReports([{frame:810,shot:"win",body,motion}],60);
  assert.equal(report.bodies.unresolved,body.issues.length);
  assert.ok(report.issues.some(i=>i.kind==="body-clip"&&i.frame===810));
});

for(const running of [false,true])test("Santa's "+(running?"jog":"walk")+" clears the bridge with the same stance marks across a stride",()=>{
  const a=actor("Santa"),rig=a.rig,jog=walkCycle({jog:running});
  const floor=box(V(0,-.5,0),[30,1,30]);
  let previousClips=0;
  for(let i=0;i<100;i++){
    const distance=i*jog.stride(rig)/100;
    let marks;
    for(const shinClearance of [false,true]){
      rig.object.position.set(0,0,distance);
      poseAt(rig,[jog.layer(rig,distance)],0);
      groundRig(rig,0,FEET);
      jog.plant(rig,distance,{audit:true,ankleRoll:true,shinClearance});
      refineLimbs([a]);
      const check=guardBodies([a],{solids:[floor],fix:false});
      const horizontal=rig.object.userData.contact.plants.map(({target})=>[target.x,target.z]);
      if(!shinClearance){previousClips+=check.issues.length;marks=horizontal;continue;}
      assert.deepEqual(horizontal,marks);
      assert.deepEqual(check.issues,[]);
      for(const {joint,target} of rig.object.userData.contact.plants){
        assert.ok(rig.jointPosition(joint).distanceTo(target)<1e-5);
      }
    }
  }
  assert.ok(previousClips>0);
});

test("Santa sway: the lower corner of a tilted shoe rests on the deck",()=>{
  const a=actor("Santa"),rig=a.rig;
  rig.setJoint("LeftFoot",.32,0,0);
  groundRig(rig,0,FEET);
  const floor=box(V(0,-.5,0),[20,1,20]);
  const r=guardBodies([a],{solids:[floor]});
  assert.ok(r.fixed.some(i=>i.part==="LeftFoot"));
  assert.deepEqual(guardBodies([a],{solids:[floor],fix:false,tolerance:1e-5}).issues,[]);
  assert.equal(rig.object.userData.contact.ground,0);
});

test("Severe or locked overlaps retain the authored pose and identify both actors",()=>{
  const a=actor("Kai"), b=actor("Santa",.02);
  const mark=a.rig.object.position.clone();
  const before=a.rig.bones.LeftUpperArm.quaternion.clone();
  for(const options of [{locked:()=>true},{maxMove:.00001}]){
    const r=guardBodies([a,b],options);
    assert.ok(r.issues.some(i=>i.part==="Head"&&i.otherPart==="Head"));
    assert.deepEqual(r.fixed,[]);
    assert.deepEqual(a.rig.object.position,mark);
    assert.ok(a.rig.bones.LeftUpperArm.quaternion.equals(before));
  }
  assert.throws(()=>guardBodies([a,b],{maxMove:-1}),RangeError);
});

test("A diagonal rail can cross an arm's world AABB without touching the part",()=>{
  const a=actor("Santa");
  const hand=a.rig.jointPosition("LeftHand");
  const rail=box(hand.clone().add(V(.72,-.12,.72)),[1.8,.12,.08]);
  rail.rotation.y=Math.PI/4;
  const options={solids:[rail],fix:false};
  assert.deepEqual(guardBodies([a],options).issues,[]);
  rail.position.add(V(-.38,0,-.38));
  assert.ok(guardBodies([a],options).issues.some(i=>i.part==="LeftHand"));
});

test("IKControl.EndEffector keeps an active grip pinned when the rail moves",()=>{
  const a=actor("Santa"),rig=a.rig;
  const hand=rig.jointPosition("LeftHand");
  const rail=box(hand.clone().add(V(0,-.12,.46)),[1,.15,.12]);
  const c=rig.addIKControl({chainRoot:"LeftUpperArm",endEffector:"LeftGripAttachment",target:hand.clone()});
  const result=guardBodies([a],{solids:[rail]});
  assert.ok(result.issues.some(h=>h.part==="LeftHand"));
  assert.ok(rig.jointPosition("LeftHand").distanceTo(hand)<1e-8);
  c.enabled=false;
  assert.deepEqual(guardBodies([a],{solids:[rail]}).issues,[]);
});
