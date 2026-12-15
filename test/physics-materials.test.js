import test from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import {BufferGeometry} from "three";
import {bakePhysics,applySurface} from "blockrig/physics";

await R.init();
const run=scene=>bakePhysics(R,{duration:1,gravity:10,...scene});
const ceiling={id:"beam",anchored:true,size:[5,1,1]};
const panel={id:"panel",size:[1,1,1],p:[0,-1,0]};
const weld={a:"beam",b:"panel",type:"WeldConstraint",anchorA:[0,-1,0],area:1,breakStress:30};

test("Brittle WeldConstraint supports weight, breaks on overload and releases the piece",()=>{
  const common={bodies:[ceiling,panel],joints:[weld]};
  const stable=run(common);
  assert.equal(stable.seams[0].time,null);
  assert.ok(Math.abs(stable.seams[0].peak-10)<.01);
  const c=run({...common,impulses:[{id:"panel",time:.25,impulse:[0,-2,0]}]});
  assert.equal(c.seams[0].time,31/120);
  assert.ok(Math.abs(c.seams[0].peak-250)<.01);
  assert.ok(c.tracks.panel.at(-1).p[1]<-3);
  assert.deepEqual(c.tracks.beam.at(-1).p,[0,0,0]);
});

test("Section load includes the weight of connected descendants and scales with seam area",()=>{
  const bodies=[ceiling,panel,{...panel,id:"extra",p:[0,-2,0]}];
  const child={...weld,a:"panel",b:"extra"};
  const c=run({bodies,joints:[{...weld,area:.5},child]});
  assert.ok(c.seams[0].peak>35);
  assert.equal(c.seams[1].time,null);
  assert.ok(c.tracks.extra.at(-1).p[1]<-5);
  assert.throws(()=>run({bodies,joints:[weld,child,child]}),/Ambiguous/);
});

test("A falling block breaks a loaded panel through collision response alone",()=>{
  const bodies=[{...ceiling,p:[-2,1,0],size:[1,1,1]}, {...panel,p:[0,1,0],size:[3,.2,2]},
    {id:"weight",size:[1,1,1],mass:2,p:[0,3,0]}];
  const c=run({bodies,joints:[{...weld,anchorA:[2,0,0],breakStress:60}]});
  assert.ok(c.seams[0].time>.45 && c.seams[0].time<.65);
  assert.ok(c.tracks.panel.at(-1).p[1]<.5);
});

test("Cushion compresses locally, supports the weight and recovers after impact",()=>{
  const c=run({soft:[{id:"seat",kind:"cushion",grid:[7,3,5],size:[3,.5,2],p:[0,.25,0],mass:2,frequency:18,pin:p=>p[1]<.01}],
    bodies:[{id:"base",anchored:true,size:[10,1,10],p:[0,-.5,0]},
      {id:"load",mass:2,size:[.75,.75,.75],p:[0,1.6,0]}]});
  const {frames}=c.surfaces.seat;
  const top=i=>frames[i].filter((_,k)=>k%3===1&&frames[0][k]>.49);
  assert.ok(Math.min(...top(48))<.46 && Math.max(...top(48))>.49);
  assert.ok(Math.min(...top(66))>.48);
  assert.ok(c.tracks.load.at(-1).p[1]>.8);
  const geo=new BufferGeometry();
  const render=t=>Array.from(applySurface(c,"seat",t,geo).attributes.position.array);
  const first=render(.401);
  assert.notDeepEqual(first,render(.15));
  assert.deepEqual(render(.401),first);
  assert.ok(geo.boundingSphere.radius>0&&geo.attributes.normal.count===first.length/3);
});

test("Pinned cloth follows moving anchors and bends under a distributed wind load",()=>{
  const cloth={id:"cloth",kind:"cloth",grid:[6,7],p:[0,3,0],u:[1,0,0],v:[0,-2,0],
    pin:p=>p[1]>2.99,target:(t,p)=>[p[0]+t,p[1],p[2]],force:()=>[0,0,.1]};
  const {frames,indices}=run({duration:.5,soft:[cloth]}).surfaces.cloth;
  assert.equal(indices.length,5*6*6);
  assert.ok(Math.abs(frames[60][0]-.5)<.01);
  assert.equal(frames[60][2],0);
  assert.ok(frames[60].at(-1)>.15);
  assert.throws(()=>run({soft:[{...cloth,grid:[1,3]}]}),/grid/);
});
