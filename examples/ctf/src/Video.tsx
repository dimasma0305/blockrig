// The video: a ThreeCanvas with the city, the cast and the camera; the shot's weather (rain, lightning);
// glitch cuts, scanlines and a vignette; captions; narration and music; the debug overlay when { debug: true }.
import { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CAPTION_TOP, Captions, Soundtrack, Vignette, Scanlines, GlitchCut, LightningFlash, DebugOverlay, useAssetLibrary, type AssetLibrary } from "./kit";
import { ASSETS } from "./world/assets";
import { useRobloxCast, type RobloxCast } from "./cast/roblox";
import { createProbe, loadRapier } from "./kit/collide";
import { usePost, POST_DEFAULTS } from "./kit/post";
import { T, WIN_BPM, daylightAt, weatherAt } from "./story";
import { fontFamily } from "./kit/Captions";
import { buildCast } from "./cast/characters";
import { buildWorld } from "./world/World";
import { perform } from "./direction/performance";
import { cameraFor } from "./direction/camera";
import { applyCamera, captionBand, guardShot, rigSubject, shotClock, heroAura, humanScale, subjectLights } from "blockrig/video";

// In wide shots the crowd fills the lower third. Use the same band for the captions and the staging check.
const runCaption = T.CAPTIONS.filter(c => c.shot === "s09")[2];
const ending = T.CAPTIONS.filter(c => c.shot === "s14");
function captionTop(id: string, time: number) {
  if (id === "s10" || id === "s13") return 0.74; // clear the hands at the terminal and the crouch before the jump
  if (id === "s09" && runCaption && time >= runCaption.start) return 0.1;
  if (id === "s14" && time >= ending[2]?.start) return 0.1;
  return ["s05", "s07", "s08", "s12"].includes(id) ? 0.14 : CAPTION_TOP;
}

// collide: log staging problems per frame (npm run collide)
// roblox: Roblox hair and faces (the default once downloaded: Roblox allows its items in videos)
export type VideoProps = { debug?: boolean; collide?: boolean; roblox?: boolean; post?: boolean };

function Scene({ lib, rapier, rb, post = true }: { lib: AssetLibrary; rapier: any; rb: RobloxCast | null; post?: boolean }) {
  const frame = useCurrentFrame(), time = frame / T.FPS;
  const fx = usePost({ ...POST_DEFAULTS, grade: 0.32, vignette: 0 }, post);
  const { camera, gl, scene } = useThree() as any;
  const cast = useMemo(() => buildCast(rb), [rb]);
  const world = useMemo(() => buildWorld(gl, scene, lib, humanScale(cast.hero.rig)), [gl, scene, lib, cast]);
  const aura = useMemo(() => T.SHOTS.some(s => s.aura != null) ? heroAura({ bpm: WIN_BPM }) : null, []);
  useEffect(() => () => aura?.dispose(), [aura]);
  const { shot, local, p } = T.shotAt(time);
  const clock = shotClock(shot, local);
  const lights = useMemo(() => subjectLights(scene, { rimColour: "#41e8ff" }), [scene]);
  useEffect(() => () => lights.dispose(), [lights]);
  const groups = { hero: [cast.hero], baker: [cast.baker], kids: cast.kids, pros: cast.pros, crowd: cast.crowd };
  const featured = Object.keys(shot.faces).flatMap(key => groups[key as keyof typeof groups] ?? []);
  const subjects = () => featured.filter(c => c.rig.object.visible).map(c => rigSubject(c.rig, c.name));
  // guardShot samples the whole shot once, then poses the requested frame last.
  let pose!: ReturnType<typeof perform>;
  const view = guardShot("ctf:" + shot.id + ":" + shot.dur + ":" + !!rb, p, q => {
    const at = q * shot.dur;
    pose = perform(shot, at, q, shotClock(shot, at), cast);
    const people = cast.all.map(c => c.rig.object).filter(o => o.visible);
    const cam = cameraFor(shot, q, at, cast, world.screen);
    return { cam, opts: { solids: [world.root], people, faces: subjects() } };
  }, { samples: 12 });
  applyCamera(camera, { ...view, fps: T.FPS }, Math.round(clock * T.FPS));
  camera.updateMatrixWorld(true);
  aura?.update(shot.aura == null || !cast.hero.rig.object.visible ? -1 : local - shot.aura, {
    position: cast.hero.rig.object.position, camera,
    lift: shot.id === "s15" ? Math.max(0, cast.hero.rig.jointPosition("Neck").y - 4) : 0,
  });
  const heads = subjects().map(s => s.head);
  const focalPoints = shot.id === "s02" ? [...heads, world.receipt.getWorldPosition(new THREE.Vector3())] : heads;
  // Keep the text insert and the establishing shots sharp from edge to edge.
  fx?.set({ dof: ["s01", "s05", "s07", "s08", "s11", "s12", "s14"].includes(shot.id) ? 0 : 2.2 });
  fx?.focus(view.target, camera, focalPoints);
  // Keep the same panorama through a shot, including the clearing rain in s12.
  const storm = weatherAt(shot, 0).rain > 0;
  const finale = shot.id === "s15";
  world.update(pose.state, clock, pose.focus, { weather: weatherAt(shot, p), daylight: daylightAt(shot, p), storm: storm || finale, local, camera, people: cast.all.map(q => q.rig.object) });
  const targets = shot.id === "s10" ? [pose.focus] : heads;
  if (finale) {
    scene.backgroundIntensity = 0.036;
    scene.environmentIntensity = 0.08;
    fx?.set({ bloom: 0.86, dof: 3.2, vignette: 0.48 });
  } else fx?.set({ bloom: POST_DEFAULTS.bloom, vignette: 0 });
  lights.update(camera, targets, { night: storm || finale, rim: finale ? "#12ffc9" : undefined, strength: finale ? 0.88 : shot.id === "s10" ? 0.42 : storm ? 0.72 : 0.45 });
  const probe = useMemo(() => rapier ? createProbe(rapier, world.root) : null, [rapier, world, shot.id]);
  useEffect(() => () => probe?.free(), [probe]);
  if (probe) {
    const captions = T.captionAt(time) ? captionBand(captionTop(shot.id, time)) : undefined;
    console.log("COLLIDE " + JSON.stringify({ frame, shot: shot.id, issues: probe.check(camera, cast.all, { captions }) }));
  }
  return (
    <>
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

// The score doubles down on every second kick. Leave the face and the #1 reveal clear.
function AuraScore({ local }: { local: number }) {
  const beat = local * WIN_BPM / 60, step = Math.min(3, Math.floor(beat / 2));
  const age = beat - step * 2, punch = Math.exp(-age * 4.5);
  const amount = ["+1,000", "+10,000", "+100,000", "+∞"][step];
  return <div style={{ position: "absolute", top: "74%", width: "100%", textAlign: "center", fontFamily,
    transform: `rotate(-5deg) skewX(-7deg) scale(${1 + 0.19 * punch})`, fontWeight: 800, whiteSpace: "nowrap",
    color: "#fff", fontSize: step === 3 ? 142 : 92, lineHeight: 1, letterSpacing: "-0.045em",
    WebkitTextStroke: "15px #081621", paintOrder: "stroke fill",
    textShadow: "0 11px 0 #081621, 0 15px 0 #00a58e, 0 15px 38px #00e0b280" }}>
    <span style={{ color: "#ffda38" }}>{amount}</span> AURA
  </div>;
}

export const Video: React.FC<VideoProps> = ({ debug, collide, roblox, post }) => {
  const { width, height, fps } = useVideoConfig();
  const time = useCurrentFrame() / fps, { shot, local } = T.shotAt(time);
  const lib = useAssetLibrary(ASSETS); // downloaded models and textures, loaded before the canvas mounts
  const rapier = useRapier(!!collide);
  const rb = useRobloxCast(!!roblox); // undefined while loading, null when off
  return (
    <AbsoluteFill style={{ background: "#060a1e" }}>
      {lib && rapier !== undefined && rb !== undefined && <ThreeCanvas width={width} height={height} shadows dpr={1}
        gl={{ antialias: post === false, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: true }}
        camera={{ fov: 50, near: 0.05, far: 1200, position: [0, 10, 30] }}>
        <Scene lib={lib} rapier={rapier} rb={rb} post={post !== false} />
      </ThreeCanvas>}
      <Lightning />
      {shot.id === "s11" && <Scanlines alpha={0.025} />}
      <Vignette strength={0.26} />
      <GlitchCut timeline={T} shots={["s05", "s07", "s10", "s12"]} />
      <Captions captions={T.CAPTIONS} top={captionTop(shot.id, time)} />
      {shot.id === "s15" && <AuraScore local={local} />}
      <Soundtrack timeline={T} />
      {debug ? <DebugOverlay timeline={T} /> : null}
    </AbsoluteFill>
  );
};
