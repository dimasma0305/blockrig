// Run npm run physics after changing shot times, acting or the couch.
// Only playback geometry and motion offsets are saved. No avatar data.
import fs from "node:fs";
import R from "@dimforge/rapier3d-compat";
import {Vector3,Quaternion} from "three";
import {bakePhysics,physicsActor,fluidLoads} from "blockrig/physics";
import {rng} from "blockrig/video";
await R.init();
const {rows,fps,first,last}=JSON.parse(fs.readFileSync("out/physics-capture/poses.json","utf8"));
const vec=a=>new Vector3().fromArray(a);
const quat=a=>new Quaternion().fromArray(a);
const round=x=>Math.round(x*10000)/10000;

function seat(){
  const seated=rows.filter(x=>x.sister),parts=["LeftUpperLeg","RightUpperLeg","LowerTorso"];
  const start=seated[0].sister;
  for(const row of seated)for(const name of parts){
    if(vec(row.sister[name].p).distanceTo(vec(start[name].p))>.005||
       quat(row.sister[name].q).angleTo(quat(start[name].q))>.01)
      throw Error("The seated pose moves. Bake a surface sequence for this performance.");
  }
  // Warm up the foam under the seated pose before the cut.
  const driver=physicsActor("sister",t=>Object.fromEntries(parts.map(name=>{
    const {p,q,size}=start[name];
    const h=.32*Math.max(0,1-t/.42)**2;
    return [name,{p:[p[0],p[1]+h,p[2]],q,size}];
  })));
  const c=bakePhysics(R,{duration:1.25,hz:120,gravity:9,bodies:driver.bodies,soft:[
    {id:"seat",kind:"cushion",size:[9.6,.58,3.6],p:[-18,1.07,0],grid:[33,3,13],
      frequency:18,damping:.85,drag:5,mass:7,pin:p=>p[1]<.79}
  ]});
  const {indices,frames}=c.surfaces.seat;
  const rest=frames[0],settled=frames.at(-1);
  let depression=0,drift=0;
  for(let i=0;i<rest.length;i+=3){
    if(rest[i+1]>1.35)depression=Math.max(depression,rest[i+1]-settled[i+1]);
    drift=Math.max(drift,Math.abs(settled[i+1]-frames.at(-4)[i+1]));
    // Round the silhouette at the same seams as the upholstered box.
    const n=vec(rest.slice(i,i+3)).sub(new Vector3(-18,1.07,0));
    n.set(Math.abs(n.x)>4.79?Math.sign(n.x):0,Math.abs(n.y)>.28?Math.sign(n.y):0,
      Math.abs(n.z)>1.79?Math.sign(n.z):0);
    const bevel=n.clone().normalize().sub(n).multiplyScalar(.18);
    for(let k=0;k<3;k++)settled[i+k]+=bevel.getComponent(k);
  }
  console.log("Cushion compression / final drift",depression,drift);
  if(depression<.09||depression>.34||drift>.02)throw Error("Review seat response");
  return {indices,positions:settled.map(round)};
}

const breeze={wind:[1,0,.4],gust:2,seed:36,airDensity:.08};
function cap(shot){
  // Work in world space so translation, head turns and air all affect the bob.
  const centers=shot.map(r=>vec([1.16,.06,.08]).applyQuaternion(quat(r.q)).add(vec(r.p)));
  const rate=fps/2;
  const target=t=>{
    const i=Math.min(t*rate,centers.length-1),j=Math.floor(i);
    return centers[j].clone().lerp(centers[Math.min(j+1,centers.length-1)],i-j);
  };
  const mass=.6,gravity=25,stiffness=155;
  const c=bakePhysics(R,{duration:(centers.length-1)/rate,hz:fps*2,gravity,bodies:[
    {id:"tip",radius:.03,pose:t=>({p:target(t).add(new Vector3(0,gravity*mass/stiffness,0)).toArray()})},
    {id:"pom",radius:.12,p:target(0).toArray(),mass,
      velocity:target(1/rate).sub(target(0)).multiplyScalar(rate).toArray(),
      loads:fluidLoads({...breeze,probes:[{area:.18,drag:1.1}]})}
  ],joints:[{a:"tip",b:"pom",type:"SpringConstraint",stiffness,freeLength:0,damping:15}]});
  return {start:shot[0].frame,offsets:centers.map((p,i)=>{
    const offset=vec(c.tracks.pom[i*4].p).sub(p).applyQuaternion(quat(shot[i].q).invert());
    // The seam limits travel, with a gradual stop near the end of the fabric.
    const length=offset.length();
    if(length)offset.multiplyScalar(.24*Math.tanh(length/.24)/length);
    return offset.toArray().map(round);
  })};
}

function ice(){
  const rand=rng(175);
  const grains=[];
  for(let i=0;i<16;i++){
    const radius=.012+.023*rand();
    let p;
    do p=[(rand()-.5)*.84,radius+.004,.32*rand()];
    while(grains.some(g=>vec(g.p).distanceTo(vec(p))<g.radius+radius+.005));
    grains.push({id:"ice"+i,radius,elasticity:.42,friction:.18,p,
      velocity:[(rand()-.5)*5+2*p[0],1.9+rand()*3.2,.8+rand()*2.3]});
  }
  const clip=bakePhysics(R,{gravity:20,duration:.5,hz:120,bodies:[
    {id:"floor",anchored:true,p:[0,-.1,0],size:[10,.2,10]},...grains
  ]});
  const contacts=new Map();
  for(const {frame,id,feet} of rows)if(id==="dash"||id==="chase")for(const f of feet??[]){
    contacts.set(id+f.id+f.joint,{id,frame:frame-4,x:round(f.p[0]),z:round(f.p[2]),side:f.joint==="LeftFoot"?1:-1});
  }
  return {contacts:Array.from(contacts.values()),grains:grains.map(g=>({
    radius:round(g.radius),path:clip.tracks[g.id].filter((_,i)=>i%2===0).map(f=>f.p.map(round))
  }))};
}
if(fps!==60)throw Error("Recheck ice sampling for the new shot rate");
const caps=Object.fromEntries([...new Set(rows.map(r=>r.id))].map(id=>[id,cap(rows.filter(r=>r.id===id))]));
const data={first,last,fps,caps,ice:ice(),seat:seat()};
console.log(data.ice.contacts.length,"foot contacts",Object.keys(caps).length,"hat tracks");
fs.writeFileSync("src/direction/physics-bake.json",JSON.stringify(data)+"\n");
