// The video: a ThreeCanvas with the world, the cast and the camera, then the 2D layers (lightning, vignette,
// glitch cuts, captions), the soundtrack, and the debug overlay when { debug: true }.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender } from "remotion";
import { reviewFaces, editAt, motionSample, refineLimbs, guardBodies, eyePosition, hideForPOV, type WeatherReview } from "blockrig/video";
import { useCaptionLayout } from "blockrig/remotion";
import { captionFont } from "./kit/Captions";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ShotTransition } from "blockrig/remotion";
import { applyLook, Captions, Soundtrack, Vignette, LightningFlash, DebugOverlay, applyCamera, shotClock, useAssetLibrary, type AssetLibrary } from "./kit";
import { applyHaze, HAZE, guardShot, rigSubject, smooth, victoryCrown, heroAura, subjectLights } from "blockrig/video";
import { ASSETS } from "./world/assets";
import { createProbe, loadRapier } from "./kit/collide";
import { usePost, POST_DEFAULTS } from "./kit/post";
import { LightRig, LIGHT_PRESETS } from "./kit/lightRig";
import { SoftShadows } from "@react-three/drei";
import { useRobloxCast, type RobloxCast } from "./cast/roblox";
import { T, weatherAt, daylightAt, cinema, direction, fixFor } from "./story";
import { buildCast, refineView } from "./cast/characters";
import { forkedBolt, particleBurst, shockAt, fabricFinish, contactShadows, localReflection, renderQuality, type RenderQuality } from "blockrig/video";
import { buildWorld } from "./world/World";
import { perform } from "./direction/performance";
import { shotAccent } from "blockrig/video";
import { makePhones } from "./direction/phones";
import { cameraFor } from "./direction/camera";

// roblox: Roblox items (default once downloaded); collide: log staging problems per frame (npm run collide)
export type VideoProps = { debug?: boolean; roblox?: boolean; collide?: boolean; post?: boolean; quality?: RenderQuality };

function Scene({ lib, captionBoxes, rb, rapier, post = true, quality }: { captionBoxes?: import("blockrig/video").CaptionBox[]; lib: AssetLibrary; rb: RobloxCast | null; rapier: any; post?: boolean; quality?: RenderQuality }) {
  const frame = useCurrentFrame(), time = frame / T.FPS;
  // ambient occlusion, bloom, ACES, and the cinematic look: depth of field, a warm film grade, a vignette
  // (blockrig/remotion/post); { post: false } renders without
  const budget = useMemo(() => renderQuality(quality), [quality]);
  const fx = usePost({ ...POST_DEFAULTS, ...budget.post, splitTone: .32 }, post);
  const { camera, gl, scene } = useThree() as any;
  const cast = useMemo(() => {
    const actors = buildCast(rb);
    const denim = lib.pbr("fabric", { repeat: [2, 2] });
    for (const actor of [actors.hero, actors.sister]) {
      fabricFinish(actor.rig, denim, { strength: .64 });
    }
    return actors;
  }, [rb, lib]);
  // straight to the canvas with the kit look (ACES Filmic) and soft shadows (an EffectComposer blanks Remotion's frames)
  const world = useMemo(() => { applyLook(gl); return buildWorld(gl, scene, lib, rb, {
    ...budget.shadows,
    transmission: { skin: cast.all.flatMap(({ rig }) => [rig.parts.Head, rig.parts.LeftHand, rig.parts.RightHand].filter(Boolean)) },
  }); }, [gl, scene, lib, rb, cast, budget]);
  const assetIssues = useMemo(() => rapier ? world.audit() : [], [world, rapier]);
  useEffect(() => () => world.skies.dispose(), [world]);
  const phones=useMemo(()=>Object.values(direction.shots).some(s=>s.crowd&&!s.authored)?makePhones(cast.neighbours):null,[cast]);
  useEffect(()=>()=>phones?.dispose(),[phones]);
  const contacts = useMemo(() => contactShadows(cast.all.map(q => q.rig)), [cast]);
  useEffect(() => () => contacts.dispose(), [contacts]);
  const wetFloor = useMemo(() => {
    const layer = localReflection({ width: 6, height: 64, resolution: quality === "draft" ? 192 : quality === "cinematic" || quality === "ultra" ? 640 : 448, blur: 1.16 });
    layer.mesh.rotation.x = -Math.PI/2;
    layer.mesh.position.set(world.roadHalf + 3, world.sidewalkY + .003, world.lawn.z);
    return layer;
  }, [quality, world]);
  useEffect(() => () => wetFloor.dispose(), [wetFloor]);
  const aura = useMemo(() => T.SHOTS.some(s => s.aura != null || direction.shots[s.id].style==='aura-farming') ? heroAura() : null, []);
  useEffect(() => () => aura?.dispose(), [aura]);
  const { shot, local, p } = T.shotAt(time);
  // clocks and seeds from the shot itself (shotClock), not from where it sits in the video: a re-voiced line before it
  // moves the shot but leaves its frames identical, so the render cache can reuse it
  const clock = shotClock(shot, local);
  const plan=direction.shots[shot.id], fix=fixFor(shot);
  const roles=Object.keys(shot.faces);
  const viewer = plan.pov ? cast[plan.lead] : undefined;
  const featured = plan.pov ? (plan.pov.target ? [plan.pov.target] : []) :
    roles.length || plan.authored ? roles : [plan.lead];
  // Restore the previous view on every commit, including Studio seeks and props mounted mid-shot.
  useLayoutEffect(() => viewer && hideForPOV(viewer.rig, plan.pov));
  const edit=editAt(plan,local,shot.dur);
  const pulse=plan.authored?0:edit.pulse;
  const auraAt=shot.aura??(plan.style==="aura-farming" && !plan.locked?plan.cue:undefined);
  // blockrig/video guardShot (guardCamera for the whole shot): never inside a wall, a car or a person, nothing solid in
  // front of what it looks at, the faces the shot names (docs/story.md "faces:") pulled into the frame when they sit
  // just off its edge, and the same fix through the shot (per frame, a camera by a wall flipped between fixes).
  // It poses the shot at a few points once per shot, then at p last: `state` is this frame's
  let state: any;
  const sample = (q: number) => {
    state = perform(shot, q * shot.dur, q, cast, world, !!rapier);
    for (const c of cast.all) c.rig.object.updateMatrixWorld(true);
    const cam=cameraFor(shot, q, q * shot.dur, cast, world);
    if (viewer) return { cam };
    const people = (cast as any).all?.filter((c: any) => c.rig.object.visible) ?? [];
    const named = featured.map((id) => (cast as any)[id === "me" ? "hero" : id]).filter((c: any) => c?.rig.object.visible);
    return { cam: plan.locked ? cam : shotAccent(shot, T.CAPTIONS, q * shot.dur).frame(cam), opts: { protectLens: true, solids: [world.root], people: people.map((c: any) => c.rig.object), faces: named.map((c: any) => rigSubject(c.rig)) } };
  };
  // A third-person guard could move a POV lens away from the eyes. Keep physical checks below.
  const view = viewer ? sample(p).cam : guardShot(`${shot.id}:${shot.dur}`, p, sample);
  applyCamera(camera, { ...view, fps: T.FPS }, Math.round(clock * T.FPS));
  camera.updateMatrixWorld(true);
  for (const actor of cast.all) if (actor !== viewer) refineView(actor, camera, frame);
  const limbs = refineLimbs(cast.all);
  const body = guardBodies(cast.all, {
    solids: [world.root], locked: name => name === viewer?.name,
    // The seated actor compresses the duvet. Keep checking shins and feet.
    allow: ({who,part,object,amount}) => shot.location === "bedroom" && object === "BigBed/Blanket"
      && part.endsWith("UpperLeg") && amount <= .41
      && !!cast.all.find(a => a.name === who)?.rig.object.userData.contact?.seated
  });
  phones?.update(plan,local,cast[plan.lead]);
  aura?.update(viewer || auraAt == null || !cast[plan.lead].rig.object.visible ? -1 : local - auraAt, {
    position: cast[plan.lead].rig.object.position, camera, strength:shot.aura!=null?1:edit.aura,
  });
  const thunder = useMemo(() => {
    const point = world.heroHouse.door.clone().add(new THREE.Vector3(-4.9, 6.15, -2.7));
    const arc = forkedBolt(point.clone().add(new THREE.Vector3(-1.7, 16, .9)), point,
      { seed: 42, width: .06, intensity: 36 });
    const sparks = particleBurst({ seed: 46, speed: 5, up: 1, size: .064, trail: .05,
      life: .34, acceleration: new THREE.Vector3(0, -24, 0), colors: ["#ceeaff", "#fff8dc"] });
    sparks.root.position.copy(point);
    return { point, arc, sparks };
  }, [world]);
  useEffect(() => () => { thunder.arc.dispose(); thunder.sparks.dispose(); }, [thunder]);
  const strikes = weatherAt(shot,p).lightning;
  const latest = strikes.filter(t => t <= local + 1e-9).pop();
  const age = (shot.id === "s04" || !plan.authored) && latest !== undefined ? Math.max(0, local - latest) : -1;
  thunder.arc.update(age);
  thunder.sparks.update(age);
  fx?.impact(latest === strikes[0] ? shockAt(camera, thunder.point, age,
    { strength: .74, speed: 22, life: .44 }) : undefined);
  contacts.update();
  const wet = shot.location === "street" ? weatherAt(shot, p).wet : 0;
  const crown=useMemo(()=>cinema?.film ? victoryCrown() : null,[]);
  useEffect(()=>()=>crown?.dispose(),[crown]);
  const lead=cast[plan.lead].rig;
  crown?.update(!viewer && plan.film?.crown && lead.object.visible ? local : -1,{
    camera, head:rigSubject(lead).head, pulse, strength:smooth(local/.24),
  });
  fx?.film(plan.film ? {look:plan.film.look,pulse} : undefined);
  fx?.set({splitTone: .31+.37*wet,grade:.32+.07*wet,bloom:.6+.28*pulse,dof:fix.softness??3});
  useFrame(() => wetFloor.update(gl, camera, cast.all.map(q => q.rig.object), {
    strength: (plan.film ? .76 : .53) * wet, ripple: wet, puddles: wet * .86, seconds: clock,
  }), -1);
  const light = (shot as any).light as string | undefined; // docs/story.md "- light: golden": a lighting preset for this shot
  const weatherReview: WeatherReview[] | undefined = rapier ? [] : undefined;
  world.update({ gloss:fix.gloss, audit: weatherReview, rigs: cast.all.map(c => c.rig), traffic: plan.authored && shot.id === "s01" ? local : -1, location: shot.location ?? "street", weather: weatherAt(shot, p), daylight: daylightAt(shot, p), time: clock, local, camera, cloudAt: state.cloudAt, ownLight: !!(light && LIGHT_PRESETS[light]) });
  gl.toneMappingExposure*=2**(fix.ev??0);
  // warm haze in the air, thicker indoors (the cinematic look; the weather's own thicker fog wins). For sunlight
  // through windows in a room, add blockrig's sunbeam(from, to) to that place in src/world.
  applyHaze(scene, light === "indoor" ? HAZE.indoor : light === "night" ? HAZE.dim : HAZE.outdoor);
  // a key light on the faces the shot is about (else the people near the camera) and a rim light behind them, so
  // they read against the background, night shots most (blockrig/video subjectLights)
  const lights = useMemo(() => subjectLights(scene), [scene]);
  useEffect(() => () => lights.dispose(), [lights]);
  {
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const named = featured.map((id) => (cast as any)[id === "me" ? "hero" : id]).filter((c: any) => c?.rig.object.visible);
    const who = named.length ? named : cast.all.filter(c => c !== viewer && c.rig.object.visible && c.rig.object.getWorldPosition(new THREE.Vector3()).distanceTo(camPos) < 30);
    const heads = who.map((c: any) => viewer ? eyePosition(c.rig) : c.rig.jointPosition("Neck", new THREE.Vector3()).add(new THREE.Vector3(0, 0.9, 0)));
    // Only the featured cast sets focus. Bystanders can still receive light in a prop insert.
    if (!viewer && plan.authored && shot.id === "s02" && shot.location === "bedroom") {
      fx?.focus(cast.hero.rig.jointPosition("Neck"), camera, [], {
        from: cast.sister.rig.jointPosition("Neck"), progress: (p - .34) / .34, range: 2.1,
      });
    } else fx?.focus(view.target, camera, named.length ? heads : []);
    const night = (shot as any).time === "night" || light === "night";
    lights.update(camera, heads, { night, strength:fix.fill??1 });
    lights.rim.intensity*=1+pulse*.38;
    if(cinema?.review){
      const faces=reviewFaces(camera,heads.map((head:THREE.Vector3,i:number)=>({head,name:who[i].name})));
      console.log("CINE "+JSON.stringify({frame,faces,captions:captionBoxes??[]}));
    }
    if(!plan.locked) lights.rim.intensity *= 1 + .32 * shotAccent(shot, T.CAPTIONS, local).weight;
  }
  // colliders are rebuilt for every shot from what is visible and where it stands then: props that move or show
  // only in some shots would otherwise leave ghost colliders from the first frame (npm run collide)
  const lastProbe = useRef<any>(null);
  const probe = useMemo(() => { lastProbe.current?.free?.(); lastProbe.current = rapier ? createProbe(rapier, world.root) : null; return lastProbe.current; }, [rapier, world, shot.id]);
  // while a caption is on screen, a watched face inside its band is a problem too ("caption-over-face")
  if (probe) console.log("COLLIDE " + JSON.stringify({ frame, shot: shot.id, body, motion:motionSample(camera,cast.all,{limbs}), weather:weatherReview, issues: probe.check(camera, cast.all, { seatLegs: true, captionBoxes, viewer: viewer?.rig }).concat(frame === 0 ? assetIssues : []) }));
  return (
    <>
      <primitive object={thunder.arc.root} />
      <primitive object={thunder.sparks.root} />
      <primitive object={contacts.root} />
      <primitive object={wetFloor.mesh} />
      {phones && <primitive object={phones.root} />}
      {crown && <primitive object={crown.root} />}
      {aura && <primitive object={aura.root} />}
      {/* soft (PCSS) shadows for the whole video (soft-edged like the reference's sunlight); a shot's image-based light */}
      <SoftShadows size={18} samples={16} focus={0.6} />
      {light && LIGHT_PRESETS[light] && <LightRig key={light} preset={light} softShadows={false} />}
      {cast.all.map((q, i) => <primitive key={i} object={q.rig.object} />)}
    </>
  );
}

/** Lightning flash over the whole frame for shots whose weather has strikes. */
function Lightning() {
  const frame = useCurrentFrame(), { shot, local, p } = T.shotAt(frame / T.FPS);
  if (shot.location === "bedroom") return null;
  return <LightningFlash strikes={weatherAt(shot, p).lightning} local={local} />;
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
  const layout = useCaptionLayout(T, captionFont, { top:fixFor(shot).top, emphasis: true, holdHighlight: direction.shots[shot.id].authored && caption?.shot === "s03" });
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
      <Lightning />
      <Vignette strength={0.45} />
      <ShotTransition timeline={T} cues={[...direction.transitions,...(T.SHOTS[0].staging==="directed"?[
        {to:T.SHOTS[0].id,kind:"flare",loop:true,before:.145,after:.19,colour:"#81deed",strength:.58},
        { to: "s04", kind: "flare", before: .06, after: .12, strength: .58 }] as const:[])]} />
      <Captions captions={T.CAPTIONS} layout={layout} />
      <Soundtrack timeline={T} />
      {debug ? <DebugOverlay timeline={T} /> : null}
    </AbsoluteFill>
  );
};
