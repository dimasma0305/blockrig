// One camera per shot (docs/story.md "camera" notes). Targets follow the cast's joints, so a change in staging keeps
// the framing. Faces sit in the upper half (captions at 62%): cameras aim a little below the face.
// Check each changed shot: npm run stills -- s03
import * as THREE from "three";
import { V, move, orbit, type Cam, type Shot } from "../kit";
import { easeInOut, drift, overShoulder, seedOf, tracking, planShot, planShots, cameraIntent, rigSubject } from "blockrig/video";
import type { Cast, Person } from "../cast/characters";
import { LOCATIONS, type World } from "../world/World";
import { meFor, legacy, hallSeats, perform, opsecSpots, farmSpots, crowdSpot } from "./performance";

const PI = Math.PI;
const head = (q: Person) => q.rig.jointPosition("Neck", new THREE.Vector3()).add(V(0, 0.55 * q.rig.object.scale.y, 0));
const fwd = (q: Person, a = 0) => { const r = q.rig.object.rotation.y + a; return V(Math.sin(r), 0, Math.cos(r)); };
/** A close or medium shot of one person: from angle `a` off their facing, `dist` away, `lift` up; aims below the face. */
const on = (q: Person, a: number, dist: number, lift = 0.2, fov = 40, p = 0, push = 0): Cam => {
  const h = head(q), d = dist * 1.7 * (1 - push * easeInOut(p)); // distances are in head-sizes of a kid rig (~1.7 studs)
  return { pos: h.clone().addScaledVector(fwd(q, a), d).add(V(0, lift, 0)), target: h.clone().add(V(0, -d * 0.16, 0)), fov, shake: 0 };
};
/** Two people: the camera looks at the middle of their heads from the side `side` (+1/-1) of the line between them. */
const two = (a: Person, b: Person, side: number, dist: number, lift = 0.6, fov = 46, shiftTo = 0.5): Cam => {
  dist *= 1.3; const ha = head(a), hb = head(b), m = ha.clone().lerp(hb, shiftTo), d = hb.clone().sub(ha).setY(0).normalize(), n = V(-d.z, 0, d.x).multiplyScalar(side);
  return { pos: m.clone().addScaledVector(n, dist).add(V(0, lift, 0)), target: m.clone().add(V(0, -dist * 0.14, 0)), fov, shake: 0 };
};
/** From the window side of my room (the open floor), looking at a point: the room's dialogue cameras. */
const fromFloor = (t: THREE.Vector3, dx = 0, dy = 1.2, fov = 46, z = -9.6): Cam => ({ pos: V(t.x + dx, t.y + dy, z), target: t.clone().add(V(0, -0.9, 0)), fov, shake: 0 });
const mid2 = (a: Person, b: Person) => head(a).lerp(head(b), 0.5);
const shaken = (c: Cam, s: number) => ({ ...c, shake: s });

export function cameraFor(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam {
  // never a dead frame (blockrig docs/reference-shorts.md): a slow handheld drift on every shot, the same each render
  const cam = drift(shotCamera(shot, p, local, cast, world), local, { amount: 0.08, roll: 0.01, seed: seedOf(shot.id) });
  // closed rooms: keep the camera inside the walls (s62 looks in through the window from the yard)
  if (shot.location === "room" && legacy(shot.id) !== "s62") world.room.open.clampPoint(cam.pos, cam.pos);
  if (shot.location === "nursery") world.nursery.box.clampPoint(cam.pos, cam.pos);
  return cam;
}

function shotCamera(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam {
  const { mom, dad, friend, tm1 } = cast, id = legacy(shot.id), me = meFor(id, cast), R = world.room, e = easeInOut(p);
  const L = world.lap.position, lapCam = (d: number, dx = -0.6): Cam => ({ pos: L.clone().add(V(dx, 0.6, -d)), target: L.clone().add(V(0.3, -0.1, 0)), fov: 46, shake: 0 });
  const scr = (world.mon?.position ?? R.screenAt).clone(); // the big monitor's picture, on the room map's monitor
  if (/^b\d/.test(shot.id)) {
    if (!FARM_MANUAL.has(shot.id)) { const auto = autoCamera(shot, p, local, cast, world); if (auto) return auto; }
    return farmCamera(shot.id, p, cast, world);
  }
  if (/^o\d/.test(shot.id)) {
    if (!OPSEC_MANUAL.has(shot.id)) { const auto = autoCamera(shot, p, local, cast, world); if (auto) return auto; }
    return opsecCamera(shot.id, p, cast, world, scr);
  }
  if (/^s(0[0-9]|1[01])b?$/.test(shot.id)) {
    if (!(REACT[shot.id] != null && p > REACT[shot.id])) { const auto = autoCamera(shot, p, local, cast, world); if (auto) return auto; }
    return cryptoCamera(shot.id, p, cast, world, scr);
  }
  switch (id) {
    // ---- v3 new beats
    case "s89": return lapCam(5.2 - 1.6 * e, -1.0); // the newspaper on my laptop, me frozen behind it
    case "s90": return lapCam(3.2, -0.6);
    case "s80": return { ...lapCam(6 - 2 * e, -1.8), target: L.clone().lerp(head(me), 0.35) };
    case "s81": case "s83": return fromFloor(head(me), 0.3, 0.5, 36);
    case "s82": return lapCam(3.4, 0.2);
    case "s84": return { pos: V(1.0, 6.2, -10), target: head(me).lerp(head(mom), 0.55).add(V(0, -1.4, 0)), fov: 56, shake: 0 }; // Mom at the router, me at the desk
    case "s85": return { pos: L.clone().add(V(-2.0, 1.6, -5.4)), target: L.clone().add(V(0.8, 0.5, 0)), fov: 50, shake: 0 }; // the cracked key on my laptop, Mom frozen with the router behind
    case "s86": return lapCam(5 - 2 * e, -0.4);
    case "s87": { const h = head(friend), sc = world.friendRoom.screen.position; return { pos: h.clone().add(V(-1.2, 1.0, 2.8)), target: sc.clone().lerp(h, 0.2), fov: 46, shake: 0 }; }
    case "s91": { const h = head(friend), sc = world.friendRoom.screen.position; return { pos: h.clone().add(V(-2.2, 0.4, 4.4)), target: h.clone().lerp(sc, 0.25).add(V(0, -0.3, 0)), fov: 42, shake: 0 }; } // close on him, the sticker on the screen beside him
    case "s88": { const h = head(friend), sc = world.friendRoom.screen.position; return { pos: h.clone().add(V(-3.2, 0.6, 5.6)), target: h.clone().lerp(sc, 0.4).add(V(0, -0.4, 0)), fov: 46, shake: 0 }; }
    // ---- the hook: the street where everyone hacks, crane down from above to street level
    case "s01": { const T = LOCATIONS.town; return move([V(T.x - 26, 30, T.z + 34), V(T.x - 4, -4, T.z + 8)], [V(T.x - 10, 5.5, T.z + 21), V(T.x - 1, 2.6, T.z - 8)], p, 58); } // aims at the crowd on the way down: faces clear of the captions
    // ---- frozen at the desk, from the screen side
    case "s54": { const L = world.lap.position, t = head(me).lerp(L, 0.45); return { pos: L.clone().add(V(-3.2, 2.4, -6.2).multiplyScalar(1 - 0.15 * e)), target: t.add(V(0, 0.2, 0)), fov: 52, shake: 0 }; }
    case "s02": { const L = world.lap.position, t = head(me).lerp(L, 0.25); return { pos: L.clone().add(V(-2.2, 1.8, -4.2).multiplyScalar(1 - 0.1 * e)), target: t.add(V(0, 0.3, 0)), fov: 46, shake: 0 }; }
    case "s03": { const h = head(me); return move([h.clone().add(V(2.6, 0.3, -1.4)), h.clone().add(V(0, -0.5, 0))], [V(-1.5, 6.5, -9.5), V(1.6, 2.8, -1.2)], p, 50); }
    // ---- nursery
    case "s04": { const h = head(me); return move([h.clone().add(V(5.5, 2.2, 7)), h.clone().add(V(0, -0.4, 0))], [h.clone().add(V(3, 1.2, 4.2)), h.clone().add(V(0, -0.3, 0))], p, 48); }
    case "s05": { const h = head(me), t = world.tablet.position.clone(); const back = h.clone().sub(t).setY(0).normalize(); return { pos: h.clone().addScaledVector(back, 4.5).add(V(0.8, 2.2, 0)), target: t.clone().add(V(0, 1.1, 0)), fov: 50, shake: 0 }; }
    case "s06": return on(me, 0.35, 5.2, 0.4, 44);
    case "s07": { const b = world.nursery.baby, m = head(dad).lerp(head(mom), 0.5); return { pos: b.clone().add(V(2.5, 5.5, 5)), target: m.add(V(0, -1.6, 0)), fov: 50, shake: 0 }; }
    case "s08": return on(mom, -0.25, 6.5, 0.2, 40, p, 0.1);
    // ---- preschool
    case "s09": { const S = LOCATIONS.preschool; return move([V(S.x + 2, 7.8, S.z - 12.5), V(S.x, 0.5, S.z + 3)], [V(S.x + 1, 5.5, S.z - 10.5), V(S.x, 0.8, S.z + 3)], p, 54); } // from the board side: the toddlers face the camera, clear of the captions
    case "s10": { if (p < 0.45) { const b = world.pre.board.clone(); return { pos: b.clone().add(V(0, -1.0, 15)), target: b.clone().add(V(0, -0.6, 0)), fov: 46, shake: 0 }; } return on(me, 0.25, 3.6, 0.2, 40); }
    case "s11": return on(friend, 0.45, 6.5, 2.2, 42, p, 0.25);
    case "s12": { const h = head(friend), l = world.pre.laptops[0].position; return { pos: h.clone().add(V(0.9, 0.7, 2.0)), target: l.clone().lerp(h, 0.25), fov: 46, shake: 0 }; }
    case "s13": return two(friend, me, -1, 5.5, 0.8, 44, 0.65);
    case "s14": { const h = head(friend), l = world.pre.laptops[0].position; return { pos: h.clone().add(V(-0.9, 1.9, 1.1)), target: l.clone(), fov: 44, shake: 0 }; }
    case "s15": return { ...on(me, 0.35, 3, 0.4, 44), shake: 0.03 };
    case "s16": { const S = LOCATIONS.preschool; return { pos: V(S.x + 9, 6, S.z + 13), target: head(me).lerp(head(mom), 0.5).add(V(0, -1.5, 0)), fov: 50, shake: 0 }; }
    case "s17": return shaken(on(mom, 0.9, 9, 1.2, 48), 0.04);
    case "s18": return on(friend, 0.4, 3.5, 1.0, 42);
    // ---- certified at three
    case "s19": return fromFloor(head(me), 0.3, 0.2, 40); // me holding the certificate up, toward the window side
    case "s20": return fromFloor(mid2(me, mom), -1.5, 1.6, 50);
    case "s21": { const h = head(me); return { pos: h.clone().add(V(0.4, 1.4, -5.5)), target: h.clone().add(V(0.6, -0.9, 0)), fov: 40, shake: 0 }; }
    case "s22": return fromFloor(mid2(me, dad), 0.5, 1.4, 46);
    // ---- school trips
    case "s23": { const x = hallX(world, p); return { pos: V(x, 5.5, world.hall.banners[0].z + 27), target: V(x, 5.2, world.hall.banners[0].z), fov: 50, shake: 0 }; }
    case "s24": case "s27": { const c = world.props.suitcase.position; if (id === "s27" && p > 0.6) return on(me, 0, 3.2, 0.3, 40); return { pos: c.clone().add(V(0.1, 9.5, 2.2)), target: c.clone().add(V(0, 0.6, 0)), fov: 46, shake: 0 }; }
    case "s25": return fromFloor(head(me), 0.4, 0.4, 36, -9);
    case "s26": return fromFloor(mid2(me, mom), 1.2, 1.2, 44);
    // ---- bug bounty at five
    case "s28": { const h = head(me); return { pos: h.clone().add(V(-2.2, 1.0, -1.2)), target: scr.clone(), fov: 44, shake: 0 }; }
    case "s29": { const k = Math.min(1, p * 1.6); return { pos: scr.clone().add(V(-6.5 + 3.5 * easeInOut(k), 0.4, 0)), target: scr.clone(), fov: 44, shake: 0 }; }
    case "s30": return on(me, 0.1, 4.5, -0.3, 44);
    case "s31": return two(me, mom, 1, 7, 1, 46, 0.4);
    case "s32": case "s33": return on(me, 0.1, id === "s32" ? 4.5 - 1.6 * e : 2.9, 0.2, 40);
    // ---- after NASA
    case "s34": { const r = world.props.report.position; return { pos: r.clone().add(V(-1.2, 1.6, -1.6)), target: r.clone(), fov: 40, shake: 0 }; }
    case "s35": return on(me, -0.1, 3.4, 0.2, 40);
    case "s36": return fromFloor(head(mom), 1.5, -0.4, 36);
    case "s37": return { pos: V(9, 7, -10), target: V(1.5, 3, -3), fov: 54, shake: 0 };
    case "s38": return on(me, 0.2, 3.8, 0.4, 40);
    case "s39": return overShoulder(head(mom), head(me), p, { side: -1, back: 2.4, out: 1.0, up: 0.3, fov: 38 }); // over my shoulder at Mom
    case "s69": return { ...on(mom, 0, 3.6, -1.1, 42), target: head(mom).add(V(0, -0.5, 0)) }; // from below her eyes: she looks down at the tablet, and from above we only saw the top of her head
    case "s40": { const b = world.props.ball.position; return { pos: b.clone().add(V(-2.6, 1.2, 2.4)), target: head(me).add(V(0, -1.2, 0)), fov: 46, shake: 0 }; }
    case "s41": { const h = head(me); return move([h.clone().add(V(-1, 1.2, -8)), h.clone().add(V(0.5, -0.8, 0))], [h.clone().add(V(4, 1.6, -7.5)), h.clone().lerp(scr, 0.4).add(V(0, -0.6, 0))], p, 48); }
    case "s42": return { pos: V(-1.5, 6.2, -2.5), target: V(6.5, 3.6, 3.6), fov: 54, shake: 0 };
    // ---- the friend's call
    case "s43": return on(friend, 0.2, 4.2, 0.3, 40);
    case "s45": { const h = head(friend); return { pos: h.clone().add(V(4.5, 1.0, 9)), target: h.clone().add(V(-2.2, -0.8, -2)), fov: 50, shake: 0 }; } // wide enough for the standee and the wallpaper
    case "s44": case "s46": return fromFloor(head(me), 0.3, 0.5, 34);
    // ---- the final minute
    case "s47": return fromFloor(mid2(me, mom), 0.2, 1.4, 46);
    case "s48": return shaken(fromFloor(head(me), 0.2, 0.4, 34), 0.04);
    case "s49": return fromFloor(head(mom), 0.8, 0.5, 34);
    case "s50": { const h = head(me), k = world.props.pkg.position; return { pos: h.clone().add(V(1.4, 0.6, 2.4)), target: k.clone().add(V(0, 2, 0)), fov: 46, shake: 0 }; }
    case "s51": return fromFloor(head(mom), 2.5, 0.8, 52);
    case "s52": return { ...lapCam(4.8 - 1.4 * e, -0.8), shake: 0.03 + 0.04 * e }; // the three attacks on my laptop, pushing in
    case "s53": return shaken(fromFloor(head(me), 0.6, 2.2, 38), 0.09);
    case "s55": return fromFloor(head(dad), 0.6, 0.4, 34);
    case "s56": return on(me, 0.05, 2.3, 0.15, 36);
    case "s57": { const h = head(me); return { pos: h.clone().add(V(0.8, 0.6, -2.2)), target: R.keys.clone().lerp(scr, 0.5), fov: 44, shake: 0 }; }
    case "s58": return fromFloor(mid2(me, dad), 0.4, 1.2, 44);
    // ---- the reveal
    case "s59": return fromFloor(mid2(me, dad), 1.0, 1.0, 48, -10);
    case "s60": { const k = world.props.pkg.position.clone().add(V(0, 2, 0)); return { pos: V(8.5, 6, -10), target: head(me).lerp(k, 0.4).add(V(0, -0.6, 0)), fov: 52, shake: 0 }; } // me pointing at the box
    case "s61": return on(me, 0.15, 4.5 - 1.2 * e, 0.3, 42);
    case "s62": { const h = head(me); return { pos: h.clone().add(V(0.4, 0.6, -13)), target: h.clone().add(V(0, -0.4, 0)), fov: 28, shake: 0 }; }
    case "s63": { const k = R.pkg; return { pos: k.clone().add(V(0.6, 10.5, 2.6)), target: k.clone().add(V(0, 2, 0)), fov: 46, shake: 0 }; }
    case "s64": return fromFloor(mid2(me, dad), 0.8, 1.0, 44, -10);
    case "s65": { const r = V(4.6, 0.6, -7.2); if (p < 0.6) return { pos: V(6.6, 4.6, -10), target: r, fov: 40, shake: 0 }; return shaken(fromFloor(head(me), 0.3, 0.4, 34), p < 0.65 ? 0.12 : 0); }
    case "s66": return fromFloor(head(me).lerp(head(mom), 0.2), 0.5, -0.2, 40);
    case "s67": return on(mom, -0.15, 4.2, 0.2, 40);
    case "s68": return fromFloor(head(me), -0.8, 1.4, 54);
    case "s70": { const h = head(me); return move([h.clone().add(V(-3.2, 0.6, -2.6)), h.clone().add(V(0, -0.7, 0))], [V(-4, 8, -9), h.clone().add(V(0, -1.2, 0))], p, 48); }
  }
  return on(me, 0, 6, 0.6, 46);
}

/** The school-trip camera: holds on each banner for a beat (CODEGATE, SECCON, DEF CON CTF), quick moves between. */
export function hallX(world: World, p: number) {
  const b = world.hall.banners, k = Math.min(2, Math.floor(p * 3)), f = p * 3 - k, t = k + (f > 0.75 && k < 2 ? easeInOut((f - 0.75) / 0.25) : 0);
  const i = Math.floor(t), fr = t - i; return i >= 2 ? b[2].x : b[i].x + (b[i + 1].x - b[i].x) * fr;
}

// ---------------------------------------------------------------- My Crypto Teammate: close, moving, over the shoulder
const lookAt = (c: Cam, t: THREE.Vector3): Cam => ({ ...c, target: t });
/** where a shot cuts to my reaction (my face, punched in): from then on the shot is about me */
export const REACT: Record<string, number> = { s05: 0.62, s06: 0.78, s07: 0.7, s09: 0.72, s09b: 0.8 };
// my face, front on and a little below eye level (so my fringe doesn't hide my eyes), punched in over 0.1 of the shot
const react = (me: Person, a: number, u: number): Cam => ({ ...lookAt(on(me, a, 4.4, 0.05, 36 - 6 * Math.min(1, u * 10), 0, 0), head(me).add(V(0, -0.1, 0))), shake: 0.03 });
// ---------------------------------------------------------------- automatic shots
// The story says what each shot is (docs/story.md "camera: close on her"); blockrig/video planShot finds the camera:
// faces in the upper third, clear of the captions, turned to the camera, not hidden by a laptop lid or a chair, never
// under the floor, following whoever walks. A shot of a thing (a screen, a chat) has no intent and stays hand-made, and
// a reaction cut (REACT) keeps cutting to my face after the line.
const AUTO_CAMERA = true;
const NAMES = { me: "hero", her: "xor", him: "dad", partner: "xor", neighbor: "friend", teacher: "xor", dad: "dad", mom: "mom" };
const plans = new Map<string, ReturnType<typeof planShot>>();
function sceneNow(cast: Cast, world: World) {
  const subjects: Record<string, any> = {}, rigs: THREE.Object3D[] = [];
  for (const q of cast.all) if (q.rig.object.visible) { q.rig.object.updateMatrixWorld(true); subjects[q.name] = { ...rigSubject(q.rig, q.name), root: q.rig.object }; rigs.push(q.rig.object); }
  const feet = Object.values(subjects).map((q: any) => q.root.position.y);
  return { subjects, floor: feet.length ? Math.min(...feet) : 0, occluders: [world.root, ...rigs] };
}
const AUTO_SHOT = /^(s(0[0-9]|1[01])b?|o\d+|b\d+)$/;
// OPSEC Level shots of a thing (a phone, the projector, a monitor, the dog) or the opening crane: hand-made
const FARM_MANUAL = new Set(["b13", "b14", "b15", "b16", "b17", "b18", "b01", "b03", "b04", "b06", "b07", "b08", "b09", "b10", "b11", "b12"]);
const OPSEC_MANUAL = new Set(["o01", "o03", "o04", "o05", "o07", "o09", "o11", "o12", "o15"]);
let solving = false; // while plans are solved they read their snapshots; afterwards they follow the live subjects
// while solving, a plan reads the shot at any moment it asks for (its keys, and the whole-shot check between them):
// performed then and kept; afterwards it follows the live subjects
const shotScene = (shot: Shot, cut: number, dur: number, cast: Cast, world: World) => {
  const seen = new Map<number, any>();
  return (k: number) => {
    if (!solving) return sceneNow(cast, world);
    let sc = seen.get(k);
    if (!sc) { perform(shot, k * cut * dur, k * cut, cast, world); sc = sceneNow(cast, world); seen.set(k, sc); }
    return sc;
  };
};
/** Every shot's snapshots (where everyone is at its start, middle and end) and intent, ready for planShots. */
function shotEntry(shot: Shot, cast: Cast, world: World) {
  if (OPSEC_MANUAL.has(shot.id) || FARM_MANUAL.has(shot.id)) return null;
  const intent = cameraIntent((shot as any).camera ?? "", NAMES);
  if (!intent) return null;
  const cut = REACT[shot.id] ?? 1, dur = (shot as any).dur ?? 2, keys = [0, 0.5, 1];
  const sceneAt = shotScene(shot, cut, dur, cast, world), snap = keys.map((k) => sceneAt(k));
  const wanted = [intent.subject, intent.other, ...(intent.subjects ?? [])].filter(Boolean) as string[];
  if (!wanted.every((n) => snap.every((sc) => sc.subjects[n]))) return null; // someone the note names isn't in the shot
  return { id: shot.id, intent, sceneAt, keys: [0.5] };
}
/**
 * Plan every automatic shot once, up front, when the world and cast are built (Video.tsx): a render draws frames in
 * several tabs, and a shot solved lazily by whichever tab reached it first saw moving things wherever that tab had left
 * them; the end walk flickered between the cameras different tabs picked. Planned here, every tab gets the same.
 */
export function prepareCameras(shots: Shot[], cast: Cast, world: World) {
  if (!AUTO_CAMERA) return;
  solving = true;
  try { for (const [id, plan] of planShots(shots.filter((s) => AUTO_SHOT.test(s.id)).map((s) => shotEntry(s, cast, world)).filter(Boolean) as any)) plans.set(id, plan); }
  finally { solving = false; }
}
function autoCamera(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam | null {
  if (!AUTO_CAMERA) return null;
  const plan = plans.get(shot.id);
  if (!plan) return null; // not an automatic shot (a screen, a thing): hand-made
  const c = plan(Math.min(1, p / (REACT[shot.id] ?? 1))); // the plan covers the shot up to its reaction cut
  return { pos: c.pos, target: c.target, fov: c.fov, shake: 0 };
}

function cryptoCamera(id: string, p: number, cast: Cast, world: World, scr: THREE.Vector3): Cam {
  const { hero: me, xor, dad } = cast, e = easeInOut(p), S = hallSeats(world), H = LOCATIONS.hall;
  switch (id) {
    case "s01": { const h = head(me); return { pos: h.clone().add(V(-2.2 + 0.6 * e, 1.0, -1.2)), target: scr.clone(), fov: 44 - 4 * e, shake: 0 }; } // over my shoulder onto the call
    case "s02": return { pos: scr.clone().add(V(-5.0 + 0.9 * e, 0.2, 0.35)), target: scr.clone().add(V(0, -0.75, 0.35)), fov: 44, shake: 0 }; // the chat on the monitor, filling the frame
    case "s03": return { ...on(dad, 0, 4.6 - 0.6 * e, -1.6, 48), target: head(dad).add(V(0, -1.0, 0)) }; // a low angle up at him
    case "s04": { // the hall from the side, then tracking beside me as I walk to our table
      if (p < 0.15) return lookAt(move([V(H.x + 10, 12, H.z + 18), V(H.x, 6, H.z - 10)], [V(H.x + 8, 8, H.z + 15), V(H.x, 5, H.z - 8)], p / 0.15, 52), head(me).add(V(0, -1.5, 0)));
      const c = me.rig.object.position.clone(); return lookAt(tracking(c, S.me.clone().sub(V(H.x + 12, 0, H.z + 6)), { side: -1, dist: 9, height: 3.4, lead: 6, fov: 46 }), head(me).add(V(0, -0.9, 0))); // ahead of me: my face, not my back
    }
    case "s05": if (p > REACT.s05) return react(me, 0.6, p - REACT.s05); return { pos: S.me.clone().lerp(S.her, 0.5).add(V(-0.6, 6.4, 9.5 - 1.5 * e)), target: S.me.clone().lerp(S.her, 0.4).add(V(0, 3.8, 0)), fov: 42, shake: 0 }; // me and the empty chair
    case "s05b": return p > 0.62 ? react(me, 0, p - 0.62) : lookAt(on(me, 0.5, 3.4, 0.6, 40, p, 0.1), head(me)); // close on me and the phone, then my face as I turn
    // a reaction cut (the reference shorts): after her line, half a second on my face, punched in
    case "s07": case "s09": case "s09b": case "s06": if (p > REACT[id]) return react(me, 0.45, p - REACT[id]);
      if (id === "s06") return { pos: S.me.clone().add(V(-2.6, 4.4, 5.0 - 0.8 * e)), target: S.her.clone().add(V(0.6, 2.6, 0)), fov: 46, shake: 0 };
      if (id === "s09") return lookAt(overShoulder(head(xor), head(me), p, { side: 1, back: 0.6, out: 3.4, up: 1.1, fov: 40, push: 0 }), head(xor).add(V(0, -0.55, 0)));
      return lookAt(on(xor, -0.35, 4.2, -0.15, 34, p, 0.1), head(xor).add(V(0, -0.65, 0))); // close on her, her face above the captions
    case "s08": return { ...lookAt(on(me, 0.45, 3.2, 0.8, 42, p, 0.1), head(me).add(V(0, -0.6, 0))), shake: 0.04 }; // close on me, up out of the chair
    case "s10": { const m = S.me.clone().lerp(S.her, 0.5).add(V(0, 3.2, 0.6)); return { pos: m.clone().add(V(-0.5, 2.6, 11 - 2 * e)), target: m.clone().add(V(-0.5, 0.4, 0)), fov: 48, shake: 0 }; } // a gentle push in on us cheering, both of us in
    case "s11": { const c = me.rig.object.position.clone().lerp(xor.rig.object.position, 0.5); return lookAt(tracking(c, V(1, 0, 0), { side: 1, dist: 13, height: 3.4, lead: 1.2, fov: 42 }), c.clone().add(V(0.8, 2.6, 0))); }
  }
  return { pos: V(0, 10, 10), target: V(0, 0, 0), fov: 50, shake: 0 };
}

// ---------------------------------------------------------------- OPSEC Level: the shots of things
function opsecCamera(id: string, p: number, cast: Cast, world: World, scr: THREE.Vector3): Cam {
  const { hero: me, mom, dad, friend: neighbor } = cast, e = easeInOut(p), T = LOCATIONS.town, S = LOCATIONS.preschool, O = opsecSpots();
  // a phone held up: its screen fills the lower middle, the face that posted it above
  const phone = (q: Person): Cam => {
    const sc = world.phoneScreen.position, ry = q.rig.object.rotation.y, out = V(Math.sin(ry), 0, Math.cos(ry)), side = V(Math.cos(ry), 0, -Math.sin(ry));
    const t = sc.clone().lerp(head(q), 0.28);
    return { pos: t.clone().addScaledVector(out, 4.4 - 0.7 * e).addScaledVector(side, -0.4).add(V(0, 0.25, 0)), target: t.add(V(0, -0.45, 0)), fov: 40, shake: 0 };
  };
  switch (id) {
    // crane down over the street onto the crowd, their levels over their heads
    case "o01": return move([V(T.x - 26, 30, T.z + 34), V(T.x - 4, -4, T.z + 8)], [V(T.x - 10, 6.5, T.z + 22), V(T.x - 1, 3.2, T.z - 8)], p, 58);
    case "o03": return phone(neighbor);
    case "o07": return phone(dad);
    // the classroom from the back corner: the class at their desks, the teacher at the board
    case "o04": return { pos: V(S.x + 2.5, 6.8 - 0.6 * e, S.z + 1.5 - 1.5 * e), target: V(S.x - 4.2, 3.6, S.z - 10.2), fov: 46, shake: 0 };
    // Mom comes in holding her phone up; me in my chair (from the window side of the room)
    case "o11": return fromFloor(mid2(me, mom), 0.4, 1.6, 54);
    // over the class onto the projector board, pushing in on the sticky note
    case "o05": { const b = world.pre.board.clone(); return { pos: V(S.x + 2.5, 5.6, S.z + 5.5).lerp(b.clone().add(V(1.5, 0.4, 9)), 0.45 * e), target: b.clone().add(V(1.6 * e, -0.6, 0)), fov: 50, shake: 0 }; }
    // over my shoulder onto my monitor (the OPSEC checklist)
    case "o09": { const h = head(me); return { pos: h.clone().add(V(-2.2 + 0.6 * e, 1.0, -1.2)), target: scr.clone(), fov: 44 - 4 * e, shake: 0 }; }
    // Mom's post on my monitor, filling the frame
    case "o12": return phone(mom); // Mom's post on her phone, like the keys and the boarding pass
    // Mr. Whiskers from low down, pushing in: the level over him, me slumped in the chair behind
    case "o15": { const d = O.dog.clone().add(V(0, 1.2, 0)); return { pos: d.clone().add(V(6.4 - 1.2 * e, 2.4, -3.4 + 0.6 * e)), target: d.clone().add(V(-0.3, -0.5, 0.4)), fov: 50, shake: 0 }; }
  }
  return on(me, 0, 6, 0.6, 46);
}

// ---------------------------------------------------------------- The Bug Farm: the shots of places and things
function farmCamera(id: string, p: number, cast: Cast, world: World): Cam {
  const { hero: kid, xor: triager, dad: farmer } = cast, e = easeInOut(p), FM = LOCATIONS.farm, S = LOCATIONS.preschool, O = farmSpots();
  const board = world.pre.board.clone();
  switch (id) {
    // crane down over the fields onto the farmer digging, the Bounty Office barn behind
    case "b01": return move([V(FM.x + 26, 34, FM.z + 40), V(FM.x - 2, 0, FM.z - 14)], [V(FM.x + 6, 7.5, FM.z + 15), V(FM.x - 5, 3.2, FM.z - 4)], p, 56);
    // the coin hunters walk in from the east, parachute coins falling behind them
    case "b13": { const c = crowdSpot(0, p).add(V(3, 0, 0)); return { pos: c.clone().add(V(-14, 4.4, 6)), target: c.clone().add(V(0, 4.2, 0)), fov: 52, shake: 0 }; }
    // up at the falling coins, then over their shoulders onto the bugs in the crops
    case "b14": { const c = crowdSpot(0, 1).add(V(3, 0, 0));
      if (p < 0.5) return { pos: c.clone().add(V(-12, 2.4 + e, 5.5)), target: c.clone().add(V(0, 5.4, 0)), fov: 60, shake: 0 };
      return { pos: c.clone().add(V(10, 8.5, 3)), target: V(FM.x + 4, 2.2, FM.z - 4), fov: 50, shake: 0 }; }
    // a phone held up: its screen fills the lower middle, the face that posted it above
    case "b15": case "b16": { const q = id === "b15" ? cast.mom : farmer, sc = world.phoneScreen.position, ry = q.rig.object.rotation.y, out = V(Math.sin(ry), 0, Math.cos(ry)), side = V(Math.cos(ry), 0, -Math.sin(ry));
      const t = sc.clone().lerp(head(q), 0.28); return { pos: t.clone().addScaledVector(out, 4.8 - 0.6 * e).addScaledVector(side, -0.4).add(V(0, 0.25, 0)), target: t.add(V(0, -0.45, 0)), fov: 40, shake: 0 }; }
    // the old farmer and the coin boss, side by side, from the road
    case "b17": case "b18": { const m = farmer.rig.object.position.clone().lerp(cast.mom.rig.object.position, 0.5).setY(0); return { pos: m.clone().add(V(-0.4, 4.4, (id === "b17" ? 13.5 : 11.5) - 1.5 * e)), target: m.clone().add(V(0, 3.0, 0)), fov: 46, shake: 0 }; }
    // the tractor line under the FREE AI TRACTORS sign
    case "b03": return { pos: V(FM.x + 5 - 2 * e, 6.5, FM.z + 50 - 3 * e), target: V(FM.x + 5, 5.6, FM.z + 20), fov: 56, shake: 0 };
    // low, as the tractors loop past through the crops
    case "b04": return { pos: V(FM.x + 3, 2.6, FM.z + 21), target: V(FM.x - 2, 3.2, FM.z - 6), fov: 50, shake: 0.03 };
    // the argument: the farmer on the left, the tractors on the right
    case "b07": return p < 0.48 ? { ...on(farmer, -0.35, 3.4, 0.3, 42), shake: 0.04 } : on(cast.tm2, 0.3, 3.8, -0.2, 46);
    // the manual's page one, over the kid's shoulder
    case "b09": { const m = world.farm.manual.position.clone(), ry = kid.rig.object.rotation.y, out = V(Math.sin(ry), 0, Math.cos(ry)), side = V(Math.cos(ry), 0, -Math.sin(ry)); return { pos: m.clone().addScaledVector(out, 4.4 - 0.5 * e).add(V(0, 1.6, 0)), target: m.clone().add(V(0, -0.1, 0)), fov: 40, shake: 0 }; } // page one, held up to us (above the exhaust pipe)
    // the kid reading, from the side: the green cover, his face above it
    case "b08": { const h = head(kid), ry = kid.rig.object.rotation.y, out = V(Math.sin(ry), 0, Math.cos(ry)), side = V(Math.cos(ry), 0, -Math.sin(ry)); return { pos: h.clone().addScaledVector(out, 5).addScaledVector(side, 3.8).add(V(0, 0.4, 0)), target: h.clone().add(V(0, -1.1, 0)), fov: 42, shake: 0 }; }
    // one real bug, paid: the kid cheering, then close on his phone (the bounty awarded)
    case "b10": { if (p < 0.42) return { ...on(kid, 0.25, 3.6, -0.9, 48), shake: 0.03 }; const m = world.farm.cheque.position.clone(), ry = kid.rig.object.rotation.y, out = V(Math.sin(ry), 0, Math.cos(ry)); return { pos: m.clone().addScaledVector(out, 2.3 - 0.3 * e).add(V(0, 0.15, 0)), target: m.clone().add(V(0, -0.2, 0)), fov: 40, shake: 0 }; }
    // the office board: the slop report, then the AI triage
    case "b06": case "b11": return { pos: board.clone().add(V(0, 0.6, 15.5 - 1.5 * e)), target: board.clone().add(V(0, -0.1, 0)), fov: 32, shake: 0 }; // above the desks: the board's centre column fills the frame
    // the triager asleep in her paper mountain, the AI still rejecting on the board behind
    case "b12": { const h = head(triager); return { pos: h.clone().add(V(-1.5, 3.0, 10 - 1.5 * e)), target: h.clone().lerp(board, 0.32).add(V(0, -1.5, 0)), fov: 54, shake: 0 }; } // her asleep, the AI still rejecting on the board
  }
  return on(kid, 0, 6, 0.6, 46);
}
