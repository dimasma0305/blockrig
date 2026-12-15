// Demonstrations only. Production shots supply their own forces and marks.
import fs from "node:fs";
import R from "@dimforge/rapier3d-compat";
import {createRig} from "blockrig";
import {bakePhysics,bakeWater,captureBody,fluidLoads,physicsActor} from "blockrig/physics";
import {FEET,groundRig,poseAt,reachHand,refineLimbs,guardBodies,smooth,V} from "blockrig/video";

await R.init();
const demos=[];
const platform={id:"base",anchored:true,p:[0,-.2,0],size:[12,.4,6]};
const pivot=(id,x,y)=>({id,anchored:true,p:[x,y,0],radius:.12});
const box=(id,p,size,options={})=>({id,p,size,...options});
const ball=(id,p,radius,options={})=>({id,p,radius,...options});
const hit=(id,time,impulse,point)=>({id,time,impulse,point});
function demo(title,caption,props,opts={},extras={}){
  const clip=bakePhysics(R,{duration:3,hz:120,gravity:12,quality:opts.joints?"high":"standard",bodies:[platform,...props],...opts});
  // The display needs only playback samples at the composition frame rate.
  for(const id in clip.tracks)clip.tracks[id]=clip.tracks[id].filter((_,i)=>i%4===0);
  for(const surface of Object.values(clip.surfaces))surface.frames=surface.frames.filter((_,i)=>i%4===0);
  clip.steps/=4;
  clip.hz/=4;
  const shapes=props.filter(p=>!p.id.includes("."));
  demos.push({title,caption,shapes,clip,...extras});
  console.log(title,clip.events.length,"contact samples",clip.seams.filter(x=>x.time!==null).length,"seams released");
}
demo("Impact & rebound","Equal masses transfer momentum. The high bounce ball keeps more speed.",[
  ball("lead",[-4.35,.55,1.1],.55,{velocity:[4.6,0,0],mass:1,friction:.02,elasticity:.95}),
  ball("target",[0,.55,1.1],.55,{mass:1,friction:.02,elasticity:.95}),
  ball("drop",[-2.55,4.5,-1.35],.57,{elasticity:.95}),ball("soft",[1.4,4.5,-1.35],.57,{elasticity:.04}),
  box("stop",[5.35,.82,1.1],[.35,1.64,2],{anchored:true,elasticity:.75})
]);
demo("Grip & balance","A low push slides one tower. The same push near the top tips the other.",[
  box("low",[-3.6,1.8,0],[1,3.6,1],{mass:1}),box("high",[.3,1.8,0],[1,3.6,1],{mass:1}),
  box("slider",[-4.4,.3,1.85],[1,.6,.76],{mass:1,friction:.02,staticFriction:.7,loads:t=>({force:[t<.4?2:t<.9?10:0,0,0]})})
],{impulses:[hit("low",.36,[1.6,0,0],[-3.6,.1,0]),hit("high",.36,[1.6,0,0],[.3,3.55,0])]});
const constraints=[
  {type:"HingeConstraint",a:"a",b:"pendulum",anchorB:[0,1.55,0],axis:[0,0,1],limits:[-34,34]},
  {type:"SpringConstraint",a:"b",b:"spring",freeLength:2.35,stiffness:24,damping:1.15},
  {type:"RopeConstraint",a:"c",b:"rope",length:3.3}
];
demo("Hinge, spring & rope","The hinge limits rotation. The spring stretches. The rope goes slack.",[
  pivot("a",-3.4,4.9),pivot("b",0,4.9),pivot("c",3.35,4.9),
  box("pendulum",[-3.4,3.35,0],[.48,3.1,.48],{mass:1,angularVelocity:[0,0,2.4]}),
  ball("spring",[0,3.7,0],.52,{mass:1}),ball("rope",[3.35,3.8,0],.47,{velocity:[2.3,0,0]})
],{joints:constraints},{links:constraints});
const panels=[],seams=[];
for(let i=0;i<7;i++){
  const x=(i-3)*1.06,id="tile"+i;
  panels.push(box(id,[x,2.45,0],[1.04,.25,2.2],{mass:.36}));
  seams.push({type:"WeldConstraint",a:"rail",b:id,anchorA:[x,-.1,1.26],area:.17,breakStress:180});
}
demo("Load & fracture","Each panel is welded to the rail. The overloaded seams release on impact.",[
  box("rail",[0,2.55,-1.26],[8,.34,.32],{anchored:true}),
  ...[-1,1].map((s,i)=>box("post"+i,[s*3.8,1.25,-1.26],[.3,2.5,.3],{anchored:true})),...panels,
  ...[-2.12,0,2.12].map((x,i)=>ball("weight"+i,[x,3.75+.73*i,.2],.46,{mass:2.6}))
],{joints:seams});
const wind={wind:[0,0,1.45],gust:.84,seed:15};
demo("Compression & cloth","A weighted ball compresses the foam. Wind pulls fabric away from its pins.",[
  ball("load",[-2.55,4.4,0],.73,{mass:2.3,elasticity:.28}),
  box("bar",[2.22,4.66,0],[3.65,.13,.13],{anchored:true})
],{soft:[
  {id:"seat",kind:"cushion",grid:[11,4,9],size:[4,.92,3.4],p:[-2.55,.46,0],mass:2,frequency:15,pin:p=>p[1]<.01},
  {id:"flag",kind:"cloth",grid:[12,14],p:[.65,4.55,0],u:[3.14,0,0],v:[0,-3.42,0],
    pin:p=>p[1]>4.54,frequency:28,air:{...wind,density:.68}}
]});
const rig=createRig({shadows:true});
const hand=physicsActor("guide",t=>{
  rig.object.position.set(-2.55,0,0);
  rig.object.rotation.set(0,Math.PI/2,0);
  poseAt(rig,[],t);
  groundRig(rig,0,FEET);
  reachHand(rig,"Left",V(-2.22+1.09*smooth((t-.3)/.48),2.86,-1.5),{followForearm:true});
  const people=[{name:"guide",rig}];
  refineLimbs(people);
  guardBodies(people);
  return captureBody(rig);
});
demo("Hand contact","The reach stays on its mark while the moving palm pushes the ball.",[
  ...hand.bodies,box("shelf",[1.55,2.39,-1.5],[5.4,.25,1.6],{anchored:true}),
  ball("ball",[-.74,3.02,-1.5],.5,{mass:.5,elasticity:.5,friction:.02})
],{},{actor:"guide"});
rig.dispose();
const falling=createRig({shadows:true});
falling.object.position.set(-2.2,1.6,0);
falling.object.rotation.z=-.36;
const doll=physicsActor("fall",()=>captureBody(falling),{ragdoll:true,limbLimits:true});
demo("Ragdoll release","Fifteen rigid parts move together at their shoulder, hip and limb pivots.",[
  ...doll.bodies,box("ledge",[-2.8,.75,0],[2.8,1.5,3],{anchored:true})
],{joints:doll.joints,impulses:[hit("fall.UpperTorso",.08,[12,0,0]),hit("fall.LowerTorso",.08,[7,0,0])]},{actor:"fall"});
falling.dispose();
const tank={duration:3,hz:30,gravity:10,density:1,grid:[33,17],cell:.32,origin:[-5.28,.03,-2.72]};
const water=bakeWater({...tank,initial:x=>({depth:1.75+1.16*Math.exp(-((x+3.8)**2))})});
const floaters=[.48,1.75].map((mass,i)=>box(i?"dense":"light",[i?2:-1.8,2.86,0],[1,1,1],{
  mass,loads:fluidLoads({water,probes:[{volume:1,draft:1,drag:2.2}]})
}));
demo("Buoyancy & flow","A wave crosses the tank. Equal volumes with different masses float or sink.",floaters,{gravity:10},{water});
const wing={wind:[7,0,0],gust:.75,seed:3,airDensity:.16};
demo("Lift & drag","The higher lift coefficient lets the gold wing climb in the same gust.",[.91,.09].map((lift,i)=>
  box(i?"low":"high",[-4,1.1,i?-1.35:1.35],[1.16,.16,1.84],{mass:1,loads:fluidLoads({...wing,probes:[{lift,area:2,drag:.35}]})}))
,{gravity:3.3},{wind:wing});
const compact=JSON.stringify(demos,(_k,v)=>typeof v==="number"?Math.round(v*1e5)/1e5:v);
fs.writeFileSync("assets/physics-lab.json",compact);
console.log(demos.length,"examples",Math.round(compact.length/1024),"KiB");
