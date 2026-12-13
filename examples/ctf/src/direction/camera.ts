import { HITS } from "../world/Volley";
import { approachProgress } from "./performance";
import { finaleCamera } from "./Finale";
// One camera recipe per shot (position, look-at, lens, shake), eased over the shot. Targets follow the cast.
import * as THREE from "three";
import { WIN_BPM } from "../story";
import type { Cast } from "../cast/characters";
import type { Shot } from "../kit";
import { orbitPath, easeInOut, easeOut, lerp, V, frame, cameraPath, matchCut, cameraKick, drift, whipPan, screenShot, impactShake, type Cam } from "blockrig/video";
import { BAKERY, SCHOOL, HERO_STREET, PX, VAULT, TERMINAL } from "../world/layout";

const mix = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const head = (rig: any) => rig.jointPosition("Neck", new THREE.Vector3()).add(V(0, 0.6, 0));

export function cameraFor(shot: Shot, p: number, local: number, cast: Cast, screen: THREE.Mesh): Cam {
  const e = easeInOut(p), o = easeOut(p), { hero } = cast;
  switch (shot.id) {
    case "s01": return cameraPath([
      { t: 0, pos: V(-5, 32, 32), target: V(3, 35, -166), fov: 47 },
      { t: .53, pos: V(-1, 18, 23), target: V(1, 14, -62), fov: 52 },
      { t: 1, pos: V(1.4, 5, 17), target: V(0, 4, -24), fov: 50 },
    ], p);
    case "s02": return { pos: mix(V(3.2, 3.9, 3.5), V(4.1, 3.8, 2.4), e), target: V(BAKERY.x, 3.68, BAKERY.z + 0.35), fov: 46, shake: 0 };
    case "s03": return frame(cast.kids.map(k => head(k.rig)), { from: V(1, -0.06, 0.12), faceY: 0.42, size: 0.118, fov: 55, wide: lerp(1.16, 1.08, e) });
    case "s04": {
      const h = head(hero.rig);
      return { pos: h.clone().add(V(0.7, -0.65, lerp(6.2, 9.2, e))), target: h.clone().add(V(0, -0.55, 0)), fov: 47, shake: 0 };
    }
    case "s05": { const a = lerp(0.5, 0.15, e), r = 77; return { pos: V(PX + Math.sin(a) * r, lerp(5, 9, e), VAULT.z + Math.cos(a) * r), target: V(PX, 17, VAULT.z), fov: 54, shake: 0 }; }
    case "s06": return frame(cast.pros.map(q => head(q.rig)), { from: V(1, 0.12, -0.73), faceY: 0.4, fov: 54, wide: lerp(1.12, 1, e) });
    case "s07": {
      let view = drift(cameraPath([
        {t:0, pos:V(PX+46,8,25), target:V(PX,9,-10), span:57},
        {t:.56, pos:V(PX+40,10,17), target:V(PX,9,-11), span:52},
        {t:1, pos:V(PX+33,13,13), target:V(PX,10,-11), span:46},
      ],p), local, {amount:.2,roll:.012,seed:7});
      for (const [i,hit] of HITS.entries()) view = cameraKick(view,local-hit.time,{
        amount:i===2 ? 1.45 : .55, roll:(i%2 ? -1 : 1)*(i===2 ? .036 : .013), duration:.21,
      });
      return whipPan(view,"out",shot.dur-local);
    }
    case "s08": {
      const h = head(cast.pros[2].rig);
      const view = cameraPath([
        {t:0, pos:V(PX+6,5.2,-5), target:V(PX+2.5,3.7,4), fov:54},
        {t:1, pos:V(PX+3.4,4.5,-1.5), target:V(PX+2.5,h.y-.45,4), fov:46},
      ],p);
      return whipPan(cameraKick(view,local-.05,{amount:.32}),"in",local);
    }
    case "s09": {
      // Stay above the crowd at the corner. Descend as the lane opens.
      const h = hero.rig.object.position.clone().setY(0);
      return orbitPath(h, [
        {t:0, angle:.29, radius:6.2, height:13, aim:1.4, fov:54},
        {t:.4, angle:.12, radius:6, height:14, aim:1.5, fov:55, roll:.045},
        {t:.72, angle:-.04, radius:6, height:11, aim:2, fov:57},
        {t:1, angle:-.15, radius:5.7, height:8.6, aim:3.1, fov:53},
      ],approachProgress(p));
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
      const close = { pos: h.clone().add(V(0.55, -0.18, 3.6 + remain)), target: h, fov: 42, roll: -0.09 * remain, shake: 0 };
      return matchCut(close,h,{y:.35 + .14 * easeInOut(remain)});
    }
    return { pos: mix(V(0.5, 4.5, 17), V(0, 25, 16), easeInOut(Math.max(0, (p - 0.35) / 0.65))), target: mix(V(0, 3.2, 0), V(0, 40, -166), easeInOut(Math.max(0, (p - 0.35) / 0.65))), fov: 50, shake: 0 };
  }
  return { pos: V(HERO_STREET.x + 20, 12, 20), target: V(0, 4, 0), fov: 50, shake: 0 };
}
