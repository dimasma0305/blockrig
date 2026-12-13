// Weather that is a pure function of time: rain streaks and ground splashes, snow, fog, wet ground and
// lightning. BlockRig anchors particles to world coordinates. Every frame renders the
// same no matter the order. Pick a preset per shot in docs/story.md ("weather: storm") or pass numbers.
import * as THREE from "three";
import { createPrecipitation, rng } from "blockrig/video";

export type Weather = {
  rain: number;      // 0..1 drops
  snow: number;      // 0..1 flakes
  fog: number;       // 0..1 haze density
  wet: number;       // 0..1 how wet (shiny) the ground is
  wind: number;      // -1..1 sideways slant
  lightning: number[]; // strike times, seconds into the shot
};
const W = (o: Partial<Weather>): Weather => ({ rain: 0, snow: 0, fog: 0, wet: 0, wind: 0, lightning: [], ...o });
export const WEATHER: Record<string, Weather> = {
  clear: W({}),
  overcast: W({ fog: 0.3 }),
  fog: W({ fog: 0.85 }),
  drizzle: W({ rain: 0.3, wet: 0.5, fog: 0.25 }),
  rain: W({ rain: 0.65, wet: 0.85, fog: 0.35, wind: 0.15 }),
  storm: W({ rain: 1, wet: 1, fog: 0.5, wind: 0.45, lightning: [0.15] }),
  snow: W({ snow: 0.7, fog: 0.3, wind: 0.1 }),
  blizzard: W({ snow: 1, fog: 0.75, wind: 0.8 }),
};

/** "storm", "rain 0.4", "clear", "snow; lightning 0.5 1.2" -> Weather. Unknown words are ignored. */
export function parseWeather(spec: string | undefined | null): Weather {
  if (!spec) return WEATHER.clear;
  let out = W({});
  for (const part of spec.split(/[;,]/).map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    const [name, ...nums] = part.split(/\s+/), v = nums.map(Number).filter((n) => !isNaN(n));
    if (WEATHER[name]) { out = { ...out, ...WEATHER[name], lightning: [...out.lightning, ...WEATHER[name].lightning] }; if (v.length && name !== "lightning") { const k = v[0]; out.rain *= k; out.snow *= k; out.fog *= Math.min(1, k + 0.2); } }
    else if (name === "lightning") out.lightning = v.length ? v : [0.15];
    else if (name in out && v.length) (out as any)[name] = v[0];
  }
  return out;
}
/** Blend two weathers (for a change across a shot). */
export const mixWeather = (a: Weather, b: Weather, t: number): Weather => ({
  rain: a.rain + (b.rain - a.rain) * t, snow: a.snow + (b.snow - a.snow) * t, fog: a.fog + (b.fog - a.fog) * t,
  wet: a.wet + (b.wet - a.wet) * t, wind: a.wind + (b.wind - a.wind) * t, lightning: t < 0.5 ? a.lightning : b.lightning,
});

/** Lightning brightness 0..1 at `local` seconds into the shot: a bright double flicker that decays. */
export function lightningAt(strikes: number[], local: number) {
  let f = 0;
  for (const s of strikes) {
    const d = local - s;
    // Ease into the bolt and let a smaller echo light the rain. An instant white overlay read as a cut.
    if (d < -0.12 || d > 0.9) continue;
    const rise = Math.max(0, 1 + d / 0.12);
    const bolt = d < 0 ? rise * rise * (3 - 2 * rise) : Math.exp(-d * 8);
    const echo = Math.exp(-(((d - 0.17) / 0.055) ** 2));
    f = Math.max(f, 0.55 * bolt + 0.14 * echo);
  }
  return f;
}

export type WeatherFX = {
  root: THREE.Group;
  /** time: seconds since the video start; local: seconds into the shot (for lightning); camera: what we see from. */
  update(w: Weather, time: number, local: number, camera: THREE.Camera, at?: THREE.Vector3): { flash: number };
};

/** Use world-space precipitation by default, or pass a cloud's ground position to update. */
export function createWeather(options: Parameters<typeof createPrecipitation>[0] = {}): WeatherFX {
  const field = createPrecipitation(options);
  return {
    root: field.root,
    update(w, time, local, camera, at) {
      field.update(w, time, camera, at);
      return { flash: lightningAt(w.lightning, local) };
    },
  };
}

/** A procedural roughness map with puddles, for wet ground (repeat it over the ground). */
export function puddleMap(size = 256, seed = 5) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!, r = rng(seed);
  g.fillStyle = "#c8c8c8"; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const x = r() * size, y = r() * size, rx = 10 + r() * 34, ry = 6 + r() * 18;
    const grd = g.createRadialGradient(x, y, 0, x, y, rx);
    grd.addColorStop(0, "#101010"); grd.addColorStop(0.7, "#2a2a2a"); grd.addColorStop(1, "rgba(200,200,200,0)");
    g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, rx, ry, r() * Math.PI, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Make a ground material look wet: shinier, darker, with puddles. Call per frame with the shot's wetness. */
export function applyWetness(m: THREE.MeshStandardMaterial, wet: number, dry: { roughness: number; color: THREE.Color }) {
  m.roughness = dry.roughness + (0.12 - dry.roughness) * wet;
  m.metalness = 0.05 + 0.25 * wet;
  m.color.copy(dry.color).multiplyScalar(1 - 0.35 * wet);
  m.envMapIntensity = 1 + 1.5 * wet;
}

/** Fog for the weather (exponential, coloured like the sky's horizon). */
export function applyFog(scene: THREE.Scene, w: Weather, colour: THREE.ColorRepresentation, base = 0.001) {
  const density = base + w.fog * 0.03 + w.rain * 0.006 + w.snow * 0.01;
  if (!(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2(colour, density);
  (scene.fog as THREE.FogExp2).density = density; (scene.fog as THREE.FogExp2).color.set(colour);
}
