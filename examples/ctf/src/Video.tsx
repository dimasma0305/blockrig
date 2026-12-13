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
import { buildCast } from "./cast/characters";
import { regatta } from "./world/Regatta";
import { buildWorld } from "./world/World";
import { perform } from "./direction/performance";
import { eyeFlare, Impact } from "./direction/Impact";
import { cameraFor } from "./direction/camera";
import { applyCamera, captionBand, guardShot, rigSubject, shotClock, heroAura, eclipseAura, smooth, humanScale, subjectLights } from "blockrig/video";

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
  const flare = useMemo(eyeFlare, []);
  useEffect(() => () => flare.dispose(), [flare]);
  const boat = useMemo(() => regatta(cast), [cast]);
  useEffect(() => () => boat.dispose(), [boat]);
  const eclipse = useMemo(() => eclipseAura({ bpm: WIN_BPM }), []);
  useEffect(() => () => eclipse.dispose(), [eclipse]);
  const finale = shot.id === "s15";
  const beat = local * WIN_BPM / 60;
  const fire = smooth((beat - 7.95) / 0.1);
  const memory = beat >= 7 && beat < 8;
  const shock = beat < 4 ? beat : beat < 8 ? beat - 4 : beat < 10 ? beat - 8 : beat - 10;
  world.root.visible = !finale;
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
    return { cam, opts: { solids: finale ? [] : [world.root], people, faces: finale ? [] : subjects() } };
  }, { samples: 12 });
  applyCamera(camera, { ...view, fps: T.FPS }, Math.round(clock * T.FPS));
  camera.updateMatrixWorld(true);
  aura?.update(shot.aura == null || !cast.hero.rig.object.visible ? -1 : local - shot.aura, {
    position: cast.hero.rig.object.position, camera,
  });
  const heads = subjects().map(s => s.head);
  const focalPoints = shot.id === "s02" ? [...heads, world.receipt.getWorldPosition(new THREE.Vector3())] : heads;
  // Keep the text insert and the establishing shots sharp from edge to edge.
  fx?.set({ dof: ["s01", "s05", "s07", "s08", "s11", "s12", "s14"].includes(shot.id) ? 0 : 2.2 });
  fx?.focus(view.target, camera, focalPoints);
  // Keep the same panorama through a shot, including the clearing rain in s12.
  const storm = weatherAt(shot, 0).rain > 0;
  world.update(pose.state, clock, pose.focus, { weather: weatherAt(shot, p), daylight: daylightAt(shot, p), storm: storm || finale, local, camera, people: cast.all.map(q => q.rig.object) });
  const targets = shot.id === "s10" ? [pose.focus] : heads;
  boat.update(finale ? beat : -1);
  flare.update(cast.hero.rig.head, finale && beat >= 7 ? beat : -1);
  eclipse.update(finale && beat >= 7 ? local : -1, camera, {
    position: cast.hero.rig.jointPosition("Neck").add(new THREE.Vector3(0, -0.44, 0)),
    spread: memory ? 0 : smooth((beat - 8.35) / 1.48) * (0.94 + 0.06 * Math.cos((beat - 4.63) * Math.PI)),
    halo: smooth((beat - 9.7) / 1.13),
    wave: smooth(shock / 0.95),
    lightning: memory ? 0 : (beat >= 4 ? 0.94 : 0.45) * Math.exp(-3.2 * (beat % 2)),
    fire, yaw: cast.hero.rig.object.rotation.y, roll: view.roll,
  });
  if (finale) {
    scene.backgroundIntensity = 0.036;
    scene.environmentIntensity = 0.08;
    fx?.set({ bloom: 0.61, dof: 0, vignette: 0.33 });
  } else fx?.set({ bloom: POST_DEFAULTS.bloom, vignette: 0 });
  lights.update(camera, targets, { night: storm || finale, rim: finale ? (beat < 7 || fire > 0.5 ? "#ff691f" : "#37d6ff") : undefined, strength: finale ? 1.12 : shot.id === "s10" ? 0.42 : storm ? 0.72 : 0.45 });
  const racing = finale && beat < 7;
  const probe = useMemo(() => rapier ? createProbe(rapier, racing ? boat.root : world.root) : null, [rapier, world, boat, racing, shot.id]);
  useEffect(() => () => probe?.free(), [probe]);
  if (probe) {
    // The hero deliberately floats in the eclipse. Keep camera and body checks active.
    const people = finale && !racing ? [{ name: cast.hero.name, rig: cast.hero.rig, airborne: true }] : cast.all;
    const captions = T.captionAt(time) ? captionBand(captionTop(shot.id, time)) : undefined;
    console.log("COLLIDE " + JSON.stringify({ frame, shot: shot.id, issues: probe.check(camera, people, { captions }) }));
  }
  return (
    <>
      <primitive object={boat.root} />
      <primitive object={eclipse.root} />
      <primitive object={flare.mesh} />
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

export const Video: React.FC<VideoProps> = ({ debug, collide, roblox, post }) => {
  const { width, height, fps } = useVideoConfig();
  const time = useCurrentFrame() / fps, { shot, local } = T.shotAt(time);
  const beat = shot.id === "s15" ? local * WIN_BPM / 60 : -1;
  const memory = beat >= 7 && beat < 8;
  const ink = (beat >= 0 && beat < 0.103) || (beat >= 8 && beat < 8.1);
  const iris = shot.id === "s14" ? smooth((local - shot.dur + 0.49) / 0.48) : 0;
  const lib = useAssetLibrary(ASSETS); // downloaded models and textures, loaded before the canvas mounts
  const rapier = useRapier(!!collide);
  const rb = useRobloxCast(!!roblox); // undefined while loading, null when off
  return (
    <AbsoluteFill style={{ background: "#060a1e" }}>
      <AbsoluteFill style={{ filter: memory ? "grayscale(1) contrast(1.65) brightness(0.63)" : ink ? "grayscale(1) contrast(4) invert(1)" : iris ? `grayscale(${iris}) contrast(${1 + iris * 0.5})` : undefined }}>
      {lib && rapier !== undefined && rb !== undefined && <ThreeCanvas width={width} height={height} shadows dpr={1}
        gl={{ antialias: post === false, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: true }}
        camera={{ fov: 50, near: 0.05, far: 1200, position: [0, 10, 30] }}>
        <Scene lib={lib} rapier={rapier} rb={rb} post={post !== false} />
      </ThreeCanvas>}
      </AbsoluteFill>
      {iris > 0 && <AbsoluteFill>
        {[true, false].map(top => <div key={String(top)} style={{ position: "absolute", width: "100%", height: iris * 715, background: "#03020c", ...(top ? { top: 0 } : { bottom: 0 }) }} />)}
      </AbsoluteFill>}
      <Lightning />
      {shot.id === "s11" && <Scanlines alpha={0.025} />}
      <Vignette strength={0.26} />
      <GlitchCut timeline={T} shots={["s05", "s07", "s10", "s12"]} />
      <Captions captions={T.CAPTIONS} top={captionTop(shot.id, time)} />

      {beat >= 0 && <Impact beat={beat} />}
      <Soundtrack timeline={T} />
      {debug ? <DebugOverlay timeline={T} /> : null}
    </AbsoluteFill>
  );
};
