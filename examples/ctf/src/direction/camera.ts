// One camera recipe per shot (position, look-at, lens, shake), eased over the shot. Targets follow the cast.
import * as THREE from "three";
import { WIN_BPM } from "../story";
import type { Cast } from "../cast/characters";
import type { Shot } from "../kit";
import { easeInOut, easeOut, lerp, V, frame, follow, screenShot, impactShake, type Cam } from "blockrig/video";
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
    case "s10": return { pos: mix(V(PX - 5.5, 6.6, TERMINAL.z + 2.4), V(PX - 4.2, 7.55, TERMINAL.z + 2.85), e), target: V(PX, 3.69, TERMINAL.z + 0.75), fov: 54, shake: 0 };
    case "s11": return screenShot(screen, { p, push: 0.12, pitch: 0, fill: 0.95, fov: 32 });
    case "s12": return { pos: mix(V(PX + 5, 3.5, TERMINAL.z + 9), V(PX + 16, 14, TERMINAL.z + 34), o), target: V(PX, 7, VAULT.z + 6), fov: 52, shake: impactShake(local, 0.08, { amount: 0.18 }) };
    case "s13": {
      const h = hero.rig.object.position.clone().setY(4.7);
      return { pos: h.clone().add(V(0.72, 0.16, lerp(6.1, 5.85, e))), target: h.clone().add(V(0, 0.5, 0)), fov: 79, shake: 0 };
    }
    case "s15": {
      const b = local * WIN_BPM / 60, beat = b % 1;
      const hit = Math.exp(-beat * 7) * Math.sin(beat * 13);
      const orbit = (a: number, distance: number, y: number, aim: THREE.Vector3, roll: number, fov = 52) => {
        const radius = distance * (1 - 0.08 * hit);
        return { pos: V(radius * Math.sin(a), y, 6 + radius * Math.cos(a)), target: aim, fov, roll, shake: 0.04 * Math.exp(-beat * 9) };
      };
      const h = head(hero.rig);
      // Start on the bow, bank out to see the paddles, then catch the shades on the fourth beat.
      if (b < 2) return orbit(-.10 + .36 * easeOut(b / 2), 9.6 + 4 * easeOut(b / 1.7), .48 + b * 1.35, V(0, 2.35, 6), .12 - b * .08);
      if (b < 4) {
        const bank = easeInOut((b - 2) / 2);
        return orbit(1.08 - .75 * bank, 21 - 8 * bank, 6.2 + 1.4 * bank, V(0, 1.5, 3.4 + bank * 2), -.19 + .24 * bank);
      }
      if (b < 5) return orbit(.18 - .43 * (b - 4), 5.6 - 1.63 * easeOut(b - 4), h.y - .53, h.add(V(0, -.22, 0)), .14 - .18 * (b - 4), 44);
      if (b < 7) return orbit(-.48 + .56 * easeOut((b - 5) / 2), 11 + 4 * easeOut((b - 5) / 2), .4 + (b - 5) * .6, V(0, 2.54, 6), -.15 + .08 * (b - 5));
      if (b < 8) return orbit(0.06, 5.2 - 1.35 * (b - 7), h.y - 0.46, h, 0, 44);
      if (b < 10) return orbit(0.06 + 0.48 * (b - 8), 3.55 + 4.1 * easeOut((b - 8) / 2), h.y - 0.46 - 1.12 * (b - 8), h.add(V(0, -0.42 * (b - 8), 0)), 0.16 * (b - 8), 44);
      const u = easeOut((b - 10) / 2);
      return orbit(-0.57 + 0.65 * u, 13 + 9 * u - 6 * easeOut(Math.max(0, b - 12) / 2), 0.5 + u, V(0, 3.14, 6), -0.24 + 0.24 * u);
    }
    case "s14": if (shot.dur - local < 0.54) {
      const remain = (shot.dur - local) / 0.54;
      const h = head(hero.rig);
      return { pos: h.clone().add(V(0.55, -0.18, 3.6 + remain)), target: h, fov: 42, roll: -0.09 * remain, shake: 0 };
    }
    return { pos: mix(V(0.5, 4.5, 17), V(0, 25, 16), easeInOut(Math.max(0, (p - 0.35) / 0.65))), target: mix(V(0, 3.2, 0), V(0, 40, -166), easeInOut(Math.max(0, (p - 0.35) / 0.65))), fov: 50, shake: 0 };
  }
  return { pos: V(HERO_STREET.x + 20, 12, 20), target: V(0, 4, 0), fov: 50, shake: 0 };
}
