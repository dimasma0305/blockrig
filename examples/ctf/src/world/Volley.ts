// Stage the four laptop lanes and two passes by the swarm on the same clock.
import * as THREE from "three";
import { forkedBolt, particleBurst, rng, shardFall, shockAt, strikeTrack, V } from "blockrig/video";
import { PX, VAULT } from "./layout";
import { beam, glyphAtlas } from "./vfx";

function surface(az: number, el: number) {
  return V(PX + Math.sin(az)*Math.cos(el)*VAULT.radius, Math.sin(el)*VAULT.radius,
    VAULT.z + Math.cos(az)*Math.cos(el)*VAULT.radius);
}
// Source lanes 0-3 are laptops. Higher lanes are drone indices plus four.
export const HITS = [
  [.15,0,-.21,.26], [.32,1,-.12,.39], [.5,3,.42,.34], [.7,2,.14,.23],
  [.9,0,-.08,.29], [1.1,1,.17,.41], [1.3,2,.21,.25], [1.6,2,.17,.37],
  [1.79,3,.32,.29], [1.99,0,-.14,.35], [2.21,2,.09,.29], [2.42,4,.38,.62],
  [2.63,3,.34,.26], [2.84,25,.21,.58], [3.05,2,.16,.36],
].map(([time,lane,az,el])=>({time,lane,p:surface(az,el),rainbow:lane===2 && time>1}));
export const volley=strikeTrack(HITS,{travel:.15,tail:.34,life:1.2});

export function shieldShock(camera: THREE.PerspectiveCamera, seconds: number) {
  const hit=volley(seconds).filter(h=>h.age>=0 && [2,7,11,14].includes(h.index)).pop();
  if(hit) return shockAt(camera,hit.event.p,hit.age,{strength:.8,life:.29});
}

const origin=V(PX,0,0);
export function vaultEffects(parent: THREE.Group) {
  const rays=Array.from({length:4},()=>beam("#ff2e88",.20));
  const sparks=HITS.map(({p,rainbow},i)=>{
    const fx=particleBurst({count:58,seed:80+i,size:.20,speed:12,up:2.5,life:.51,trail:.062,
      colors:rainbow ? ["#ff4099","#ffde58","#39ffe0","#578bff"] : ["#ff804e","#ffe299","#ff3388"],
      acceleration:V(0,-28,0)});
    fx.root.position.copy(p).sub(origin);
    return fx;
  });
  const bolts=HITS.map((h,i)=>({h,i})).filter(({i})=>i===2||i===7).map(({h,i})=>{
    const to=h.p.clone().sub(origin);
    const fx=forkedBolt(to.clone().add(V(i===2 ? -15 : -22,39,i===2 ? 2 : 11)),to,{seed:90+i,width:.155,branches:10,segments:56});
    return {fx,time:h.time};
  });
  const rand=rng(394);
  const chips=shardFall(Array.from({length:162},()=>{
    // Leave a clear channel through the middle for the flag and close laptop.
    const side=rand()>.5 ? 1 : -1, az=side*(.21+rand()*1.14), el=.045+rand()*1.21;
    return {position:surface(az,el).sub(origin), time:.08+rand()*.81,
      velocity:V(side*(1+rand()*4),rand()*6-1,rand()*4-1.6)};
  }),{ground:.025,gravity:50,radius:.58,color:"#30dace"});
  const confetti=particleBurst({count:265,speed:12,life:2.45,size:.50,colors:["#39ff88","#ffd60a","#ff2e88","#19e3c4"],
    seed:9,acceleration:V(0,-9,0),spread:.51,up:8,atlas:glyphAtlas(),delay:.4});
  confetti.root.position.set(0,4,VAULT.z+7);
  const pulses=[0,1].map(()=>new THREE.PointLight("#ff6098",0,22,2));
  parent.add(...rays,...sparks.map(s=>s.root),...bolts.map(b=>b.fx.root),chips.root,confetti.root,...pulses);
  return (seconds: number, sources: THREE.Vector3[], drones: THREE.Group[], reveal: number)=>{
    rays.forEach(r=>r.visible=false);
    sparks.forEach(s=>s.update(-1));
    pulses.forEach(l=>l.intensity=0);
    bolts.forEach(b=>b.fx.update(seconds-b.time));
    chips.update(reveal);
    confetti.update(reveal-.35);
    let count=0;
    const contacts=[];
    for(const {event,index,age,head,tail} of volley(seconds)){
      const {lane,rainbow,p}=event;
      const to=p.clone().sub(origin);
      if(head>tail){
        const from=lane<4 ? sources[lane]?.clone().sub(origin) : drones[lane-4]?.position;
        if(from){
          const ray=rays[count++];
          ray.visible=true;
          ray.userData.aim(from,to);
          ray.scale.x=ray.scale.z=rainbow ? 1.5 : 1;
          const u=ray.material.uniforms;
          u.uOn.value=head; u.uTail.value=tail;
          u.uRainbow.value=rainbow ? 1 : 0;
          u.uColor.value.set(lane<4 ? "#ff2e88" : "#ffc659");
        }
      }
      if(age<0) continue;
      contacts.push({p,age});
      sparks[index].update(age);
      if(age<.32){
        const light=pulses[index%2];
        light.position.copy(to);
        light.color.set(rainbow ? "#62dfff" : "#ff669c");
        light.intensity=340*Math.exp(-age*14);
      }
    }
    return contacts;
  };
}
