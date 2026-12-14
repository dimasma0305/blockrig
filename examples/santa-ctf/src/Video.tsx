import { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender } from "remotion";
import { reviewFaces, editAt, motionSample } from "blockrig/video";
import { useCaptionLayout } from "blockrig/remotion";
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

// roblox: Roblox items (default once downloaded); collide: log staging problems per frame (npm run collide)
export type VideoProps = { debug?: boolean; roblox?: boolean; collide?: boolean; post?: boolean; quality?: RenderQuality };

import { hat,workshop,S,K } from "./world/Workshop";
import {direct} from "./direction/Christmas";
import {bridge} from "./world/Bridge";
import {bedroom} from "./world/Bedroom";
import {directWake} from "./direction/Wake";
import {directBridge} from "./direction/Bridge";
import {aurora} from "./world/Aurora";
import {directAurora,pov} from "./direction/Aurora";
import {speakersOf} from "blockrig/video";

const tags=speakersOf(T,{santa:{name:"SANTA",colour:"#ff94a6"},mom:{name:"MOMMY",colour:"#ffb9dd"},kai:{name:"KAI",colour:"#62fbd0"}});
function Scene({lib,captionBoxes,rb,rapier,post=true,quality}:{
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
  const encore=shot.location==="aurora",awake=shot.location==="bedroom",city=shot.location==="bridge";
  const stage=awake?room:city?river:encore?park:world;
  useEffect(()=>()=>park.dispose(),[park]);
  const cast=useMemo(()=>{
    const people=buildCast(rb);
    for(const actor of [people.hero,people.sister])fabricFinish(actor.rig,lib.pbr("fabric",{repeat:[2,2]}),{strength:.46});
    return people;
  },[rb,lib]);
  const cap=useMemo(hat,[]);
  const contacts=useMemo(()=>contactShadows([cast.sister.rig,cast.hero.rig]),[cast]);
  useEffect(()=>()=>{contacts.dispose();world.confetti.dispose()},[world,contacts]);
  const id=shot.id,fix=fixFor(shot);
  cap.visible=!awake&&id!=="gone";
  const view=awake?directWake(room,cast,shot,local,p):city?directBridge(cast,shot,local,p,cap):encore?directAurora(park,cast,shot,local,p,cap):direct(world,cast,shot,local,p,cap);
  const insert=["wish","win","gone","solo"].includes(id);
  const santa=city||pov(id)||shot.speaker==="santa"||shot.speaker==="mom"||id==="stare";
  const lead=santa?cast.sister:cast.hero;
  const plan=direction.shots[id];
  if(!insert){
    view.fov*=fix.zoom??1;
    view.pos.sub(view.target).applyAxisAngle(new THREE.Vector3(0,1,0),fix.yaw??0).add(view.target);
  }
  applyCamera(camera,{...view,fps:T.FPS},frame);
  camera.updateMatrixWorld(true);
  if(encore)park.halos.forEach((halo,i)=>{
    const actor=i?cast.sister:cast.hero;
    const time=id==="pose"||id==="duet"?shot.start+local-T.byId("duet").start:-1;
    halo.update(time,{camera,position:actor.rig.object.position,strength:id==="pose"?.85:.36});
  });
  for(const actor of cast.all)refineView(actor,camera,frame);
  const faces=insert?[]:[rigSubject(lead.rig,lead.name)];
  if(cinema?.review)console.log("CINE "+JSON.stringify({frame,faces:reviewFaces(camera,faces),captions:captionBoxes??[]}));
  contacts.update();
  applyLook(gl);
  gl.toneMappingExposure=1.02*2**(fix.ev??0);
  scene.environment=lib.sky("night");
  scene.environmentIntensity=city?.14:awake?.23:.29;
  const focal=faces[0]?.head??view.target;
  fx?.set({bloom:city?.78:encore?.52:.43,bloomThreshold:1.34,splitTone:.32,dof:insert?0:city?2.1:encore?1.58:(fix.softness??3)*.74,grade:.27,vignette:.19});
  fx?.film(insert?undefined:{look:awake||city?"twilight":santa?"dawn":"twilight",strength:.58,pulse:editAt(plan,local,shot.dur).pulse});
  fx?.focus(focal,camera);
  const probe=useMemo(()=>rapier?createProbe(rapier,stage.solids):null,[rapier,stage]);
  useEffect(()=>()=>probe?.free(),[probe]);
  if(probe){
    const motion=motionSample(camera,cast.all);
    const issues=probe.check(camera,cast.all,{captionBoxes});
    console.log("COLLIDE "+JSON.stringify({frame,shot:id,motion,issues}));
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
      <pointLight position={[-4,4,-10]} intensity={32} color="#5efffc" distance={10}/>
      <pointLight position={[4,4,-11]} intensity={32} color="#ff5087" distance={10}/>
    </>:<>
    <hemisphereLight args={["#ffe3d1","#d08f86",1.05]}/>
    <directionalLight position={[-4,9,6]} intensity={1.54*(fix.fill??1)} color="#ffe3bf" castShadow
      shadow-mapSize={[1536,1536]} shadow-camera-left={-10} shadow-camera-right={10}
      shadow-camera-top={10} shadow-camera-bottom={-10} shadow-normalBias={.026} shadow-bias={-.0002}/>
    <pointLight position={[S-1.8,4.45,2.76]} color={shot.speaker==="mom"?"#ff9cbf":"#ff883d"} intensity={shot.speaker==="mom"?16:12} distance={8}/>
    <pointLight position={[K,4.12,1.7]} color={id==="punch"?"#45ffb5":"#66beff"} intensity={4.5} distance={6}/>
    <pointLight position={[.1,6.4,-3]} color="#739eff" intensity={54} distance={13}/>
    <pointLight position={[S-2,5,-2.65]} color="#ffad33" intensity={30} distance={8}/>
    </>}
    <primitive object={stage.root}/>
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

export const Video: React.FC<VideoProps> = ({ debug, roblox, collide, post, quality }) => {
  const { width, height } = useVideoConfig();
  const now=useCurrentFrame()/T.FPS, caption = T.captionAt(now);
  const shot=T.shotAt(now).shot;
  // Keep the spoken syllables timed separately while rendering the meme spelling.
  const line = caption && /FINE SHYT/.test(caption.text) ? {
    ...caption,text:caption.text.replace("FINE SHYT","FINESHYT"),
    highlight:"FINESHYT",wordStarts:caption.wordStarts?.slice(0,-1)
  } : caption;
  const abovePrint=shot.speaker==="santa"&&shot.id!=="wish";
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
        <Scene captionBoxes={layout?.boxes} quality={quality} lib={lib} rb={rb} rapier={rapier} post={post !== false} />
      </ThreeCanvas>}
      <Vignette strength={.24} />
      {["lap","chase","sway","wake"].includes(shot.id)&&<AbsoluteFill style={{
        background:"radial-gradient(ellipse,#fff9ed,#ffafd3)",opacity:(shot.id==="wake"?.76:.34)*Math.max(0,1-(now-shot.start)/.126)**2
      }}/>}
      {shot.id==="reach"&&<AbsoluteFill style={{background:"#fff3de",opacity:.87*Math.max(0,1-(shot.start+shot.dur-now)/.12)**2}}/>}
      <Captions speakers={tags} highlight={shot.speaker==="kai"?"#74ffe1":"#ffe674"} captions={T.CAPTIONS} layout={layout} />
      <Soundtrack timeline={T} />
      {debug ? <DebugOverlay timeline={T} /> : null}
    </AbsoluteFill>
  );
};
