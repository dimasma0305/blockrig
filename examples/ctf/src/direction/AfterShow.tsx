import * as THREE from "three";
import {useEffect,useMemo} from "react";
import {useThree,useFrame} from "@react-three/fiber";
import {useCurrentFrame} from "remotion";
import {victoryCrown,V,applyLook,applyCamera,smooth,orbitPath,placeTag,reachHand,motionSample,groundRig,FEET,restOn,renderQuality,
  type RenderQuality, type Cam} from "blockrig/video";
import {createProbe} from "../kit/collide";
import {usePost,POST_DEFAULTS} from "../kit/post";
import {T,wordsOf,cinema,direction} from "../story";
import {entryDesk,deskHeight} from "../world/EntryDesk";
import {act,place} from "./performance";
import {idle} from "../cast/clips";
import {buildCast,refineCast,type Cast} from "../cast/characters";
import type {RobloxCast} from "../cast/roblox";
import type {AssetLibrary} from "../kit";
import {liveFeed,filmFans} from "../world/Fans";
import {stadium} from "../world/Stadium";
import {reviewShot,shotFinish} from "./cinematic";
import {fabricFinish,shotAccent,rigSubject} from "blockrig/video";
import {wake as W,enterAt} from "./cues.js";
import {estate,bedroom,phoneAt} from "../world/Estate";
import {finish,lit} from "../world/ShowPieces";

function mic(){
  const g=new THREE.Group();
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.112,.081,1.33,16),finish("#19162d",.64));
  const capsule=new THREE.Mesh(new THREE.SphereGeometry(.206,18,14),finish("#f2b84a",.65));
  capsule.position.y=.72;
  const band=new THREE.Mesh(new THREE.CylinderGeometry(.123,.123,.088,16),lit("#32ffee",1.56));
  band.position.y=.44;g.add(stem,capsule,band);return g;
}

function sing(cast:Cast,t:number,microphone:THREE.Group){
  const {hero}=cast,r=hero.rig;
  const beat=(t-.29)*Math.PI*2*110.5/60;
  const wave=Math.sin(beat), bounce=.5+.5*Math.cos(beat);
  const call=smooth((t-1.66)/.61)*(1-smooth((t-3.34)/.42));
  const waveBack=smooth((t-3.76)/.62)*(1-smooth((t-5.1)/.62));
  place(hero,0,5.8,.1+.22*Math.sin(2.58*t));
  act(hero,[{clip:idle}],t,t<.44?"shades":t>5.55?"raisedbrow":"rockstar");
  const bend=.07+.19*bounce;
  for(const [i,name] of ["Left","Right"].entries()){
    r.setJoint(name+"UpperLeg",bend,0,(2*i-1)*.19);
    r.setJoint(name+"LowerLeg",-2*bend);
    r.setJoint(name+"Foot",bend);
  }
  r.setJoint("UpperTorso",-.07-.16*bounce,.15*wave,.09*wave);
  r.setJoint("Neck",.16+.13*wave,-.19*Math.cos(t*3.1),.11*wave);
  r.setJoint("RightUpperArm",.46+.28*waveBack,0,2.88-.91*waveBack+.25*wave);
  r.setJoint("RightLowerArm",.24+.31*bounce);
  r.setJoint("LeftUpperArm",.56+call*.87,0,-.29);
  r.setJoint("LeftLowerArm",1.74-1.54*call,0,.86-.72*call);
  groundRig(r,.015,FEET);
  microphone.position.copy(r.jointPosition("LeftHand")).add(V(-.19,.02,.11));
  const toFace=r.jointPosition("Neck").add(V(.06,.23,.87)).sub(microphone.position).normalize();
  microphone.quaternion.setFromUnitVectors(V(0,1,0),toFace.lerp(V(0,.34,1),call).normalize());
  const crowd=[...cast.crowd,...cast.pros,cast.baker,...cast.kids];
  crowd.forEach((person,i)=>{
    const s=i%2?1:-1, x=s*(6.4+Math.floor(i/10)*2.89);
    const z=.48+Math.floor(i%10/2)*2.36;
    place(person,x,z,Math.atan2(-x,5.8-z));
    const response=smooth((t-1.82-i*.037)/.3)*(1-smooth((t-3.19-i*.015)/.39));
    const q=person.rig,b=.5+.5*Math.sin(beat+i*2.16+response*.82);
    act(person,[{clip:idle}],t+i*.24,response>.54 ? (i%2?"shout":"gasp") : ["toothy","laugh","beaming","rosy"][i%4]);
    q.setJoint("UpperTorso",.06,0,.16*Math.sin(beat+i));
    q.setJoint("Neck",.23+.12*b+.095*response,.17*Math.sin(t*2+i),.056*response);
    q.setJoint("RightUpperArm",2.33+.38*b,0,.24);
    q.setJoint("RightLowerArm",.31);
    q.setJoint("LeftUpperArm",1.64+1.22*b,0,-.24-.48*b);
    q.setJoint("LeftLowerArm",.39);
    groundRig(q,-2.1,FEET);
  });
}

function wakeUp(cast:Cast,t:number,retry=false){
  const {hero}=cast,rig=hero.rig;
  place(hero,0,0,0);
  const rise=smooth((t-.22)/.72);
  const sitting=retry?rise:smooth((t-W.sit)/.41)*(1-smooth((t-W.flop)/(W.land-W.flop)));
  const jolt=retry?0:Math.exp(-(((t-.88)/.125)**2));
  const glance=retry?smooth((t-.88)/.4)*(1-smooth((t-1.42)/.39)):smooth((t-W.turn)/.35)*(1-smooth((t-W.reaction)/.31));
  const flop=retry?0:Math.sin(Math.PI*smooth((t-W.flop)/.52));
  const sink=Math.exp(-(((t-W.land)/.064)**2));
  const thought=t<.12?"sad":t<.66?"stunned":t<.79?"sleepy":t<1.55?"sidelong":"raisedbrow";
  act(hero,[{clip:idle}],t,retry?thought:t<W.eyes?"sleepy":t<1.39?"gasp":t<3.19?"doubtful":"sad");
  rig.setJoint("UpperTorso",.042*Math.sin(t*3.74)-.17*jolt-.23*glance,.36*glance);
  rig.setJoint("Neck",-.12-.24*glance+.13*jolt,.17*(1-sitting)+.82*glance,.08-.22*flop+.12*sink);
  for(const [i,side] of ["Left","Right"].entries()){
    const sign=i?1:-1;
    rig.setJoint(side+"UpperLeg",1.27*sitting);
    rig.setJoint(side+"UpperArm",.2+.22*sitting+.56*jolt+.34*flop,0,sign*(.25+.55*jolt+.47*flop));
    rig.setJoint(side+"LowerArm",.33+.28*sitting+.53*jolt,0,-sign*.5);
    rig.setJoint(side+"Hand",-.21*jolt+.18*flop,0,sign*(.12*sitting+.23*sink));
  }
  rig.object.rotation.x=-1.5+1.22*sitting+.23*jolt;
  rig.object.updateMatrixWorld(true);
  const support=restOn(1.7,"mattress");
  rig.object.position.add(V(0,support+.72-.065*sitting-.072*sink,.13).sub(rig.jointPosition("LowerTorso")));
  rig.object.userData.contact={ground:support,seated:true,x:0,z:.13};
  rig.object.updateMatrixWorld(true);
}

function morningCam(t:number):Cam{
  if(t<W.phone){
    const pull=smooth((t-.48)/.64);
    return orbitPath(V(.63*pull+1.65*smooth((t-1)/.54),0,-2.54+2.26*pull),[
      {t:0,angle:-.08,radius:2.53,height:7.2,aim:2.43,fov:43,roll:-.062},
      {t:.47,angle:.02,radius:2.02,height:6.8,aim:2.52,fov:43,roll:0},
      {t:.9,angle:.27,radius:7.52,height:6.12,aim:4.32,fov:54,roll:.052},
      {t:1.55,angle:.58,radius:12.84,height:7.34,aim:3.64,fov:55,roll:0},
    ],t);
  }
  if(t<W.reaction){
    const p=smooth((t-W.phone)/(W.reaction-W.phone));
    return {pos:phoneAt.clone().add(V(-.15+.13*p,2.19-.37*p,.5-.3*p)),
      target:phoneAt.clone(),fov:45,roll:.205-.15*p,shake:0};
  }
  const fall=smooth((t-W.flop)/.5);
  return orbitPath(V(0,0,-.25-2.29*fall),[
    {t:W.reaction,angle:.67,radius:5.94,height:5.49,aim:4.39,fov:46,roll:0},
    {t:W.flop,angle:.17,radius:5.33,height:5.49,aim:4.36,fov:44,roll:-.044},
    {t:W.land,angle:.02,radius:2.82,height:8.88,aim:2.57,fov:48,roll:.04},
    {t:4.25,angle:-.08,radius:2.14,height:8.71,aim:2.48,fov:46,roll:.016},
  ],t);
}

function retryCam(t:number):Cam{
  const rise=smooth((t-.22)/.72);
  return orbitPath(V(0,0,-2.54+2*rise),[
    {t:0,angle:-.08,radius:2.14,height:8.71,aim:2.48,fov:46,roll:.016},
    {t:1,angle:.46,radius:7.8,height:5.93,aim:4.14,fov:49,roll:-.047},
    {t:2.15,angle:.05,radius:5.73,height:4.53,aim:4.51,fov:47,roll:0},
  ],t);
}

const enter=enterAt(wordsOf("s20")), resolve=wordsOf("s21")[3]?.start ?? 1.1;
function register(cast:Cast,t:number,last:boolean):Cam{
  const {hero}=cast,rig=hero.rig;
  const lift=last?smooth((t-resolve+.16)/.43):0;
  place(hero,0,0,Math.PI);
  act(hero,[{clip:idle}],t,last?(t<resolve-.105?"determined":t<resolve?"sleepy":"raisedbrow"):"determined");
  rig.setJoint("UpperTorso",-.125+.16*lift,.055*lift);
  rig.setJoint("Neck",-.17+.31*lift+.035*Math.sin(t*4),.08-.23*lift,.07*lift);
  groundRig(rig,0,FEET);
  for(const side of ["Left","Right"] as const){
    const press=last?0:Math.exp(-(((t-enter)/.092)**2));
    const right=side==="Right";
    const target=V(right ? .76:-.74,deskHeight+.177+(right ? .24*(1-press):.06),-1.83);
    reachHand(rig,side,target,{
      orientation:new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.39),
      contact:V(0,-.15,-.49),
    });
  }
  if(last){
    placeTag(hero.tag,rig,Math.min(t,resolve+.23-t),{from:.03,lift:.83});
    return orbitPath(V(0,0,0),[
      {t:0,angle:2.78,radius:8.82,height:6.73,aim:4.88,fov:50,roll:-.04},
      {t:resolve,angle:3.09,radius:8.41,height:6.52,aim:4.87,fov:51,roll:.014},
      {t:2.15,angle:3.31,radius:5.78,height:5.98,aim:4.92,fov:47,roll:0},
    ],t);
  }
  return orbitPath(V(0,0,-2.57),[
    {t:0,angle:.12,radius:2.73,height:5.09,aim:3.23,fov:77,roll:.034},
    {t:enter,angle:.04,radius:2.47,height:4.85,aim:3.21,fov:78,roll:0},
    {t:2.05,angle:-.052,radius:2.13,height:4.15,aim:3.32,fov:82,roll:-.023},
  ],t);
}

function stageCam(t:number):Cam{
  const centre=V(0,0,5.8);
  if(t<1.92)return orbitPath(centre,[
    {t:0,angle:.38,radius:6.75,height:4.12,aim:3.97,fov:49,roll:.082},
    {t:.65,angle:.05,radius:8.2,height:2.23,aim:3.6,fov:53,roll:-.012},
    {t:1.92,angle:-.23,radius:13.57,height:1.07,aim:3.73,fov:54,roll:-.07},
  ],t);
  if(t<3.58)return orbitPath(centre,[
    {t:1.92,angle:3.61,radius:6.55,height:4.7,aim:3.19,fov:62,roll:.065},
    {t:2.74,angle:3.14,radius:8.44,height:7.78,aim:3.7,fov:68,roll:0},
    {t:3.58,angle:2.72,radius:11.32,height:10.36,aim:4.34,fov:70,roll:-.08},
  ],t);
  return orbitPath(centre,[
    {t:3.58,angle:-.19,radius:23.7,height:8.3,aim:5.72,fov:55,roll:-.071},
    {t:4.81,angle:.09,radius:16.41,height:4.91,aim:4.15,fov:54,roll:.026},
    {t:5.8,angle:.2,radius:9.51,height:1.87,aim:3.11,fov:49,roll:.068},
    {t:6.5,angle:.08,radius:7.42,height:2.8,aim:3.63,fov:45,roll:.017},
  ],t);
}

type Props={captionBoxes?:import("blockrig/video").CaptionBox[];lib:AssetLibrary;rb:RobloxCast|null;rapier:any;quality?:RenderQuality;post:boolean};
export function AfterShow({captionBoxes,lib,rb,rapier,quality,post}:Props){
  const frame=useCurrentFrame();
  const {shot,local:t}=T.shotAt(frame/T.FPS);
  const finish=shotFinish(shot,t);
  const live=shot.id==="s16",home=shot.id==="s17",room=shot.location==="bedroom";
  const desk=shot.location==="desk",retry=shot.id==="s19",last=shot.id==="s21";
  const {scene,gl,camera}=useThree() as any;
  // Keep the Remotion canvas through the match cut. Scene owns its cascades,
  // while these sets share one lighting setup per shot.
  applyLook(gl);
  // applyLook resets exposure every frame, including when shots render out of order.
  gl.toneMappingExposure *= finish.exposure;
  scene.backgroundIntensity=1;
  scene.backgroundRotation.y=0;
  const cast=useMemo(()=>{
    const people=buildCast(rb);
    fabricFinish(people.hero.rig,lib.pbr("fabric",{repeat:[2,2]}),{strength:.62});
    return people;
  },[rb,lib]),{hero}=cast;
  const feed=useMemo(()=>liveFeed(hero),[hero]);
  const phones=useMemo(()=>filmFans(cast.crowd,feed.screen),[cast,feed]);
  const microphone=useMemo(mic,[]);
  const set=useMemo(()=>live?stadium(lib,feed.screen,hero.face):home?estate(lib):desk?entryDesk(lib):bedroom(lib),[live,home,desk,lib,feed,hero]);
  useEffect(()=>()=>set.dispose(),[set]);
  useEffect(()=>()=>{phones.dispose();feed.dispose();},[phones,feed]);
  const fx=usePost({...POST_DEFAULTS,...renderQuality(quality).post,grade:.24},post);
  scene.background=new THREE.Color(live?"#0a031d":"#121e46");
  scene.fog=new THREE.FogExp2(live?"#33144c":"#253662",live ? .009 : .005);
  scene.environment=lib.sky("day");scene.environmentIntensity=live ? .28 : .21;
  for(const a of cast.all)a.rig.object.visible=false;
  microphone.visible=live;
  if(hero.headset)hero.headset.visible=!room;
  if(live)sing(cast,t,microphone);
  hero.tag.visible=false;
  // First-person insert. Keep the hands and restore the head on every other frame.
  const showBody=shot.id!=="s20";
  hero.rig.head.visible=showBody;
  for(const part of [hero.rig.parts.UpperTorso,hero.rig.parts.LowerTorso]){
    if(part)part.visible=showBody;
    if(part?.userData.outline)part.userData.outline.visible=showBody;
  }
  if(room)wakeUp(cast,t,retry);
  const view=finish.lens(live?stageCam(t):home?orbitPath(V(0,0,0),[
    {t:0,angle:.18,radius:86,height:19.5,aim:9.4,fov:66,roll:.024},
    {t:1.79,angle:.035,radius:47,height:7.3,aim:7.7,fov:61,roll:0},
    {t:3.25,angle:-.12,radius:22,height:12,aim:12.6,fov:49,roll:-.02},
  ],t):desk?register(cast,t,last):retry?retryCam(t):morningCam(t));
  const take=shotAccent(shot,T.CAPTIONS,t);
  applyCamera(camera,{...take.frame(view,last ? 1.45 : .64),fps:T.FPS},frame);camera.updateMatrixWorld(true);
  refineCast(cast,camera,shot.id);
  set.update(desk?(last?t+T.byId("s20").dur:t)-enter:retry?t+T.byId("s18").dur:t);
  reviewShot(frame,camera,()=>{
    const phone=room && !retry && t>=W.phone && t<W.reaction;
    return home || !showBody || phone || (live && t>=1.92 && t<3.58) ? [] : [rigSubject(hero.rig,"hero")];
  },captionBoxes);
  const face=hero.rig.jointPosition("Neck");
  phones.update(live?t:-1,face,true);
  useFrame(()=>{
    if(live)feed.render(gl,scene,face.clone().add(V(0,-.42,0)),true);
    if(home)(set as ReturnType<typeof estate>).reflect(gl,camera,t);
  },-2);
  const close=last||retry||(live&&t<1.92);
  fx?.focus(close ? face.clone().add(V(0,.48,0)) : view.target,camera,[]);
  const insert=room && !retry && t>=W.phone && t<W.reaction;
  const film=direction.shots[shot.id].film;
  const crown=useMemo(()=>cinema?.film ? victoryCrown() : null,[]);
  useEffect(()=>()=>crown?.dispose(),[crown]);
  crown?.update(live && film?.crown ? t : -1,{camera,head:face.clone().add(V(0,.6,0)),pulse:finish.pulse});
  fx?.film(film && !insert ? {
    look:live || home ? film.look : "dawn", pulse:finish.pulse,
  } : undefined);
  fx?.set({dof:close ? finish.focus(1.45) : 0, grade:live ? .35 : room ? .22 : .28,
    bloom:live ? .49+.16*finish.pulse : home ? .4 : .28,splitTone:room ? .43 : live ? .55 : .31,
    vignette:room ? .27 : .18});
  if (hero.rig.object.visible && showBody) gl.toneMappingExposure *= 1 + (finish.fill-1)*.36;
  const probe=useMemo(()=>rapier?createProbe(rapier,set.root):null,[rapier,set]);
  useEffect(()=>()=>probe?.free(),[probe]);
  if(probe){
    const angle=live?(t<1.92?"mic":t<3.58?"audience":"lights"):home||retry||desk?shot.id:t<W.phone?"alarm":t<W.reaction?"reminder":"flop";
    const motion=motionSample(camera,cast.all,{angle});
    console.log("COLLIDE "+JSON.stringify({frame,shot:shot.id,motion,issues:probe.check(camera,cast.all,{captionBoxes})}));
  }
  return <>
    {crown && <primitive object={crown.root}/>}
    <primitive object={set.root}/>
    <primitive object={phones.root}/>
    <primitive object={feed.fill}/>
    <primitive object={microphone}/>
    <primitive object={hero.tag}/>
    {cast.all.map(p=><primitive key={p.name} object={p.rig.object}/>)}
  </>;
}
