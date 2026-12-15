import * as G from "three";
import {FEET,groundRig,reachHand,smooth,V,walkCycle,type Cam,type Shot} from "blockrig/video";
import {place,act} from "./performance";
import * as C from "../cast/clips";
import type {Cast} from "../cast/characters";

const jog=walkCycle({jog:true});
const pi=Math.PI;

export function railHands(p:number){
  const beat=pi*4*p;
  return [
    {side:"Right" as const,target:V(4.62,3.15,2.49),pole:V(3.71,3.24,3.4)},
    // Keep the inner edge of the wave outside the cheek's clearance volume.
    {side:"Left" as const,target:V(4.71,4.58+.16*Math.sin(beat),-.38+.26*Math.cos(beat)),pole:V(3.75,2.7,-2.1)}
  ];
}

export function directBridge(cast:Cast,shot:Shot,t:number,p:number,cap:G.Group):Cam{
  const s=cast.sister,sr=s.rig,id=shot.id;
  const a=smooth(p),beat=pi*4*p,wave=Math.sin(beat),swing=Math.cos(beat);
  const cam=(pos:G.Vector3,target:G.Vector3,fov:number,roll=0):Cam=>{
    sr.updateFace(0);sr.object.updateMatrixWorld(true);
    cap.position.copy(sr.head.localToWorld(V(0,1.18,0)));
    sr.head.getWorldQuaternion(cap.quaternion);cap.rotateZ(-.14+.08*swing);
    pos.x+=.039*Math.sin(9*t);pos.y+=.044*Math.sin(13*t);
    return {pos,target,fov,roll:roll+.019*wave,shake:0};
  };
  for(const actor of cast.all)actor.rig.object.visible=false;
  if(id==="dash"){
    const distance=p*17,z=10-distance,x=.65*Math.sin(p*pi);
    place(s,x,z,pi-.38*a);
    act(s,[jog.layer(sr,distance)],t,"rosy",0,FEET,{arms:false,stance:0});
    jog.plant(sr,distance,{audit:true,ankleRoll:true,shinClearance:true,path:d=>({pos:{x:.65*Math.sin(d*pi/17),z:10-d},heading:pi})});
    sr.nudgeJoint("Neck",.04,-.64*a,.11*wave);
    return cam(V(-.73+.34*wave,4.15+.14*Math.sin(2*beat),z+6.5-.72*a),
      V(x-.14,3.19,z),69,.095*Math.sin(beat/2));
  }
  if(id==="laugh"){
    const x=.2-.46*a;
    place(s,x,-6.1,.54-.56*a);
    act(s,[{clip:C.idle}],t,p<.6?"beaming":"rosy",0,FEET,{arms:false,stance:0});
    sr.nudgeJoint("UpperTorso",.07,.17*(1-a),.13*wave);
    sr.nudgeJoint("Neck",.12+.14*swing,-.32,.22-.12*a);
    groundRig(sr,0,FEET);
    // The raised wrist follows the hat. Neither palm is gripping a fixed object.
    reachHand(sr,"Right",V(x-1.32,4.86+.12*wave,-5.57),{pole:V(x-2.55,3.77,-5.14)});
    sr.setJoint("RightHand");
    sr.setJoint("LeftUpperArm",.68+.06*swing,-.26,.13);
    sr.setJoint("LeftLowerArm",1.22+.13*swing,-1.28,0);
    sr.setJoint("LeftHand");
    // Keep the whole camera arc inside the 4.23-stud handrails.
    const th=.49-.76*a,R=6.79-.76*Math.sin(p*pi);
    return cam(V(x+R*Math.sin(th),4.87-.87*a,-6.1+R*Math.cos(th)),V(x,4.08,-6.1),51,-.13+.24*a);
  }
  if(id==="sway"){
    const th=-.43+.86*a;
    place(s,.38*wave,0,th+.29*swing);
    act(s,[{clip:C.idle}],t,"rosy",0,FEET,{arms:false,stance:0});
    for(const sign of [-1,1]){
      const side=sign<0?"Right":"Left",kick=Math.max(0,wave*sign);
      sr.setJoint(side+"UpperArm",.26+.24*wave,0,-sign*(1.14+.35*sign*swing));
      sr.setJoint(side+"LowerArm",.26,0,0);
      sr.nudgeJoint(side+"UpperLeg",.44*kick,0,-.17*sign);
      sr.nudgeJoint(side+"LowerLeg",-1.36*kick,0,0);
    }
    sr.nudgeJoint("Neck",-.13,.21*swing,.15*wave);
    groundRig(sr,0,FEET);
    return cam(V(7.7*Math.sin(th),1.26+1.22*a,7.7*Math.cos(th)),V(0,3.12,0),67,.13*wave);
  }
  place(s,3.27,1.4,pi/2);
  act(s,[{clip:C.idle}],t,p<.61?"knowing":"rosy",0,FEET,{arms:false,stance:0});
  sr.nudgeJoint("UpperTorso",-.17-.21*a,0,.061);
  sr.nudgeJoint("Neck",-.34,.12*swing,.15);
  groundRig(sr,0,FEET);
  for(const {side,target,pole} of railHands(p))reachHand(sr,side,target,{followForearm:true,pole});
  return cam(V(12.4-.12*a,.64+1.03*a,1.51+1.18*a),V(3.8,3.33,1.24-.08*a),59,-.08+.14*a);
}
