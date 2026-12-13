// Debug compositions (open them in `npm run studio`, or render a still: npm run stills -- --comp Lineup):
//   FaceBoard     close-ups of the leads in four expressions at a time, with shared or missing sets flagged
//   Lineup        the whole cast side by side, turning, with names: check clothes, hair, faces, scale
//   PresetLineup  every character preset (blockrig/video CHARACTER_PRESETS) in its default face and pose, with names
//   PoseLab       the hero playing every clip in src/cast/clips.ts, 1.5 s each, with the clip's name
//   MaterialBoard every texture in src/kit/textures.ts as a swatch with its name
//   WeatherLab    the street cycling through every weather preset and time of day
//   PlanLab       the town's 2D plan (zones, lots, footprints) over the street from above (frame 0: all, 1: hero's block)
//   MapLab        each Roblox map (assets/roblox): orbit outside, then a look inside
// The Shot composition (Root.tsx) plays one shot of the real video with the debug overlay.
import { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { applyLook, LOOK, TEXTURES, texture, WEATHER, TIMES, createLighting, createWeather, applyFog, applyWetness, suburbanStreet, Materials, applyCamera, V } from "../kit";
import { expressionName } from "../cast/reactions.js";
import reactionIndex from "../../assets/reactions.json";
import { buildCast, refineView } from "../cast/characters";
import { presetPerson, presetPet } from "../cast/presets";
import { rankTag } from "../cast/props";
import { CHARACTER_PRESETS, presetGroups } from "blockrig/video";
import { ALL } from "../cast/clips";
import { act, place } from "../direction/performance";
import { useRobloxCast, type RobloxCast } from "../cast/roblox";
import { useAssetLibrary, type AssetLibrary } from "../kit/assets";
import { buildRobloxMap } from "blockrig/video";
import { points as planPoints } from "blockrig/video";
import { buildWorld } from "../world/World";
import { ASSETS } from "../world/assets";

const label: React.CSSProperties = { position: "absolute", color: "#fff", font: "800 44px sans-serif", WebkitTextStroke: "8px #000", paintOrder: "stroke fill" };
// a component (not a plain function) so it can be mounted only once its scene's data has loaded
function Canvas({ children }: { children: React.ReactNode }) {
  const { width, height } = useVideoConfig();
  return <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{ antialias: true, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: true }} camera={{ fov: 40, position: [0, 4, 20] }}>{children}</ThreeCanvas>;
}
const canvas = (children: React.ReactNode) => <Canvas>{children}</Canvas>;
function useStage(background = "#2a3140") {
  const { gl, scene } = useThree() as any;
  return useMemo(() => {
    applyLook(gl); scene.background = new THREE.Color(background);
    const lighting = createLighting({ shadowSize: 20 }); scene.add(lighting.root); lighting.update({ time: TIMES.day });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: "#5d6577", roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    return lighting;
  }, [gl, scene]);
}

// ---------------------------------------------------------------- FaceBoard
// Same cast, lights and pose in every column so only the expression changes.
const faceRows = [
  ["neutral", "shocked", "determined", "grin"],
  ["happy", "smug", "embarrassed", "sad"],
  ["angry", "furious", "sleepy", "dazed"],
];
const reactionNames = Object.keys(reactionIndex);
const reactions = Array.from({ length: Math.ceil(reactionNames.length / 4) }, (_, i) => reactionNames.slice(i * 4, i * 4 + 4));
export const FACE_BOARD_FRAMES = 2 * (faceRows.length + reactions.length);
type Lead = ReturnType<typeof buildCast>["hero"];

function faceNote(lead: Lead, name: string, rb: RobloxCast) {
  if (lead.dynamic) return "FaceControls";
  name = expressionName(lead, name);
  if (lead.face?.images?.[name]) return lead.layeredDecals?.has(name) ? "Eyes + mouth" : "Roblox decal";
  const sets = lead.faceSets ?? {};
  const items = sets[name];
  if (!items?.length) return "Missing face";
  const reaction = reactionIndex[name as keyof typeof reactionIndex];
  if (reaction && !rb.faces[reaction.item]) {
    const fallback = sets[reaction.fallback]?.length ? reaction.fallback : "neutral";
    return "Missing · using " + fallback;
  }
  const same = Object.keys(sets).filter(other => other !== name && !(other in reactionIndex) &&
    sets[other].length === items.length && items.every(o => sets[other].includes(o)));
  return same.length ? "Also " + same.join(", ") : items.length > 1 ? "Layered" : "Accessory";
}

function Portraits({ leads, names }: { leads: Lead[]; names: string[] }) {
  useStage("#263349");
  const { camera } = useThree();
  const frame = useCurrentFrame(), spacing = 3.25;
  leads.forEach((lead, i) => {
    const x = (i - 1.5) * spacing;
    place(lead, x, 0, Math.atan2(-x, 30));
    act(lead, [], 0, names[i]);
  });
  const y = leads[0].rig.jointPosition("Neck").y + .45;
  applyCamera(camera as THREE.PerspectiveCamera, {
    pos: V(0, y, 30), target: V(0, y, 0), fov: 8, shake: 0,
  }, 0);
  for (const lead of leads) refineView(lead, camera, frame);
  return <>{leads.map((lead, i) => <primitive key={i} object={lead.rig.object} />)}</>;
}

export const FaceBoard: React.FC<{ roblox?: boolean }> = ({ roblox }) => {
  const frame = useCurrentFrame(), rb = useRobloxCast(!!roblox);
  const extra = frame - 2 * faceRows.length;
  const rows = extra < 0 ? faceRows : reactions;
  const index = extra < 0 ? frame : extra;
  const who = index < rows.length ? "hero" : "sister";
  const names = rows[index % rows.length];
  const casts = useMemo(() => rb ? Array.from({ length: 4 }, () => buildCast(rb)) : [], [rb]);
  if (!rb) return <AbsoluteFill style={{ background: "#172439", color: "#fff", font: "40px Arial", alignItems: "center", justifyContent: "center" }}>
    {rb === null ? "FaceBoard needs the Roblox cast. Run npm run roblox and enable Roblox items." : "Loading faces"}
  </AbsoluteFill>;
  const leads = casts.slice(0, names.length).map(c => c[who]);
  return <AbsoluteFill style={{ color: "white", fontFamily: "Arial" }}>
    <Canvas><Portraits leads={leads} names={names} /></Canvas>
    <div style={{ position: "absolute", top: 22, left: 36, fontSize: 26, fontWeight: 700, letterSpacing: 4 }}>{who.toUpperCase()}</div>
    <div style={{ position: "absolute", bottom: 0, width: "100%", display: "flex", background: "#101c2e" }}>
      {names.map(name => {
        const note = faceNote(leads[0], name, rb);
        return <div key={name} style={{ width: "25%", textAlign: "center", padding: "17px 0 20px" }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>{expressionName(leads[0], name)}</div>
          <div style={{ fontSize: 25, marginTop: 5, color: note.startsWith("Missing") ? "#ff9981" : "#9de1dc" }}>{note}</div>
        </div>;
      })}
    </div>
  </AbsoluteFill>;
};

// ---------------------------------------------------------------- Lineup
function LineupScene({ rb }: { rb: RobloxCast | null }) {
  const frame = useCurrentFrame(), { camera } = useThree();
  useStage();
  const cast = useMemo(() => buildCast(rb), [rb]);
  const faces = ["neutral", "happy", "sad", "angry", "shocked", "smug"], face = faces[Math.floor(frame / 30) % faces.length];
  const n = cast.all.length;
  // a grid that fits the portrait frame: 3 a row, rows stacked upwards (a debug board, not a scene)
  const cols = Math.min(3, n), rows = Math.ceil(n / cols), dx = 4.9, dy = 7.5;
  cast.all.forEach((q, i) => { const c = i % cols, r = Math.floor(i / cols); place(q, (c - (cols - 1) / 2) * dx, 0, Math.sin(frame / 40 + i) * 0.6, (rows - 1 - r) * dy); act(q, [], 0, face, (rows - 1 - r) * dy); }); // cycles the expressions every half second
  const midY = ((rows - 1) * dy) / 2 + 3;
  applyCamera(camera as THREE.PerspectiveCamera, { pos: V(0, midY, Math.max(14, rows * dy * 1.75, cols * dx * 1.6 / 0.5625 * 0.95)), target: V(0, midY, 0), fov: 36, shake: 0 }, frame);
  for (const actor of cast.all) refineView(actor, camera, frame);
  return <>{cast.all.map((q, i) => <primitive key={i} object={q.rig.object} />)}</>;
}
export const Lineup: React.FC<{ roblox?: boolean }> = ({ roblox }) => {
  const cast = useMemo(() => buildCast(), []), rb = useRobloxCast(!!roblox), frame = useCurrentFrame();
  const faces = ["neutral", "happy", "sad", "angry", "shocked", "smug"];
  return (
    <AbsoluteFill>
      {rb !== undefined && <Canvas><LineupScene rb={rb} /></Canvas>}
      <div style={{ ...label, top: 160, left: 60 }}>{frame % (30 * faces.length) < 30 ? "Resting looks" : faces[Math.floor(frame / 30) % faces.length]}</div>
      <div style={{ ...label, bottom: 120, left: 0, right: 0, display: "flex", justifyContent: "space-around", fontSize: 30 }}>{cast.all.map((q) => <span key={q.name}>{q.name}</span>)}</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- PresetLineup
// every preset, grouped (kids, teens, popular, ... pets), in rows of PRESET_COLS, landscape
export const PRESET_COLS = 7;
const PRESET_ORDER = Object.values(presetGroups()).flat(), PET_ASSETS = { models: { dog: ASSETS.models!.dog } };
function PresetScene({ rb, lib, only, faces = true }: { rb: RobloxCast | null; lib: AssetLibrary; only?: string[]; faces?: boolean }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), { camera } = useThree();
  useStage("#2b3445");
  const chars = useMemo(() => (only ?? PRESET_ORDER).map((name) => {
    const pet = CHARACTER_PRESETS[name].body === "model";
    const c = pet ? presetPet(name, lib) : presetPerson(name, rb), tag = rankTag(name, CHARACTER_PRESETS[name].accent ?? "#ffffff");
    tag.scale.multiplyScalar(1.15);
    return { name, pet, c: c as any, tag };
  }), [rb, lib, only]);
  const cols = only ? only.length : PRESET_COLS, rows = Math.ceil(chars.length / cols), dx = 4.3, dy = 8.4, t = frame / fps;
  // a toy shelf: each row stands on its own shelf, the names on the shelves' front edges
  const shelves = useMemo(() => Array.from({ length: rows }, (_, r) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(cols * dx + 1.2, 0.6, 3.4), new THREE.MeshStandardMaterial({ color: "#6b4f3a", roughness: 0.8 }));
    m.position.set(0, (rows - 1 - r) * dy + 0.9, 0.3); m.receiveShadow = true; m.castShadow = true; return m;
  }), [rows, cols]);
  chars.forEach(({ pet, c, tag }, i) => {
    const col = i % cols, row = Math.floor(i / cols), x = (col - (cols - 1) / 2) * dx, y = (rows - 1 - row) * dy + 1.2; // every row on a shelf, the bottom one too
    if (pet) { c.object.position.set(x, y, 0); c.object.rotation.set(0, 0.7, 0); lib.pose(c.object, c.clip, t); }
    else { place(c, x, 0, 0.2 + Math.max(0, t - 1) * 1.2, y); act(c, [{ clip: c.pose }], t, c.preset.face ?? "neutral", y);
      if (!faces) {
        if (c.decal) c.decal.visible = false;
        for (const set of Object.values(c.faceSets ?? {}) as THREE.Object3D[][]) for (const o of set) o.visible = false;
      }
    }
    tag.position.set(x, y - 0.3, 2.15); // on the shelf's front edge
  });
  const midY = ((rows - 1) * dy) / 2 + 2.6;
  // only: a close-up on the named presets' heads (checking hair and face fit)
  if (only) {
    const heights = chars.filter(a => !a.pet).map(({ c }) => c.rig.jointPosition("Neck").y + .45);
    const y = heights.length ? (Math.min(...heights) + Math.max(...heights)) / 2 : 2.6;
    const distance = Math.max(7, cols*dx / (2*(camera as THREE.PerspectiveCamera).aspect*Math.tan(Math.PI/12)) + 1);
    applyCamera(camera as THREE.PerspectiveCamera, { pos: V(0, y, distance), target: V(0, y, 0), fov: 30, shake: 0 }, frame);
  }
  else applyCamera(camera as THREE.PerspectiveCamera, { pos: V(0, midY + 2, 58), target: V(0, midY, 0), fov: 30, shake: 0 }, frame);
  for (const { pet, c } of chars) if (!pet) refineView(c, camera, frame, { protectFace: faces });
  return <>{shelves.map((m, i) => <primitive key={`s${i}`} object={m} />)}{chars.map(({ name, pet, c, tag }) => <group key={name}><primitive object={pet ? c.object : c.rig.object} /><primitive object={tag} /></group>)}</>;
}
// PROPS='{"only":["boy","dad"],"faces":false}': a close-up on those presets, optionally without their face accessories
export const PresetLineup: React.FC<{ roblox?: boolean; only?: string[]; faces?: boolean }> = ({ roblox, only, faces }) => {
  const rb = useRobloxCast(!!roblox), lib = useAssetLibrary(PET_ASSETS);
  return <AbsoluteFill>{rb !== undefined && lib && <Canvas><PresetScene rb={rb} lib={lib} only={only} faces={faces} /></Canvas>}</AbsoluteFill>;
};

// ---------------------------------------------------------------- PoseLab
export const POSE_SECONDS = 1.5;
function PoseScene() {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), { camera } = useThree();
  useStage();
  const cast = useMemo(() => buildCast(), []);
  const names = Object.keys(ALL), t = frame / fps, i = Math.min(names.length - 1, Math.floor(t / POSE_SECONDS));
  place(cast.hero, 0, 0, 0.5); act(cast.hero, [{ clip: ALL[names[i]] }], t - i * POSE_SECONDS, "happy");
  applyCamera(camera as THREE.PerspectiveCamera, { pos: V(5, 4, 12), target: V(0, 2.8, 0), fov: 40, shake: 0 }, frame);
  refineView(cast.hero, camera, frame);
  return <primitive object={cast.hero.rig.object} />;
}
export const PoseLab: React.FC = () => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), names = Object.keys(ALL);
  return <AbsoluteFill>{canvas(<PoseScene />)}<div style={{ ...label, top: 160, left: 60 }}>{names[Math.min(names.length - 1, Math.floor(frame / fps / POSE_SECONDS))]}</div></AbsoluteFill>;
};

// ---------------------------------------------------------------- MaterialBoard
export const MaterialBoard: React.FC = () => {
  const names = Object.keys(TEXTURES);
  const urls = useMemo(() => names.map((n) => (texture(n).image as HTMLCanvasElement).toDataURL()), []);
  return (
    <AbsoluteFill style={{ background: "#1b1e26", padding: 50, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 30, alignContent: "start" }}>
      {names.map((n, i) => (
        <div key={n} style={{ position: "relative" }}>
          <div style={{ width: "100%", aspectRatio: "1", backgroundImage: `url(${urls[i]})`, backgroundSize: "50%", borderRadius: 12 }} />
          <div style={{ ...label, position: "static", fontSize: 34, marginTop: 8 }}>{n} · {TEXTURES[n].studs} studs</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- WeatherLab
export const WEATHER_SECONDS = 2.5;
const PRESETS = Object.keys(WEATHER), PRESET_TIME: Record<string, keyof typeof TIMES> = { clear: "day", overcast: "day", fog: "dusk", drizzle: "golden", rain: "storm", storm: "storm", snow: "day", blizzard: "storm" };
function WeatherScene() {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), { camera, gl, scene } = useThree() as any;
  const w = useMemo(() => {
    applyLook(gl);
    const M = new Materials(), town = suburbanStreet({ M, seed: 2, perSide: 4, length: 140 }), lighting = createLighting(), weather = createWeather();
    scene.add(town.root, lighting.root, weather.root);
    return { M, lighting, weather };
  }, [gl, scene]);
  const t = frame / fps, i = Math.min(PRESETS.length - 1, Math.floor(t / WEATHER_SECONDS)), name = PRESETS[i], local = t - i * WEATHER_SECONDS;
  applyCamera(camera, { pos: V(16, 7, -38), target: V(0, 3, 0), fov: 50, shake: 0 }, frame);
  camera.updateMatrixWorld(true);
  const weather = { ...WEATHER[name], lightning: name === "storm" ? [0.4, 1.4] : [] }, time = TIMES[PRESET_TIME[name]];
  const overcast = Math.min(1, weather.rain * 0.9 + weather.fog * 0.5 + weather.snow * 0.5);
  const { flash } = w.weather.update(weather, t, local, camera);
  w.lighting.update({ time, overcast, flash });
  gl.toneMappingExposure = LOOK.exposure * time.exposure;
  applyFog(scene, weather, new THREE.Color(time.horizon).lerp(new THREE.Color("#7d8796"), overcast));
  for (const g of w.M.ground) applyWetness(g.mat, weather.wet, g.dry);
  w.M.setNight(Math.min(1, Math.max(0, 1 - time.sunIntensity / 2.2) + overcast * 0.3));
  return null;
}
export const WeatherLab: React.FC = () => {
  const frame = useCurrentFrame(), { fps } = useVideoConfig();
  const i = Math.min(PRESETS.length - 1, Math.floor(frame / fps / WEATHER_SECONDS));
  return <AbsoluteFill>{canvas(<WeatherScene />)}<div style={{ ...label, top: 160, left: 60 }}>{PRESETS[i]} · {PRESET_TIME[PRESETS[i]]}</div></AbsoluteFill>;
};
export const WEATHER_PRESET_COUNT = PRESETS.length;

// ---------------------------------------------------------------- MapLab (Roblox maps)
// Each map in assets/roblox/cast.json in turn, MAP_SECONDS each: a slow orbit outside, then a look from inside,
// with the hero standing at the centre for scale. Use it to pick a map and find where to stand and point the camera.
export const MAP_SECONDS = 4;
function MapScene({ lib, rb }: { lib: AssetLibrary; rb: RobloxCast }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), { camera, gl, scene } = useThree() as any;
  const names = Object.keys(rb.maps).sort();
  const built = useMemo(() => {
    applyLook(gl);
    const lighting = createLighting({ shadowSize: 70 }); scene.add(lighting.root); lighting.update({ time: TIMES.day });
    scene.environment = lib.sky("day"); scene.environmentIntensity = 0.5;
    const maps = names.map((n) => { const m = buildRobloxMap(rb.maps[n].data, { ...rb.maps[n], pbr: (s) => lib.pbr(s) }); m.group.visible = false; scene.add(m.group); return m; });
    const cast = buildCast(rb); scene.add(cast.hero.rig.object);
    return { maps, cast, lighting };
  }, [gl, scene, lib, rb]);
  const t = frame / fps, i = Math.min(names.length - 1, Math.floor(t / MAP_SECONDS)), local = t - i * MAP_SECONDS;
  built.maps.forEach((m, k) => (m.group.visible = k === i));
  const box = built.maps[i].box, c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const floor = box.min.y + 0.5, r = Math.max(size.x, size.z) * 0.75 + 8;
  place(built.cast.hero, c.x, floor - 0.5 + 0.5, c.z); act(built.cast.hero, [], local, "happy");
  built.cast.hero.rig.object.position.y = floor;
  // outside: one full orbit (stills at quarter turns show every side, e.g. which way a house faces); inside: from one corner (15% in from the walls) across to the far one
  const outside = local < MAP_SECONDS * 0.5, a = (local / (MAP_SECONDS * 0.5)) * Math.PI * 2, k = local < MAP_SECONDS * 0.75 ? 1 : -1;
  const pos = outside ? V(c.x + Math.sin(a) * r, floor + size.y * 0.6 + 6, c.z + Math.cos(a) * r) : V(c.x + k * size.x * 0.35, floor + 5, c.z + k * size.z * 0.35);
  applyCamera(camera, { pos, target: outside ? V(c.x, floor + size.y * 0.25, c.z) : V(c.x - k * size.x * 0.3, floor + 3, c.z - k * size.z * 0.3), fov: outside ? 45 : 75, shake: 0 }, frame);
  return null;
}
export const MapLab: React.FC<{ roblox?: boolean }> = () => {
  const lib = useAssetLibrary(ASSETS), rb = useRobloxCast(true), frame = useCurrentFrame(), { fps } = useVideoConfig();
  const names = rb ? Object.keys(rb.maps).sort() : []; // sorted: maps load in any order
  return (
    <AbsoluteFill style={{ background: "#87a9d6" }}>
      {lib && rb && <Canvas><MapScene lib={lib} rb={rb} /></Canvas>}
      <div style={{ ...label, top: 160, left: 60 }}>{names[Math.min(names.length - 1, Math.floor(frame / fps / MAP_SECONDS))] ?? ""}</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- PlanLab
// The town's 2D plan (blockrig/video Plan) over the real 3D street, from above: grey road and sidewalks, yellow stage,
// beige paths, blue houses, purple Roblox lots, green trees, brown fences, orange cars. Overlaps print as errors.
function PlanScene({ lib, rb }: { lib: AssetLibrary; rb: RobloxCast | null }) {
  const frame = useCurrentFrame(), { camera, gl, scene } = useThree() as any;
  const world = useMemo(() => {
    applyLook(gl);
    const w = buildWorld(gl, scene, lib, rb), overlay = new THREE.Group();
    for (const it of w.plan.items) {
      const pts = planPoints(it.shape).map(([x, z]) => new THREE.Vector2(x, -z));
      const shape = new THREE.Shape(pts), y = it.kind === "area" ? 1 : it.kind === "zone" ? 1.5 : 2;
      const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: it.color ?? "#fff", transparent: true, opacity: it.kind === "area" ? 0.12 : 0.5, depthTest: false, side: THREE.DoubleSide }));
      fill.rotation.x = -Math.PI / 2; fill.position.y = y; fill.renderOrder = 10; overlay.add(fill);
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, p.y, 0))), new THREE.LineBasicMaterial({ color: it.color ?? "#fff", depthTest: false }));
      line.rotation.x = -Math.PI / 2; line.position.y = y + 0.1; line.renderOrder = 11; overlay.add(line);
    }
    scene.add(overlay);
    for (const c of w.plan.conflicts()) console.error(`plan: ${c}`);
    return w;
  }, [gl, scene, lib, rb]);
  // frame 0: the whole street; later frames: the hero's block
  const close = frame > 0, c = world.lawn;
  applyCamera(camera, { pos: close ? V(c.x + 10, 120, c.z + 1) : V(0, 330, 1), target: close ? V(c.x + 10, 0, c.z) : V(0, 0, 0), fov: 50, shake: 0 }, frame);
  world.update({ rigs: [], location: "street", weather: WEATHER.clear, daylight: TIMES.day, time: 0, local: 0, camera });
  scene.fog = null; // a plan is read from far above
  return null;
}
export const PlanLab: React.FC<{ roblox?: boolean }> = ({ roblox }) => {
  const lib = useAssetLibrary(ASSETS), rb = useRobloxCast(!!roblox);
  return <AbsoluteFill style={{ background: "#222" }}>{lib && rb !== undefined && <Canvas><PlanScene lib={lib} rb={rb} /></Canvas>}<div style={{ ...label, top: 160, left: 60 }}>plan{roblox ? " · roblox" : ""}</div></AbsoluteFill>;
};
