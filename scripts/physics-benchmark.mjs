// Run with node scripts/physics-benchmark.mjs. Median after a warm-up.
// All comparisons keep the physical problem and the output clock fixed.
import R from "@dimforge/rapier3d-compat";
import {bakePhysics,bakeWater} from "blockrig/physics";
await R.init();

function measure(label,run){
  const result=run(),times=[];
  for(let i=0;i<5;i++){
    const start=performance.now();
    run();
    times.push(performance.now()-start);
  }
  console.log(label,JSON.stringify({...result,ms:+times.sort((a,b)=>a-b)[2].toFixed(2)}));
}
for(const method of ["rusanov","muscl"])measure(method,()=>{
  // One linear period at wave speed sqrt(g*h) = 2.
  const w=bakeWater({method,grid:[48,4],cell:1/48,gravity:4,duration:.5,
    initial:x=>({depth:1+.001*Math.cos(2*Math.PI*x)})});
  const differences=w.frames.at(-1).map((x,i)=>x-w.frames[0][i]).filter((_,i)=>i%3===0);
  return {rmse:Math.sqrt(differences.reduce((s,x)=>s+x*x,0)/differences.length),
    volumeError:Math.abs(differences.reduce((s,x)=>s+x,0))/48**2};
});
for(const quality of ["standard","high"])measure(quality,()=>{
  const bodies=[{id:"0",size:[1,1,1],anchored:true,p:[0,10,0]}],joints=[];
  for(let i=1;i<=9;i++){
    bodies.push({id:String(i),size:[.3,1,.3],mass:i===9?8:1,p:[0,10-i,0]});
    joints.push({type:"BallSocketConstraint",a:String(i-1),b:String(i),anchorA:[0,-.5,0],anchorB:[0,.5,0]});
  }
  const c=bakePhysics(R,{duration:1,quality,bodies,joints});
  return {maxStretch:Math.max(...c.tracks["9"].map(f=>1-f.p[1]))};
});
for(const model of ["constraints","neoHookean","corotational"])measure(model,()=>{
  const soft=[{id:"seat",kind:"cushion",grid:[7,3,5],size:[3,.5,2],p:[0,.25,0],mass:2,
    model,frequency:18,youngModulus:100,pin:p=>p[1]<.01}];
  const bodies=[{id:"floor",anchored:true,p:[0,-.5,0],size:[10,1,10]},
    {id:"box",mass:2,size:[.75,.75,.75],p:[0,1.6,0]}];
  const c=bakePhysics(R,{duration:1,gravity:10,soft,bodies});
  const frames=c.surfaces.seat.frames;
  const deflection=frames.map(f=>.5-Math.min(...f.filter((_,j)=>j%3===1&&frames[0][j]>.49)));
  return {maxCompression:Math.max(...deflection),restingCompression:deflection.at(-1)};
});
