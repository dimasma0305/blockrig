import * as G from "three";
import {cameraPath,FEET,groundRig,reachHand,smooth,talkBeats,eyePosition,lerp as mix,V,type Cam,type Shot} from "blockrig/video";
import {act,place} from "./performance";
import {T} from "../story";
import type {Cast} from "../cast/characters";
import {top,bedX,tableX,type Bedroom} from "../world/Bedroom";
import * as C from "../cast/clips";

const cam=(pos:G.Vector3,target:G.Vector3,fov:number,roll=0):Cam=>({pos,target,fov,roll,shake:0});

export function directWake(room:Bedroom,cast:Cast,shot:Shot,t:number,p:number):Cam{
  const {hero:k}=cast,rig=k.rig;
  const alone=shot.id==="alone",phone=shot.id==="solo";
  for(const actor of cast.all)actor.rig.object.visible=false;
  const vibration=phone?Math.max(0,1-t*3)*Math.sin(t*95):0;
  room.phone.rotation.y=-.09+.027*vibration;
  room.cover.position.y=top+.51;
  if(phone){
    const x=tableX,z=-1.97;
    // Let the alarm settle, then ease toward the empty team slot.
    return cameraPath([
      {t:0,pos:V(x+.13,5.65,z+1.02),target:V(x,1.98,z),fov:46,roll:.045},
      {t:.45,pos:V(x+.06,5.08,z+.86),target:V(x,1.98,z+.05),fov:46,roll:.012},
      {t:1,pos:V(x+.04,4.94,z+.79),target:V(x,1.98,z+.13),fov:43,roll:0}
    ],p);
  }
  const clock=shot.start+t-T.byId("wake").start;
  const rise=smooth((clock-.47)/.56),jolt=Math.sin(Math.PI*rise);
  const search=smooth((clock-1.09)/.54),realize=alone?smooth((p-.21)/.57):0;
  const breath=.018*Math.sin(clock*4);
  const face=clock<.34?"smirk":clock<1.14?"gasp":!alone?"raisedbrow":p<.57?"deadpan":"sob";
  place(k,0,0,0);
  act(k,[{clip:C.idle}],clock,face,0,FEET,{stance:0,arms:false});
  // Pivot the torso about the hips as the legs stay under the blanket.
  const angle=1.49*(1-rise)+.07*rise-.15*jolt;
  rig.object.rotation.x=-angle;
  for(const side of ["Left","Right"]){
    rig.setJoint(side+"UpperLeg",Math.PI/2-angle,0,side==="Left"?-.07:.07);
    rig.setJoint(side+"LowerLeg",0,0,0);
  }
  rig.nudgeJoint("Neck",-.04-.12*jolt-.25*search+.12*realize,
    .51*search*(1-realize),.13*(1-rise)-.14*search+.16*realize);
  rig.nudgeJoint("UpperTorso",breath-.19*realize,.23*search*(1-realize),-.07*search);
  if(alone){
    const cues=T.CAPTIONS.filter(c=>c.shot===shot.id).flatMap(c=>
      (c.wordStarts??[c.start]).map(at=>({start:at-shot.start})));
    talkBeats(rig,cues,t,{amount:.55});
  }
  rig.object.updateMatrixWorld(true);
  rig.object.position.add(V(bedX,0,-.25).sub(rig.jointPosition("LowerTorso")));
  // The horizontal R15 boots extend half a stud below the hip line.
  groundRig(rig,top,[["LowerTorso",.5+.1*(1-rise)]]);
  // Keep the reaching hand up for a fraction of a second after his eyes open.
  const drop=smooth((clock-.95)/.8);
  reachHand(rig,"Left",V(bedX+1.21+.89*drop,3.39+1.22*rise-2.26*drop,-1.32+2.01*rise-.78*drop),
    {pole:V(1.6,2.5,-1.4+rise)});
  reachHand(rig,"Right",V(bedX-1.28,2.25+.49*rise,-.23+.93*rise),{pole:V(-3.25,2.44,-1.31)});
  rig.object.updateMatrixWorld(true);
  rig.updateFace(0);
  room.cover.position.y+=.09*jolt+breath;
  const focus=eyePosition(rig,V(0,-.04,0));
  if(!alone){
    return cam(V(-.38-1.12*rise,8.63-2.89*rise,-.23+6.78*rise),
      focus.clone().add(V(.28+.29*search,-.05-.75*rise,.1)),52+.8*jolt,.09*(1-rise)-.048*jolt);
  }
  const a=smooth(p);
  return cam(V(mix(.76,-.14,a),5.48+1.34*a,6.54+3.05*a),
    V(bedX+.19+.48*a,3.88-.52*a,-.4),46+.95*a,-.012);
}
