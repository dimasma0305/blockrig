import * as G from "three";
import {smooth,groundRig,FEET,talkBeats,reachHand,type Shot,type Cam} from "blockrig/video";
import {act,place} from "./performance";
import {type Cast} from "../cast/characters";
import {T} from "../story";
import {K,S,deskY,type Workshop} from "../world/Workshop";
import * as C from "../cast/clips";

const V=(x:number,y:number,z:number)=>new G.Vector3(x,y,z);
const ease=(n:number)=>smooth(n);
export function direct(w:Workshop,cast:Cast,shot:Shot,t:number,p:number,cap:G.Group){
  const {sister:s,hero:k}=cast,id=shot.id,sec=shot.start+t;
  const reading=shot.idx<=2,volunteer=id==="me",hungry=id==="night",answer=id==="thanks";
  const flagAt=sec-T.byId("flag").start;
  const timeToMeal=sec-T.byId("dinner").start;
  const rise=ease((t+.01)/.27),bow=ease((p-.22)/.54);
  const pulse=Math.sin(sec*3.6);
  const {meal,pc}=w;
  const shove=ease((timeToMeal-.19)/1.16);
  meal.g.visible=timeToMeal>=0;
  meal.g.position.set(S+.26+shove*2.58,deskY,2.19+.53*shove);
  meal.g.rotation.y=.13*(1-shove)-.08*Math.sin(Math.PI*shove);
  const words=T.CAPTIONS.filter(c=>c.shot===id).flatMap(c=>(c.wordStarts??[c.start]).map(x=>({start:x-shot.start})));
  for(const a of cast.neighbours)a.rig.object.visible=false;
  place(s,S,0,reading?.035:.17);
  place(k,K,0,-.09);
  const santaFace=id==="list"?(p<.42?"rosy":"doubtful"):id==="wish"?"gasp":
    id==="stats"?(p<.42?"suspicious":"stunned"):id==="ask"?(p<.48?"suspicious":"knowing"):"rosy";
  const kaiFace=volunteer?(p<.24?"nervous":"toothy"):hungry?(p<.24?"gasp":p<.76?"sob":"grimace"):
    answer?(p<.35?"gasp":"beaming"):id==="flag"?"gasp":id==="win"?"widegrin":"raisedbrow";
  act(s,[{clip:C.idle},...(!reading&&id!=="dinner"?[{clip:C.armsCrossed}]:[])],sec,santaFace,0,FEET,{arms:false,stance:.38});
  act(k,[{clip:C.idle}],sec,kaiFace,0,FEET,{arms:false,stance:.38});
  const sr=s.rig,kr=k.rig;
  sr.nudgeJoint("Neck",id==="list"?-.115*(1-bow):id==="stats"?-.06+.2*bow:id==="ask"?.12-.14*rise:-.09,
    reading?.15*bow:.08,-.09+.06*pulse+(id==="ask"?.23*bow:0));
  kr.nudgeJoint("Neck",volunteer?.2*rise:hungry?-.16+.32*bow:answer?-.24+.4*rise:-.22,-.12,.045*pulse+(answer?.14*bow:0));
  if(shot.speaker)talkBeats(shot.speaker==="santa"?sr:kr,words,t,{amount:.9});
  // Both mittens follow the moving ends of the scroll. The paper lowers on the double take.
  w.list.visible=reading;
  const insert=id==="wish";
  w.list.writing.visible=insert;
  w.list.seal.visible=!insert;
  w.list.scale.set(1,insert?1:.62,1);
  const lift=id==="stats"?3.16-.4*bow:insert?3.56:3.2-.26*bow;
  w.list.position.set(S,lift+.046*pulse,insert?1.25:.97);
  w.list.rotation.set(-.11+Math.sin(sec*2)*.06,.045,-.045+.038*pulse);
  if(reading){
    w.list.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      const target=w.list.localToWorld(V(sign*1.28,.17,.04));
      reachHand(sr,sign<0?"Right":"Left",target,{pole:V(S+sign*2.53,2.8,.13)});
    }
  }else if(id==="dinner"){
    const release=ease((shove-.53)/.47);
    const hand=meal.g.localToWorld(V(.68-1.65*shove,.73+.35*release,-1.08-.67*release));
    reachHand(sr,"Left",hand,{pole:V(S+2.46,3.12,.17)});
    sr.setJoint("RightUpperArm",.37,0,.28);
    sr.setJoint("RightLowerArm",1.51,0,-.33);
  }
  const up=volunteer?rise:0, recoil=answer?ease(t/.43):0;
  for(const sign of [-1,1]){
    const side=sign<0?"Right":"Left";
    const wave=sign<0?up:0;
    const panic=hungry?ease(t/.29)*(1-.66*bow):0;
    const tick=Math.sin(sec*20+sign)*.064;
    kr.setJoint(side+"UpperArm",.68+tick+wave*2.36+recoil*.72,0,-sign*(.08+.09*wave+.51*panic+.31*recoil));
    kr.setJoint(side+"LowerArm",.69+.87*panic+.51*recoil-.68*wave,-sign*.17,sign*.36*(1-wave));
  }
  for(const a of [sr,kr]){groundRig(a,0,FEET);a.updateFace(0);a.object.updateMatrixWorld(true);}
  // Follow the animated head centre in world space with a little secondary sway.
  cap.position.copy(sr.head.localToWorld(V(0,1.18,0)));
  sr.head.getWorldQuaternion(cap.quaternion);
  cap.rotateZ(-.08+.046*Math.sin(sec*4.1));
  const open=ease(flagAt/.48),pop=ease((flagAt-.27)/.26);
  meal.lid.rotation.x=-open*1.91;
  meal.flag.visible=pop>0;
  meal.flag.scale.setScalar(pop*(1+.07*Math.sin(Math.PI*pop)));
  meal.flag.rotation.x=-.52-.62*(1-pop);
  meal.heat.forEach((o,i)=>{
    o.visible=open>.6;
    o.position.set(-.75+i*.52+.06*Math.sin(t*8+i),.87+.064*Math.sin(t*9+i),.32);
  });
  // The laptop insert is a POV cut from Kai’s position.
  if(id==="win")kr.object.visible=false;
  const solved=sec>=T.byId("win").start+.19;
  pc.variants[0].visible=!solved;pc.variants[1].visible=solved;
  w.confetti.update(answer?t:-1);
  w.update(sec);
  const cam=(x:number,y:number,z:number,tx:number,ty:number,tz:number,fov:number,roll=0):Cam=>({
    pos:V(x,y,z),target:V(tx,ty,tz),fov,roll,shake:0});
  const a=ease(p),side=2*a-1;
  switch(id){
    case "list":return cam(S-1.31+1.75*a,5.22+.34*a,8.55-1.38*a,S,4.08+.10*a,.35,44,-.026*side);
    case "wish":return cam(S+.29-.43*a,3.95,6.84-.28*a,S,3.34,1.25,50,.04*side);
    case "stats":return cam(S+.56-.44*a,5.54,6.16-.78*bow,S,4.45,.12,43,.025*side);
    case "me":return cam(K-.62+.44*rise,5.55,9.05-1.01*rise,K-.68,4.26,.18,43,-.044*(1-rise));
    case "ask":return cam(S+1.75-.28*a,5.33,6.38-.38*a,S,4.19,.08,42,.016);
    case "night":return cam(K+1.44-1.77*a,6.26-.76*a,8.36-1.54*a,K,4.03+.14*a,.38,45,-side*.032);
    case "dinner":return cam(-2.49+3.03*shove,5.25+.83*shove,8.7-.45*shove,meal.g.position.x,3.48,2.19,46,-.035*side);
    case "flag":return cam(0.49-.39*a,8.11-.48*a,6.65-.46*a,0.24,3.45,2.57,48,-.021*(1-a));
    case "win":return cam(K+.65,4.48,-2.38+.43*a,K+.65,3.37,2.35,50);
    default:return cam(K+.83-.45*a,5.25,6.66-.36*a,K,4.22,.1,41,.014*side);
  }
}
