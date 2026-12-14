import * as G from "three";
import {auraDance,FEET,groundRig,ON_SEAT,reachHand,smooth,walkCycle,type Cam,type Shot} from "blockrig/video";
import {place,act} from "./performance";
import {T} from "../story";
import type {Cast} from "../cast/characters";
import {bpm,iceZ,seat,type Aurora} from "../world/Aurora";
import * as C from "../cast/clips";

const pi=Math.PI,up=new G.Vector3(0,1,0);
const V=(x:number,y:number,z:number)=>new G.Vector3(x,y,z);
const jog=walkCycle({jog:true}),dance=auraDance({bpm,style:"pacu"});
const calm={arms:false,stance:0};
const view=(pos:G.Vector3,target:G.Vector3,fov:number,roll=0):Cam=>({pos,target,fov,roll,shake:0});
export const pov=(id:string)=>["chase","lookback","waltz","reach","gone"].includes(id);

// The cuff and hand are in world space. Attach to the animated wrist after IK,
// then aim the sleeve back through the bottom of the first-person frame.
function clasp(arm:G.Group,wrist:G.Vector3,eye:G.Vector3,side:number,yaw:number){
  arm.visible=true;
  const shoulder=V(side*1.02,-1.55,.1).applyAxisAngle(up,yaw).add(eye);
  const dir=wrist.clone().sub(shoulder).normalize();
  arm.position.copy(wrist).addScaledVector(dir,-.47);
  arm.position.y-=.21;
  arm.lookAt(arm.position.clone().add(dir));
  arm.scale.z=Math.max(1,arm.position.distanceTo(shoulder)/1.65);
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
  place(k,0,0,0);
  act(k,[{clip:C.idle}],sec,spark?"raisedbrow":flex?"widegrin":"smirk",0,FEET,calm);
  kr.object.rotation.set(-.22,0,-1.27,"XZY");
  kr.setJoint("RightUpperArm",.49,0,.09);
  kr.setJoint("RightLowerArm",1.52,0,-1.06);
  kr.setJoint("LeftUpperArm",.28,0,-.09);
  kr.setJoint("LeftLowerArm",1.41,0,1.08);
  kr.nudgeJoint("Neck",.17,-.13,.22+.06*Math.sin(sec*3));
  kr.nudgeJoint("LeftUpperLeg",.54,0,-.16);
  kr.nudgeJoint("LeftLowerLeg",-.75,0,0);
  kr.object.updateMatrixWorld(true);
  const hip=kr.jointPosition("LowerTorso");
  kr.object.position.add(V(x-2.54,0,1.03).sub(hip));
  groundRig(kr,seat,[["LowerTorso",.8]]);
  const face=kr.head.localToWorld(V(0,.6,0));
  reachHand(sr,"Left",face.clone().add(V(.97,.28+.15*Math.sin(5*sec),-.2)),{pole:V(x+2.4,2.45,.2)});
  reachHand(sr,"Right",face.clone().add(V(-1.26,.25,-.18)),{pole:V(x-2.4,2.45,.1)});
  w.floatHearts(spark?-1:flex?1.83+t:t-.24);
  if(spark||flex){
    const zoom=flex?smooth(t/.19):a;
    return view(face.clone().add(V(.62-.46*a,1.93,(flex?6.4:5.6)-zoom*1.53)),face,43,flex?-.18-.18*zoom:-.5-.21*a);
  }
  const reveal=1-(1-p)**4;
  return view(V(x-2.6+3.8*a,5.1+1.54*reveal,6.9+3.63*reveal),
    V(x-.53-.32*reveal,3.19+.22*reveal,.52),49,.105-.16*a);
}

function run(w:Aurora,cast:Cast,id:string,t:number,p:number){
  const s=cast.sister,sr=s.rig,turn=id==="lookback";
  const u=turn?smooth(p):0,beats=turn?6+2*p:6*p;
  const dist=turn?30+5*(1-(1-p)**2):30*p;
  const path=(d:number)=>({pos:{x:.57*Math.sin(.27*d),z:23-d},heading:pi-.15*Math.cos(.27*d)});
  const {pos:{x,z},heading}=path(dist),bounce=Math.sin(4*pi*beats),sway=Math.sin(2*pi*beats);
  place(s,x,z,heading-pi*u);
  act(s,[{...jog.layer(sr,dist),weight:1-u},{clip:C.idle,weight:u}],t,turn?"knowing":"rosy",0,FEET,calm);
  sr.nudgeJoint("Neck",.05,-.46*Math.sin(pi*u),-.2*u);
  if(!turn)jog.plant(sr,dist,{path});
  else groundRig(sr,0,FEET);
  const eye=V(x+.44+.19*sway+.53*Math.cos(.27*dist),4.32+.081*bounce,z+5.72-.87*u);
  // Swing the clasp out around her shoulder as she turns through profile.
  const arc=Math.sin(pi*u);
  const grip=V(x+1.06-2.04*u,2.57+.13*sway+.45*u,z+1.31+1.24*arc);
  reachHand(sr,"Right",grip,{pole:V(x+2.2-4.4*u,1.97,z+.14+1.48*arc)});
  clasp(w.arms[1],sr.jointPosition("RightHand"),eye,1,0);
  return view(eye,V(x+.21,3.05+.48*u,z),72-9*u,.028*sway-.066*Math.sin(pi*u));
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
  const eye=around(.16*wave,4.29+.19*wave,5.08+2.37*lift+.4*Math.cos(p*pi*4));
  for(const sign of [-1,1]){
    const side=sign<0?"Right":"Left";
    const release=sign<0?.34:.29;
    const hold=1-smooth((p-release)/.075)+smooth((p-.79)/.09);
    const hand=V(sign*(1.01+.22*wave),2.7+.36*wave*sign,1.46);
    if(sign<0)hand.lerp(V(-1.62,5.61,.58),lift);
    else hand.lerp(V(2.57,3.24,.35),1-hold);
    const yaw=angle+2*pi*twirl;
    reachHand(sr,side,hand.applyAxisAngle(up,yaw).add(pivot),{
      pole:V(sign*2.5,2.18+lift*2,0).applyAxisAngle(up,yaw).add(pivot)
    });
    const arm=w.arms[sign<0?0:1];
    clasp(arm,sr.jointPosition(side+"Hand"),eye,sign,angle);
    arm.position.y-=(1-hold)*6;
    arm.visible=hold>.015;
  }
  return view(eye,around(0,3.43+.42*lift,0),67,.056*wave-.1*lift);
}

// Keep the lens, grip and sleeve continuous through the cut to the empty rink.
function lastTouch(w:Aurora,cast:Cast,id:string,t:number,p:number){
  const gone=id==="gone",a=gone?1:smooth(p),release=gone?smooth(p):0;
  const s=cast.sister,sr=s.rig;
  const x=.14-.12*a;
  const eye=V(.51-.47*a,4.53-.14*a,iceZ+5.5-1.44*a);
  const target=V(x,3.46+.53*a-.61*release,iceZ+.25);
  place(s,x,iceZ,.15-.18*a);
  act(s,[{clip:C.idle}],gone?T.byId("reach").dur:t,a<.33?"beaming":"rosy",0,FEET,calm);
  sr.nudgeJoint("UpperTorso",-.13*a,0,.035);
  sr.nudgeJoint("Neck",.06,0,-.22*a);
  groundRig(sr,0,FEET);
  reachHand(sr,"Left",V(.89-.32*a,2.71+.54*a,iceZ+1.69),{pole:V(2.4,2.3,iceZ+.47)});
  reachHand(sr,"Right",V(-1.3+.47*a,3.1+.87*a,iceZ+.76),{pole:V(-2.17,2.62,iceZ+.19)});
  const wrist=sr.jointPosition("LeftHand");
  const arm=w.arms[1];
  clasp(arm,wrist,eye,1,0);
  arm.position.y-=release*.82;
  arm.rotateX(-release*.15);
  sr.object.visible=!gone;
  return view(eye,target,64-7*a+release*7,.037-.056*a);
}

function pair(cast:Cast,id:string,t:number,p:number){
  const pose=id==="pose",a=smooth(p),swing=Math.sin(t*bpm*pi/60);
  for(const sign of [-1,1]){
    const actor=sign<0?cast.hero:cast.sister;
    place(actor,sign*(pose?1.23:2.12),iceZ,sign*(pose?1.09:.07));
    const face=sign<0?(pose?"chiseled":"smirk"):(pose?"knowing":"rosy");
    act(actor,[{clip:pose?C.armsCrossed:dance}],t,face,0,FEET,calm);
    actor.rig.nudgeJoint("Neck",pose?.24-.21*smooth(p*3):.06*swing,pose?-sign*.91:0,.099*sign);
    if(pose)actor.rig.nudgeJoint("UpperTorso",.11,0,.055*sign);
    groundRig(actor.rig,0,FEET);
  }
  if(pose)return view(V(1.8-3*a,1.18+.58*a,iceZ+12.15-1.71*a),V(0,3.33,iceZ),54,.06-.094*a);
  const theta=-.58+1.16*a,r=14.8+.47*swing-1.45*Math.sin(a*pi);
  return view(V(r*Math.sin(theta),4.4-2.73*a,iceZ+r*Math.cos(theta)),V(0,3.08,iceZ),61,.034*swing);
}

export function directAurora(w:Aurora,cast:Cast,shot:Shot,t:number,p:number,cap:G.Group){
  const id=shot.id,sec=shot.start+t-T.byId("spark").start;
  for(const actor of cast.all)actor.rig.object.visible=false;
  for(const arm of w.arms)arm.visible=false;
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
