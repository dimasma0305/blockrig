// One camera per shot (docs/story.md "camera" notes), hand-made: city shots are framed on places, people shots on the
// cast's joints, so a change in staging keeps the framing. Faces sit in the upper half (captions at 62%).
// Check each changed shot: npm run stills -- k03
// move(from, to, p): from / to are [camera position, look-at point] (not [start, end] of one path)
import * as THREE from "three";
import { V, move, type Cam, type Shot } from "../kit";
import { easeInOut, drift, seedOf, screenShot, pendulum, fovPunch, impactShake } from "blockrig/video";
import type { Cast, Person } from "../cast/characters";
import { HALL, type World } from "../world/World";
import { spots, dEdge, k15U, k17U } from "./performance";

const head = (q: Person) => q.rig.jointPosition("Neck", new THREE.Vector3()).add(V(0, 0.75 * q.rig.object.scale.y, 0));
const fwd = (q: Person, a = 0) => { const r = q.rig.object.rotation.y + a; return V(Math.sin(r), 0, Math.cos(r)); };
/** A close or medium shot of one person: from angle `a` off their facing, `dist` studs away, `lift` up; aims a little below the face. */
const on = (q: Person, a: number, dist: number, lift = 0.3, fov = 40, p = 0, push = 0): Cam => {
  const h = head(q), d = dist * (1 - push * easeInOut(p));
  return { pos: h.clone().addScaledVector(fwd(q, a), d).add(V(0, lift, 0)), target: h.clone().add(V(0, -d * 0.1, 0)), fov, shake: 0 };
};
/** Two people from the side `side` (+1/-1) of the line between them. */
const two = (a: Person, b: Person, side: number, dist: number, lift = 0.6, fov = 44, shiftTo = 0.5): Cam => {
  const ha = head(a), hb = head(b), m = ha.clone().lerp(hb, shiftTo), d = hb.clone().sub(ha).setY(0).normalize(), n = V(-d.z, 0, d.x).multiplyScalar(side);
  return { pos: m.clone().addScaledVector(n, dist).add(V(0, lift, 0)), target: m.clone().add(V(0, -dist * 0.06, 0)), fov, shake: 0 };
};
const B_H = 70; // tower B's roof (World.ts TOWERS.B.h)
const at = (pos: THREE.Vector3, target: THREE.Vector3, fov = 46, shake = 0): Cam => ({ pos, target, fov, shake });
const wpos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

/** Where a reaction cut happens (none in this video: kept for Video.tsx's framing check). */
export const REACT: Record<string, number> = {};
export function prepareCameras(_shots: Shot[], _cast: Cast, _world: World) {}

export function cameraFor(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam {
  // never a dead frame: a slow handheld drift on every shot, the same each render
  // (Video.tsx runs blockrig/video guardCamera on it: out of walls and people, faces in frame)
  return drift(shotCamera(shot, p, local, cast, world), local, { amount: 0.08, roll: 0.01, seed: seedOf(shot.id) });
}
function shotCamera(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam {
  const { hero, heroTeam, aiko, aikoN, tm1 } = cast, e = easeInOut(p), W = world, S = spots(world);
  // (avoid: the people at the café, so the camera finds an angle past my head)
  const scr = (o: { p: number; push: number }) => screenShot(W.myLaptop, { yaw: -0.6, pitch: 0.35, fill: 0.88, fov: 36, avoid: [hero.rig.object, aiko.rig.object], ...o });
  const big = W.big.position.clone();
  const id = shot.id;
  switch (shot.id) {
    // ---- the day street
    case "k01": return move([V(60, 150, 110), V(0, 30, -40)], [V(26, 9, 52), V(0, 4, 18)], p, 52);
    case "k02": { // the bench from the avenue: grandma, the baby beside her, the dog at their feet; a slow drift along
      const b = S.bench; return at(V(b.x - 14, 8.2, b.z - 0.5 + 2 * e), V(b.x - 1, 3.4, b.z + 0.6), 50); }
    case "k03": return at(V(0.5 * e, 1.2, 14), V(0, 6.0, 22), 56);
    case "k04": return move([V(8, 4, 34), big.clone().add(V(0, -4, 0))], [V(-6, 18, 22), big.clone()], p, 46);
    case "k05": return on(hero, 0.35, 7.5, 0.6, 40);
    // the laptop's screen: blockrig/video screenShot frames its real corners (hand-aimed, the text was cut off)
    case "k06": return p < 0.55 ? scr({ p: p / 0.55, push: 0.12 }) : on(hero, 0.25, 4.2, 0.3, 38);
    case "k07": { const m = head(hero).lerp(head(aiko), 0.5); return at(V(23.2, 5.6, 56.5), m.add(V(0, -0.6, 0)), 50); }
    // her spoken lines: close on her (aimed under the face, so it sits above the captions)
    case "k07a": case "k07c": { const h = head(aiko), d = (id === "k07a" ? 4.8 : 4.2) - 0.4 * e; return at(h.clone().addScaledVector(fwd(aiko, -0.4), d).add(V(0, 0.05, 0)), h.clone().add(V(0, -1.1, 0)), 42); }
    // she sits beside me now: the two of us from across my table
    // side by side: from the front, in the strip between the tables and the shop wall, over the laptop's lid
    case "k07d": { const m = head(hero).lerp(head(aiko), 0.5); return at(V(23, m.y + 3.4, m.z + 0.4).lerp(m, 0.1 * e), m.clone().add(V(0, -1.6, 0)), 52); }
    case "k07b": { const m = head(hero).lerp(head(aiko), 0.5); return at(V(23, m.y + 3.6, m.z + 2.5).lerp(m, 0.12 * e), m.clone().add(V(0, -1.6, 0)), 56); }
    case "k08": return move([V(21.5, 6, 64), head(hero)], [V(19, 9, 54), big.clone().add(V(0, -6, 0))], p, 52);
    case "k09": return p < 0.55 ? scr({ p: p / 0.55, push: 0.12 }) : on(hero, 0.15, 3.6, 0.2, 38);
    case "k10": return scr({ p, push: 0.3 });
    case "k10b": return on(hero, 0.2, 3.4, 0.15, 38, p, 0.2);
    case "k10c": return scr({ p, push: 0.3 });
    // ---- midnight
    case "k11": return move([V(-30, 170, -10), head(hero).add(V(-9, 4, 7))], [V(40, 70, -120), head(hero).add(V(0, -1, 0))], p, 52);
    // over my shoulder at the four of them on the edge, room above their heads for their usernames
    case "k12": { const t = S.team.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(0.25), h = head(hero); void h; return at(t.clone().add(V(21, 15, 1)), t.add(V(-2.5, 2.2, 0)), 56); } // high enough to see the row behind the four
    case "k13": return p < 0.32 ? on(aikoN, 0.25, 6, 0.4, 40) : at(head(hero).add(V(-6, 0.6, 3)), W.card.position.clone().lerp(head(hero), 0.5), 40);
    // ---- the action scene (blockrig/video action.js): low and wide behind me as they dive off, a chase camera on the
    // leader's swing, a low camera they leap over, the camera riding my rope, an impact punch, a tracking run
    case "k14": { const t = S.team.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(0.25); const h = head(hero); return { ...at(h.clone().add(V(2.2 - 1.2 * e, -1.6, 3.6)), V(t.x - 6, t.y + 2.5, t.z), 62), roll: -0.06 }; }
    case "k15": {
      const s = pendulum(W.roof.anchorAB, S.swingFrom(0), S.swingTo(0), Math.min(0.97, Math.max(0.03, k15U(0, p))));
      // a wide side view that travels with the leader's arc, the crane's rope and the street far below in frame
      return { ...at(V(s.pos.x * 0.7, s.pos.y + 5, s.pos.z + 30), s.pos.clone().add(V(-s.vel.x * 0.02, -2, 0)), 50), roll: 0.1 * Math.sin(s.angle) };
    }
    case "k16": { const edge = V(32.8, 80.9, -108); return { ...at(edge, head(hero).add(V(0, -0.6, 0)), 58 + fovPunch(local, 0.55 * shot.dur, { amount: 16 })), roll: 0.08 }; }
    // my swing: travelling beside me, a little above, the street a long way down below me
    case "k17": { const s = pendulum(W.roof.anchorAB, S.swingFrom(1), S.swingTo(1), k17U(p)); return { ...at(s.pos.clone().add(V(-s.vel.x * 0.015, 3.5, 9)), s.pos.clone().add(V(0, -2.5, 0)), 58), roll: 0.14 * Math.sin(local * 2.2) }; }
    case "k18": { const hit = 0.22 * shot.dur, b = S.swingTo(1); return at(V(b.x - 16, B_H + 2.6, b.z + 7), V(b.x - 5, B_H + 1.2, b.z - 1), 50 + fovPunch(local, hit, { amount: 12 }), impactShake(local, hit, { amount: 0.3 })); }
    case "k19": { const h = head(aikoN); return { ...at(h.clone().add(V(8, 1.2, -7)), h.clone().add(V(0, -0.8, -1)), 54), roll: 0.05 }; }
    case "k20": { const scr = wpos(W.ctrlScreen), h = head(tm1); if (p > 0.62) return at(V(-20, 80, -236), wpos(W.roofBoard), 52); const dd = h.clone().sub(scr).setY(0).normalize(), n = V(-dd.z, 0, dd.x); return at(scr.clone().lerp(h, 0.5).addScaledVector(n, 5).addScaledVector(dd, 2).add(V(0, 1.2, 0)), scr.clone().lerp(h, 0.45), 44); }
    // ---- the street at night
    case "k20b": { const v = (W.vendScreen.parent as THREE.Object3D).position; return p < 0.55 ? at(V(-15.5, 5.5, v.z + 13), v.clone().add(V(3, 3, 0)), 52) : at(V(0, 5, 64), V(-2, 9, 12), 44); }
    case "k21": return move([V(10, 34, 170), V(0, 24, 20)], [V(4, 46, 120), V(0, 26, -40)], p, 56);
    // ---- D's roof
    case "k22": return { ...on(hero, 0.2, 5.5, 0.4, 40, p, 0.15), shake: 0.05 };
    case "k23": { const ph = W.phones[0].position.clone(), h = head(hero), back = h.clone().sub(ph).setY(0).normalize(); return at(h.clone().addScaledVector(back, 2.6).add(V(0, 0.5, 0)).add(V(back.z, 0, -back.x).multiplyScalar(1.1)), ph.lerp(head(aikoN), 0.3), 38); }
    case "k24": { const h = head(aikoN); return on(aikoN, 0.5, 7, -1.5, 54); }
    case "k25": return at(dEdge().add(V(4, 7, 2)), V(HALL.x, HALL.top + 8, HALL.z), 22 - 8 * e);
    // ---- City Hall's top
    case "k26": return at(V(HALL.x + 46, HALL.top + 24, HALL.z + 64), V(HALL.x, HALL.top + 6, HALL.z + 2), 50, p > 0.3 && p < 0.6 ? 0.05 : 0);
    // her, stuck, hands on her head (from her side, a raised hand filled the lens): more from the front
    case "k27": return on(aikoN, 0.35, 6.5, 0.4, 42);
    // me walking up to the terminal, the camera travelling ahead of me (a fixed camera at the terminal: I walked up to
    // the lens and turned my back to it, only my hair and shoulder were left)
    case "k28": return on(hero, -0.45, 7.5, 0.3, 46);
    case "k29": { const t = wpos(W.term), h = head(hero), d = h.clone().sub(t).setY(0).normalize().applyAxisAngle(V(0, 1, 0), 0.75); return at(t.clone().addScaledVector(d, 5.5).add(V(0, 1.4, 0)), t.clone().lerp(h, 0.35), 44); }
    case "k30": { const h = head(hero); return at(h.clone().addScaledVector(fwd(hero), 7).add(V(0, -3.2, 0)), h.clone().add(V(-1.5, 2.6, 0)), 52, 0.03); }
    case "k31": return on(aikoN, 0.1, 3.2, 0.25, 34);
    case "k32": return two(aikoN, hero, 1, 8, 0.8, 42);
    case "k33": return on(aikoN, 0.2, 4.2, 0.3, 36, p, 0.25);
    case "k34a": { const m = head(hero).lerp(head(aiko), 0.5); return at(V(23.2, 5.6, 56.5).lerp(m, 0.1 * e), m.add(V(0, -0.6, 0)), 48); }
    case "k34": { if (p < 0.32) { const m = head(hero).lerp(head(aiko), 0.5); return at(V(23.2, 5.6, 56.5), m.add(V(0, -0.6, 0)), 50); } return on(hero, 0.9, 6.5, 1.2, 44); }
    case "k34c": return on(aikoN, 0.3, 4.6, 1.0, 36, p, 0.2);
    case "k34b": { const c = (p > 0.5 ? W.cardPassed : W.card).position.clone(), m = head(hero).lerp(head(aikoN), 0.5); const d = head(aikoN).sub(head(hero)).setY(0).normalize(); return at(c.clone().lerp(m, 0.4).add(V(-d.z, 0, d.x).multiplyScalar(5)).add(V(0, 0.4, 0)), c.lerp(m, 0.35), 40); }
    // ---- morning
    case "k35": { const m = head(heroTeam).lerp(head(aiko), 0.5); return at(V(23.2, 5.6, 56.5), m.add(V(0, -0.6, 0)), 50); }
    case "k36": { const ph = wpos(W.phones[0]), h = head(heroTeam), m = ph.clone().lerp(h, 0.5), d = fwd(heroTeam, 0.5); return at(m.clone().addScaledVector(d, 6.5 - 1.5 * e).add(V(0, 0.4, 0)), m, 44); }
  }
  return on(hero, 0, 6, 0.6, 46);
}
