import { liveFace } from "blockrig/video";
import { walkPath, walkAlong, keepApart } from "blockrig/video";
// What every character does in every shot (docs/story.md "action" notes): where they stand, which clips play, their
// face, which story props show and what the screens say. A pure function of (shot, local time): called every frame.
import * as THREE from "three";
import { poseAt, groundRig, FEET, ON_SEAT, SEAT, type Layer } from "blockrig/video";
import { facsLive, gestures, clips as BR } from "blockrig";
import { robloxLayer as swapRoblox } from "blockrig/roblox";
import timings from "../../assets/audio/timings.json";
import type { Shot } from "../kit";
import { easeInOut, holdDevice } from "blockrig/video";
import { appSpec } from "../world/apps";
import * as C from "../cast/clips";
import type { Cast, Person } from "../cast/characters";
import { LOCATIONS, type World } from "../world/World";
import { hallX } from "./camera";

const PI = Math.PI, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export function place(p: Person, x: number, z: number, rotY: number, y = 0) { p.rig.object.visible = true; p.rig.object.position.set(x, y, z); p.rig.object.rotation.set(0, rotY, 0); }
/** Pose a person from clip layers at local time t, set the face, and stand them on the ground (or seat them). */
export function act(p: Person, layers: Layer[], t: number, face: string | undefined, ground = 0, contacts = FEET) {
  // body language: whoever speaks the shot's line acts it with a gesture for its emotion, unless their hands are busy
  // (a prop, typing: any Action clip already playing)
  const speaking = speech.who === p.name || (speech.who === "me" && p.name === "hero");
  const g = speaking ? GESTURE[speech.emotion ?? ""] : undefined;
  const free = g && layers.every((L: any) => FREE_HANDS.has(L.clip?.name));
  // a prop put in their hand afterwards (inHand) takes the gesture back: posed again from these layers
  gestured.set(p, free ? { layers, t, ground, contacts } : null);
  // a cute character talking lifts her face to the camera (the reference shorts' close-ups: big eyes, the mouth
  // moving, never hidden under the fringe while she is looking down)
  const up: Layer[] = speaking && p.dynamic ? [{ clip: gestures.lookUp, fade: 0.25 }] : [];
  poseAt(p.rig, [...(free ? [...layers, { clip: g, fade: 0.25 }] : layers), ...up].map(robloxLayer), t);
  if (p.faceSets) { // Roblox face accessories: show the set for this emotion
    const show = new Set(p.faceSets[face ?? "neutral"] ?? p.faceSets.neutral ?? []);
    for (const set of Object.values(p.faceSets)) for (const o of set) o.visible = show.has(o);
  } else if (p.dynamic) {
    // the cute characters' anime dynamic heads are alive (blockrig liveFace, docs/reference-shorts.md): updated once
    // everyone is placed (livenFaces), so her eyes can find the others
    const talking = speech.who === p.name || (speech.who === "me" && p.name === "hero") ? speech.words : [];
    pending.push({ p, t, face, talking });
  }
  else if (p.face?.images?.[face ?? ""]) { p.face.set(face!); p.rig.updateFace(); } // a classic face decal, when one is loaded
  if (contacts.length) groundRig(p.rig, ground, contacts);
}
// who speaks in the shot being performed, and their words (seconds into the shot): set by perform(), read by act()
// when the shot being performed starts in the video (s): blinks and glances run on the video's clock, not the shot's
let shotStart = 0;
// Roblox animations stand in for our own clips wherever Roblox has one (blockrig/roblox ROBLOX_ANIMATIONS: idle, walk,
// sit, the /e emotes, catalog emotes for the emotions, masked so an emote on a seated character keeps its legs);
// downloaded by npm run roblox, our clips are the fallback
let anims: Record<string, any> = {};
const robloxLayer = (L: Layer): Layer => swapRoblox(L as any, anims) as Layer;
// the living faces (one per cute character) and this frame's face updates, run after everyone is placed
const lives = new WeakMap<Person, ReturnType<typeof liveFace>>();
const pending: { p: Person; t: number; face: string | undefined; talking: { word: string; start: number; end: number }[] }[] = [];
const seedOf = (name: string) => [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 997;
/** Faces after placement: expression, blinks, eyes on the speaker or whoever is in front of her, a lip-synced mouth. */
function livenFaces(cast: Cast) {
  const people = cast.all.filter((q) => q.rig.object.visible);
  const headAt = (q: Person) => { const v = new THREE.Vector3(); q.rig.jointPosition("Neck", v); return v.add(new THREE.Vector3(0, 0.9 * q.rig.object.scale.y, 0)); };
  const talker = people.find((q) => q.name === speech.who || (speech.who === "me" && q.name === "hero"));
  for (const { p, t, face, talking } of pending) {
    if (!lives.has(p)) lives.set(p, liveFace(p.rig, { mouths: p.mouths ?? {}, iris: IRIS[p.name], seed: seedOf(p.name) }));
    lives.get(p)!.update({ t, clock: shotStart + t, expression: face ?? "neutral", words: talking,
      sees: people.filter((q) => q !== p).map(headAt), speaker: talker && talker !== p ? headAt(talker) : null });
  }
  pending.length = 0;
}
let speech: { who: string | null; emotion?: string; words: { word: string; start: number; end: number }[] } = { who: null, words: [] };
// vivid irises for the cute heads (the references' glowing eyes); the rest keep their painted colour
const IRIS: Record<string, string> = { xor: "#ff2d55" };
const gestured = new WeakMap<Person, { layers: Layer[]; t: number; ground: number; contacts: any } | null>();
// clips that leave the hands free (anything else holds a prop, types or already acts: no gesture over it)
const FREE_HANDS = new Set(["idle", "crowdIdle", "walk", "sit", "breathe"]);
// the gesture for a line's emotion (the reference shorts' body language: blockrig docs/reference-shorts.md)
const GESTURE: Record<string, any> = { shocked: gestures.armsOut, panic: gestures.handsToFace, scared: gestures.handsToFace, angry: gestures.crossArms,
  serious: gestures.crossArms, smug: gestures.chinThink, sad: gestures.slump, embarrassed: gestures.shy, whisper: gestures.shy, excited: gestures.leanIn, happy: gestures.leanIn, neutral: gestures.leanIn };
/** Face a point on the ground: the rotation to give rig.object.rotation.y (rigs face +Z). */
export const facing = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
const faceOf = (shot: Shot, who: string, fallback = "neutral") => shot.faces?.[who] ?? fallback;

/** How big I am at each age (the rig is a child body; the scale grows across the story). */
/** The story was rewritten (v3, 37 shots); its shots reuse the staging of the matching earlier shots, by their old
 *  ids. The new beats are s80-s90: Mitnick (s80), the help desk call (s81-s83), Mom's Wi-Fi (s84-s85), Log4Shell (s86),
 *  the UFO hunt (s87-s88), the newspaper (s89-s90). */
const LEGACY: Record<string, string> = {}; // My Crypto Teammate stages its own shots (performCrypto below)
export const legacy = (id: string) => LEGACY[id] ?? id;

export function ageScale(id: string) {
  const n = +id.slice(1);
  if (n >= 80) return n <= 83 ? 0.68 : n <= 85 ? 0.75 : n === 86 ? 0.82 : n <= 88 ? 0.84 : 0.92;
  return n <= 3 ? 0.95 : n <= 8 ? 0.5 : n <= 18 ? 0.62 : n <= 22 ? 0.68 : n <= 27 ? 0.72 : n <= 33 ? 0.78 : n <= 58 ? 0.92 : 0.95;
}
/** Which of my rigs plays this shot: the baby (onesie), the dinosaur pyjamas at five, or me. */
export const meFor = (id: string, cast: Cast) => { const n = +id.slice(1); return n >= 4 && n <= 8 ? cast.baby : (n >= 28 && n <= 33) || n === 84 || n === 85 ? cast.pj : cast.hero; };

const tmp = new THREE.Vector3();
/** Put a prop in a hand (follows the hand joint every frame; frame-pure). */
function inHand(obj: THREE.Object3D, q: Person, hand = "RightHand", off = V(0, -0.3, 0), ry = 0) {
  const gs = gestured.get(q); // hands busy: no gesture (it swung Mom's report card into the camera)
  if (gs) { gestured.set(q, null); poseAt(q.rig, gs.layers.map(robloxLayer), gs.t); if (gs.contacts.length) groundRig(q.rig, gs.ground, gs.contacts); }
  obj.visible = true; q.rig.object.updateMatrixWorld(true); q.rig.jointPosition(hand, tmp);
  obj.position.copy(tmp).add(off.clone().applyAxisAngle(V(0, 1, 0), q.rig.object.rotation.y)); obj.rotation.set(0, q.rig.object.rotation.y + ry, 0);
}
const between = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
// a walk that goes around the furniture (blockrig/video walkPath: the hall's table and chairs, never through them),
// planned once per shot and walker: where the walker is at t (0..1) and which way they face
const walks = new Map<string, THREE.Vector3[]>();
function walkTo(key: string, from: THREE.Vector3, to: THREE.Vector3, t: number, world: World) {
  let path = walks.get(key);
  if (!path) { path = walkPath(from, to, { obstacles: [world.root], radius: 1.0 }); walks.set(key, path); }
  const w = walkAlong(path, Math.min(1, Math.max(0, t)));
  return { at: w.pos, rot: w.heading };
}

/** In the hook (and its return at 00:03) I am turned a little from the screen toward the window-side camera. */
export const HOOK_TURN = 0.9;
export type Perform = { me: Person; confetti: { at: THREE.Vector3; t: number } | null };

export function perform(shot: Shot, local: number, p: number, cast: Cast, world: World): Perform {
  pending.length = 0;
  const out = performShot(shot, local, p, cast, world);
  // nobody stands inside anybody (blockrig/video keepApart: walking side by side, standing in a group); seated people
  // keep their chairs
  keepApart(cast.all.filter((q) => q.rig.object.visible).map((q) => q.rig));
  livenFaces(cast);
  return out;
}
function performShot(shot: Shot, local: number, p: number, cast: Cast, world: World): Perform {
  const { mom, dad, friend, tm1, tm2, kids } = cast, id = legacy(shot.id), n = +id.slice(1), s = shot as any;
  shotStart = (shot as any).start ?? 0; anims = cast.anims ?? {};
  speech = { who: (shot as any).speaker ?? null, emotion: (shot as any).emotion, words: (timings as any).clips?.[shot.id]?.words ?? [] };
  for (const q of cast.all) { q.rig.object.visible = false; q.rig.object.scale.setScalar(1); }
  for (const h of cast.headsets) h.visible = false;
  cast.hat.visible = false;
  const me = meFor(id, cast); me.rig.object.scale.setScalar(ageScale(id));
  for (const q of [friend, tm1, tm2]) q.rig.object.scale.setScalar(Math.min(0.95, ageScale(id) + 0.02));
  for (const q of kids) q.rig.object.scale.setScalar(0.85);
  const P = world.props, out: Perform = { me, confetti: null };
  for (const k of ["ball", "juice", "yogurt", "workbook", "suitcase", "trophyBig", "plushInCase", "sunscreen", "receipt", "report", "phone", "sandwich", "cert", "plush", "pkgOpen"] as const) (P as any)[k].visible = false;
  const nine = (n <= 3 || n >= 34) && !(n >= 80 && n <= 86) || n >= 89; // the room as it is at nine: books, badges, the TRY HARDER note, the package
  P.pkg.visible = nine && !(n >= 63); P.pkgOpen.visible = n >= 63;
  P.juicePile.visible = n <= 3 || (n >= 42 && n <= 58); for (const b of P.books) b.visible = nine; P.sticky.visible = nine; P.badgeWall.visible = nine; P.calendar.visible = n >= 41;
  world.mon.set(s.screen ?? (n >= 34 ? "PRACTICE TABS" : ""), p); world.lap.set(s.screen ?? (n >= 34 ? "PRACTICE TABS" : ""), p);
  // the laptop on the desk edge is only in the hook and its return (it blocks the window-side cameras otherwise)
  world.lap.visible = world.lap.userData.base.visible = n <= 3 || (n >= 54 && n <= 57) || [52, 53, 80, 82, 85, 86].includes(n) || n >= 89; // my laptop: the hook and the shots that read its screen
  // the countdown above my head
  world.timer.visible = !!s.timer && !(id === "s57" && p > 0.45);
  const R = world.room, room = shot.location === "room";

  // kids playing in the yard outside my window (seen through it)
  if (room && id !== "s01") kids.forEach((k, i) => { const at = R.outside.clone().add(V(-6 + i * 9, 0, i * 3)); place(k, at.x, at.z, i ? -2.4 : 2.2); k.rig.object.scale.setScalar(0.85); act(k, [{ clip: i ? C.cheer : C.celebrate, at: -i * 0.3, speed: 0.8 }], (local + i) % 1.8, "laugh"); });

  /** Me in the gaming chair: facing the screen (+X) or turned `turn` radians toward the room. */
  const chair = (q: Person, layers: Layer[], face: string, turn = 0) => {
    place(q, R.chair.x, R.chair.z, PI / 2 + turn); act(q, [{ clip: C.sit }, ...layers], local, face, R.seat, ON_SEAT);
  };
  const stand = (q: Person, at: THREE.Vector3, rot: number, layers: Layer[], face: string) => { place(q, at.x, at.z, rot); act(q, layers.length ? layers : [{ clip: C.idle }], local, face); };
  const toMe = (q: THREE.Vector3) => facing(q, R.chair);
  const momSide = V(2.4, 0, 0.6), momBack = V(2.4, 0, 0.6), CAM = V(3.5, 0, -10), cheat = (q: THREE.Vector3, to: THREE.Vector3) => { const a = facing(q, to), b = facing(q, CAM); return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * 0.75; };

  for (const l of world.town.laptops) l.visible = false;
  P.router.visible = P.plate.visible = false;
  world.friendRoom.screen.set(id === "s87" ? "UFO SEARCH" : id === "s88" ? "UFO FOUND" : "KURENAIF", p);
  for (const t of world.levels) t.visible = false; world.phoneScreen.visible = false; world.dog.visible = false; world.dog.userData.shades.visible = false;
  { const F = world.farm; F.tractors.forEach((t: THREE.Object3D) => (t.visible = false)); for (const k of ["hoe", "manual", "cheque", "heldBug", "deskBug", "paper"] as const) (F as any)[k].visible = false;  F.coins.forEach((c: THREE.Object3D) => (c.visible = false)); }
  if (/^b\d/.test(shot.id)) { performFarm(shot, local, p, cast, world, out, stand); return out; }
  if (/^o\d/.test(shot.id)) { performOpsec(shot, local, p, cast, world, out, chair, stand); return out; }
  if (/^s(0[0-9]|1[01])b?$/.test(shot.id)) { performCrypto(shot, local, p, cast, world, out, chair, stand); return out; }
  switch (true) {
    // ------------------------------------------------ v3: the newspaper (s89-s90), the hook's frozen desk
    case n === 89 || n === 90: {
      chair(me, [{ clip: C.gasp, weight: 0.8 }], faceOf(shot, "hero", "scared"), HOOK_TURN);
      P.ball.visible = true; P.ball.position.set(R.chair.x - 1.6, 0, R.chair.z + 1.9);
      break;
    }
    // ------------------------------------------------ v3: age 3, Mitnick's rule and the help desk call
    case n === 80: { chair(me, [{ clip: C.type }], faceOf(shot, "hero")); break; }
    case n >= 81 && n <= 83: {
      chair(me, [{ clip: C.phoneEar, weight: n === 83 ? 0.4 : 1 }], faceOf(shot, "hero"), 0.9);
      P.phone.visible = true; inHand(P.phone, me, "RightHand", V(0, 0.1, 0.1));
      break;
    }
    // ------------------------------------------------ v3: age 5, Mom changes the Wi-Fi password; I crack it
    case n === 84 || n === 85: {
      chair(me, [{ clip: C.type }], faceOf(shot, "hero"), n === 85 ? 0.5 : 0);
      const momAt = V(6.2, 0, -3.4); // across the desk from the camera side, so the screen reads past her
      stand(mom, momAt, cheat(momAt, R.chair), n === 84 ? [{ clip: C.type, weight: 0.8 }] : [{ clip: C.holdUp, weight: 0.7 }], faceOf(shot, "mom"));
      P.router.visible = true; if (n === 84) { P.router.position.set(5.6, 0, -2.5); P.router.rotation.set(0, -0.6, 0); } else inHand(P.router, mom, "RightHand", V(-0.4, -0.15, 0.35));
      break;
    }
    // ------------------------------------------------ v3: age 7, Log4Shell and Heartbleed (both patched)
    case n === 86: { chair(me, [{ clip: C.type }], faceOf(shot, "hero", "angry"), 0.35); break; }
    // ------------------------------------------------ v3: my best friend hunts UFOs in NASA's photos
    case n === 87 || n === 88: {
      const at = world.friendRoom.desk;
      stand(friend, at, n === 87 ? PI : PI + 2.6, n === 88 ? [{ clip: C.cheer, speed: 0.8 }] : [{ clip: C.type }], faceOf(shot, "friend"));
      break;
    }
    case n === 91: { // "Kurenaif... you're beautiful even in space": hands to his cheeks, gazing at the sticker
      const at = world.friendRoom.desk;
      stand(friend, at, PI + 2.2, [{ clip: C.holdUp, weight: 0.8 }, { clip: C.tilt }], faceOf(shot, "friend", "smug"));
      break;
    }
    // ------------------------------------------------ the hook: a world where everyone hacks (grown-ups, kids, everyone)
    case id === "s01": {
      const folks = [dad, mom, kids[0], tm1, kids[1], friend, tm2, cast.pj, cast.hero], faces = ["determined", "smug", "grin", "determined", "laugh", "determined", "smug", "grin", "scared"];
      folks.forEach((q, i) => {
        const at = world.town.spots[i], rot = (i % 3 === 0 ? 0.6 : i % 3 === 1 ? -0.5 : 0.1) + (at.z < LOCATIONS.town.z ? Math.PI : 0);
        q.rig.object.scale.setScalar(q === dad || q === mom ? 1 : 0.8);
        stand(q, at, rot, [{ clip: C.idle, at: -i * 0.4 }, { clip: C.type, at: -i * 0.13 }], faces[i]);
        // the laptop rides in front of the chest, between the hands
        q.rig.jointPosition("LeftHand", tmp); const lh = tmp.clone(); q.rig.jointPosition("RightHand", tmp); const mid = lh.add(tmp).multiplyScalar(0.5);
        const l = world.town.laptops[i]; l.visible = true; l.position.copy(mid).add(V(0, -0.15, 0)); l.rotation.set(0, rot + PI, 0); l.scale.setScalar(q.rig.object.scale.y);
      });
      break;
    }
    // ------------------------------------------------ 1 the hook: frozen at the desk, three seconds left
    case n >= 2 && n <= 3: {
      chair(me, [{ clip: C.gasp, weight: 0.8 }], faceOf(shot, "hero", "scared"), HOOK_TURN);
      P.ball.visible = true; P.ball.position.set(R.chair.x - 1.6, 0, R.chair.z + 1.9);
      break;
    }
    // ------------------------------------------------ 2 the nursery
    case n >= 4 && n <= 8: {
      const N = world.nursery, b = N.baby;
      const rot = id === "s05" ? facing(b, N.tabletAt) : 0;
      place(me, b.x, b.z, rot);
      const flop = id === "s06";
      act(me, flop ? [{ clip: C.babyFlop, at: 0.35 }] : [{ clip: C.floorSit }, ...(id === "s04" ? [{ clip: C.type, weight: 0.6 }] : [])], local, flop ? (p < 0.5 ? "laugh" : p < 0.7 ? "shocked" : "dazed") : faceOf(shot, "hero"), 0, SEAT);
      world.babyScreen.set(flop && local > 0.3 ? "ROOT ACCESS" : s.screen ?? "WHOAMI", 0);
      if (n >= 7) {
        stand(dad, N.dad, facing(N.dad, b) + (id === "s07" && p > 0.55 ? 0.9 : 0), id === "s08" ? [{ clip: C.idle }, { clip: C.nod, at: 1.1 }] : [{ clip: C.idle }], faceOf(shot, "dad"));
        stand(mom, N.mom, facing(N.mom, b), id === "s08" ? [{ clip: C.gasp, weight: 0.9 }] : [{ clip: C.idle }], faceOf(shot, "mom"));
        if (id === "s07") { P.plate.visible = true; inHand(P.plate, dad, "RightHand", V(0, 0.05, 0.4)); } // "sudo... make me a sandwich": an empty plate
      }
      break;
    }
    // ------------------------------------------------ 3 the preschool CTF (age 2)
    case n >= 9 && n <= 18: {
      const seats = world.pre.seats, sit = (q: Person, i: number, layers: Layer[], face: string, turn = 0) => { const st = seats[i]; place(q, st.at.x, st.at.z, PI + turn); act(q, [{ clip: C.sit }, ...layers], local, face, st.seat, ON_SEAT); };
      for (const h of cast.headsets) h.visible = true;
      world.lobbyBoard.set(id === "s15" ? "FINAL CHALLENGE" : id === "s18" ? "MIC DISCONNECTED" : "PRESCHOOL CTF LEAGUE", p);
      world.pre.laptops.forEach((l, i) => l.set(i === 0 ? (id === "s14" ? "SCHEDULE" : "KURENAIF") : i === 1 && n >= 15 ? "FINAL CHALLENGE" : "FLAG", 0)); // everyone has a captured flag on screen
      const flag = world.props.fanFlag, flagUp = n >= 11 && !(id === "s14" && p > 0.55);
      sit(friend, 0, [{ clip: C.type, weight: id === "s11" || id === "s12" || id === "s14" ? 0 : 0.7 }, ...(n >= 11 && n <= 14 ? [{ clip: flagUp ? C.flagUp : C.flagDown, fade: 0.3 }] : [])], faceOf(shot, "friend", "determined"), id === "s13" || id === "s14" ? -0.7 : 0);
      if (n >= 11 && n <= 14) inHand(flag, friend, "RightHand", V(0, -0.15, 0.1)); else flag.visible = false;
      sit(tm1, 2, [{ clip: C.type }], faceOf(shot, "tm1", "determined"), id === "s18" ? 0.6 : 0);
      sit(tm2, 4, [{ clip: C.type, at: 0.2 }], faceOf(shot, "tm2", "determined"), id === "s18" ? 0.4 : 0);
      if (id === "s16") { // Mom walks in from the door with a blanket
        const at = between(world.pre.door, seats[1].at.clone().add(V(-1.6, 0, 2.2)), p * 1.3);
        stand(mom, at, facing(at, seats[1].at), [{ clip: p < 0.75 ? C.walk : C.idle }, { clip: C.carry, weight: 0.5 }], faceOf(shot, "mom", "happy"));
        sit(me, 1, [{ clip: C.type }], faceOf(shot, "hero", "shocked"), p > 0.6 ? -0.9 : 0);
      } else if (id === "s17") { // carried away to the door, legs kicking
        const from = seats[1].at.clone().add(V(-1.6, 0, 2.2)), at = between(from, world.pre.door, p * 0.9);
        stand(mom, at, facing(from, world.pre.door), [{ clip: C.walk, speed: 0.7 }, { clip: C.carry }], faceOf(shot, "mom", "neutral"));
        if (id === "s17") {
          mom.rig.jointPosition("UpperTorso", tmp);
          place(me, tmp.x, tmp.z, mom.rig.object.rotation.y + PI, 0);
          me.rig.object.position.add(V(Math.sin(mom.rig.object.rotation.y), 0, Math.cos(mom.rig.object.rotation.y)).multiplyScalar(1.5));
          act(me, [{ clip: C.kick }], local, faceOf(shot, "hero", "furious"), 0, []);
          me.rig.object.position.y = tmp.y - 1.3;
        }
      } else if (id !== "s18") { // s18: my chair is empty
        sit(me, 1, id === "s15" ? [{ clip: C.lean }, { clip: C.type }] : id === "s10" ? [{ clip: C.holdUp, weight: 0.6 }] : id === "s13" ? [{ clip: C.tilt }] : [{ clip: C.type, weight: 0.8 }], faceOf(shot, "hero", "determined"), id === "s13" || id === "s14" ? 0.7 : 0);
      }
      if (id === "s10") inHand(world.props.milk, me, "RightHand", V(0, -0.2, 0.2)); else world.props.milk.visible = false;
      break;
    }
    // ------------------------------------------------ 4 certified at three
    case n >= 19 && n <= 22: {
      P.juice.visible = true; P.juice.position.copy(R.keys).add(V(-0.2, 0, -1.6));
      P.yogurt.visible = true; P.workbook.visible = true; P.workbook.position.copy(R.keys).add(V(0.4, 0, id === "s19" ? 2.2 : 0.9));
      if (id === "s19") { chair(me, [{ clip: C.holdUp }], faceOf(shot, "hero"), 0.9); P.cert.visible = true; inHand(P.cert, me, "RightHand", V(-0.55, 0.35, 0.35)); P.yogurt.position.copy(R.keys).add(V(-0.3, 0, 1.6)); }
      else if (id === "s20") {
        chair(me, [], faceOf(shot, "hero"), 0.9); P.yogurt.position.copy(R.keys).add(V(-0.3, 0, 1.6));
        stand(mom, momSide, cheat(momSide, R.chair), [{ clip: C.point, weight: 0.7 }], faceOf(shot, "mom"));
      } else {
        chair(me, [{ clip: C.peel }], faceOf(shot, "hero", id === "s21" ? "angry" : "embarrassed"));
        inHand(P.yogurt, me, "RightHand", V(-0.45, 0.1, 0.25));
        const lid = P.yogurt.getObjectByName("lid")!; lid.position.y = id === "s22" && p > 0.55 ? 1.1 : 0.52; lid.rotation.x = id === "s22" && p > 0.55 ? 1.0 : 0;
        if (id === "s22") stand(dad, V(2.0, 0, -2.4), facing(V(2.0, 0, -2.4), R.chair), [{ clip: C.point, fade: 0.3, weight: p > 0.3 ? 1 : 0.3 }], faceOf(shot, "dad"));
      }
      break;
    }
    // ------------------------------------------------ 5 school trips at four: the conference hall
    case id === "s23": {
      const cx = hallX(world, p), k = [V(cx - 1.6, 0, world.hall.banners[0].z + 17), V(cx + 1.6, 0, world.hall.banners[0].z + 17)];
      stand(me, k[0], 0.15, [{ clip: C.cheer, speed: 0.6 }], faceOf(shot, "hero", "happy"));
      stand(friend, k[1], -0.2, [{ clip: C.celebrate }], faceOf(shot, "friend", "happy"));
      world.props.badges.forEach((b, i) => { const q = i ? friend : me; q.rig.jointPosition("UpperTorso", tmp); b.visible = true; b.position.copy(tmp).add(V(0, -0.1, 0.62 * q.rig.object.scale.y)); b.rotation.y = q.rig.object.rotation.y; });
      break;
    }
    case n >= 24 && n <= 27: {
      const caseAt = V(3.4, 0, -6.4);
      P.suitcase.visible = true; P.suitcase.position.copy(caseAt); P.suitcase.rotation.y = -PI / 2; // lid to +X, clear of the window-side camera
      const swapped = id === "s27" && p > 0.55;
      P.trophyBig.visible = true; P.trophyBig.scale.setScalar(swapped ? 1 : 0.8);
      if (swapped) { P.trophyBig.position.copy(caseAt).add(V(2.6, 0, 0.6)); P.trophyBig.rotation.set(0, 0, 0); } else { P.trophyBig.position.copy(caseAt).add(V(0.3, 0.75, 0.2)); P.trophyBig.rotation.set(0, 0, PI / 2); }
      P.plushInCase.visible = swapped; P.plushInCase.position.copy(caseAt).add(V(-0.2, 0.8, 0.1));
      const meAt = V(caseAt.x - 0.3, 0, caseAt.z + 2.6);
      stand(me, meAt, PI - 0.25, id === "s25" ? [{ clip: C.holdUp }] : id === "s27" ? [{ clip: p < 0.55 ? C.gasp : C.smug, weight: 0.5 }] : [{ clip: C.idle }], faceOf(shot, "hero"));
      if (!swapped) { P.plush.visible = true; inHand(P.plush, me, "RightHand", V(-0.35, -0.1, 0.3), PI); }
      const momAt = V(caseAt.x - 3.0, 0, caseAt.z + 1.2);
      stand(mom, momAt, id === "s26" ? facing(momAt, caseAt) + 1.6 * easeInOut(p) : facing(momAt, caseAt), id === "s24" ? [{ clip: C.lean }] : [{ clip: C.idle }], faceOf(shot, "mom"));
      break;
    }
    // ------------------------------------------------ 6 bug bounty at five (dinosaur pyjamas)
    case n >= 28 && n <= 33: {
      const turned = id === "s30" || id === "s31";
      chair(me, id === "s30" ? [{ clip: C.cheer, speed: 0.8 }] : n >= 32 ? [{ clip: C.sip }] : [{ clip: C.type }], faceOf(shot, "hero"), turned ? 0.8 : n >= 32 ? 0.35 : 0);
      if (n >= 32) { P.juice.visible = true; inHand(P.juice, me, "RightHand", V(0, -0.35, 0.1)); }
      if (id === "s31") stand(mom, momBack, facing(momBack, R.chair) - 0.3, [{ clip: C.palm }, { clip: C.nod, at: 1.0 }], faceOf(shot, "mom"));
      break;
    }
    // ------------------------------------------------ 7 after NASA (nine)
    case n >= 34 && n <= 42: {
      const holdBall = n <= 38;
      chair(me, n === 40 ? [] : n >= 41 ? [{ clip: C.type }] : holdBall ? [{ clip: C.holdUp, weight: 0.35 }] : [], faceOf(shot, "hero"), n >= 40 ? (id === "s40" ? 0.9 * (1 - easeInOut(p)) : 0) : 0.9);
      if (holdBall) { P.ball.visible = true; inHand(P.ball, me, "RightHand", V(-0.3, -0.75, 0.35)); P.ball.scale.setScalar(0.75); }
      else { P.ball.visible = true; P.ball.scale.setScalar(0.75); P.ball.position.set(R.chair.x - 1.6, 0, R.chair.z + 1.9); }
      if (n <= 39) { stand(mom, momSide, cheat(momSide, R.chair), [{ clip: C.read }, ...(id === "s34" ? [{ clip: C.point, weight: 0.6, at: 0.4 }] : [])], faceOf(shot, "mom")); P.report.visible = true; inHand(P.report, mom, "RightHand", V(-0.45, 0.25, 0.4), PI); P.report.rotation.x = -0.6; }
      if (id === "s37") { // Dad carries the sealed package in from the door and sets it down
        const from = R.door.clone(), to = R.pkg.clone().add(V(1.6, 0, 1.8)), at = between(from, to, p * 1.4);
        stand(dad, at, facing(from, to), [{ clip: p < 0.7 ? C.walk : C.idle }, { clip: C.carry }], faceOf(shot, "dad"));
        if (p < 0.7) { dad.rig.jointPosition("UpperTorso", tmp); P.pkg.position.set(tmp.x, tmp.y - 2.4, tmp.z).add(V(Math.sin(dad.rig.object.rotation.y), 0, Math.cos(dad.rig.object.rotation.y)).multiplyScalar(1.8)); }
        else P.pkg.position.copy(R.pkg);
      } else P.pkg.position.copy(R.pkg);
      if (id === "s42") { P.juicePile.visible = true; P.juicePile.children.forEach((c, i) => (c.visible = i < Math.floor(p * 15))); world.props.calendar.set("c", p); }
      else { P.juicePile.children.forEach((c) => (c.visible = true)); world.props.calendar.set("c", n < 42 ? 0 : 1); }
      break;
    }
    // ------------------------------------------------ 8 a very supportive best friend
    case id === "s43" || id === "s45": {
      const F = world.friendRoom.spot;
      stand(friend, F, 0.2, [{ clip: C.idle }, { clip: C.phoneEar }], faceOf(shot, "friend"));
      world.props.phone.visible = true; inHand(world.props.phone, friend, "RightHand", V(0, 0.1, 0.1));
      break;
    }
    case id === "s44" || id === "s46": {
      chair(me, [{ clip: C.phoneEar, weight: id === "s46" && p > 0.6 ? 0.3 : 1 }], faceOf(shot, "hero"), 0.9);
      P.phone.visible = true; inHand(P.phone, me, "RightHand", V(0, 0.1, 0.1));
      P.ball.visible = true; P.ball.scale.setScalar(0.75); P.ball.position.set(R.chair.x - 1.6, 0, R.chair.z + 1.9);
      break;
    }
    // ------------------------------------------------ 9 the final minute
    case n >= 47 && n <= 58: {
      const typing = id === "s52", panic = id === "s53", turn = n >= 47 && n <= 51 ? (id === "s47" ? 0.2 : 0.9) : n === 58 ? 0.5 : n === 54 || n === 56 || n === 57 ? HOOK_TURN : 0;
      chair(me, typing ? [{ clip: C.type, speed: 2 }] : panic ? [{ clip: C.handsHead }] : id === "s50" ? [{ clip: C.point }] : id === "s57" ? [{ clip: C.press }] : id === "s58" ? [{ clip: C.tug }] : n >= 54 ? [{ clip: C.gasp, weight: 0.8 }] : [], faceOf(shot, "hero"), turn);
      P.ball.visible = true; P.ball.scale.setScalar(0.75); P.ball.position.set(R.chair.x - 1.6, 0, R.chair.z + 1.9);
      if (n <= 53 && !typing && !panic) stand(mom, id === "s51" ? R.pkg.clone().add(V(2.4, 0, 1.2)) : momBack, id === "s51" ? cheat(R.pkg.clone().add(V(2.4, 0, 1.2)), R.pkg) : cheat(momBack, R.chair), id === "s47" ? [{ clip: C.lean }] : id === "s49" ? [{ clip: C.shrug }] : id === "s51" ? [{ clip: C.pat }, { clip: C.nod, at: 0.6 }] : [{ clip: C.idle }], faceOf(shot, "mom"));
      if (n >= 54) { // Dad walks past behind me eating a sandwich, then stops
        const from = V(-1.5, 0, -6), to = V(2.6, 0, -1.4), at = id === "s54" ? between(from, to, p) : to;
        stand(dad, at, id === "s54" ? facing(from, to) : cheat(to, R.chair), [{ clip: id === "s54" ? C.walk : C.idle }, ...(n <= 55 ? [{ clip: C.eat }] : [])], faceOf(shot, "dad"));
        if (n <= 56) { P.sandwich.visible = true; inHand(P.sandwich, dad, "RightHand", V(0, 0.2, 0.25)); }
      }
      break;
    }
    // ------------------------------------------------ 10 the reveal and 11 after the Sun
    case n >= 59: {
      cast.hat.visible = !(id === "s59" && p < 0.45);
      const heroAt = V(3.6, 0, -5.4), momAt = V(7.2, 0, -3.8), dadAt = V(0.8, 0, -3.4);
      if (id === "s70") { chair(me, p < 0.5 ? [{ clip: C.idle }] : [{ clip: C.type, weight: 0.4 }], faceOf(shot, "hero")); P.sunscreen.visible = true; P.sunscreen.position.copy(R.keys).add(V(-0.3, 0, -1.4)); }
      else {
        const lookWindow = id === "s62";
        stand(me, heroAt, lookWindow ? PI : id === "s60" ? facing(heroAt, R.pkg) : id === "s67" || id === "s66" ? cheat(heroAt, momAt) : id === "s68" ? PI + 0.3 : cheat(heroAt, dadAt),
          id === "s60" ? [{ clip: C.point }] : lookWindow ? [{ clip: C.tilt }] : id === "s66" ? [{ clip: C.holdUp }] : id === "s59" ? [{ clip: C.idle }] : [{ clip: C.idle }], faceOf(shot, "hero"));
      }
      if (id === "s59") out.confetti = { at: heroAt.clone().add(V(0, 0, 0)), t: local };
      if (id === "s60") out.confetti = { at: heroAt.clone(), t: local + shot.dur };
      if (n !== 70 && n !== 62) stand(dad, dadAt, id === "s59" ? facing(dadAt, heroAt) : n === 63 ? facing(dadAt, R.pkg) : facing(dadAt, heroAt), id === "s59" ? [{ clip: C.crown, weight: p < 0.6 ? 1 : 0 }] : id === "s63" ? [{ clip: C.lean }] : [{ clip: C.idle }], faceOf(shot, "dad", "happy"));
      if (n >= 65 && n !== 70 && n !== 62) stand(mom, momAt, cheat(momAt, heroAt), n === 69 ? [{ clip: C.read }] : [{ clip: C.idle }], faceOf(shot, "mom"));
      if (n === 69) { P.report.visible = true; inHand(P.report, mom, "RightHand", V(-0.45, 0.25, 0.4), PI); P.report.rotation.x = -0.6; }
      // the sunscreen: in the box, then in my hand
      if (n >= 63 && n !== 70) { P.sunscreen.visible = true; if (id === "s63" && p < 0.55) P.sunscreen.position.copy(R.pkg).add(V(0, 0.4, 0)); else inHand(P.sunscreen, me, "RightHand", V(0, -0.15, 0.15)); }
      if (id === "s65") { P.receipt.visible = true; const y = Math.max(0.03, 4 - 9 * p); P.receipt.position.set(4.6, y, -7.2); P.receipt.rotation.set(-PI / 2 * Math.min(1, p * 2.5), 0.5, 0); }
      if (n >= 66 && n <= 67) { P.receipt.visible = true; P.receipt.position.set(4.6, 0.03, -7.2); P.receipt.rotation.set(-PI / 2, 0.5, 0); }
      P.ball.visible = true; P.ball.scale.setScalar(0.75); P.ball.position.set(R.chair.x - 1.6, 0, R.chair.z + 1.9);
      break;
    }
  }
  // hacker usernames over our heads: the baby (s04-s06) and the toddlers in the wider preschool shots (close-ups: no tag)
  const tagOn: [THREE.Sprite, Person][] = n === 4 || n === 6 ? [[world.tags.hero, me]] : [9, 11, 16, 18].includes(n) ? [[world.tags.hero, me], [world.tags.friend, friend], [world.tags.tm1, tm1], [world.tags.tm2, tm2]] : [];
  for (const t of Object.values(world.tags)) t.visible = false;
  for (const [t, q] of tagOn) { if (!q.rig.object.visible) continue; q.rig.jointPosition("Neck", tmp); t.visible = true; t.position.copy(tmp).add(V(0, 1.6 * q.rig.object.scale.y + 0.35, 0)); }
  // floating hearts around my best friend in his kurenaif moments
  const simping = ["s11", "s88", "s91"].includes(id) && friend.rig.object.visible;
  world.hearts.forEach((h, i) => {
    h.visible = simping; if (!simping) return;
    friend.rig.jointPosition("Neck", tmp); const k = (local * 0.45 + h.userData.phase) % 1, a = h.userData.phase * Math.PI * 2 + local * 0.8, r = 1.1 * friend.rig.object.scale.y;
    h.position.set(tmp.x + Math.cos(a) * r, tmp.y + 0.2 + k * 2.6, tmp.z + Math.sin(a) * r); const sc = 0.55 * Math.sin(k * Math.PI); h.scale.set(sc, sc, 1);
  });
  // the countdown floats above my head
  if (world.timer.visible) { me.rig.jointPosition("Neck", tmp); world.timer.position.copy(tmp).add(V(0, 1.7 * me.rig.object.scale.y + 0.45, 0)); world.timer.set(s.timer, p); }
  return out;
}

// ---------------------------------------------------------------- My Crypto Teammate (docs/story.md), 11 shots
/** The finals hall's team table: my chair and hers (side by side, facing +Z, the banners behind us). */
export function hallSeats(world: World) {
  const H = LOCATIONS.hall;
  return { table: V(H.x, 0, H.z), me: V(H.x - 1.7, 0, H.z - 2.2), her: V(H.x + 1.7, 0, H.z - 2.2), seat: 1.55 };
}
function performCrypto(shot: Shot, local: number, p: number, cast: Cast, world: World, out: Perform,
  chair: (q: Person, layers: Layer[], face: string, turn?: number) => void, stand: (q: Person, at: THREE.Vector3, rot: number, layers: Layer[], face: string) => void) {
  const { hero: me, xor, dad, friend, tm1, kids } = cast, P = world.props, id = shot.id, R = world.room;
  out.me = me; me.rig.object.scale.setScalar(1); xor.rig.object.scale.setScalar(0.96); dad.rig.object.scale.setScalar(1.15);
  world.lap.visible = world.lap.userData.base.visible = false; for (const k of kids) k.rig.object.visible = false;
  for (const t of Object.values(world.tags)) (t as any).visible = false; world.timer.visible = false;
  const S = hallSeats(world), hall = shot.location === "hall";
  world.hallTeam.visible = hall; world.hallTeam.userData.laptops.forEach((l: any) => l.set(id === "s10" ? "FIRST PLACE" : "CRYPTO CHALL", p));
  const seat = (q: Person, at: THREE.Vector3, turn: number, layers: Layer[], face: string) => { place(q, at.x, at.z, turn); act(q, [{ clip: C.sit }, ...layers], local, face, S.seat, ON_SEAT); };
  // the other teams: standing at the far tables, typing
  if (hall) [friend, tm1, ...kids].forEach((q, i) => { const at = V(S.table.x - 14 + (i % 3) * 14 + (i > 2 ? 2 : -2), 0, S.table.z - 6.2); stand(q, at, 0.3 - (i % 3) * 0.3, [{ clip: C.type, at: -i * 0.2 }], "determined"); q.rig.object.scale.setScalar(0.95); });
  // my face changes on the beat inside a shot, the reference shorts' over-acting main character: [from p, face]...
  const beat = (...k: [number, string][]) => k.reduce((f, [at, face]) => (p >= at ? face : f), k[0][1]);
  // a comic hop (s08): up and down once, quick
  const hop = (q: Person, from: number, len = 0.35) => { const u = (local - from) / len; if (u > 0 && u < 1) q.rig.object.position.y += 0.9 * Math.sin(u * PI); };
  switch (id) {
    case "s01": chair(me, [{ clip: C.type }], beat([0, "neutral"], [0.55, "gasp"])); break;
    case "s02": chair(me, [{ clip: C.type }], "deadpan"); break;
    case "s03": { // what I imagined: a huge forty-year-old cryptographer in my room
      const at = V(3.2, 0, -2.0); stand(dad, at, facing(at, V(6, 0, -9)), [{ clip: C.idle }, { clip: gestures.crossArms, fade: 0.2 }], faceOf(shot, "dad", "smug"));
      chair(me, [{ clip: C.type, weight: 0.5 }], "nervous", 0.6); break;
    }
    case "s04": { // walking in to the finals, then to our table
      const from = V(S.table.x + 12, 0, S.table.z + 7), to = V(S.table.x - 4.4, 0, S.table.z - 1.2), w = walkTo("s04/me", from, to, p / 0.9, world);
      stand(me, w.at, w.rot, [{ clip: C.walk, speed: 1.1}], beat([0, "happy"], [0.5, "grin"])); break;
    }
    case "s05": seat(me, S.me, p > 0.4 ? 0.6 : -0.4, [], beat([0, "happy"], [0.4, "deadpan"], [0.62, "sob"])); break;
    case "s05b": { // the text from her, then I turn round
      const back = p > 0.62; seat(me, S.me, back ? 2.3 : 0.2, back ? [{ clip: C.gasp, fade: 0.15 }] : [{ clip: C.phoneEar, weight: 0 }, { clip: C.point, weight: 0.35 }], beat([0, "neutral"], [0.4, "nervous"], [0.62, "scared"]));
      if (!back) { P.phone.visible = true; inHand(P.phone, me, "RightHand", V(0, 0.1, 0.25)); } break;
    }
    case "s06": {
      seat(me, S.me, 0.5, [], beat([0, "shocked"], [0.6, "dazed"]));
      if (p < 0.6) { const from = V(S.table.x + 9, 0, S.table.z - 3.5), to = S.her.clone().add(V(1.4, 0, 0)), w = walkTo("s06/xor", from, to, p / 0.6, world); stand(xor, w.at, w.rot, [{ clip: C.walk}], faceOf(shot, "xor", "neutral")); }
      else seat(xor, S.her, -0.2, [{ clip: C.type, fade: 0.3, at: 0.6 * shot.dur }], faceOf(shot, "xor", "neutral"));
      break;
    }
    case "s07": case "s09": case "s09b": {
      seat(me, S.me, 0.6, [], id === "s07" ? "gasp" : id === "s09" ? "sob" : "embarrassed");
      seat(xor, S.her, id === "s09" ? -0.15 : -0.5, id === "s09" ? [{ clip: C.type }] : [], faceOf(shot, "xor", "smug")); break;
    }
    case "s08": { // up out of the chair
      stand(me, S.me.clone().add(V(0, 0, 0.6)), 0.5, [{ clip: C.idle }], beat([0, "goofy"], [0.25, "shocked"])); hop(me, 0.15);
      seat(xor, S.her, -0.5, [], "neutral"); break;
    }
    case "s10": {
      stand(me, S.me.clone().add(V(0, 0, 0.6)), 0.3, [{ clip: C.cheer }], faceOf(shot, "hero", "laugh"));
      stand(xor, S.her.clone().add(V(0, 0, 0.6)), -0.3, [{ clip: C.celebrate }], faceOf(shot, "xor", "happy"));
      P.trophyBig.visible = true; P.trophyBig.position.copy(S.table).add(V(0, 2.6, 0.5)); P.trophyBig.rotation.set(0, 0, 0); P.trophyBig.scale.setScalar(0.5);
      out.confetti = { at: S.table.clone().add(V(0, 0, 1)), t: local }; break;
    }
    case "s11": { // walking down the street at sunset, side by side
      const T = LOCATIONS.town, x = T.x - 12 + 9 * p;
      stand(me, V(x, 0, T.z + 5.2), PI / 2, [{ clip: C.walk}], beat([0, "grin"], [0.72, "nervous"]));
      stand(xor, V(x + 0.2, 0, T.z + 6.9), PI / 2, [{ clip: C.walk, at: 0.25}], faceOf(shot, "xor", "happy")); break;
    }
  }
}

// ---------------------------------------------------------------- OPSEC Level (docs/story.md), 15 shots
/** Where the street scenes stand: my neighbor in front of his house, Dad by the road with his suitcase. */
export function opsecSpots() {
  const T = LOCATIONS.town;
  return { neighbor: V(T.x - 4, 0, T.z - 11), dad: V(T.x + 12, 0, T.z - 10.5), mom: V(2.6, 0, 0.2), dog: V(3.8, 0, -4.0) };
}
/** "levels: dad=-10, hero=99 -> 99.9" -> each name's level at p (a -> b counts across the shot, eased). */
function levelsAt(text: string | undefined, p: number): [string, number][] {
  if (!text) return [];
  return text.split(",").map((x) => x.trim()).filter(Boolean).map((x) => {
    const [who, v] = x.split("=").map((y) => y.trim()); const [a, b] = v.split("->").map((y) => +y.trim());
    return [who, b == null || Number.isNaN(b) ? a : a + (b - a) * easeInOut(Math.min(1, Math.max(0, p)))] as [string, number];
  });
}
function performOpsec(shot: Shot, local: number, p: number, cast: Cast, world: World, out: Perform,
  chair: (q: Person, layers: Layer[], face: string, turn?: number) => void, stand: (q: Person, at: THREE.Vector3, rot: number, layers: Layer[], face: string) => void) {
  const { hero: me, mom, dad, friend: neighbor, xor: teacher, tm1, tm2, kids } = cast, P = world.props, id = shot.id, s = shot as any;
  out.me = me; for (const q of cast.all) q.rig.object.scale.setScalar(1);
  world.lap.visible = world.lap.userData.base.visible = false; world.hallTeam.visible = false;
  for (const t of Object.values(world.tags)) (t as any).visible = false; world.timer.visible = false;
  const T = LOCATIONS.town, O = opsecSpots(), R = world.room;
  const beat = (...k: [number, string][]) => k.reduce((f, [at, face]) => (p >= at ? face : f), k[0][1]);
  // a phone held up to show its screen (the post), its picture on the phone's face
  const showPhone = (q: Person, key: string) => {
    P.phone.visible = false; const gs = gestured.get(q); if (gs) { gestured.set(q, null); poseAt(q.rig, gs.layers.map(robloxLayer), gs.t); if (gs.contacts.length) groundRig(q.rig, gs.ground, gs.contacts); }
    const spec = appSpec(key); if (spec) world.phoneScreen.show(spec, p); holdDevice(world.phoneScreen, q.rig, { toward: "camera" }); // blockrig/video
  };
  switch (id) {
    // ---- the street: everyone on a phone or a laptop, a level over every head
    case "o01": {
      const folks = [dad, mom, kids[0], tm1, kids[1], neighbor, tm2, me], faces = ["happy", "smug", "grin", "determined", "laugh", "grin", "smug", "smug"];
      folks.forEach((q, i) => {
        const at = world.town.spots[i], rot = (i % 3 === 0 ? 0.6 : i % 3 === 1 ? -0.5 : 0.1) + (at.z < T.z ? PI : 0);
        q.rig.object.scale.setScalar(q === kids[0] || q === kids[1] ? 0.8 : 1);
        stand(q, at, rot, [{ clip: C.idle, at: -i * 0.4 }, { clip: C.type, at: -i * 0.13 }], faces[i]);
        q.rig.jointPosition("LeftHand", tmp); const lh = tmp.clone(); q.rig.jointPosition("RightHand", tmp); const mid = lh.add(tmp).multiplyScalar(0.5);
        const l = world.town.laptops[i]; l.visible = true; l.position.copy(mid).add(V(0, -0.15, 0)); l.rotation.set(0, rot + PI, 0); l.scale.setScalar(q.rig.object.scale.y);
      });
      break;
    }
    case "o02": stand(neighbor, O.neighbor, 0.15, [{ clip: C.idle }, { clip: BR.wave, at: 0.2, fade: 0.2 }], faceOf(shot, "friend", "happy")); break;
    case "o03": stand(neighbor, O.neighbor, 0.15, [{ clip: C.idle }, { clip: C.holdUp, weight: 0.55 }], faceOf(shot, "friend", "grin")); showPhone(neighbor, "KEYS"); break;
    case "o06": case "o07": {
      stand(dad, O.dad, -0.25, id === "o07" ? [{ clip: C.idle }, { clip: C.holdUp, weight: 0.55 }] : [{ clip: C.idle }, { clip: gestures.crossArms, fade: 0.2 }], faceOf(shot, "dad", "smug"));
      P.travelCase.visible = true; P.travelCase.position.copy(O.dad).add(V(2.4, 0, 0.4)); P.travelCase.rotation.set(0, -0.4, 0); P.travelCase.scale.setScalar(0.75);
      if (id === "o07") showPhone(dad, "BOARDING");
      break;
    }
    // ---- the classroom: the teacher at the projector board, the class at their desks
    case "o04": case "o05": {
      world.lobbyBoard.set("STICKY", p);
      world.pre.laptops.forEach((l) => l.set(id === "o05" ? "STICKY" : "", 0));
      const seats = world.pre.seats, sit = (q: Person, i: number, layers: Layer[], face: string) => { const st = seats[i]; place(q, st.at.x, st.at.z, PI); q.rig.object.scale.setScalar(0.8); act(q, [{ clip: C.sit }, ...layers], local, face, st.seat, ON_SEAT); };
      const typing: Layer[] = id === "o05" ? [{ clip: C.lean, weight: 0.6 }, { clip: C.type, speed: 1.6 }] : [{ clip: C.type, weight: 0.4 }];
      [neighbor, me, tm1, kids[0], tm2, kids[1]].forEach((q, i) => sit(q, i, typing, id === "o05" ? (i % 2 ? "grin" : "smug") : "neutral"));
      const at = V(LOCATIONS.preschool.x - 4.6, 0, LOCATIONS.preschool.z - 10.2);
      stand(teacher, at, 0.35, id === "o04" ? [{ clip: C.idle }, { clip: C.point, weight: 0.5, at: 0.3 }] : [{ clip: C.idle }], faceOf(shot, "xor", "happy"));
      break;
    }
    // ---- my room: me at my desk, Mom, Mr. Whiskers
    case "o08": chair(me, [{ clip: gestures.crossArms, fade: 0.2 }], "smug", HOOK_TURN); break;
    case "o09": chair(me, [{ clip: C.type, speed: 1.4 }], "smug"); break;
    case "o10": chair(me, [{ clip: C.cheer, weight: p > 0.45 ? 0.7 : 0, fade: 0.2 }], beat([0, "smug"], [0.45, "grin"]), HOOK_TURN); break;
    case "o11": {
      chair(me, [], beat([0, "happy"], [0.5, "nervous"]), HOOK_TURN);
      const w = walkTo("o11/mom", R.door.clone(), O.mom, p / 0.5, world), walking = p < 0.5;
      const cheat = facing(w.at, V(w.at.x - 1.2, 0, -9.6)); // she shows her post to us
      stand(mom, w.at, walking ? w.rot : cheat, walking ? [{ clip: C.walk }] : [{ clip: C.idle }, { clip: C.holdUp, weight: 0.55 }], faceOf(shot, "mom", "happy"));
      if (!walking) showPhone(mom, "MOM POST");
      break;
    }
    case "o12": {
      chair(me, [{ clip: C.handsHead, fade: 0.15, at: 0.5 }], beat([0, "nervous"], [0.35, "scared"], [0.75, "panic"]), 0.35);
      stand(mom, O.mom, facing(O.mom, V(O.mom.x - 1.2, 0, -9.6)), [{ clip: C.idle }, { clip: C.holdUp, weight: 0.55 }], "happy"); showPhone(mom, "MOM POST");
      break;
    }
    case "o13": chair(me, [{ clip: C.gasp, weight: 0.9 }], "shocked", HOOK_TURN); break;
    case "o14": chair(me, [{ clip: C.slump }], "sob", HOOK_TURN); break;
    case "o15": {
      chair(me, [{ clip: C.slump }], "sob", HOOK_TURN);
      const d = world.dog; d.visible = true; d.position.copy(O.dog); d.rotation.set(0, facing(O.dog, O.dog.clone().add(V(4.6, 0, -2.4))), 0);
      d.position.y = 0.04 * Math.abs(Math.sin(local * 5)); d.updateMatrixWorld(true); // a little bob, pleased with himself
      const hb = d.userData.head as THREE.Object3D | null, sh = d.userData.shades as THREE.Object3D;
      if (hb) { hb.getWorldPosition(tmp); const ry = d.rotation.y; sh.visible = true; sh.position.copy(tmp).add(V(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.42)).add(V(0, 0.12, 0)); sh.rotation.set(0, ry, 0); }
      break;
    }
  }
  if (id !== "o12") world.mon.set(s.screen ?? (shot.location === "room" ? "OPSEC" : ""), p);
  else world.mon.set("MOM POST", p);
  // the OPSEC level over everyone the shot names (the dog's over his head)
  const people: Record<string, Person> = { hero: me, mom, dad, friend: neighbor, xor: teacher, tm1, tm2, kidA: kids[0], kidB: kids[1] };
  levelsAt(s.levels, p).forEach(([who, v], i) => {
    const t = world.levels[i]; if (!t) return;
    if (who === "dog") { if (!world.dog.visible) return; const hb = world.dog.userData.head as THREE.Object3D | null; if (hb) hb.getWorldPosition(tmp); else tmp.copy(world.dog.position).add(V(0, 2, 0)); t.position.copy(tmp).add(V(0, 1.3, 0)); }
    else { const q = people[who]; if (!q?.rig.object.visible) return; q.rig.jointPosition("Neck", tmp); t.position.copy(tmp).add(V(0, 1.75 * q.rig.object.scale.y + 0.4, 0)); }
    t.visible = true; t.set(v);
    // the -10 over Dad blinks
    if (v < 0) t.visible = Math.floor(local * 3) % 2 === 0;
  });
}

// ---------------------------------------------------------------- The Bug Farm (docs/story.md), 12 shots
/** The farm's spots: where the old farmer digs, the tractor line under the sign, the kid's tractor. */
export function farmSpots() {
  const F = LOCATIONS.farm;
  return { dig: V(F.x - 6, 0, F.z + 2.4), line: (i: number) => V(F.x - 6 + i * 5, 0, F.z + 17), seller: V(F.x + 14.5, 0, F.z + 19.5), kid: V(F.x + 9, 0, F.z + 9), talk: V(F.x + 8, 0, F.z + 4), office: LOCATIONS.preschool };
}
/** Where coin hunter i is as the crowd walks in from the east (w 0 to 1): the boss in front, the rest staggered behind. */
export function crowdSpot(i: number, w: number) {
  const F = LOCATIONS.farm, dx = [0, 2.4, 2.4, 4.8, 4.8, 7.2][i], dz = [0, -1.8, 1.8, -3.2, 0.4, 3.2][i];
  return V(F.x + 34 - 16 * w + dx, 0, F.z + 10 + dz);
}
/** A tractor driving a loop through the field (b04): where it is at time t and which way it faces. */
function tractorLoop(i: number, t: number) {
  // nested loops round one centre, all the same way round: they never cross (the staging check caught two that did)
  const F = LOCATIONS.farm, a = t * 0.5 + i * 1.3, rx = 5 + i * 3.6, rz = 3 + i * 2.4;
  const pos = V(F.x - 2 + Math.cos(a) * rx, 0, F.z - 6 + Math.sin(a) * rz);
  const d = V(-Math.sin(a) * rx, 0, Math.cos(a) * rz);
  return { pos, rot: Math.atan2(d.x, d.z) };
}
function performFarm(shot: Shot, local: number, p: number, cast: Cast, world: World, out: Perform,
  stand: (q: Person, at: THREE.Vector3, rot: number, layers: Layer[], face: string) => void) {
  const { hero: kid, xor: triager, dad: farmer, friend: seller, mom, tm1, tm2, kids } = cast, id = shot.id, s = shot as any, F = world.farm, O = farmSpots();
  out.me = kid; for (const q of cast.all) q.rig.object.scale.setScalar(1);
  world.lap.visible = world.lap.userData.base.visible = false; world.hallTeam.visible = false;
  for (const t of Object.values(world.tags)) (t as any).visible = false; world.timer.visible = false;
  for (const l of world.town.laptops) l.visible = false;
  // the bugs on the crops bob a little (frame-pure)
  for (const b of F.bugs) b.position.copy(b.userData.base).add(V(0, 0.12 * Math.sin((shotStart + local) * 3 + b.userData.phase), 0));
  // a newbie on a tractor: seated on it, facing where it faces
  const ride = (q: Person, t: THREE.Object3D, face: string, layers: Layer[] = []) => {
    const ry = t.rotation.y, seat = t.position.clone().add(V(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(-0.7));
    place(q, seat.x, seat.z, ry); act(q, [{ clip: C.sit }, ...layers], local, face, t.position.y + 2.15, ON_SEAT);
  };
  const park = (i: number, at: THREE.Vector3, rot: number) => { const t = F.tractors[i]; t.visible = true; t.position.copy(at); t.rotation.set(0, rot, 0); t.updateMatrixWorld(true); return t; };
  // a flat thing held in both hands in front of the chest, facing out (the manual, the cheque)
  const held = (o: THREE.Mesh & { set(k: string, p?: number): void }, q: Person, key: string, up = 0.2, outBy = 0.9, side = 0, toMe = false) => {
    q.rig.object.updateMatrixWorld(true); q.rig.jointPosition("UpperTorso", tmp); const ry = q.rig.object.rotation.y;
    o.visible = true; o.set(key, p); o.position.copy(tmp).add(V(0, up, 0)).add(V(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(outBy)).add(V(Math.cos(ry), 0, -Math.sin(ry)).multiplyScalar(side)); o.rotation.set(toMe ? -0.45 : -0.25, toMe ? ry + PI : ry, 0);
  };
  // a phone held up to the camera with an app on it (blockrig/video holdDevice), like OPSEC Level's
  const phone = (q: Person, key: string) => { q.rig.object.updateMatrixWorld(true); const spec = appSpec(key); if (spec) world.phoneScreen.show(spec, p); holdDevice(world.phoneScreen, q.rig, { toward: "camera" }); };
  const office = shot.location === "preschool";
  if (office) {
    world.lobbyBoard.set(s.screen === "REPORTS" ? "REPORTS" : s.screen ?? "REPORTS", s.screen === "REPORTS" ? p : (shotStart + local) / 10);
    world.pre.laptops.forEach((l) => l.set(id === "b11" || id === "b12" ? "AI TRIAGE" : "SLOP", 0));
    const st = world.pre.seats[0]; // the side desk: the board close-ups look past her, not through her
    // the triager at her desk, turned to the room, the paper mountain around her chair
    place(triager, st.at.x, st.at.z, PI + 2.6);
    act(triager, [{ clip: C.sit }, ...(id === "b12" ? [{ clip: C.slump }] : id === "b11" ? [{ clip: gestures.crossArms, fade: 0.2 }] : id === "b05" ? [{ clip: C.handsHead, fade: 0.2 }] : [])], local, faceOf(shot, "xor", "dazed"), st.seat, ON_SEAT);
    F.paper.visible = true; F.paper.position.copy(st.at).add(V(-2.6, 0, 1.4)); F.paper.scale.setScalar(id === "b05" ? 0.5 + 0.5 * easeInOut(Math.min(1, p * 1.3)) : 1);
    if (id === "b12") { F.deskBug.visible = true; F.deskBug.position.copy(st.at).add(V(-1.8 + 3 * p, 2.5, -1.2)); }
    return;
  }
  switch (id) {
    case "b01": case "b02": { // the old farmer digs with his hoe; in b02 he pulls up a bug and holds it up
      const up = id === "b02" && p > 0.55;
      stand(farmer, O.dig, 0.35, up ? [{ clip: C.idle }, { clip: C.cheer, weight: 0.7, fade: 0.15 }] : [{ clip: C.idle }, { clip: C.lean, weight: 0.8 }, { clip: C.point, weight: 0.4 }], up ? "happy" : faceOf(shot, "dad", "determined"));
      farmer.rig.object.updateMatrixWorld(true); farmer.rig.jointPosition("RightHand", tmp);
      if (!up) { F.hoe.visible = true; F.hoe.position.copy(tmp); F.hoe.rotation.set(0.5 + 0.35 * Math.sin(local * 5), farmer.rig.object.rotation.y, 0); }
      else { F.heldBug.visible = true; F.heldBug.position.copy(tmp).add(V(0, 0.6, 0)); }
      if (id === "b01") [tm1, tm2].forEach((q, i) => stand(q, V(LOCATIONS.farm.x + 12 + i * 3, 0, LOCATIONS.farm.z + 6 + i), -0.6, [{ clip: C.idle, at: -i }], "neutral"));
      break;
    }
    case "b03": { // the tractors lined up under the sign; the seller waves people in
      for (let i = 0; i < 5; i++) park(i, O.line(i), PI);
      stand(seller, O.seller, -0.5, [{ clip: C.idle }, { clip: BR.wave, at: 0.1, fade: 0.2 }], faceOf(shot, "friend", "grin"));
      [tm1, tm2, kids[0], kids[1]].forEach((q, i) => { const at = O.line(i).add(V(0, 0, 4.2)); stand(q, at, 0.15 - i * 0.1, [{ clip: C.idle, at: -i * 0.3 }], i % 2 ? "happy" : "grin"); });
      break;
    }
    case "b04": { // everyone pressed start: tractors loop through the crops, the riders laughing
      [tm1, tm2, kids[0], kids[1], seller].forEach((q, i) => { const w = tractorLoop(i, shotStart + local), t = park(i, w.pos, w.rot); ride(q, t, faceOf(shot, ["tm1", "tm2", "kidA", "kidB", "friend"][i], "laugh"), [{ clip: C.cheer, weight: 0.4, at: -i * 0.2 }]); });
      break;
    }
    case "b07": { // ban the tractors! / is it wrong to learn?
      stand(farmer, O.dig.clone().add(V(4, 0, 6)), 0.9, [{ clip: C.idle }, { clip: C.point, fade: 0.15 }], faceOf(shot, "dad", "furious"));
      [tm1, tm2].forEach((q, i) => { const t = park(i, O.dig.clone().add(V(11 + i * 4.5, 0, 9 - i * 2)), -2.0 + i * 0.3); ride(q, t, faceOf(shot, i ? "tm2" : "tm1", "sad"), [{ clip: C.shrug, fade: 0.2, at: 0.9 + i * 0.2 }]); });
      break;
    }
    case "b08": case "b09": { // the kid on his parked tractor, reading the manual
      const t = park(0, O.kid, -0.5); ride(kid, t, faceOf(shot, "hero", "determined"), [{ clip: C.read }]);
      if (id === "b08") held(world.farm.manual, kid, "MANUAL", -0.15, 1.0, 0, true); // open toward him: he reads it
      else held(world.farm.manual, kid, "MANUAL", 0.45, 1.15); // b09: he holds page one up to us
      break;
    }
    // ---- the coin hunters (the airdrop farmers): the boss in front, the crowd staggered behind her
    case "b13": case "b14": {
      const walkIn = id === "b13", w = walkIn ? p : 1, crowd = [mom, tm1, tm2, kids[0], kids[1], kid], names = ["mom", "tm1", "tm2", "kidA", "kidB", "hero"];
      const look = !walkIn && p < 0.5, pointAt = !walkIn && p >= 0.5;
      crowd.forEach((q, i) => {
        const at = crowdSpot(i, w);
        const layers: Layer[] = walkIn ? [{ clip: C.walk, at: -i * 0.17 }] : look ? [{ clip: C.idle, at: -i * 0.3 }, { clip: C.cheer, weight: 0.6, at: -i * 0.15, fade: 0.2 }, { clip: gestures.lookUp, fade: 0.2 }]
          : i === 0 ? [{ clip: C.idle }, { clip: C.point, fade: 0.15 }] : [{ clip: C.idle, at: -i * 0.3 }];
        stand(q, at, walkIn || pointAt ? -PI / 2 : -PI / 2 + 0.9, layers, faceOf(shot, names[i], "happy"));
      });
      const c = crowdSpot(0, w), t = shotStart + local;
      F.coins.forEach((g: THREE.Group) => { const u = g.userData; g.visible = true; g.position.set(c.x + 4 + u.x, 3 + ((((u.h * 22 - t * 2.4) % 22) + 22) % 22), c.z + u.z); g.rotation.set(0.15 * Math.sin(t * 1.3 + u.phase), t * 0.4 + u.phase, 0.18 * Math.sin(t * 1.1 + u.phase)); });
      break;
    }
    case "b15": { // the coin boss holds up her guide
      const at = crowdSpot(0, 1); stand(mom, at, -PI / 2 + 1.0, [{ clip: C.idle }, { clip: C.holdUp, weight: 0.55 }], faceOf(shot, "mom", "smug")); phone(mom, "GUIDE");
      [tm1, kids[1]].forEach((q, i) => stand(q, crowdSpot(i ? 4 : 1, 1), -PI / 2 + 0.9, [{ clip: C.idle, at: -i }], "happy"));
      break;
    }
    case "b16": { // the old farmer holds up his quote of it
      stand(farmer, O.dig, 0.35, [{ clip: C.idle }, { clip: C.holdUp, weight: 0.55 }], faceOf(shot, "dad", "furious")); phone(farmer, "QUOTE");
      break;
    }
    case "b17": case "b18": { // the old farmer walks over to the coin boss: no fight, just check your bugs
      const A = O.talk, B = O.talk.clone().add(V(3.6, 0, 0)), walk = id === "b17" && p < 0.4;
      const from = A.clone().add(V(-3.5, 0, 1.2)), dAt = walk ? from.clone().lerp(A, p / 0.4) : A;
      stand(farmer, dAt, walk ? facing(from, A) : id === "b18" ? 0.75 : 1.15, walk ? [{ clip: C.walk }] : [{ clip: C.idle }, ...(id === "b17" ? [{ clip: C.point, weight: 0.5, fade: 0.2 }] : [])], faceOf(shot, "dad", "determined"));
      stand(mom, B, -1.1, [{ clip: C.idle }], faceOf(shot, "mom", "sad"));
      if (id === "b18") held(world.farm.manual, farmer, "MANUAL", 0.35, 1.05, 0.1);
      break;
    }
    case "b10": { // one real bug, a cheque, confetti
      park(0, O.kid.clone().add(V(-1.5, 0, -4)), -0.5);
      stand(kid, O.kid.clone().add(V(1.2, 0, 1.5)), -0.35, [{ clip: C.idle }, { clip: C.cheer, fade: 0.15 }], faceOf(shot, "hero", "laugh"));
      kid.rig.object.updateMatrixWorld(true); kid.rig.jointPosition("RightHand", tmp); F.heldBug.visible = true; F.heldBug.position.copy(tmp).add(V(0, 0.7, 0));
      world.farm.cheque.show(appSpec("PAYOUT")!, p); holdDevice(world.farm.cheque, kid.rig, { hand: "UpperTorso", up: 0.45, out: 1.2, side: 0.45 }); // his phone (blockrig/video): the bounty awarded
      out.confetti = { at: kid.rig.object.position.clone(), t: local };
      break;
    }
  }
}
