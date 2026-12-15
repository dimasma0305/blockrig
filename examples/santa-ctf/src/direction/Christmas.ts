import * as G from "three";
import {smooth,groundRig,FEET,talkBeats,reachHand,eyePosition,povCamera,V,type Shot,type Cam} from "blockrig/video";
import {act,place} from "./performance";
import {type Cast} from "../cast/characters";
import {T,direction} from "../story";
import {K,S,type Workshop} from "../world/Workshop";
import * as C from "../cast/clips";

export const verdictAt=.19;
export const keyContact=V(-.48,-.15,-.36);

export function direct(w:Workshop,cast:Cast,shot:Shot,t:number,p:number,cap:G.Group){
  const {sister:s,hero:k}=cast,id=shot.id,sec=shot.start+t;
  const reading=shot.speaker==="reader"||id==="stare";
  const volunteer=id==="me", thinking=id==="capture", punch=id==="punch";
  const rise=smooth(t/.21),bow=smooth((p-.22)/.54);
  const pulse=Math.sin(sec*3.6),soft=shot.speaker==="mom";
  const a=smooth(p),side=2*a-1;
  const words=T.CAPTIONS.filter(c=>c.shot===id).flatMap(c=>(c.wordStarts??[c.start]).map(x=>({start:x-shot.start})));
  const accent=words[words.length-1]?.start??0;
  const snap=smooth((t-accent+.09)/.16);
  const jolt=Math.sin(Math.PI*snap);
  for(const actor of cast.neighbours)actor.rig.object.visible=false;
  const plan=direction.shots[id];
  place(s,S,plan.pov?.target?-1.14:0,plan.pov?.target ? Math.PI/2 : soft?.18:.035);
  // Lean in at the desk so the outside edge of the palm can reach Enter.
  const typing=id==="win";
  place(k,K+(typing?.22:0),typing?.33:plan.pov?.target?-1.14:-.86,plan.pov?.target ? -Math.PI/2 : thinking?-.2+.23*bow:-.08);
  const reactions:Record<string,string>={
    wtf:snap<.3?"suspicious":"stunned",
    list:"doubtful",wish:"gasp",stats:p<.53?"suspicious":"twitch",
    team:p<.44?"doubtful":"shout",
    ara:t<.13?"doubtful":"rosy",ask:p<.59?"rosy":"knowing",
    stare:p<.67?"deadpan":"suspicious"
  };
  const kaiFace=volunteer?"deadpan":thinking?(p<.64?"raisedbrow":"plotting"):
    punch?(snap<.32?"smirk":"chiseled"):"raisedbrow";
  act(s,[{clip:C.idle},...(soft?[{clip:C.armsCrossed}]:[])],sec,reactions[id]??"rosy",0,FEET,{arms:false,stance:.38});
  act(k,[{clip:C.idle}],sec,kaiFace,0,FEET,{arms:false,stance:.38});
  const sr=s.rig,kr=k.rig;
  const tilt=id==="ara"?.27*rise:id==="ask"?.25-.36*bow:id==="team"?-.15*bow:0;
  sr.nudgeJoint("Neck",id==="wtf"?.19*snap:id==="stats"?-.06+.2*bow:soft?.11-.1*bow:id==="team"?.16*bow:-.04,
    id==="team"?-.24+.48*bow:soft?.04:.08*side,tilt-.046+.04*pulse);
  kr.nudgeJoint("Neck",volunteer?.12*rise:thinking?.2*(1-bow):punch?.06+.12*snap:-.14,
    thinking?-.32*(1-bow):.055,thinking?-.14*bow:punch?.12:.024*pulse);
  if(shot.speaker)talkBeats(shot.speaker==="kai"?kr:sr,words,t,{amount:soft?.54:1.04});
  // Keep the uploaded picture square even when she lowers it out of the frame.
  w.list.visible=reading;
  const insert=id==="wish";
  const height=insert?3.84:id==="list"?3.08+.3*a:id==="stats"?3.22-.32*bow:
    id==="team"?2.93-.26*bow:id==="stare"?2.56+.42*bow:2.98-.32*snap;
  w.list.position.set(S,Math.max(height,3.08)+.034*pulse,insert?1.83:1.71);
  w.list.rotation.set(insert?-.05:-.09,.042,-.04+.03*pulse+(id==="wtf"?.048*jolt:0));
  if(reading){
    w.list.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      const target=w.list.localToWorld(V(sign*1.52,.12,-.42));
      reachHand(sr,sign<0?"Right":"Left",target,{pole:V(S+sign*2.52,3.1,.1),orientation:sr.stage.getWorldQuaternion(new G.Quaternion())});
    }
  }
  for(const sign of [-1,1]){
    const limb=sign<0?"Right":"Left";
    // Give the foreshortened hand time to pass the POV lens before the hold.
    const wave=sign<0&&volunteer?smooth(t/.4):0;
    const tick=Math.sin(sec*15+sign)*.028;
    kr.setJoint(limb+"UpperArm",.68+tick+wave*2.36,0,-sign*(.08+.09*wave));
    kr.setJoint(limb+"LowerArm",.69-.68*wave,-sign*.17,sign*.36*(1-wave));
  }
  if(thinking){
    // Keep his knuckles beside the chin, clear of the cheek through the head turn.
    reachHand(kr,"Right",kr.object.localToWorld(V(-.71,3.74,.99)),{
      pole:kr.object.localToWorld(V(-2,2.84,.36)),followForearm:true
    });
  }
  for(const rig of [sr,kr]){groundRig(rig,0,FEET);rig.updateFace(0);rig.object.updateMatrixWorld(true);}
  cap.position.copy(sr.head.localToWorld(V(0,1.18,0)));
  sr.head.getWorldQuaternion(cap.quaternion);
  cap.rotateZ(-.08+.046*Math.sin(sec*4.1)+(id==="wtf"?.11*jolt:0));
  // POV from Kai's chair. The correct-answer chime coincides with the verdict.
  const solved=id==="win"&&t>=verdictAt;
  if(id==="win"){
    const key=w.pc.submit(t);
    w.pc.keys.press([key]);
    reachHand(kr,"Left",V(K+2.21,3.17,1.23),{pole:V(K+2.5,3.14,.4)});
    const retreat=smooth((t-.17)/.36);
    reachHand(kr,"Right",key.target.add(V(-.69*retreat,0,-.86*retreat)),{
      pole:V(K-2.1,4.65,.51),contact:keyContact,orientation:kr.stage.getWorldQuaternion(new G.Quaternion())
    });
  }else w.pc.keys.press();
  w.pc.variants[0].visible=!solved;
  w.pc.variants[1].visible=solved;
  w.confetti.update(solved?t-verdictAt:-1);
  w.hearts(soft?sec-T.byId("ara").start:-1);
  w.update(sec);
  if(typing)return povCamera(kr,{offset:V(.12,.19,-.27),
    target:w.pc.screen.getWorldPosition(new G.Vector3()),faceY:.44,fov:89-6*a});
  if(plan.pov?.target){
    // Continue the same lens move across the voice change and the question.
    const progress=soft?smooth((sec-T.byId("ara").start)/(T.byId("ask").end-T.byId("ara").start)):a;
    const target=eyePosition(cast[plan.pov.target].rig);
    if(volunteer)target.z-=.56; // leave space for the hand throughout the lift
    return povCamera(cast[plan.lead].rig,{target,
      faceY:.435,fov:volunteer?79:soft?64-11*progress:60-4*a});
  }
  const cam=(x:number,y:number,z:number,tx:number,ty:number,tz:number,fov:number,roll=0):Cam=>({
    pos:V(x,y,z),target:V(tx,ty,tz),fov,roll,shake:0});
  switch(id){
    case "wtf":return cam(S+.1,5.38,5.91-1.48*snap,S,4.47,.12,43,-.059*jolt);
    case "list":return cam(S-.78+.48*a,5.02,7.33+.88*a,S,4.01,.35,44,-.023*side);
    case "wish":return cam(S+.23-.31*a,4.12,7.34-.29*a,S,3.56,1.25,50,.036*side);
    case "stats":return cam(S+.56-.44*a,5.46,6.67-.76*bow,S,4.36,.12,43,.025*side);
    case "team":return cam(S-1+.65*a,4.96,6.27-1.33*snap,S,4.39,.12,41,.046*jolt);
    case "punch":return cam(K+.48-.29*snap,5.26,5.68-1.52*snap,K,4.47,.16,42,.047*jolt);
    default:return cam(S+.1,5.38,4.92+.99*a,S,4.47,.12,43);
  }
}
