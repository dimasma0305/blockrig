import { finaleCamera } from "./Finale";
// One camera recipe per shot (position, look-at, lens, shake), eased over the shot. Targets follow the cast.
import * as THREE from "three";
import { WIN_BPM } from "../story";
import type { Cast } from "../cast/characters";
import type { Shot } from "../kit";
import { orbitPath, easeInOut, easeOut, lerp, V, frame, follow, screenShot, impactShake, type Cam } from "blockrig/video";
import { BAKERY, SCHOOL, HERO_STREET, PX, VAULT, TERMINAL } from "../world/layout";

const mix = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const head = (rig: any) => rig.jointPosition("Neck", new THREE.Vector3()).add(V(0, 0.6, 0));

export function cameraFor(shot: Shot, p: number, local: number, cast: Cast, screen: THREE.Mesh): Cam {
  const e = easeInOut(p), o = easeOut(p), { hero } = cast;
  switch (shot.id) {
    case "s01": return { pos: mix(V(0, 32, 32), V(0.5, 5, 17), e), target: mix(V(0, 35, -166), V(0, 4, -24), e), fov: 50, shake: 0 };
    case "s02": return { pos: mix(V(3.2, 3.9, 3.5), V(4.1, 3.8, 2.4), e), target: V(BAKERY.x, 3.68, BAKERY.z + 0.35), fov: 46, shake: 0 };
    case "s03": return frame(cast.kids.map(k => head(k.rig)), { from: V(1, -0.06, 0.12), faceY: 0.42, size: 0.118, fov: 55, wide: lerp(1.16, 1.08, e) });
    case "s04": {
      const h = head(hero.rig);
      return { pos: h.clone().add(V(0.7, -0.65, lerp(6.2, 9.2, e))), target: h.clone().add(V(0, -0.55, 0)), fov: 47, shake: 0 };
    }
    case "s05": { const a = lerp(0.5, 0.15, e), r = 77; return { pos: V(PX + Math.sin(a) * r, lerp(5, 9, e), VAULT.z + Math.cos(a) * r), target: V(PX, 17, VAULT.z), fov: 54, shake: 0 }; }
    case "s06": return frame(cast.pros.map(q => head(q.rig)), { from: V(1, 0.12, -0.73), faceY: 0.4, fov: 54, wide: lerp(1.12, 1, e) });
    case "s07": return { pos: mix(V(PX + 46, 9, 24), V(PX + 40, 11, 14), e), target: V(PX, 9, -10), fov: 56, shake: 0.16 };
    case "s08": return { pos: V(PX + 5, 7, 44), target: V(PX, 11, VAULT.z), fov: 44, shake: impactShake(local, 0, { amount: 0.1, decay: 0.2 }) };
    case "s09": {
      // Track the path, keeping the camera independent of each footfall.
      const h = hero.rig.object.position.clone().setY(0);
      return follow(h, V(0.8, 13, 6), V(0, 1, -0.45), 53);
    }
    case "s10": return orbitPath(V(PX, 0, TERMINAL.z + .25), [
      { t: 0, angle: -1.46, radius: 4.2, height: 3.7, aim: 2.76, fov: 42, roll: -.04 },
      { t: .57, angle: -1.47, radius: 4.07, height: 4.53, aim: 2.84, fov: 43, roll: -.018 },
      { t: 1, angle: -1.33, radius: 3.7, height: 5.84, aim: 3.12, fov: 43, roll: 0 },
    ], p);
    case "s11": return screenShot(screen, { p, push: 0.12, pitch: 0, fill: 0.95, fov: 32 });
    case "s12": return { pos: mix(V(PX + 5, 3.5, TERMINAL.z + 9), V(PX + 16, 14, TERMINAL.z + 34), o), target: V(PX, 7, VAULT.z + 6), fov: 52, shake: impactShake(local, 0.08, { amount: 0.18 }) };
    case "s13": {
      const h = hero.rig.object.position.clone().setY(4.7);
      return { pos: h.clone().add(V(0.72, 0.16, lerp(6.1, 5.85, e))), target: h.clone().add(V(0, 0.5, 0)), fov: 79, shake: 0 };
    }
    case "s15": return finaleCamera(cast, shot.location ?? 'moon', local * WIN_BPM / 60);
    case "s14": if (shot.dur - local < 0.54) {
      const remain = (shot.dur - local) / 0.54;
      const h = head(hero.rig);
      return { pos: h.clone().add(V(0.55, -0.18, 3.6 + remain)), target: h, fov: 42, roll: -0.09 * remain, shake: 0 };
    }
    return { pos: mix(V(0.5, 4.5, 17), V(0, 25, 16), easeInOut(Math.max(0, (p - 0.35) / 0.65))), target: mix(V(0, 3.2, 0), V(0, 40, -166), easeInOut(Math.max(0, (p - 0.35) / 0.65))), fov: 50, shake: 0 };
  }
  return { pos: V(HERO_STREET.x + 20, 12, 20), target: V(0, 4, 0), fov: 50, shake: 0 };
}
