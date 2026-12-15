import test from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import {createRig} from "blockrig";
import {bakePhysics,physicsActor,captureBody,bakeWater,windAt,fluidLoads} from "blockrig/physics";
await R.init();

test("MUSCL reduces standing wave error at fixed resolution and retains water volume",()=>{
  function error(method){
    const {frames}=bakeWater({method,duration:.5,gravity:4,grid:[48,4],cell:1/48,
      initial:x=>({depth:1+.001*Math.cos(2*Math.PI*x)})});
    const diff=frames.at(-1).map((h,i)=>h-frames[0][i]).filter((_,i)=>i%3===0);
    assert.ok(Math.abs(diff.reduce((s,x)=>s+x,0))<1e-10);
    return Math.hypot(...diff);
  }
  assert.ok(error()<error("rusanov")/5);
});

test("Suspended chain of BallSocketConstraint links resists stretching under a heavy load",()=>{
  const bodies=[{id:"0",size:[1,1,1],anchored:true,p:[0,10,0]}],joints=[];
  for(let i=1;i<=9;i++){
    bodies.push({id:String(i),size:[.3,1,.3],mass:i===9?8:1,p:[0,10-i,0]});
    joints.push({type:"BallSocketConstraint",a:String(i-1),b:String(i),anchorA:[0,-.5,0],anchorB:[0,.5,0]});
  }
  function stretch(quality){
    const c=bakePhysics(R,{duration:.5,quality,bodies,joints});
    return Math.max(...c.tracks["9"].map(f=>1-f.p[1]));
  }
  assert.ok(stretch()<.025);
  assert.ok(stretch("high")<stretch("standard")/3);
});

test("A bent R15 ragdoll can start with four hinge limits without snapping straight",()=>{
  const rig=createRig();
  rig.setJoint("RightLowerArm",.63,.06,0);
  rig.setJoint("LeftLowerLeg",-.46,0,0);
  const a=physicsActor("doll",()=>captureBody(rig),{ragdoll:true,limbLimits:true});
  const hinges=a.joints.filter(j=>j.type==="HingeConstraint");
  assert.equal(hinges.length,4);
  assert.ok(hinges.every(j=>j.limits[0]<=0&&j.limits[1]>=0));
  const c=bakePhysics(R,{...a,gravity:0,duration:.05});
  const track=c.tracks["doll.RightLowerArm"];
  assert.ok(Math.hypot(...track.at(-1).p.map((x,i)=>x-track[0].p[i]))<.05);
  rig.dispose();
});

test("A weld resists a centered force but the same load at a lever arm breaks the seam",()=>{
  function peak(x,origin){
    const bodies=[{id:"rail",p:[origin,1,0],size:[1,1,1],anchored:true},
      {id:"shelf",p:[origin,0,0],size:[3,.1,1],mass:1,loads:()=>({force:[0,-10,0],point:[origin+x,0,0]})}];
    const joints=[{a:"rail",b:"shelf",type:"WeldConstraint",anchorA:[0,-1,0],area:1,sectionModulus:.5,breakStress:25}];
    return bakePhysics(R,{bodies,joints,gravity:0,duration:.1}).seams[0];
  }
  assert.equal(peak(0,8).time,null);
  assert.ok(Math.abs(peak(1,0).peak-30)<.03);
  assert.ok(Math.abs(peak(1,8).peak-30)<.03);
  assert.equal(peak(1,8).time,1/120);
});

test("Neo-Hookean and corotational FEM stay finite under compression and support the prop",()=>{
  for(const model of ["neoHookean","corotational"]){
    const soft=[{id:"pad",kind:"cushion",grid:[5,3,5],p:[0,.25,0],size:[2,.5,2],
      mass:2,model,youngModulus:200,pin:p=>p[1]<.01}];
    const {tracks,surfaces}=bakePhysics(R,{duration:.28,gravity:10,soft,
      bodies:[{id:"box",mass:2,p:[0,1,0],size:[.75,.75,.75]}]});
    const {frames}=surfaces.pad;
    assert.ok(frames.some(f=>f.some((n,i)=>i%3===1&&frames[0][i]>.49&&n<.499)));
    assert.ok(tracks.box.at(-1).p[1]>.8);
  }
});

test("Wind has zero numerical divergence and cloth pressure follows projected area",()=>{
  const h=1e-5,field={gust:3,wind:[2,0,-.5],seed:9};
  let div=0;
  for(let i=0;i<3;i++){
    const sample=d=>windAt(field,.32,[1,2,3].map((x,k)=>k===i?x+d:x))[i];
    div+=(sample(h)-sample(-h))/(2*h);
  }
  assert.ok(Math.abs(div)<1e-7);
  function deflect(wind){
    const cloth={kind:"cloth",id:"flag",p:[0,2,0],grid:[5,5],u:[1,0,0],v:[0,-1,0],
      pin:p=>p[1]>1.99,air:{density:.7,wind}};
    return bakePhysics(R,{duration:.15,gravity:0,soft:[cloth]}).surfaces.flag.frames.at(-1).at(-1);
  }
  assert.ok(deflect([0,0,4])>.02);
  assert.ok(deflect([0,0,-4])<-.02);
  assert.ok(Math.abs(deflect([4,0,0]))<1e-5);
});

test("Spherical displacement uses cap volume, and centered quadratic drag cannot reverse the flow",()=>{
  const water=bakeWater({grid:[1,1],duration:0,gravity:10,initial:()=>({depth:2})});
  const frame={p:[.5,2.5,.5],com:[.5,2.5,.5],q:[0,0,0,1],v:[0,0,0],w:[0,0,0]};
  const buoyancy=fluidLoads({water,probes:[{sphereRadius:1}]})(0,frame)[0].force[1];
  assert.ok(Math.abs(buoyancy-10*Math.PI*.25*(1-.5/3))<1e-8);
  const loads=fluidLoads({airDensity:2,probes:[{area:1}]});
  const c=bakePhysics(R,{duration:.1,hz:10,gravity:0,bodies:[{id:"ball",mass:1,radius:.2,velocity:[100,0,0],loads}]});
  assert.ok(Math.abs(c.tracks.ball.at(-1).v[0]-100/11)<1e-4);
});
