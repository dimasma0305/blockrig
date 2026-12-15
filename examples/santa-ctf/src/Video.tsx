import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender } from "remotion";
import { reviewFaces, editAt, motionSample, refineLimbs, guardBodies, eyePosition, hideForPOV } from "blockrig/video";
import { ShotTransition, SpeedLines, useCaptionLayout } from "blockrig/remotion";
import {accentTrack,auditWeather,cameraKick,exposureMultiplier,shockAt,shotAccent,V} from "blockrig/video";
import { captionFont } from "./kit/Captions";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { applyLook, Captions, Soundtrack, Vignette, DebugOverlay, applyCamera, useAssetLibrary, type AssetLibrary } from "./kit";
import { rigSubject } from "blockrig/video";
import { ASSETS } from "./world/assets";
import { createProbe, loadRapier } from "./kit/collide";
import { usePost, POST_DEFAULTS } from "./kit/post";
import { useRobloxCast, type RobloxCast } from "./cast/roblox";
import { T, cinema, direction, fixFor } from "./story";
import { buildCast, refineView } from "./cast/characters";
import { fabricFinish, contactShadows, renderQuality, type RenderQuality } from "blockrig/video";
import {captureBody} from "blockrig/physics";
import {winterPhysics} from "./direction/physics";

// roblox: Roblox items (default once downloaded); collide: log staging problems per frame (npm run collide)
export type VideoProps = { debug?: boolean; roblox?: boolean; collide?: boolean; post?: boolean; quality?: RenderQuality; capture?:boolean; physics?:boolean };

import { hat,workshop,S,K } from "./world/Workshop";
import {direct,keyContact,verdictAt} from "./direction/Christmas";
import {bridge} from "./world/Bridge";
import {bedroom} from "./world/Bedroom";
import {directWake} from "./direction/Wake";
import {directBridge,railHands} from "./direction/Bridge";
import {aurora,bpm} from "./world/Aurora";
import {directAurora,pov} from "./direction/Aurora";
import {speakersOf} from "blockrig/video";

const danceLights=accentTrack(Array.from({length:8},(_,i)=>({
  time:i*60/bpm,strength:i%2?.54:1
})),{attack:.06,release:.32});
const accepted=accentTrack([{time:verdictAt}],{attack:0,release:.43});

const tags=speakersOf(T,{mom:{name:"MOMMY",colour:"#ffb9dd"},kai:{name:"KAI",colour:"#62fbd0"}});
function Scene({lib,captionBoxes,rb,rapier,post=true,quality,capture,physics}:{
  capture?:boolean;physics:boolean;
  captionBoxes?:import("blockrig/video").CaptionBox[];lib:AssetLibrary;rb:RobloxCast|null;rapier:any;post?:boolean;quality?:RenderQuality
}){
  const frame=useCurrentFrame(),{shot,local,p}=T.shotAt(frame/T.FPS);
  const {gl,scene,camera}=useThree() as any;
  const budget=useMemo(()=>renderQuality(quality),[quality]);
  const fx=usePost({...POST_DEFAULTS,...budget.post,ao:1.2,grade:.31,aoRadius:.96},post);
  const world=useMemo(()=>workshop(lib),[lib]);
  const park=useMemo(aurora,[]);
  const room=useMemo(()=>bedroom(lib),[lib]);
  const river=useMemo(()=>bridge(lib),[lib]);
  useEffect(()=>()=>river.dispose(),[river]);
  useEffect(()=>()=>room.dispose(),[room]);
  const encore=shot.location==="aurora",awake=shot.location==="bedroom",city=shot.location==="bridge";
  const stage=awake?room:city?river:encore?park:world;
  useEffect(()=>()=>park.dispose(),[park]);
  const cast=useMemo(()=>{
    const people=buildCast(rb);
    for(const actor of [people.hero,people.sister])fabricFinish(actor.rig,lib.pbr("fabric",{repeat:[2,2]}),{strength:.46});
    return people;
  },[rb,lib]);
  const cap=useMemo(hat,[]);
  const winter=useMemo(()=>winterPhysics(park),[park]);
  useEffect(()=>()=>winter.dispose(),[winter]);
  const contacts=useMemo(()=>contactShadows([cast.sister.rig,cast.hero.rig]),[cast]);
  useEffect(()=>()=>{contacts.dispose();world.confetti.dispose();world.pc.keys.dispose()},[world,contacts]);
  const id=shot.id,fix=fixFor(shot);
  const plan=direction.shots[id];
  const viewer=plan.pov ? cast[plan.lead] : undefined;
  useLayoutEffect(()=>viewer && hideForPOV(viewer.rig,plan.pov));
  cap.visible=!awake&&id!=="gone"&&viewer!==cast.sister;
  let view=awake?directWake(room,cast,shot,local,p):city?directBridge(cast,shot,local,p,cap):encore?directAurora(park,cast,shot,local,p,cap):direct(world,cast,shot,local,p,cap);
  if(["wtf","stats","team","ask","punch"].includes(id)){
    const accent=shotAccent(shot,T.CAPTIONS,local);
    view=accent.frame(view,id==="ask"?.55:.85);
    if(accent.cue!==undefined&&(id==="punch"||id==="wtf"))
      view=cameraKick(view,local-accent.cue,{amount:.18,roll:id==="wtf"?-.03:.022});
  }
  if(id==="wake")view=cameraKick(view,local-.47,{amount:.24,roll:.025,duration:.34});
  const insert=["wish","win","gone","solo"].includes(id);
  const onHer=city||pov(id)||shot.speaker==="reader"||shot.speaker==="mom"||id==="stare";
  const lead=plan.pov?.target ? cast[plan.pov.target] : onHer?cast.sister:cast.hero;
  if(!insert&&!viewer){
    view.fov*=fix.zoom??1;
    view.pos.sub(view.target).applyAxisAngle(new THREE.Vector3(0,1,0),fix.yaw??0).add(view.target);
  }
  applyCamera(camera,{...view,fps:T.FPS},frame);
  camera.updateMatrixWorld(true);
  const now=frame/T.FPS;
  const dance=id==="duet"||id==="pose";
  const pulse=dance?danceLights(now-T.byId("duet").start):0;
  const weather=[];
  if(city||encore){
    const time=now-T.byId("spark").start;
    if(city)river.update(time);
    const field=city?river.snow:park.snow;
    const draw=(cam:THREE.Camera)=>field.update(city?{snow:.62,wind:.19}:{snow:.87,wind:.16},time,cam);
    if(rapier)weather.push(auditWeather(field.root,camera,draw,{area:city?36:51}));
    else draw(camera);
  }
  if(awake)room.update(now-T.byId("wake").start);
  if(encore)park.halos.forEach((halo,i)=>{
    const actor=i?cast.sister:cast.hero;
    const time=id==="pose"||id==="duet"?shot.start+local-T.byId("duet").start:-1;
    halo.update(time,{camera,position:actor.rig.object.position,strength:id==="pose"?.85:.36});
  });
  for(const actor of cast.all)if(actor!==viewer)refineView(actor,camera,frame,
    (viewer&&encore)||id==="duet"?{lockedArms:["Left","Right"]}:undefined);
  const limbs=refineLimbs(cast.all);
  const solids=city?[river.solids,river.rails]:awake?[room.root]:encore?[park.solids]:[world.root];
  const body=guardBodies(cast.all,{solids,maxMove:.24,locked:name=>name===viewer?.name,
    allow:({who,part,otherPart,object,amount})=>
      (awake&&who==="hero"&&((object==="Blanket"&&(/Leg|Foot/.test(part)||(!/Head|UpperArm/.test(part)&&amount<.42)))||
        (object==="Pillow"&&amount<(part==="Head"?.4:.24))))||
      (object==="Seat"&&who==="sister"&&part.endsWith("UpperLeg")&&amount<.19)||
      (object==="Wish"&&part.endsWith("Hand")&&amount<.15)||
      (encore&&!!viewer&&part.endsWith("Hand")&&!!otherPart?.endsWith("Hand")&&amount<.23)
  });
  if(capture){
    const contact=cast.sister.rig.object.userData.contact;
    const seated=["spark","lap","flex"].includes(id);
    console.log("PHYSICS "+JSON.stringify({frame,id,p:cap.position.toArray(),q:cap.quaternion.toArray(),
      feet:contact?.plants?.map((x:any)=>({id:x.id,p:x.target.toArray(),joint:x.joint})),
      ...(seated&&{sister:captureBody(cast.sister.rig),hero:captureBody(cast.hero.rig)})}));
  }
  winter.update(physics&&(encore||city),id,frame,cap);
  const faces=insert?[]:[viewer ? {name:lead.name,head:eyePosition(lead.rig)} : rigSubject(lead.rig,lead.name)];
  if(cinema?.review)console.log("CINE "+JSON.stringify({frame,faces:reviewFaces(camera,faces),captions:captionBoxes??[]}));
  contacts.update();
  applyLook(gl);
  gl.toneMappingExposure=1.02*exposureMultiplier((fix.ev??0)+.085*pulse);
  if(encore)park.reflection.update(gl,camera,[park.villageRoot,park.love,cast.hero.rig.object,cast.sister.rig.object,cap],{
    seconds:now,strength:.8,ripple:.025,
    weight:root=>root===park.villageRoot?.32:root===park.love?.56:1
  });
  scene.environment=lib.sky("night");
  scene.environmentIntensity=city?.14:awake?.23:.29;
  const focal=faces[0]?.head??view.target;
  fx?.set({bloom:city?.78:encore?.52:.43,bloomThreshold:1.34,splitTone:.32,dof:insert?0:city?2.1:encore?1.58:(fix.softness??3)*.74,grade:.27,vignette:.19});
  fx?.film(insert?undefined:{look:awake||city?"twilight":onHer?"dawn":"twilight",strength:.58,pulse:editAt(plan,local,shot.dur).pulse});
  const pair=dance?[eyePosition(cast.hero.rig),eyePosition(cast.sister.rig)]:[];
  const pull=id==="list"?{from:world.list.getWorldPosition(V(0,0,0)),progress:local/.46,range:1.2}:
    id==="wake"?{from:room.cover.getWorldPosition(V(0,0,0)),progress:local/.48,range:1.8}:undefined;
  fx?.focus(focal,camera,pair,pull);
  fx?.impact(id==="win"?shockAt(camera,world.pc.screen.getWorldPosition(V(0,0,0)),local-verdictAt,
    {life:.29,speed:7,strength:.46}):undefined);
  const probe=useMemo(()=>rapier?createProbe(rapier,stage.solids):null,[rapier,stage]);
  useEffect(()=>()=>probe?.free(),[probe]);
  if(probe){
    const key=id==="win"?world.pc.submit(local):undefined;
    const motion=motionSample(camera,cast.all,{limbs,hands:id==="rail"
      ?railHands(p).map(({side,target})=>({who:cast.sister.name,side,target}))
      :key&&key.depth>0?[{
      who:cast.hero.name,side:"Right",target:key.target,contact:keyContact
    }]:[]});
    const issues=probe.check(camera,cast.all,{captionBoxes,viewer:viewer?.rig,seatLegs:true});
    console.log("COLLIDE "+JSON.stringify({frame,shot:id,motion,issues,weather,body}));
  }
  return <>
    <color attach="background" args={[city?"#100f22":"#132443"]}/>
    {awake?<><hemisphereLight args={["#e5eaff","#aa91aa",1.11]}/>
      <directionalLight position={[4,7,-4]} color="#ffe2b1" intensity={2.52} castShadow
        shadow-mapSize={[1536,1536]} shadow-camera-left={-9} shadow-camera-right={9}
        shadow-camera-top={9} shadow-camera-bottom={-9} shadow-normalBias={.024}/>
      <pointLight position={[-2.15,5.63,3]} color="#a8dfff" intensity={27} distance={10}/>
      <pointLight position={[4.6,4.5,-1.4]} color="#ffbb74" intensity={13} distance={9}/>
    </>:city?<><fog attach="fog" args={["#231e3b",19,81]}/>
      <hemisphereLight args={["#9bafff","#77404a",.81]}/>
      <directionalLight position={[-2,6,4]} color="#ffcc9e" intensity={1.39}/>
      <directionalLight position={[3,2,-4]} color="#84acff" intensity={1.08}/>
      <pointLight position={[7.4,4.6,1]} color="#ffe4cd" intensity={19} distance={10}/>
      <pointLight position={[3.12,6.6,-7]} color="#ff9542" intensity={49} distance={13}/>
      <pointLight position={[2.93,6.25,1]} color="#ff9849" intensity={39} distance={12}/>
      <pointLight position={[-3,4.8,3]} color="#ff5359" intensity={24} distance={11}/>
    </>:encore?<><fog attach="fog" args={["#473866",12,55]}/>
      <hemisphereLight args={["#e0efff","#d596da",1.24]}/>
      <directionalLight position={[-4,9,6]} intensity={1.74} color="#fff0d5"/>
      <directionalLight position={[2,4,-5]} intensity={2.26} color="#83caff"/>
      <pointLight position={[-15,5,3]} intensity={25} color="#ff995e" distance={9}/>
      <pointLight position={[-4,4,-10]} intensity={32+19*pulse} color="#5efffc" distance={10}/>
      <pointLight position={[4,4,-11]} intensity={32+19*pulse} color="#ff5087" distance={10}/>
    </>:<>
    <hemisphereLight args={["#ffe3d1","#d08f86",1.05]}/>
    <directionalLight position={[-4,9,6]} intensity={1.54*(fix.fill??1)} color="#ffe3bf" castShadow
      shadow-mapSize={[1536,1536]} shadow-camera-left={-10} shadow-camera-right={10}
      shadow-camera-top={10} shadow-camera-bottom={-10} shadow-normalBias={.026} shadow-bias={-.0002}/>
    <pointLight position={[S-1.8,4.45,2.76]} color={shot.speaker==="mom"?"#ff9cbf":"#ff883d"} intensity={shot.speaker==="mom"?16:12} distance={8}/>
    <pointLight position={[K,4.12,1.7]} color={id==="punch"||id==="win"?"#45ffb5":"#66beff"} intensity={4.5+(id==="win"?7*accepted(local):0)} distance={6}/>
    <pointLight position={[.1,6.4,-3]} color="#739eff" intensity={54} distance={13}/>
    <pointLight position={[S-2,5,-2.65]} color="#ffad33" intensity={30} distance={8}/>
    </>}
    <primitive object={stage.root}/>
    <primitive object={winter.powder}/>
    <primitive object={contacts.root}/>
    <primitive object={cap}/>
    {cast.all.map(a=><primitive key={a.name} object={a.rig.object}/>)}
  </>;
}

/** Rapier for the collision check: undefined while loading, null when off. */
function useRapier(enabled: boolean) {
  const [r, setR] = useState<any>(enabled ? undefined : null);
  const [handle] = useState(() => (enabled ? delayRender("Loading Rapier") : null));
  useEffect(() => { if (handle !== null) loadRapier().then((x) => { setR(x); continueRender(handle); }).catch((e) => cancelRender(e)); }, [handle]);
  return r;
}

export const Video: React.FC<VideoProps> = ({ debug, roblox, collide, post, quality, capture, physics=true }) => {
  const { width, height } = useVideoConfig();
  const now=useCurrentFrame()/T.FPS, caption = T.captionAt(now);
  const shot=T.shotAt(now).shot;
  // Keep the spoken syllables timed separately while rendering the meme spelling.
  const line = caption && /FINE SHYT/.test(caption.text) ? {
    ...caption,text:caption.text.replace("FINE SHYT","FINESHYT"),
    highlight:"FINESHYT",wordStarts:caption.wordStarts?.slice(0,-1)
  } : caption;
  const abovePrint=shot.speaker==="reader"&&shot.id!=="wish";
  const layout = useCaptionLayout({...T,captionAt:()=>line}, captionFont, { top:abovePrint?.143:shot.id==="wish"?.756:fixFor(shot).top??.697,speakers:tags,emphasis:true,holdHighlight:true });
  // downloaded models, skies and textures: loaded before the canvas mounts (delayRender holds the render), because
  // ThreeCanvas only redraws on frame changes, not on state changes inside it
  const lib = useAssetLibrary(ASSETS);
  const rb = useRobloxCast(!!roblox); // undefined while loading, null when off
  const rapier = useRapier(!!collide);
  return (
    <AbsoluteFill style={{ background: "#0b0d14" }}>
      {layout !== undefined && lib && rb !== undefined && rapier !== undefined && <ThreeCanvas key={quality ?? "high"} width={width} height={height} shadows dpr={1}
        gl={{ antialias: post === false, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: true }}
        camera={{ fov: 50, near: 0.3, far: 2000, position: [0, 10, 30] }}>
        <Scene captionBoxes={layout?.boxes} quality={quality} lib={lib} rb={rb} rapier={rapier} post={post !== false} capture={capture} physics={physics&&!capture&&!!roblox} />
      </ThreeCanvas>}
      <Vignette strength={.24} />
      {shot.id==="punch"&&<SpeedLines strength={.66*shotAccent(shot,T.CAPTIONS,now-shot.start).weight}
        colour="152,255,216" count={64} seed={25}/>}
      <ShotTransition timeline={T} cues={[
        ...["lap","chase","sway","wake"].map(to=>({to,kind:"flare" as const,colour:"#ffafd3",strength:to==="wake"?.76:.34,before:0,after:.126})),
        {to:"gone",kind:"dip",colour:"#fff3de",strength:.87,before:.12,after:.085}
      ]}/>
      <Captions speakers={tags} highlight={shot.speaker==="kai"?"#74ffe1":"#ffe674"} captions={T.CAPTIONS} layout={layout} />
      <Soundtrack timeline={T} />
      {debug ? <DebugOverlay timeline={T} /> : null}
    </AbsoluteFill>
  );
};
