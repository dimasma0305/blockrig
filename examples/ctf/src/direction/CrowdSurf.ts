import {devicePosition,phoneCut} from "../world/Fans";
import * as THREE from "three";
import {groundRig, FEET, reachHand, V, smooth, orbitPath, impactShake, type Layer, type HandCheck} from "blockrig/video";
import type {Cast, Person} from "../cast/characters";
import {idle, steps} from "../cast/clips";
import {encore as E} from "./cues.js";

const ease=(t:number,start:number,end:number)=>smooth((t-start)/(end-start));
const pulse=(t:number,at:number,span:number)=>Math.exp(-(((t-at)/span)**2));
const arms=["Left","Right"] as const;
type Play=(p:Person,layers:Layer[],time:number,face:string)=>void;
type Place=(p:Person,x:number,z:number,yaw:number)=>void;
export const angles=[E.start,E.wide,10.69,E.overhead];

// The crowd folds in from the old street lanes. Leave a clear channel down
// the middle until the winner is above their shoulders.
export function surf(cast:Cast,t:number,z0:number,place:Place,play:Play,checks:HandCheck[]){
  const {hero,crowd}=cast, {rig}=hero;
  const ear=ease(t,E.start,E.ear)* (1-ease(t,E.ear+.33,E.open));
  const open=ease(t,E.ear+.36,E.open)*(1-ease(t,10.45,10.96));
  const load=ease(t,10.45,10.94)*(1-ease(t,10.94,E.leap));
  const jump=ease(t,10.96,11.43), settle=ease(t,E.overhead,E.catch+.23);
  const salute=ease(t,13.62,E.fist)*(1-.15*ease(t,14.46,15.15));
  const press=pulse(t,E.catch+.135,.14);
  const swell=ease(t,E.catch+.15,E.lift);
  const wave=.135*Math.sin((t-E.lift)*10.6)*swell*Math.exp(-.52*Math.max(0,t-E.lift));
  // Slow down around the apex, keeping height parabolic in travel distance.
  const raw=Math.min(1,Math.max(0,(t-E.leap)/(E.catch-E.leap)));
  const u=raw+.089*Math.sin(2*Math.PI*raw);
  const arc=4*u*(1-u);
  const carry=ease(t,E.catch,15.4);
  const catchZ=z0-5.9;
  const z=z0-5.9*u-.72*carry;
  // Shared support height in studs. Press down on contact, then rebound.
  const deck=5.21-.33*press+.13*swell+.59*wave;
  const floating=t>=E.leap;
  place(hero,0,z,0);
  play(hero,[{clip:idle}],t, t<10.8?"raisedbrow":t<12.95?"beaming":"shades");
  rig.setJoint("UpperTorso",-.08*ear+.13*open-.51*load+.06*jump,
    -.16-.32*ear+.38*open+.2*jump,.07*ear-.06*open+.055*salute);
  rig.setJoint("Neck",-.03+.14*ear+.2*open+.23*load-.26*jump-.12*settle+.14*salute,
    .24+.25*ear-.62*open-.31*jump+.23*salute,.14*ear-.09*open);
  for(const side of arms){
    const sign=side==="Right"?1:-1;
    const high=sign===1?salute:0;
    const bend=.06+.83*load+.32*arc*(sign>0?1:.45);
    rig.setJoint(side+"UpperLeg",bend+.21*arc+.09*jump,0,sign*(.11+.13*arc));
    rig.setJoint(side+"LowerLeg",-2*bend-.09*jump);
    rig.setJoint(side+"Foot",bend-.27*jump);
    rig.setJoint(side+"UpperArm",.05-.65*load+.22*jump+1.33*high,
      -.08*sign,sign*(.12+1.73*open+.17*load+1.45*jump-.17*settle-1.17*high));
    rig.setJoint(side+"LowerArm",.21+.19*open+.19*high,.06*sign,-.12*sign);
  }
  if(ear>0){
    // Challenge the spectators with a cupped hand beside the headset.
    rig.setJoint("RightUpperArm",.04+.39*ear,0,.12+1.55*ear);
    rig.setJoint("RightLowerArm",.2+.25*ear,0,1.82*ear);
    rig.setJoint("RightHand",-.23*ear,.19*ear,.245*ear);
  }
  groundRig(rig,.025,FEET);
  if(floating){
    // Rotate about the pelvis, never the feet. The last part of flight
    // settles onto the same moving plane that drives the supporting hands.
    const hip=rig.jointPosition("LowerTorso");
    const angle=1.39*ease(u,0,.92)+.07*press-.05*swell;
    rig.object.rotation.set(-angle,0,.122*arc-.035*salute);
    rig.object.updateMatrixWorld(true);
    const y=hip.y+(deck-hip.y)*u+3.54*arc;
    rig.object.position.add(V(0,y,z).sub(rig.jointPosition("LowerTorso")));
    rig.object.updateMatrixWorld(true);
    delete rig.object.userData.contact;
  }

  // Two pairs catch him. The side rows and the returning pros cheer around
  // them. Each fan reacts a little later as the wave runs down the street.
  const fans=[...crowd,...cast.pros,cast.baker,...cast.kids];
  fans.forEach((person,i)=>{
    const r=person.rig,side=i%2?1:-1;
    const row=Math.floor(i/2), supporting=i<4;
    const delay=.045*((i*7)%9);
    const converge=ease(t,8.18+delay,10.96+delay);
    const up=ease(t,8.42+delay,9.48+delay);
    const bounce=Math.sin((t-delay)*11.5+i*.31);
    const centre=catchZ-.72*carry;
    const slot=supporting ? (row===0?-1.12:1.23) :
      row<6 ? (row-3.5)*2.79 : row<8 ? (row===6?-4.45:3.72) : (row===8?-1.42:1.48);
    const x=side*(supporting?1.65+(1-converge)*1.61:
      row<6?4.42+(1-converge)*1.29:row<8?(row===6?1.58:2.04):8.67-1.46*converge);
    const fz=centre+slot;
    const yaw=supporting?-side*Math.PI/2:Math.atan2(-x,z-fz);
    const filming=i===10 && phoneCut(t);
    if(filming)place(person,-1.98,z0+4.33,Math.PI-.12);
    else place(person,x,fz,yaw);
    const walk=(supporting?1.61:row<6?1.29:row<8?0:1.46)*converge+.72*carry;
    play(person,[{clip:idle},steps.layer(r,walk)],t,t<E.ear+delay?["shocked","stunned","gasp"][i%3]:["beaming","laugh","toothy","rosy"][i%4]);
    const crouch=supporting ? .28*press : .09*up*(1+bounce);
    r.setJoint("UpperTorso",-.08*up+.08*jump,.09*bounce,.075*bounce*up);
    r.setJoint("Neck",.09+.21*jump+.13*arc,.11*Math.sin(t*3+i),.09*bounce);
    for(const hand of arms){
      const sign=hand==="Right"?1:-1;
      r.nudgeJoint(hand+"UpperLeg",crouch);
      r.nudgeJoint(hand+"LowerLeg",-2*crouch);
      r.nudgeJoint(hand+"Foot",crouch);
      const cheer=up*(.5+.5*Math.sin(t*6.1+i+sign*.8));
      const waveArm=(i%4===1 && sign===-1) || (i%4===0 && sign===1);
      const raise=up*(waveArm ? .34+.49*cheer : 1);
      r.setJoint(hand+"UpperArm",.25+raise*(1.68+.82*cheer),.04*sign,sign*(.13+.39*up));
      r.setJoint(hand+"LowerArm",.21+.39*cheer,0,sign*.09);
    }
    if(!supporting && i<12){
      r.setJoint("RightUpperArm",2.46+.14*bounce,0,.18);
      r.setJoint("RightLowerArm",.41);
    }
    groundRig(r,Math.abs(x)>6 ? .245 : .025,FEET);
    if(supporting && t>11.25){
      const reach=ease(t,11.25,12.45);
      for(const hand of arms){
        const shoulder=r.jointPosition(hand+"UpperArm");
        const contact=V(0,-.18,0);
        const target=V(side*.81,deck-.48-.065*(shoulder.z-centre),shoulder.z);
        // Blend the final two-link solution in over the cheer.
        const bones=["UpperArm","LowerArm","Hand"].map(s=>r.bones[hand+s]);
        const original=bones.map(b=>b.quaternion.clone());
        reachHand(r,hand,target,{contact,pole:V(side*2,3,shoulder.z),
          orientation:new THREE.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI)});
        if(reach<1)bones.forEach((b,j)=>b.quaternion.slerp(original[j],1-reach));
        if(t>=E.catch)checks.push({who:person.name,side:hand,target,contact});
      }
    }
    r.object.updateMatrixWorld(true);
  });
  return rig.jointPosition("LowerTorso");
}

const close=[
  {t:E.start,angle:-.52,radius:5.55,height:3.16,aim:4.05,fov:47,roll:-.075},
  {t:E.ear,angle:-.36,radius:5.98,height:3.36,aim:3.92,fov:46,roll:-.032},
  {t:E.open,angle:.14,radius:11.9,height:1.38,aim:3.28,fov:56,roll:.036},
  {t:E.wide,angle:.38,radius:11.22,height:1.48,aim:3.19,fov:56,roll:.067},
];
const leap=[
  {t:E.wide,angle:1.11,radius:14.8,height:4.72,aim:3.12,fov:51,roll:.084},
  {t:10.94,angle:.81,radius:12.21,height:2.65,aim:2.68,fov:52,roll:.034},
  {t:11.77,angle:.38,radius:13.92,height:4.68,aim:5.8,fov:52,roll:-.113},
  {t:E.overhead,angle:.21,radius:14.25,height:6.74,aim:6.19,fov:54,roll:-.057},
];
const lift=[
  {t:E.overhead,angle:-.81,radius:7.52,height:13.78,aim:6.62,fov:59,roll:-.23},
  {t:E.catch,angle:-.27,radius:4.68,height:15.97,aim:5.58,fov:62,roll:-.075},
  {t:E.lift,angle:-.08,radius:2.1,height:18.2,aim:5.5,fov:63,roll:.012},
  {t:E.fist,angle:.29,radius:3.2,height:14.41,aim:5.77,fov:55,roll:.097},
  {t:15.2,angle:.44,radius:4.24,height:12.33,aim:5.89,fov:49,roll:.105},
];
export function surfCamera(cast:Cast,t:number){
  const hip=cast.hero.rig.jointPosition("LowerTorso");
  if(phoneCut(t)){
    const target=devicePosition(cast.crowd[10]);
    return {pos:target.clone().add(V(.28,.62,2.57-.48*(t-E.wide))),target,fov:48,roll:-.06,shake:0};
  }
  const view=orbitPath(V(0,0,hip.z-1.16*ease(t,12.86,15.14)),t<E.wide?close:t<E.overhead?leap:lift,t);
  const hit=t<E.catch?E.leap:E.catch;
  view.shake=impactShake(t,hit,{amount:.063,decay:.25});
  return view;
}
