import * as THREE from "three";
import {useEffect,useMemo} from "react";
import {useThree,useFrame} from "@react-three/fiber";
import {useCurrentFrame} from "remotion";
import {V,applyLook,applyCamera,smooth,orbitPath,motionSample,groundRig,FEET,restOn,renderQuality,
  type RenderQuality, type Cam} from "blockrig/video";
import {createProbe} from "../kit/collide";
import {usePost,POST_DEFAULTS} from "../kit/post";
import {T} from "../story";
import {act,place} from "./performance";
import {idle} from "../cast/clips";
import {buildCast,type Cast} from "../cast/characters";
import type {RobloxCast} from "../cast/roblox";
import type {AssetLibrary} from "../kit";
import {liveFeed,filmFans} from "../world/Fans";
import {stadium} from "../world/Stadium";
import {estate,suite} from "../world/Estate";
import {finish,lit} from "../world/ShowPieces";

function mic(){
  const g=new THREE.Group();
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.112,.081,1.33,16),finish("#19162d",.64));
  const capsule=new THREE.Mesh(new THREE.SphereGeometry(.206,18,14),finish("#f2b84a",.65));
  capsule.position.y=.72;
  const band=new THREE.Mesh(new THREE.CylinderGeometry(.123,.123,.088,16),lit("#32ffee",1.56));
  band.position.y=.44;g.add(stem,capsule,band);return g;
}

function sleepingFace(){
  const group=new THREE.Group();
  function line(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,r:number){
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,b,c),12,r,6),finish("#210f22")));
  }
  for(const s of [-1,1])line(V(.14*s,.47,-.642),V(.254*s,.399,-.636),V(.393*s,.49,-.581),.024);
  line(V(-.097,.262,-.627),V(0,.216,-.64),V(.097,.262,-.627),.013);
  return group;
}

function sing(cast:Cast,t:number,microphone:THREE.Group){
  const {hero}=cast,r=hero.rig;
  const beat=(t-.29)*Math.PI*2*110.5/60;
  const wave=Math.sin(beat), bounce=.5+.5*Math.cos(beat);
  const call=smooth((t-1.66)/.61)*(1-smooth((t-3.34)/.42));
  const waveBack=smooth((t-3.76)/.62)*(1-smooth((t-5.1)/.62));
  place(hero,0,5.8,.1+.22*Math.sin(2.58*t));
  act(hero,[{clip:idle}],t,t<.44?"smug":t>5.55?"smug":"grin");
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
    const q=person.rig,b=.5+.5*Math.sin(beat+i*2.16);
    act(person,[{clip:idle}],t+i*.24,i%3===0?"grin":"laugh");
    q.setJoint("UpperTorso",.06,0,.16*Math.sin(beat+i));
    q.setJoint("Neck",.23+.12*b);
    q.setJoint("RightUpperArm",2.33+.38*b,0,.24);
    q.setJoint("RightLowerArm",.31);
    q.setJoint("LeftUpperArm",1.64+1.22*b,0,-.24-.48*b);
    q.setJoint("LeftLowerArm",.39);
    groundRig(q,-2.1,FEET);
  });
}

function sleep(cast:Cast,t:number,eyes:THREE.Group){
  const {hero}=cast,rig=hero.rig;
  place(hero,0,0,0);
  act(hero,[{clip:idle}],t,"neutral");
  const back=smooth((t-.11)/1.83),relax=smooth((t-1.22)/1.08);
  const breath=.034*Math.sin(3.74*t);
  rig.setJoint("UpperTorso",-.09*(1-back)+breath);
  rig.setJoint("Neck",-.18-.22*Math.sin(back*Math.PI),.32*relax,.065);
  for(const [i,side] of ["Left","Right"].entries()){
    rig.setJoint(side+"UpperLeg",1.19*(1-back));
    rig.setJoint(side+"UpperArm",.42-.22*back,0,(i?1:-1)*(.15+.12*back));
    rig.setJoint(side+"LowerArm",.61-.28*back,0,(i?-1:1)*.51);
  }
  rig.object.rotation.x=-.36-1.14*back;
  rig.object.updateMatrixWorld(true);
  const support=restOn(1.7,"mattress");
  rig.object.position.add(V(0,support+.65+.073*back,.13).sub(rig.jointPosition("LowerTorso")));
  rig.object.userData.contact={ground:support,seated:true,x:0,z:.13};
  rig.object.updateMatrixWorld(true);
  eyes.visible=t>=1.46;
  if(eyes.visible&&hero.faceSets)for(const set of Object.values(hero.faceSets))for(const o of set)o.visible=false;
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

type Props={lib:AssetLibrary;rb:RobloxCast|null;rapier:any;quality?:RenderQuality;post:boolean};
export function AfterShow({lib,rb,rapier,quality,post}:Props){
  const frame=useCurrentFrame();
  const {shot,p,local:t}=T.shotAt(frame/T.FPS);
  const live=shot.id==="s16",home=shot.id==="s17",room=shot.id==="s18";
  const {scene,gl,camera}=useThree() as any;
  // Keep the Remotion canvas through the match cut. Scene owns its cascades,
  // while these sets share one lighting setup per shot.
  applyLook(gl);
  scene.backgroundIntensity=1;
  scene.backgroundRotation.y=0;
  const cast=useMemo(()=>buildCast(rb),[rb]),{hero}=cast;
  const feed=useMemo(()=>liveFeed(hero),[hero]);
  const phones=useMemo(()=>filmFans(cast.crowd,feed.screen),[cast,feed]);
  const eyes=useMemo(sleepingFace,[]),microphone=useMemo(mic,[]);
  const set=useMemo(()=>live?stadium(lib,feed.screen):home?estate(lib):suite(lib),[live,home,lib,feed]);
  useEffect(()=>()=>set.dispose(),[set]);
  useEffect(()=>()=>{phones.dispose();feed.dispose();},[phones,feed]);
  const fx=usePost({...POST_DEFAULTS,...renderQuality(quality).post,grade:.24},post);
  scene.background=new THREE.Color(live?"#0a031d":"#121e46");
  scene.fog=new THREE.FogExp2(live?"#33144c":"#253662",live ? .009 : .005);
  scene.environment=lib.sky("day");scene.environmentIntensity=live ? .28 : .21;
  for(const a of cast.all)a.rig.object.visible=false;
  microphone.visible=live;
  if(eyes.parent!==hero.rig.head)hero.rig.head.add(eyes);
  eyes.visible=false;
  if(hero.headset)hero.headset.visible=!room;
  if(live)sing(cast,t,microphone);
  if(room)sleep(cast,t,eyes);
  const view=live?stageCam(t):home?orbitPath(V(0,0,0),[
    {t:0,angle:.18,radius:86,height:19.5,aim:9.4,fov:66,roll:.024},
    {t:1.79,angle:.035,radius:47,height:7.3,aim:7.7,fov:61,roll:0},
    {t:3.25,angle:-.12,radius:22,height:12,aim:12.6,fov:49,roll:-.02},
  ],t):orbitPath(V(2.08*(1-smooth(p*2.2)),0,-1.42-1.08*smooth(p)),[
    {t:0,angle:.35,radius:14.34,height:6.1,aim:3.38,fov:59,roll:.014},
    {t:1.76,angle:.11,radius:7.42,height:10.65,aim:2.46,fov:52,roll:0},
    {t:3.59,angle:-.19,radius:3.51,height:9.16,aim:2.35,fov:44,roll:-.04},
    {t:4.25,angle:-.22,radius:3.39,height:9.1,aim:2.35,fov:44,roll:-.041},
  ],t);
  applyCamera(camera,{...view,fps:T.FPS},frame);camera.updateMatrixWorld(true);
  set.update(t);
  const face=hero.rig.jointPosition("Neck");
  phones.update(live?t:-1,face,true);
  useFrame(()=>{
    if(live)feed.render(gl,scene,face.clone().add(V(0,-.42,0)),true);
    if(home)(set as ReturnType<typeof estate>).reflect(gl,camera,t);
  },-2);
  fx?.set({dof:0,bloom:live ? .44 : .31,splitTone:room ? .48 : .37,vignette:room ? .32 : .18});
  const probe=useMemo(()=>rapier?createProbe(rapier,set.root):null,[rapier,set]);
  useEffect(()=>()=>probe?.free(),[probe]);
  if(probe){
    const angle=live?(t<1.92?"mic":t<3.58?"audience":"lights"):shot.id;
    const motion=motionSample(camera,cast.all,{angle});
    console.log("COLLIDE "+JSON.stringify({frame,shot:shot.id,motion,issues:probe.check(camera,cast.all)}));
  }
  return <>
    <primitive object={set.root}/>
    <primitive object={phones.root}/>
    <primitive object={feed.fill}/>
    <primitive object={microphone}/>
    {cast.all.map(p=><primitive key={p.name} object={p.rig.object}/>)}
  </>;
}
