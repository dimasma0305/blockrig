// The video: a ThreeCanvas with the city, the cast and the camera; the shot's weather (rain, lightning);
// glitch cuts, scanlines and a vignette; captions; narration and music; the debug overlay when { debug: true }.
import { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender } from "remotion";
import {audience,filmFans,liveFeed,phoneCut} from "./world/Fans";
import {ShotTransition} from "blockrig/remotion";
import {reviewShot, shotFinish} from "./direction/cinematic";
import {AfterShow} from "./direction/AfterShow";
import {encore} from "./direction/cues.js";
import {angles} from "./direction/CrowdSurf";
import {particleBurst,V} from "blockrig/video";
import { motionSample, type WeatherReview } from "blockrig/video";
import { useCaptionLayout } from "blockrig/remotion";
import { captionFont } from "./kit/Captions";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CAPTION_TOP, Captions, Soundtrack, Vignette, Scanlines, GlitchCut, LightningFlash, DebugOverlay, useAssetLibrary, type AssetLibrary } from "./kit";
import { ASSETS } from "./world/assets";
import { useRobloxCast, type RobloxCast } from "./cast/roblox";
import { createProbe, loadRapier } from "./kit/collide";
import { usePost, POST_DEFAULTS } from "./kit/post";
import { T, WIN_BPM, daylightAt, weatherAt, cinema, direction } from "./story";
import { buildCast, refineCast } from "./cast/characters";
import { stillwater } from "./world/Stillwater";
import { poseEcho, fabricFinish, contactShadows, localReflection, renderQuality, type RenderQuality } from "blockrig/video";
import { PX, STREET } from "./world/layout";
import { shieldShock } from "./world/Volley";
import { buildWorld } from "./world/World";
import { perform } from "./direction/performance";
import { gust, rimHit, impact, rush, echoHit } from "./direction/Finale";
import { eyeFlare } from "./direction/Impact";
import { cameraFor, insertAt } from "./direction/camera";
import { shotAccent, applyCamera, guardShot, rigSubject, shotClock, victoryCrown, heroAura, eclipseAura, smooth, humanScale, subjectLights } from "blockrig/video";

// In wide shots the crowd fills the lower third. Use the same band for the captions and the staging check.
const runCaptions = T.CAPTIONS.filter(c => c.shot === "s09");
const ending = T.CAPTIONS.filter(c => c.shot === "s14");
function captionTop(id: string, time: number) {
  if (id === "s19" || id === "s21") return .746;
  if (id === "s10" || id === "s13") return 0.74; // clear the hands at the terminal and the crouch before the jump
  // As he passes the barrier the professionals enter from the top. Change bands only between phrases.
  if (id === "s09") return time >= runCaptions[1]?.start && time < runCaptions[2]?.start ? .628 : .085;
  if (id === "s20") return .13;
  if (id === "s14" && time >= ending[2]?.start) return 0.1;
  return ["s05", "s07", "s08", "s12"].includes(id) ? 0.14 : CAPTION_TOP;
}

// collide: log staging problems per frame (npm run collide)
// roblox: Roblox hair and faces (the default once downloaded: Roblox allows its items in videos)
export type VideoProps = { debug?: boolean; collide?: boolean; roblox?: boolean; post?: boolean; quality?: RenderQuality };

function Scene({ lib, captionBoxes, rapier, rb, post = true, quality }: { captionBoxes?: import("blockrig/video").CaptionBox[]; lib: AssetLibrary; rapier: any; rb: RobloxCast | null; post?: boolean; quality?: RenderQuality }) {
  const frame = useCurrentFrame(), time = frame / T.FPS;
  const budget = useMemo(() => renderQuality(quality), [quality]);
  const fx = usePost({ ...POST_DEFAULTS, ...budget.post, grade: 0.32, vignette: 0 }, post);
  const { camera, gl, scene } = useThree() as any;
  const cast = useMemo(() => {
    const actors = buildCast(rb);
    const denim = lib.pbr("fabric", { repeat: [2, 2] });
    for (const actor of [actors.hero, ...actors.pros]) {
      fabricFinish(actor.rig, denim, { strength: .64 });
    }
    return actors;
  }, [rb, lib]);
  const world = useMemo(() => buildWorld(gl, scene, lib, humanScale(cast.hero.rig), {
    ...budget.shadows,
    transmission: { skin: cast.all.flatMap(({ rig }) => [rig.parts.Head, rig.parts.LeftHand, rig.parts.RightHand].filter(Boolean)) },
  }), [gl, scene, lib, cast, budget]);
  const assetIssues = useMemo(() => rapier ? world.audit() : [], [world, rapier]);
  useEffect(() => () => world.dispose(), [world]);
  const contacts = useMemo(() => contactShadows(cast.all.map(q => q.rig)), [cast]);
  useEffect(() => () => contacts.dispose(), [contacts]);
  const wetFloor = useMemo(() => {
    const layer = localReflection({ width: 54, height: 46, resolution: quality === "draft" ? 192 : quality === "cinematic" || quality === "ultra" ? 640 : 448, blur: 1.16 });
    layer.mesh.rotation.x = -Math.PI/2;
    layer.mesh.position.set(PX, .023, 1);
    return layer;
  }, [quality]);
  useEffect(() => () => wetFloor.dispose(), [wetFloor]);
  const aura = useMemo(() => T.SHOTS.some(s => s.aura != null) ? heroAura({ bpm: WIN_BPM }) : null, []);
  useEffect(() => () => aura?.dispose(), [aura]);
  const { shot, local, p } = T.shotAt(time);
  const finish = shotFinish(shot,local);
  const flare = useMemo(eyeFlare, []);
  useEffect(() => () => flare.dispose(), [flare]);
  const finale = shot.id === "s15";
  const walk = finale && shot.location === "street";
  const surfing=walk && local>=encore.start;
  const field=useMemo(()=>audience(false,cast.hero.face),[cast]);
  useEffect(()=>()=>field.dispose(),[field]);
  const feed=useMemo(()=>liveFeed(cast.hero),[cast]);
  const phones=useMemo(()=>filmFans(cast.crowd.slice(4,12),feed.screen),[cast,feed]);
  useEffect(()=>()=>{phones.dispose();feed.dispose();},[phones,feed]);
  const paper=useMemo(()=>[-1,1].map(side=>particleBurst({count:170,speed:7.4,life:3.2,size:.126,seed:927+side,
    colors:["#ffb43c","#74fbed","#ffe08a","#fffadd"],spread:.58,up:7,
    acceleration:V(0,-10.4,0),delay:.66})),[]);
  useEffect(()=>()=>paper.forEach(burst=>burst.dispose()),[paper]);
  const beat = local * WIN_BPM / 60;
  const echo = useMemo(() => poseEcho(cast.hero.rig.object, {
    spacing:.115, depthBias:1.3, colors:["#ffe4a5","#78ddff"],
  }), [cast]);
  useEffect(() => () => echo.dispose(), [echo]);
  const moon = finale && shot.location === "moon", flying = finale && shot.location === "eclipse";
  const water = useMemo(() => moon ? stillwater(cast.hero.rig) : null, [moon, cast]);
  useEffect(() => () => water?.dispose(), [water]);
  const eclipse = useMemo(() => flying ? eclipseAura({ bpm: WIN_BPM }) : null, [flying]);
  useEffect(() => () => eclipse?.dispose(), [eclipse]);
  world.root.visible = !(moon || flying);
  const clock = shotClock(shot, local);
  const lights = useMemo(() => subjectLights(scene, { rimColour: "#41e8ff" }), [scene]);
  useEffect(() => () => lights.dispose(), [lights]);
  const groups = { hero: [cast.hero], baker: [cast.baker], kids: cast.kids, pros: cast.pros, crowd: cast.crowd };
  const featured = Object.keys(shot.faces).flatMap(key => groups[key as keyof typeof groups] ?? []);
  const subjects = () => featured.filter(c => c.rig.object.visible).map(c => rigSubject(c.rig, c.name));
  // guardShot samples the whole shot once, then poses the requested frame last.
  let pose!: ReturnType<typeof perform>;
  const chase = shot.id === "s09";
  const insert = insertAt(shot)/shot.dur;
  const view = guardShot("ctf:" + shot.id + ":" + shot.location + ":" + shot.dur + ":" + !!rb, p, q => {
    const at = q * shot.dur;
    pose = perform(shot, at, q, shotClock(shot, at), cast, !!rapier);
    const people = cast.all.map(c => c.rig.object).filter(o => o.visible);
    const base = cameraFor(shot, q, at, cast, world.screen);
    const cam = ["s02","s03","s04","s06","s08","s13"].includes(shot.id)
      ? shotAccent(shot,T.CAPTIONS,at).frame(base,shot.id==="s04"?1.65:1) : base;
    return { cam:finish.lens(cam), opts: { protectLens: chase || shot.id === "s01", solids: moon || flying ? [] : [world.root], people, faces: finale || shot.id==="s14" ? [] : (shot.id === "s08" || (shot.id === "s12" && q >= insert)) ? [rigSubject(cast.pros[2].rig)] : subjects() } };
  }, { samples: chase ? 32 : 12, cuts: walk ? angles.map(t=>t/shot.dur).filter(q=>q<1) : insert>0 && insert<1 ? [insert] : [] });
  applyCamera(camera, { ...view, fps: T.FPS }, Math.round(clock * T.FPS));
  camera.updateMatrixWorld(true);
  echo.update(local, walk ? .36*echoHit(local) : 0, t => {
    pose = perform(shot, t, t/shot.dur, shotClock(shot,t), cast);
  });
  refineCast(cast, camera, shot.id);
  field.update(surfing?local:-1,pose.confettiZ);
  phones.update(surfing?local:-1,pose.focus.clone().add(V(0,.68,0)));
  useFrame(()=>{
    if(surfing)feed.render(gl,scene,pose.focus.clone().add(V(0,.9,0)),false);
  },-2);
  paper.forEach((burst,i)=>{
    burst.root.position.set(i?3.95:-3.95,3.8,pose.confettiZ);
    burst.update(surfing ? local-encore.catch+.22-.1*i : -1);
  });
  const streak = walk ? rush(local) : 0;
  fx?.impact(walk ? {
    time:local, center:[.5,.57], lines:.72*streak, fringe:.6*streak, contrast:.81*impact(local),
  } : shot.id === "s07" ? shieldShock(camera, local) : undefined);
  aura?.update(shot.aura == null || !cast.hero.rig.object.visible ? -1 : local - shot.aura, {
    position: cast.hero.rig.object.position, camera,
    strength: cinema && !direction.shots[shot.id].locked && shot.aura != null ? smooth((local-shot.aura)/.14) : 1,
  });
  // Follow the subject of each angle, excluding off-camera bystanders and screen inserts.
  reviewShot(frame,camera,()=>{
    if (shot.id==="s11" || (surfing && phoneCut(local))) return [];
    if (shot.id==="s08" || (shot.id==="s12" && p>=insert)) return [rigSubject(cast.pros[2].rig,"lead pro")];
    if (shot.id==="s14" && p>=insert) return [rigSubject(cast.hero.rig,"hero")];
    return subjects();
  },captionBoxes);
  const heads = subjects().map(s => s.head);
  const focalPoints = shot.id === "s02" ? [...heads, world.receipt.getWorldPosition(new THREE.Vector3())] : heads;
  // Keep the text insert and the establishing shots sharp from edge to edge.
  fx?.set({ dof: ["s01", "s05", "s07", "s08", "s11", "s12", "s14"].includes(shot.id) ? 0 : finish.focus(2.2) });
  if (shot.id === "s10") {
    const key = pose.state.keys[0]?.target ?? pose.focus;
    fx?.focus(world.screen.getWorldPosition(new THREE.Vector3()), camera, [], {
      from: key, progress: (p - .62) / .23, range: 1.05,
    });
  } else fx?.focus(view.target, camera, surfing && phoneCut(local) ? [] : focalPoints);
  // Keep the same panorama through a shot, including the clearing rain in s12.
  const stress = shotAccent(shot,T.CAPTIONS,local).weight;
  const storm = weatherAt(shot, 0).rain > 0;
  const film = direction.shots[shot.id].film;
  const crown = useMemo(() => cinema?.film ? victoryCrown() : null, []);
  useEffect(() => () => crown?.dispose(), [crown]);
  // Lift off before the overhead shot. The raised fist carries the cut to the arena.
  if (crown) crown.update(walk && film?.crown ? local : -1, {
    camera, head:cast.hero.rig.jointPosition("Neck").add(new THREE.Vector3(0,.6,0)),
    strength:smooth(local/.26)*smooth((encore.leap+.48-local)/.45),
    pulse:Math.max(rimHit(local),finish.pulse),
  });
  fx?.film(film ? {
    look: shot.id==="s14" ? "triumph" : storm ? "storm" : film.look,
    strength: shot.id==="s10" ? .45 : 1, pulse:finish.pulse,
  } : undefined);
  fx?.set({ splitTone: storm ? .68 : walk ? .44 : .31, grade: storm ? .39 : .32 });
  const weatherReview: WeatherReview[] | undefined = rapier ? [] : undefined;
  world.update(pose.state, clock, pose.focus, { gloss:finish.gloss, audit: weatherReview, gust: walk ? gust(local) : 0, rigs: cast.all.map(c => c.rig), traffic: shot.id === "s01" ? local : -1, weather: weatherAt(shot, p), daylight: daylightAt(shot, p), storm: storm || moon || flying, local, camera, people: cast.all.map(q => q.rig.object) });
  gl.toneMappingExposure *= finish.exposure;
  const glass = useMemo(() => localReflection({ width: 2, height: 1.25, resolution: 512, blur: .8 }), []);
  useEffect(() => () => glass.dispose(), [glass]);
  const reflected = useMemo(() => [world.barriers,...cast.all.flatMap(q => q.laptop
    ? [q.rig.object,q.laptop] : [q.rig.object])], [cast,world]);
  const wet = weatherAt(shot,p).wet;
  contacts.root.visible = !(moon || flying);
  contacts.update({ground: x => x > PX - 65 ? .02 : Math.abs(x) > STREET.roadHalf ? .245 : .025});
  useFrame(() => {
    const floor = ["s05","s06","s07","s08","s09","s12"].includes(shot.id);
    wetFloor.update(gl,camera,reflected, {
      strength: floor ? (film ? .76 : .53) * wet * finish.gloss : 0, ripple: wet, puddles: wet * .86, seconds: clock,
    });
    // Keep text legible on the square-on reveal. Only the typing view catches the hands.
    world.screen.getWorldPosition(glass.mesh.position);
    world.screen.getWorldQuaternion(glass.mesh.quaternion);
    glass.mesh.translateZ(.003);
    glass.update(gl,camera,[cast.hero.rig.object],{strength: shot.id === "s10" ? .14 : 0});
  }, -1);
  const targets = shot.id === "s10" ? [pose.focus] : heads;
  water?.update(beat);
  flare.update(cast.hero.rig.head, moon || flying ? beat : -1);
  eclipse?.update(local, camera, {
    position: cast.hero.rig.jointPosition("Neck").add(new THREE.Vector3(0, -.44, 0)),
    spread: smooth((beat - 7.95) / 1.55) * (.96 + .04*Math.cos(beat*2.8)),
    halo: .6 * smooth((beat - 9.6) / 1.3),
    wave: smooth((beat - 8) / 1.31),
    lightning: beat >= 8 ? .94 * Math.exp(-2 * (beat-8)) : .05,
    fire: 0, yaw: cast.hero.rig.object.rotation.y, roll: view.roll,
  });
  if (moon || flying) {
    scene.backgroundIntensity = .036;
    scene.environmentIntensity = .08;
    fx?.set({ bloom: .56, dof: 0, vignette: .32 });
  } else fx?.set({ bloom: POST_DEFAULTS.bloom + (walk ? .15 * finish.pulse : 0), vignette: 0 });
  lights.update(camera, targets, { night: storm || moon || flying, rim: moon ? "#ff3022" : flying ? "#59d6ff" : walk ? "#ffd484" : undefined, strength: finish.fill * (moon || flying ? 1 : shot.id === "s10" ? .42 : storm ? .81 : .52) });
  lights.rim.intensity *= 1 + stress*.45 + finish.pulse*.36;
  if (walk) {
    // subjectLights resets the base intensities on every frame.
    lights.rim.intensity *= 1 + 6.2*rimHit(local);
    lights.key.intensity *= 1 + .21*rimHit(local);
  }
  const probe = useMemo(() => rapier ? createProbe(rapier, water?.root ?? eclipse?.root ?? world.root) : null, [rapier, world, water, eclipse, shot.id]);
  useEffect(() => () => probe?.free(), [probe]);
  if (probe) {
    const people = flying ? [{name: cast.hero.name, rig: cast.hero.rig, airborne: true}]
      : surfing && local>=encore.leap ? cast.all.map(c=>c===cast.hero ? {...c,airborne:true} : c) : cast.all;
    const motion=motionSample(camera,people,{
      angle:surfing ? "surf"+angles.filter(t=>t<=local).length : p>=insert ? "reverse" : "main",
      hands:[...pose.grips,...pose.state.keys.map(({side,target})=>({
        who:cast.hero.name,side,target,contact:new THREE.Vector3(0,-.15,-.49),
      }))],
    });
    console.log("COLLIDE " + JSON.stringify({ frame, shot:shot.id, motion, weather:weatherReview,
      issues:probe.check(camera,people,{captionBoxes}).concat(frame===0 ? assetIssues : []) }));
  }
  return (
    <>
      {water && <primitive object={water.root} />}
      {crown && <primitive object={crown.root} />}
      {eclipse && <primitive object={eclipse.root} />}
      <primitive object={feed.fill} />
      <primitive object={phones.root} />
      <primitive object={field.root} />
      {paper.map(burst=><primitive key={burst.root.uuid} object={burst.root} />)}
      <primitive object={echo.root} />
      <primitive object={flare.mesh} />
      <primitive object={contacts.root} />
      <primitive object={glass.mesh} />
      <primitive object={wetFloor.mesh} />
      {aura && <primitive object={aura.root} />}
      <primitive object={world.root} />
      <primitive object={cast.winner} />
      {cast.all.map(q => <group key={q.name}>
        <primitive object={q.rig.object} />
        <primitive object={q.tag} />
        {q.laptop && <primitive object={q.laptop} />}
      </group>)}
    </>
  );
}

function Lightning() {
  const frame = useCurrentFrame(), { shot, local, p } = T.shotAt(frame / T.FPS);
  return <LightningFlash strikes={weatherAt(shot, p).lightning} local={local} />;
}

/** Rapier for the collision check: undefined while loading, null when off. */
function useRapier(enabled: boolean) {
  const [r, setR] = useState<any>(enabled ? undefined : null);
  const [handle] = useState(() => (enabled ? delayRender("Loading Rapier") : null));
  useEffect(() => { if (handle !== null) loadRapier().then((x) => { setR(x); continueRender(handle); }).catch((e) => cancelRender(e)); }, [handle]);
  return r;
}

export const Video: React.FC<VideoProps> = ({ debug, collide, roblox, post, quality }) => {
  const { width, height, fps } = useVideoConfig();
  const time = useCurrentFrame() / fps, { shot, local } = T.shotAt(time);
  const beat = shot.id === "s15" ? local * WIN_BPM / 60 : -1;
  const layout = useCaptionLayout(T, captionFont, { emphasis:true, top:shotFinish(shot,local).caption ?? (shot.id==="s12" && local>=insertAt(shot) ? .677 : captionTop(shot.id,time)),
    size: shot.id==="s09" ? 83 : undefined, holdHighlight:["s04","s12","s13","s21"].includes(shot.id) });
  const ink = beat >= 8 && beat < 8.06 && shot.location !== "street";
  const after=["s16","s17","s18","s19","s20","s21"].includes(shot.id);
  const iris = shot.id === "s14" ? smooth((local - shot.dur + 0.49) / 0.48) : 0;
  const lib = useAssetLibrary(ASSETS); // downloaded models and textures, loaded before the canvas mounts
  const rapier = useRapier(!!collide);
  const rb = useRobloxCast(!!roblox); // undefined while loading, null when off
  return (
    <AbsoluteFill style={{ background: "#060a1e" }}>
      <AbsoluteFill style={{ filter: ink ? "grayscale(1) contrast(4) invert(1)" : iris ? `grayscale(${iris}) contrast(${1 + iris * 0.5})` : undefined }}>
      {layout !== undefined && lib && rapier !== undefined && rb !== undefined && <ThreeCanvas key={quality ?? "high"} width={width} height={height} shadows dpr={1}
        gl={{ antialias: post === false, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: true }}
        camera={{ fov: 50, near: 0.05, far: 1200, position: [0, 10, 30] }}>
        {after ? <AfterShow captionBoxes={layout?.boxes} quality={quality} lib={lib} rapier={rapier} rb={rb} post={post !== false}/>
          : <Scene captionBoxes={layout?.boxes} quality={quality} lib={lib} rapier={rapier} rb={rb} post={post !== false} />}
      </ThreeCanvas>}
      </AbsoluteFill>
      {iris > 0 && <AbsoluteFill>
        {[true, false].map(top => <div key={String(top)} style={{ position: "absolute", width: "100%", height: iris * (top ? 403 : 885), background: "#03020c", ...(top ? { top: 0 } : { bottom: 0 }) }} />)}
      </AbsoluteFill>}
      <ShotTransition timeline={T} cues={[
        {to:T.SHOTS[0].id,kind:"flare",loop:true,before:.145,after:.19,colour:"#81deed",strength:.58},
        {to:"s16",kind:"flare",colour:"#b2e6ff",before:.15,after:.22,strength:.66},
        {to:"s17",kind:"flare",colour:"#ffd793",before:.32,after:.35,strength:.75},
        {to:"s18",kind:"blink",before:.17,after:.21,colour:"#141126"},
        {to:"s20",kind:"wipe",before:.14,after:.16,colour:"#102f44"},
      ]} />
      <Lightning />
      {shot.id === "s11" && <Scanlines alpha={0.025} />}
      <Vignette strength={0.26} />
      <GlitchCut timeline={T} shots={["s05", "s07", "s10", "s12"]} />
      <Captions captions={T.CAPTIONS} layout={layout} />

      <Soundtrack timeline={T} />
      {debug ? <DebugOverlay timeline={T} /> : null}
    </AbsoluteFill>
  );
};
