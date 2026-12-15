import test from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import {bakePhysics,bakeWater,sampleWater,fluidLoads,windAt} from "blockrig/physics";

await R.init();
const tank={grid:[20,10],cell:.25,origin:[-2.5,-2,-1.25],gravity:10,density:1,duration:1};
const pool=bakeWater({...tank,initial:()=>({depth:2})});

test("A level pool remains still at equal pressure, including walls and corners",()=>{
  assert.deepEqual(pool.frames[0],pool.frames.at(-1));
  for(const p of [[0,-1,0],[-2.5,-1,1.25],[2.5,-1,-1.25]]){
    assert.deepEqual(sampleWater(pool,.3,p),{depth:2,height:0,velocity:[0,0,0],pressure:10});
  }
  assert.equal(sampleWater(pool,1,[0,1,0]).pressure,0);
  assert.equal(sampleWater(pool,0,[4,0,0]),null);
  assert.throws(()=>bakeWater({...tank,initial:()=>({depth:0})}),/depth/);
});

test("A released water column drives downstream flow and conserves volume in a closed tank",()=>{
  const water=bakeWater({...tank,initial:x=>({depth:x<0?2:1})});
  const probe=t=>sampleWater(water,t,[.25,-1.8,0]);
  const f=probe(.16);
  assert.ok(f.velocity[0]>.6 && f.depth>1.2 && f.pressure>probe(0).pressure);
  for(const frame of water.frames){
    const total=frame.filter((_,k)=>k%3===0).reduce((a,b)=>a+b);
    assert.ok(Math.abs(total-300)<1e-8);
  }
  assert.deepEqual(probe(.16),f);
});

test("Buoyancy holds a half-submerged light cube, sinks a dense one and damps entry velocity",()=>{
  function cube(mass,drag,y=0){
    const loads=fluidLoads({water:pool,probes:[{volume:1,draft:1,drag}]});
    return bakePhysics(R,{duration:.55,gravity:10,bodies:[{id:"box",mass,size:[1,1,1],p:[0,y,0],loads}]}).tracks.box.at(-1);
  }
  assert.ok(Math.abs(cube(.5,1).p[1])<.001);
  assert.ok(cube(1.5,2).p[1]<-.4);
  assert.ok(cube(.25,2,-.65).p[1]>0);
  assert.ok(Math.abs(cube(1.5,3).v[1])<Math.abs(cube(1.5,0).v[1]));
});

test("Wind lift is perpendicular to flow and a drag load off center transfers torque",()=>{
  const air={airDensity:.1,wind:[4,0,0]};
  const frame={p:[0,0,0],com:[0,0,0],v:[0,0,0],w:[0,0,0],q:[0,0,0,1]};
  const loads=fluidLoads({...air,probes:[{area:2,lift:.5,offset:[0,1,0]}]});
  assert.deepEqual(loads(0,frame)[0].force,[1.6,.8,0]);
  const c=bakePhysics(R,{duration:.1,gravity:0,bodies:[{id:"kite",size:[1,2,.2],loads,mass:1}]});
  assert.ok(c.tracks.kite.at(-1).w[2]<0);
  const gust=t=>windAt({...air,gust:1,seed:9},t,[1,2,3]);
  const late=gust(1.7);
  assert.notDeepEqual(late,gust(.1));
  assert.deepEqual(late,gust(1.7));
});
