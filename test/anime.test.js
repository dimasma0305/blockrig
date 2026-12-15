import {test} from "node:test";
import assert from "node:assert/strict";
import {Group, Bone, Quaternion, Vector3} from "three";
import {animeMorphPlugin,createAnimeActor,loadAnimeAvatar} from "blockrig/anime";

test("Rain Check legacy VRoid exposes eyebrow names only when material groups agree",async()=>{
  const primitive=name=>({targets:[{}],extras:{targetNames:[name]}});
  const meshes=[
    {primitives:[primitive("brow"),primitive("brow")],extras:{label:"Mina"}},
    {primitives:[primitive("brow"),primitive("mouth")]},
    {primitives:[primitive("old")],extras:{targetNames:["new"]}},
    {primitives:[{targets:[],extras:{targetNames:["bad"]}}]},
  ];
  await animeMorphPlugin({json:{meshes}}).beforeRoot();
  assert.deepEqual(meshes[0].extras,{label:"Mina",targetNames:["brow"]});
  assert.equal(meshes[1].extras,undefined);
  assert.deepEqual(meshes[2].extras.targetNames,["new"]);
  assert.equal(meshes[3].extras,undefined);
});

function fixture(version="1"){
  const scene=new Group(), bones={}, weights={};
  let parent=scene;
  for(const name of ["rightUpperArm","rightLowerArm","rightHand","rightIndexProximal"]){
    const b=bones[name]=new Bone();
    if(parent!==scene)b.position.x=name.endsWith("Proximal")?-.066:-.3;
    parent.add(b);parent=b;
  }
  const hair=new Bone();scene.add(hair);
  let age=0;
  const vrm={scene,meta:{metaVersion:version},
    humanoid:{getNormalizedBoneNode:name=>bones[name]??null,
      resetNormalizedPose(){for(const b of Object.values(bones))b.quaternion.identity()},
      update(){}},
    expressionManager:{resetValues(){for(const key in weights)weights[key]=0},
      setValue(name,v){weights[name]=v},update(){}},
    springBoneManager:{joints:new Set([{bone:hair}]),setInitState(){},reset(){age=0},
      update(dt){age+=dt;hair.rotation.x=age}},
  };
  return {vrm,bones,weights,hair};
}

test("VRM loading rejects ordinary glTF and turns the VRM 0 basis exactly once",async()=>{
  await assert.rejects(loadAnimeAvatar({loadAsync:async()=>({userData:{}})},"bad"),/VRMLoaderPlugin/);
  const {vrm}=fixture("0");
  const actor=await loadAnimeAvatar({loadAsync:async url=>{assert.equal(url,"girl");return {userData:{vrm}}}},"girl");
  assert.ok(Math.abs(actor.point("rightHand").x-.6)<1e-6);
  const offset=new Vector3(.1,0,0);
  actor.root.position.set(2,1,0);
  assert.ok(actor.point("rightHand",offset).distanceTo(new Vector3(2.5,1,0))<1e-6);
  assert.deepEqual(offset.toArray(),[.1,0,0]);
  actor.pose({grips:{right:1}});
  assert.ok(actor.bone("rightIndexProximal").rotation.z<0);
  assert.throws(()=>actor.point("missing"),/Missing/);
});

test("Rain Check umbrella wrist reaches its world target and fingers release on a seek",()=>{
  const {vrm,weights,bones}=fixture();
  const actor=createAnimeActor(vrm);
  actor.root.position.set(.21,1,.09);
  const target=new Vector3(.06,.76,.46),pole=new Vector3(-1,-1,0);
  const orientation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.61);
  const sample={grips:{right:1},expressions:{aa:2},reaches:{right:{target,pole,orientation}}};
  actor.pose(sample);
  const first=actor.point("rightIndexProximal");
  assert.ok(actor.point("rightHand").distanceTo(target)<1e-6);
  assert.ok(bones.rightHand.getWorldQuaternion(new Quaternion()).angleTo(orientation)<1e-6);
  assert.ok(bones.rightIndexProximal.rotation.z>1);
  assert.deepEqual(pole.toArray(),[-1,-1,0]);
  assert.equal(weights.aa,1);
  actor.pose({bones:{rightUpperArm:[0,0,.4],rightHand:orientation,missing:[0,0,0]}});
  assert.equal(weights.aa,0);
  assert.equal(Math.abs(bones.rightIndexProximal.rotation.z),0);
  actor.pose(sample);
  assert.ok(first.distanceTo(actor.point("rightIndexProximal"))<1e-7);
});

test("Rain Check can raise brows without changing the speaking mouth and release overrides on seek",()=>{
  const {vrm}=fixture();
  const meshes=[new Group(),new Group()];
  for(const mesh of meshes){
    mesh.morphTargetDictionary={brow:0,mouth:1,other:2};
    mesh.morphTargetInfluences=[.25,0,.42];
    vrm.scene.add(mesh);
  }
  vrm.expressionManager.update=()=>{for(const mesh of meshes)mesh.morphTargetInfluences[1]=.6};
  const actor=createAnimeActor(vrm);
  assert.deepEqual(actor.morphNames,["brow","mouth","other"]);
  actor.pose({morphs:{brow:2,mouth:-.4}});
  for(const mesh of meshes)assert.deepEqual(mesh.morphTargetInfluences,[1,0,.42]);
  actor.pose({morphs:{brow:.8}});
  for(const mesh of meshes)assert.deepEqual(mesh.morphTargetInfluences,[.8,.6,.42]);
  actor.pose();
  for(const mesh of meshes)assert.deepEqual(mesh.morphTargetInfluences,[.25,.6,.42]);
});

test("Rain Check ponytail replays the same spring sample after a backward seek",()=>{
  const {vrm,hair}=fixture(),actor=createAnimeActor(vrm);
  const stamps=[];
  const apply=actor.bakeSprings(4,10,t=>{stamps.push(t);actor.pose()});
  assert.deepEqual(stamps,[0,.1,.2,.3]);
  for(const [t,x] of [[.15,.25],[0,.1],[4,.4],[.15,.25]]){
    actor.pose();apply(t);
    assert.ok(Math.abs(hair.rotation.x-x)<1e-6);
  }
  assert.throws(()=>actor.bakeSprings(0,30,()=>{}),RangeError);
  delete vrm.springBoneManager;
  createAnimeActor(vrm).bakeSprings(2,30,()=>{})(.5);
});
