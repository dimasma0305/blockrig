import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRig } from "../src/index.js";
import { createVisualRefiner, faceDecalFit, poseAt, reachHand } from "../src/video/index.js";

function layer(rig, y, height, z=-.66, map=null) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,height),
    new THREE.MeshBasicMaterial({map, side: THREE.DoubleSide}));
  mesh.position.set(0,y,z);
  rig.head.add(mesh);
  return mesh;
}
function camera(x=0, z=10) {
  const c = new THREE.PerspectiveCamera(35,1,.01,100);
  c.position.set(x,5,z);
  c.lookAt(0,4.6,0);
  return c;
}

test("Head.face Decal follows measured head height, radius and neck offset without changing the rig", () => {
  const r = createRig(), head = r.parts.Head;
  const base = faceDecalFit(r);
  head.scale.setScalar(1.3);
  head.position.y = -.1;
  const large = faceDecalFit(r);
  for (const k of ["height","radius"]) assert.ok(Math.abs(large[k]-1.3*base[k])<1e-6);
  assert.ok(Math.abs(large.y-(base.y*1.3-.1))<1e-6);
  assert.equal(head.position.y,-.1);
});

test("Head.face Decal lowers high printed eyes without moving a mouth or cropping the chin", () => {
  const r=createRig(), base=faceDecalFit(r);
  const ink=(top,bottom) => {
    const data=new Uint8Array(100*4);
    for (let y=top; y<bottom; y++) data[4*y+3]=255;
    return {width:1,height:100,data};
  };
  const higher=faceDecalFit(r,ink(16,65));
  assert.ok(higher.y<base.y && higher.y>=base.y-.145);
  assert.deepEqual(faceDecalFit(r,ink(64,73)),base);
  assert.deepEqual(faceDecalFit(r,ink(0,100)),base);
  assert.deepEqual(faceDecalFit(r,ink(0,0)),base);
  assert.deepEqual(faceDecalFit(r),base);
});

test("Skater's fringe covers the eyes after Humanoid:AddAccessory, rear hair and transparent pixels stay put", () => {
  const r = createRig(), fringe = layer(r,.66,.31), back = layer(r,.66,.31,.7);
  fringe.material.side = THREE.FrontSide;
  fringe.rotation.y = Math.PI;
  const clear = layer(r,.66,.31,-.73,new THREE.DataTexture(new Uint8Array(4),1,1));
  const hat = layer(r,1.38,.12);
  const options = { hair: [fringe,back,clear], headwear: [hat] };
  const preview = createVisualRefiner(r,{...options,apply:false});
  assert.equal(fringe.position.y,.66);
  assert.ok(preview.update(camera()).blocked>0);
  const auto = createVisualRefiner(r,options);
  const [lift,rear,alpha,crown] = auto.fit.accessories;
  assert.ok(lift.before>.8 && lift.after===0 && lift.shift<=.3);
  const swapped = layer(r,.66,.31);
  auto.addHair(swapped);
  auto.addHair(swapped);
  assert.equal(swapped.position.y,fringe.position.y);
  assert.equal(auto.fit.accessories.length,5);
  assert.equal(rear.shift,0);
  assert.equal(alpha.shift,0);
  assert.ok(crown.shift<0 && crown.shift>=-.301);
  assert.equal(auto.update(camera()).blocked,0);
  assert.equal(auto.update(camera(0,-10)).samples,0);
  assert.equal(auto.update(camera(3)).samples,6);
});

test("Author locks and insufficient clearance leave a report instead of lifting hair without limit", () => {
  const r = createRig(), hair = layer(r,.62,.4);
  for (const options of [{locks:[hair]},{maxLift:.01}]) {
    const f = createVisualRefiner(r,{hair:[hair],...options});
    assert.equal(hair.position.y,.62);
    assert.ok(f.fit.issues.some(x=>x.includes("eye coverage")));
    assert.ok(f.update(camera()).issues.includes("accessory over face"));
  }
});

test("A missing face texture cannot drive a correction and a floating hat stays within its travel", () => {
  const r = createRig(), base = layer(r,.6,.4,-.68,new THREE.Texture()), cheek=layer(r,.73,.1);
  const hat=layer(r,2,.1);
  const f = createVisualRefiner(r,{headwear:[hat],faces:{shy:[base,cheek]},cheeks:[cheek]});
  f.expression("shy");
  assert.equal(cheek.position.y,.73);
  assert.ok(f.fit.issues.includes("shy: unreadable face"));
  assert.ok(f.fit.issues.some(i=>i.includes("crown clearance")));
  assert.ok(hat.position.y>=1.699);
});

test("Mika's shared blush follows visible eye pixels when seeking and never stacks on painted cheeks", () => {
  const r=createRig(), cheek=layer(r,.73,.1), low=layer(r,.56,.1);
  const data=new Uint8Array(4*32);
  // Two rows of black ink at the top of an otherwise transparent shell.
  for (let i=24;i<28;i++) data[i*4+3]=255;
  const high=layer(r,.54,.72,-.68,new THREE.DataTexture(data,1,32));
  const pink = layer(r,.53,.62,-.68,new THREE.DataTexture(new Uint8Array([235,87,100,255]),1,1));
  const opts={faces:{low:[low,cheek],high:[high,cheek],pink:[pink,cheek]},cheeks:[cheek]};
  const f=createVisualRefiner(r,opts);
  f.expression("low");
  const first=cheek.position.y;
  assert.ok(first<.56 && first>=.73-.421);
  f.expression("high");
  assert.ok(cheek.position.y>first);
  assert.deepEqual(f.expression("pink"),[cheek]);
  assert.equal(cheek.position.y,.73);
  f.expression("low");
  assert.equal(cheek.position.y,first);
  f.expression("unlisted");
  assert.equal(cheek.position.y,.73);
  const locked=createVisualRefiner(r,{...opts,locks:[cheek]});
  assert.deepEqual(locked.expression("pink"),[]);
  assert.ok(locked.fit.issues.includes("low: cheek clearance"));
});

test("Santa CTF: the thinking hand clears the cheek without alternating shoulder and elbow jumps", () => {
  const rig=createRig(), refine=createVisualRefiner(rig), c=camera();
  function sample(i) {
    poseAt(rig, [], 0);
    reachHand(rig, "Right", new THREE.Vector3(-.51,3.85+i*.005,.8), {
      pole:new THREE.Vector3(-2,2.84,.36),
    });
    const arm=refine.update(c).arms.find(a=>a.side==="Right");
    assert.equal(arm.before.hidden,0);
    assert.ok(arm.after.cost<1e-5);
    return [arm.swing,arm.bend];
  }
  const poses=Array.from({length:17},(_,i)=>sample(i));
  assert.ok(poses.at(-1).some(v=>Math.abs(v)>.01));
  for(let i=1;i<poses.length;i++)
    assert.ok(Math.hypot(...poses[i].map((v,j)=>v-poses[i-1][j]))<.012, "smooth clearance at step "+i);
  assert.deepEqual(sample(8),poses[8]);
  rig.dispose();
});

test("R15 wave enters the head and hides an eye, corrections are bounded and repeat after seeking", () => {
  const r=createRig(), f=createVisualRefiner(r), c=camera();
  function sample(wave, options) {
    r.resetPose();
    if (wave) {
      r.nudgeJoint("RightUpperArm",1.5,0,-.65);
      r.nudgeJoint("RightLowerArm",1.2,0,-.35);
    }
    const foot=r.bones.RightFoot.quaternion.clone();
    const report=f.update(c,options);
    assert.ok(foot.equals(r.bones.RightFoot.quaternion));
    return {report, pose:r.bones.RightUpperArm.quaternion.toArray()};
  }
  const first=sample(true), arm=first.report.arms.find(a=>a.side==="Right");
  assert.ok(arm.before.hidden && arm.before.penetration>0);
  assert.equal(arm.after.cost,0);
  assert.ok(arm.swing>0 && arm.swing<=.42 && Math.abs(arm.bend)<=.42);
  const locked=sample(true,{lockedArms:["Right"]});
  assert.ok(locked.report.issues.includes("Right arm over face"));
  assert.ok(locked.report.issues.includes("Right arm inside head"));
  assert.notDeepEqual(locked.pose,first.pose);
  assert.ok(sample(false).report.arms.every(a=>a.swing===0 && a.bend===0));
  assert.deepEqual(sample(true),first);
});
