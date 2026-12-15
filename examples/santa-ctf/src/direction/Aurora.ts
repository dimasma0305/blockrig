import * as G from "three";
import {auraDance,eyePosition,FEET,fitSeat,groundRig,ON_SEAT,orbitPath,povCamera,reachHand,smooth,V,walkCycle,type Cam,type Shot} from "blockrig/video";
import {place,act} from "./performance";
import {T} from "../story";
import type {Cast} from "../cast/characters";
import {bpm,iceZ,seat,type Aurora} from "../world/Aurora";
import * as C from "../cast/clips";

const pi=Math.PI,up=new G.Vector3(0,1,0);
const jog=walkCycle({jog:true}),dance=auraDance({bpm,style:"pacu"});
// Use one smoothstep over each beat interval. The original cubic timing
// concentrated the hand sweep into two frames on the shortest intervals.
for(const key of dance.keyframes)for(const pose of Object.values(key.poses))pose.ease="Linear";
function danceTime(t:number){
  const next=dance.keyframes.findIndex(k=>k.t>t);
  if(next<1)return t;
  const start=dance.keyframes[next-1].t,span=dance.keyframes[next].t-start;
  return start+span*smooth((t-start)/span);
}
const calm={arms:false,stance:0};
// Place the lens at the front of Kai's face so a downward glance clears the collar.
const offset=V(0,.065,-.55);
const view=(pos:G.Vector3,target:G.Vector3,fov:number,roll=0):Cam=>({pos,target,fov,roll,shake:0});
export const pov=(id:string)=>["chase","lookback","waltz","reach","gone"].includes(id);

// Keep the viewer on the ice. Both sleeves are the dressed rig's real R15 limbs.
function skate(cast:Cast,mark:G.Vector3,yaw:number,t:number){
  const k=cast.hero;
  place(k,mark.x,mark.z,pi+yaw);
  act(k,[{clip:C.idle}],t,"smirk",0,FEET,calm);
  return k.rig;
}

function hold(kr:Cast["hero"]["rig"],side:"Left"|"Right",wrist:G.Vector3,amount=1,space=0,drop=.38+space*.9){
  const sign=side==="Right"?1:-1;
  const palm=kr.object.localToWorld(V(-sign*1.08,2.12,.65));
  const here=kr.object.getWorldPosition(new G.Vector3());
  const grip=wrist.clone().lerp(here.setY(wrist.y),.445+space);
  grip.y-=drop;
  reachHand(kr,side,palm.lerp(grip,amount),{pole:kr.object.localToWorld(V(-sign*2.48,1.24,.27))});
}

function bench(w:Aurora,cast:Cast,id:string,t:number,p:number,sec:number){
  const {hero:k,sister:s}=cast,kr=k.rig,sr=s.rig;
  const flex=id==="flex",spark=id==="spark",a=smooth(p);
  const x=-16.9;
  place(s,x,-.39,-.08);
  act(s,[{clip:C.sit}],sec,flex?"knowing":"rosy",seat,ON_SEAT,calm);
  sr.nudgeJoint("Neck",-.29+.2*a,-.17,.18+.047*Math.sin(sec*3));
  sr.nudgeJoint("UpperTorso",-.07,0,.054);
  groundRig(sr,seat,ON_SEAT);
  fitSeat(sr,w.seatEdge);
  const lap=sr.jointPosition("LowerTorso");
  place(k,0,0,0);
  act(k,[{clip:C.idle}],sec,spark?"raisedbrow":flex?"widegrin":"smirk",0,FEET,calm);
  kr.object.rotation.set(-.22,0,-1.36,"XZY");
  kr.object.rotateOnWorldAxis(up,-.53);
  kr.setJoint("RightUpperArm",.49,0,.09);
  kr.setJoint("RightLowerArm",1.52,0,-1.06);
  kr.setJoint("LeftUpperArm",.41,0,.12);
  kr.setJoint("LeftLowerArm",1.68,0,1.08);
  kr.nudgeJoint("Neck",.17,-.13,.22+.06*Math.sin(sec*3));
  kr.nudgeJoint("LeftUpperLeg",.29,0,.115);
  kr.nudgeJoint("LeftLowerLeg",-.42,0,0);
  kr.object.updateMatrixWorld(true);
  const hip=kr.jointPosition("LowerTorso");
  kr.object.position.add(V(x-2.65,0,lap.z+.78).sub(hip));
  groundRig(kr,seat,[["LowerTorso",1.38]]);
  const face=eyePosition(kr);
  reachHand(sr,"Left",face.clone().add(V(1.22,.34+.15*Math.sin(5*sec),-.53)),{pole:V(x+2.4,2.45,.2)});
  sr.setJoint("RightUpperArm",-1.44,0,.12);
  sr.setJoint("RightLowerArm",.18,0,-.17);
  w.floatHearts(spark?-1:flex?1.83+t:t-.24);
  if(spark||flex){
    const zoom=flex?smooth(t/.19):a;
    return view(face.clone().add(V(.62-.46*a,1.83,(flex?6.9:6.5)-zoom*1.27)),face.clone().add(V(.08,.21,0)),44,flex?-.18-.18*zoom:-.5-.21*a);
  }
  const reveal=1-(1-p)**4;
  return view(V(x-2.6+3.8*a,5.1+1.54*reveal,8.54+4.69*reveal),
    V(x-.53-.32*reveal,3.19-.48*reveal,lap.z+.23),49,.105-.16*a);
}

function run(w:Aurora,cast:Cast,id:string,t:number,p:number){
  const s=cast.sister,sr=s.rig,turn=id==="lookback";
  const u=turn?smooth(p):0,beats=turn?6+2*p:6*p;
  const dist=turn?30+5*(1-(1-p)**2):30*p;
  const path=(d:number)=>({pos:{x:.57*Math.sin(.27*d),z:23-d},heading:pi-.15*Math.cos(.27*d)});
  const {pos:{x,z},heading}=path(dist),bounce=Math.sin(4*pi*beats),sway=Math.sin(2*pi*beats);
  place(s,x,z,heading-pi*u);
  act(s,[{...jog.layer(sr,dist),weight:turn?.62*(1-u):1},{clip:C.idle,weight:turn?.38+.62*u:0}],t,turn?"knowing":"rosy",0,FEET,calm);
  sr.nudgeJoint("Neck",.05,-.46*Math.sin(pi*u),-.2*u);
  if(!turn)jog.plant(sr,dist,{path,audit:true,ankleRoll:true,shinClearance:true});
  else groundRig(sr,0,FEET);
  const kr=skate(cast,V(x+.25+.11*sway+.21*Math.cos(.27*dist),0,z+3.65-.32*u+.57*Math.sin(pi*u)),0,dist*.09);
  kr.nudgeJoint("UpperTorso",.032*bounce,0,.027*sway);
  // Swing the clasp out around her shoulder as she turns through profile.
  const arc=Math.sin(pi*u);
  const grip=V(x+.83-1.52*u,3.27+.13*sway+.24*u-.76*arc,z+1.56+.71*arc);
  reachHand(sr,"Right",grip,{pole:V(x+2.2-4.4*u,1.97,z+.14+1.48*arc)});
  hold(kr,"Right",sr.jointPosition("RightHand"),1,.195*arc);
  return povCamera(kr,{offset,target:sr,faceY:.35+.025*u,fov:98-4*u,roll:.019*sway-.041*arc});
}

function spin(w:Aurora,cast:Cast,t:number,p:number){
  const s=cast.sister,sr=s.rig,angle=pi*1.45*smooth(p);
  const twirl=smooth((p-.4)/.39),wave=Math.sin(p*pi*8),lift=Math.sin(twirl*pi);
  const pivot=V(.39*wave,0,iceZ+.23*Math.sin(4*pi*p));
  const around=(x:number,y:number,z:number)=>V(x,y,z).applyAxisAngle(up,angle).add(pivot);
  place(s,pivot.x,pivot.z,angle+2*pi*twirl);
  act(s,[{clip:C.idle}],t,p>.73?"beaming":"rosy",0,FEET,calm);
  sr.nudgeJoint("UpperTorso",.06,.09*wave,.12*wave);
  sr.nudgeJoint("Neck",.03,.09,-.21*wave-.15);
  for(const sign of [-1,1]){
    const side=sign<0?"Right":"Left";
    sr.nudgeJoint(side+"UpperLeg",.31*Math.max(0,sign*wave),0,-sign*.14);
    sr.nudgeJoint(side+"LowerLeg",-.44*Math.max(0,sign*wave),0,0);
  }
  groundRig(sr,0,FEET);
  const kr=skate(cast,around(.1*wave,0,3.46+1.76*lift+.1*Math.cos(p*pi*4)),angle,t);
  for(const sign of [-1,1]){
    const side=sign<0?"Right":"Left";
    const release=sign<0?.34:.29;
    const amount=1-smooth((p-release)/.075)+smooth((p-.79)/.09);
    const hand=V(sign*(.69+.09*wave),3.33+.26*wave*sign,1.52);
    if(sign<0)hand.lerp(V(-1.62,5.61,.58),lift);
    else hand.lerp(V(2.57,3.24,.35),1-amount);
    const yaw=angle+2*pi*twirl;
    reachHand(sr,side,hand.applyAxisAngle(up,yaw).add(pivot),{
      pole:V(sign*2.5,2.18+lift*2,0).applyAxisAngle(up,yaw).add(pivot)
    });
    hold(kr,sign<0?"Left":"Right",sr.jointPosition(side+"Hand"),amount,.073,.335);
  }
  return povCamera(kr,{offset,target:sr,faceY:.36,fov:99-17*lift,roll:.041*wave-.065*lift});
}

// Keep the lens, grip and sleeve continuous through the cut to the empty rink.
function lastTouch(w:Aurora,cast:Cast,id:string,t:number,p:number){
  const gone=id==="gone",a=gone?1:smooth(p),release=gone?smooth(p):0;
  const s=cast.sister,sr=s.rig;
  const x=.14-.12*a;
  const clock=gone?T.byId("reach").dur:t;
  const kr=skate(cast,V(.33-.29*a,0,iceZ+3.62-.28*a),0,clock);
  place(s,x,iceZ,.15-.18*a);
  act(s,[{clip:C.idle}],gone?T.byId("reach").dur:t,a<.33?"beaming":"rosy",0,FEET,calm);
  sr.nudgeJoint("UpperTorso",-.13*a,0,.035);
  sr.nudgeJoint("Neck",.06,0,-.22*a);
  groundRig(sr,0,FEET);
  reachHand(sr,"Left",V(.72-.17*a,3.13+.22*a,iceZ+1.54),{pole:V(2.4,2.3,iceZ+.47)});
  reachHand(sr,"Right",V(-1.3+.47*a,3.1+.87*a,iceZ+.76),{pole:V(-2.17,2.62,iceZ+.19)});
  const wrist=sr.jointPosition("LeftHand");
  hold(kr,"Right",wrist,1-.32*release,.114*Math.sin(Math.PI*a));
  sr.object.visible=!gone;
  return povCamera(kr,{offset,target:eyePosition(sr).add(V(.28*release,-1.18*release,0)),
    faceY:.34+.043*a,fov:98-6*a+5*release,roll:.037-.056*a});
}

function pair(cast:Cast,id:string,t:number,p:number){
  const pose=id==="pose",a=smooth(p),swing=Math.sin(t*bpm*pi/60);
  for(const sign of [-1,1]){
    const actor=sign<0?cast.hero:cast.sister;
    place(actor,sign*(pose?1.68:2.73),iceZ,sign*(pose?1.09:.07));
    const face=sign<0?(pose?"chiseled":"smirk"):(pose?"knowing":"rosy");
    act(actor,[pose?{clip:C.armsCrossed}:{clip:dance,timePosition:danceTime(t)}],t,face,0,FEET,calm);
    actor.rig.nudgeJoint("Neck",pose?.24-.21*smooth(p*3):.06*swing,pose?-sign*.91:0,.099*sign);
    if(pose)actor.rig.nudgeJoint("UpperTorso",.11,0,.055*sign);
    groundRig(actor.rig,0,FEET);
  }
  if(pose)return view(V(1.8-3*a,1.18+.58*a,iceZ+12.15-1.71*a),V(0,3.33,iceZ),59,.06-.094*a);
  // Glide down to ice level as the dancers complete their six beats.
  return orbitPath(V(0,0,iceZ),[
    {t:0,angle:-.58,radius:14.5,height:4.4,aim:3.08,fov:64},
    {t:.5,angle:0,radius:12.65,height:2.38,aim:2.86,fov:66,roll:.023},
    {t:1,angle:.58,radius:14.1,height:1.44,aim:2.9,fov:62}
  ],p);
}

export function directAurora(w:Aurora,cast:Cast,shot:Shot,t:number,p:number,cap:G.Group){
  const id=shot.id,sec=shot.start+t-T.byId("spark").start;
  for(const actor of cast.all)actor.rig.object.visible=false;
  w.floatHearts(-1);
  w.update(sec);
  w.love.visible=id==="pose"||id==="duet";
  w.love.scale.setScalar(id==="pose"?.87+.13*smooth(t/.21):.74+.26*smooth(p));
  const camera=["spark","lap","flex"].includes(id)?bench(w,cast,id,t,p,sec):
    id==="reach"||id==="gone"?lastTouch(w,cast,id,t,p):id==="waltz"?spin(w,cast,t,p):pov(id)?run(w,cast,id,t,p):pair(cast,id,t,p);
  for(const actor of [cast.hero,cast.sister])if(actor.rig.object.visible){
    actor.rig.updateFace(0);
    actor.rig.object.updateMatrixWorld(true);
  }
  const head=cast.sister.rig.head;
  cap.position.copy(head.localToWorld(V(0,1.18,0)));
  head.getWorldQuaternion(cap.quaternion);
  cap.rotateZ(-.08+.077*Math.sin(sec*5.79));
  return camera;
}
