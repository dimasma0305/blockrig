// What every character does in every shot of "Project Sekai After Dark" (docs/story.md "action" notes): where they
// stand, which clips play, their face, which props show and what every screen says. A pure function of
// (shot, local time): called every frame.
import * as THREE from "three";
import { nameTag, placeTag, pendulum, hangFrom, speedRamp, releaseArc, liveFace, lookAt, talkBeats, keepApart, poseAt, groundRig, FEET, ON_SEAT, holdDevice, useDevice, easeInOut, rng, type Layer } from "blockrig/video";
import { gestures } from "blockrig";
import { robloxLayer as swapRoblox, ROBLOX_ANIMATIONS } from "blockrig/roblox";
import type { Shot } from "../kit";
import * as C from "../cast/clips";
import type { Cast, Person } from "../cast/characters";
import { CITY, TOWERS, HALL, type World } from "../world/World";
import { sekaiApp } from "../world/screens";
import { WORDS } from "../story";

const PI = Math.PI, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export function place(p: Person, x: number, z: number, rotY: number, y = 0) { p.rig.object.visible = true; p.rig.object.position.set(x, y, z); p.rig.object.rotation.set(0, rotY, 0); }

// Roblox animations stand in for our clips where Roblox has one (idle, walk, sit, emotes), plus Roblox's default run
let anims: Record<string, any> = {};
const TABLE = { ...ROBLOX_ANIMATIONS, run: { key: "animRun", id: 507767714, about: "run (Roblox's default R15 animation)" } } as any;
const robloxLayer = (L: Layer): Layer => swapRoblox(L as any, anims, TABLE) as Layer;

/** Pose a person from clip layers at local time t, set the face, and stand them on the ground (or seat them). */
export function act(p: Person, layers: Layer[], t: number, face: string | undefined, ground = 0, contacts: any = FEET) {
  poseAt(p.rig, layers.map(robloxLayer), t);
  if (p.faceSets) {
    const show = new Set(p.faceSets[face ?? "neutral"] ?? p.faceSets.neutral ?? []);
    for (const set of Object.values(p.faceSets)) for (const o of set) o.visible = show.has(o);
  } else if (p.dynamic) pending.push({ p, t, face });
  if (contacts.length) groundRig(p.rig, ground, contacts);
}
// Roblox-style usernames over the team's heads (blockrig/video nameTag): the real members' names (the user's list), the leader a mystery
const TAG_NAMES: [string, string][] = [["???", "#ff8fb3"], ["sahuang", "#00e5ea"], ["enscribe", "#00e5ea"], ["marc", "#00e5ea"],
  ...["beluga", "trixter", "zzoru", "water", "prefetch", "unvariant", "mard"].map((n) => [n, "#00e5ea"] as [string, string])];
let tags: (THREE.Sprite | null)[] | null = null;
function teamTags(world: World) {
  if (!tags) { tags = TAG_NAMES.map(([n, c]) => { const t = nameTag(n, { color: c, height: 0.8 }); if (t) { t.userData.noCollide = true; world.root.add(t); } return t; }); }
  return tags;
}
let shotStart = 0, talk: { who: string; words: any[] } | null = null;
// who moves their lips: a line's speaker (docs/story.md speaker:, aiko = her day and night selves), and zafir (the
// narrator) where he says his line out loud to her
const SAYS: Record<string, string> = { k07b: "hero" };
const talks = (p: Person, who: string) => p.name === who || p.name === who + "N" || (who === "hero" && p.name === "heroTeam");
const lives = new WeakMap<Person, ReturnType<typeof liveFace>>();
const pending: { p: Person; t: number; face: string | undefined }[] = [];
const seedOf = (name: string) => [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 997;
// the leader's eyes: red
const IRIS: Record<string, string> = { aiko: "#0a7fc0", aikoN: "#00c8e0" };
/** Faces after placement: expression, blinks, eyes on whoever is in front of her. */
function livenFaces(cast: Cast) {
  const people = cast.all.filter((q) => q.rig.object.visible);
  const headAt = (q: Person) => { const v = new THREE.Vector3(); q.rig.jointPosition("Neck", v); return v.add(new THREE.Vector3(0, 0.9 * q.rig.object.scale.y, 0)); };
  for (const { p, t, face } of pending) {
    if (!lives.has(p)) lives.set(p, liveFace(p.rig, { mouths: p.mouths ?? {}, iris: IRIS[p.name], seed: seedOf(p.name) }));
    const own = talk && talks(p, talk.who), sp = talk && !own ? people.find((q) => talks(q, talk!.who)) : undefined;
    // acting: a listener turns to whoever is talking, the speaker's head beats on their words (blockrig/video acting)
    if (sp && sp !== p && !p.rig.object.userData.noKeep) lookAt(p.rig, headAt(sp), { weight: 0.8 });
    if (own && talk!.words.length) talkBeats(p.rig, talk!.words, t, { seed: seedOf(p.name) });
    lives.get(p)!.update({ t, clock: shotStart + t, expression: face ?? "neutral", words: own ? talk!.words : [], sees: people.filter((q) => q !== p).map(headAt), speaker: sp ? headAt(sp) : null });
  }
  pending.length = 0;
}
/** Face a point on the ground: the rotation to give rig.object.rotation.y (rigs face +Z). */
export const facing = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
const faceOf = (shot: Shot, who: string, fallback = "neutral") => shot.faces?.[who] ?? fallback;
const tmp = new THREE.Vector3();
/** Put a prop in a hand (follows the hand joint every frame; frame-pure). */
function inHand(obj: THREE.Object3D, q: Person, handName = "RightHand", off = V(0, -0.3, 0), ry = 0) {
  obj.visible = true; q.rig.object.updateMatrixWorld(true); q.rig.jointPosition(handName, tmp);
  obj.position.copy(tmp).add(off.clone().applyAxisAngle(V(0, 1, 0), q.rig.object.rotation.y)); obj.rotation.set(0, q.rig.object.rotation.y + ry, 0);
}
const hand = (q: Person, name = "RightHand") => { q.rig.object.updateMatrixWorld(true); return q.rig.jointPosition(name, new THREE.Vector3()); };

// ---------------------------------------------------------------- the grapple swing
/** A person hanging from a rope: posed (arms up), turned along the rope (blockrig/video hangFrom), the hand on `at`. */
function hang(world: World, rope: number, q: Person, at: THREE.Vector3, heading: number, anchor: THREE.Vector3, t: number, face: string, flail = false) {
  place(q, at.x, at.z, heading, at.y);
  act(q, [{ clip: flail ? C.flail : C.swing }], t, face, 0, []);
  hangFrom(q.rig, at, anchor, heading, { lean: 0.85 });
  q.rig.object.userData.noKeep = true;
  world.setRope(rope, hand(q), anchor);
}
// ---- the action scene's clocks (shared with camera.ts, so the camera follows exactly what the people do)
/** k15: slow motion through the bottom of the leader's swing. */
export const k15Time = (p: number) => speedRamp(p, [{ at: 0.42, width: 0.32, speed: 0.3 }]);
/** Where swinger i is in k15 (u < 0: firing the hook; 0..1: on the rope; > 1: landed). */
export const k15U = (i: number, p: number) => (k15Time(p) - 0.1 - i * 0.07) / 0.62;
/** k17: my swing, slowing as I pass over the traffic. */
export const k17U = (p: number) => 0.1 + 0.8 * speedRamp(p, [{ at: 0.5, width: 0.4, speed: 0.4 }]);
/** k19: slow motion as the leader clears the first gap. */
export const k19Time = (p: number) => speedRamp(p, [{ at: 0.38, width: 0.26, speed: 0.35 }]);

// ---------------------------------------------------------------- places (studs)
const A = TOWERS.A, B = TOWERS.B, Cc = TOWERS.C, D = TOWERS.D;
export function spots(world: World) {
  const S = world.street;
  return {
    // the hideout roof (A): the team at the avenue edge, me between them and the door
    team: [V(35.0, A.h, A.z - 3), V(35.6, A.h, A.z + 4.5), V(36.2, A.h, A.z - 9), V(36.0, A.h, A.z + 10)],
    meA: V(47, A.h, A.z + 1),
    // the swing across the avenue: from A's edge to B's edge
    swingFrom: (i: number) => V(32.5, A.h + 6.5, A.z - 3 + i * 3), swingTo: (i: number) => V(-31.5, B.h + 6.2, B.z + 6 - i * 3),
    landB: (i: number) => V(-38 - i * 2, B.h, B.z + 6 - i * 3),
    // City Hall's top: where we land, the terminal
    hall: V(HALL.x, HALL.top, HALL.z), termUser: V(HALL.x + 5.0, HALL.top, HALL.z + 6.0), spire: V(HALL.x, HALL.top + 26, HALL.z - 8),
    bench: S.benchSeat,
  };
}
/** The edge of D's roof where the leader shows me the contract and spreads her arms at the city (k22-k25). */
export const dEdge = () => V(D.x + 8, D.h, D.z - 15);

export type Perform = { me: Person; flash?: "day" | null; stopCars?: boolean };

export function perform(shot: Shot, local: number, p: number, cast: Cast, world: World): Perform {
  pending.length = 0;
  const out = performShot(shot, local, p, cast, world);
  keepApart(cast.all.filter((q) => q.rig.object.visible && !q.rig.object.userData.noKeep).map((q) => q.rig));
  livenFaces(cast);
  return out;
}

const DAY_KEYS = ["SCOREBOARD", "NMAP", "CITY TERMINAL", "OSINT", "WHOAMI", "STRINGS"];
function screensFor(id: string, p: number, world: World) {
  const n = +id.slice(1, 3), wave = id === "k21", nightCard = n >= 22 && n <= 34, day = n <= 10 || n >= 35;
  const big = n <= 2 ? "CITY TERMINAL" : n <= 7 ? "SCOREBOARD" : n <= 10 ? (id === "k08" && p < 0.3 ? "SCOREBOARD" : "TRYOUT") : n >= 35 ? "JOINED" : wave ? (p > 0.08 ? "CARD" : "SCOREBOARD") : nightCard ? "CARD" : "SCOREBOARD";
  world.big.show(big, p);
  world.screens.forEach((s, i) => {
    let key = day ? (id === "k08" && p > 0.3 + i * 0.03 ? "TRYOUT" : DAY_KEYS[i % DAY_KEYS.length]) : "SCOREBOARD";
    if (!day) { if (nightCard || id === "k20b") key = "CARD"; if (wave && p > 0.15 + s.delay * 0.9) key = "CARD"; if ((id === "k19" || id === "k20") && i >= 14 && p > 0.3 + (i - 14) * 0.12) key = "CARD"; }
    if (n >= 35 && i % 3 === 0) key = "JOINED";
    s.show(key, 0);
  });
  world.roofBoard.show(id === "k20" ? (p > 0.62 ? "CARD" : "SCOREBOARD") : n >= 21 && n <= 34 ? "CARD" : "SCOREBOARD", 0);
}

function performShot(shot: Shot, local: number, p: number, cast: Cast, world: World): Perform {
  const { hero, heroTeam, aiko, aikoN, tm1, tm2, tm3, members, grandma, baby, crowd } = cast, id = shot.id;

  shotStart = (shot as any).start ?? 0;
  { const who = (shot as any).speaker ?? SAYS[shot.id]; talk = who ? { who, words: WORDS[shot.id] ?? [] } : null; }
  anims = cast.anims ?? {};
  for (const q of cast.all) { q.rig.object.visible = false; q.rig.object.scale.setScalar(1); q.rig.object.rotation.set(0, 0, 0); q.rig.object.userData.noKeep = false; }
  for (const t of tags ?? []) if (t) t.visible = false;
  const W = world, S = spots(world), St = world.street, out: Perform = { me: hero, stopCars: false };
  const night = (shot as any).time === "night";
  // reset the props
  for (let i = 0; i < W.ropes.length; i++) W.setRope(i, null);
  for (const g of W.guns) g.visible = false;
  for (const d of [...W.laptops, ...W.phones]) { d.visible = false; d.scale.setScalar(1); }
  for (const c of W.cans) c.visible = false;
  W.card.visible = W.cardPassed.visible = false; W.dog.visible = false; W.dogPhone.visible = false; W.setSparks(null);
  W.myLaptop.visible = W.herLaptop.visible = !night;
  for (const [, m] of cast.masks) if (m) m.visible = true;
  if (cast.glasses) cast.glasses.visible = true; if (cast.headset) cast.headset.visible = true;
  screensFor(id, p, world);
  W.firewall.visible = true; W.firewall.children.forEach((b: any) => { b.position.copy(b.userData.home); b.rotation.set(0, b.userData.rot ?? 0, 0); });
  ((W.firewall.children[0] as any).material as THREE.MeshBasicMaterial).color.set(new THREE.Color("#ff9a2e").multiplyScalar(2.2));
  W.term.show(sekaiApp("CIPHER")!, 0);
  W.ctrlScreen.show(sekaiApp("LOGIN")!, 0);
  W.vendScreen.show(sekaiApp("SQLI")!, 0);
  for (const ph of W.phones) ph.show(sekaiApp(night ? (["k21", "k22"].includes(id) ? "CARD" : "SCOREBOARD") : id === "k08" && p > 0.3 ? "TRYOUT" : "SCOREBOARD")!, 0);

  const stand = (q: Person, at: THREE.Vector3, rot: number, layers: Layer[], face: string, t = local) => { place(q, at.x, at.z, rot, at.y); act(q, layers.length ? layers : [{ clip: C.idle }], t, face, at.y); };
  // the rest of the team standing behind the three (the later roofs): a loose row further back
  const backRow = (o: THREE.Vector3, rot: number, layers: (i: number) => Layer[], face: string) => members.forEach((q, i) =>
    stand(q, o.clone().add(V(-1.5 + i * 2.4, 0, -3.2 - (i % 2) * 1.6)), rot + 0.15 * ((i % 3) - 1), layers(i), face));
  const beat = (...k: [number, string][]) => k.reduce((f, [at, face]) => (p >= at ? face : f), k[0][1]);
  // the café: sitting facing the laptop (+X)
  const cafeSit = (q: Person, at: THREE.Vector3, layers: Layer[], face: string, turn = 0) => { place(q, at.x, at.z, PI / 2 + turn); act(q, [{ clip: C.sit }, ...layers], local, face, St.cafe.seatY, ON_SEAT); };
  // a phone held up with a screen on it
  const showPhone = (q: Person, i: number, key: string, o: any = {}) => { const ph = W.phones[i]; ph.show(sekaiApp(key)!, p); ph.visible = true; holdDevice(ph, q.rig, { toward: "camera", ...o }); };
  // the crowd: everyone with a phone (and some with laptops)
  const crowdAt = (spotsFn: (i: number) => THREE.Vector3, rot: (i: number) => number, layers: (i: number) => Layer[], faces: string[], props = true) => crowd.forEach((q, i) => {
    const at = spotsFn(i); stand(q, at, rot(i), layers(i), faces[i % faces.length]);
    if (!props) return;
    if (i < 8 && i % 2 === 0) { const l = W.laptops[2 + i / 2]; useDevice(l, q.rig, { drop: 0.2 }); }
    else { const ph = W.phones[Math.min(9, 1 + (i >> 1))]; ph.visible = true; holdDevice(ph, q.rig, { toward: "self" }); }
  });
  // the café screens
  const myKey: Record<string, string> = { k05: "MY RANK", k06: "MY STATS", k07: "HINT", k07a: "HINT", k07b: "HINT", k07c: "HINT", k07d: "HINT", k08: "TRYOUT", k09: "TRY1", k10: "TRY2", k10b: "TRY3", k10c: "ADDRESS" };
  W.myLaptop.show(sekaiApp(myKey[id] ?? "MY RANK")!, p); W.herLaptop.show(sekaiApp(id === "k35" ? "JOINED" : "HINT")!, p);
  // her chair: at her own table, or (k07b on) slid over beside me at my table, "can you sit a little closer?"
  const herChair = St.cafe.chairs[1], beside = St.cafe.me.clone().add(V(0, 0, 2.7));
  herChair.position.z = St.cafe.her.z;
  const herSeat = (k: number) => { const s = St.cafe.her.clone().lerp(beside, k); herChair.position.z = s.z; return s; };
  const atCafe = (me: Person, meLayers: Layer[], meFace: string, her?: { layers: Layer[]; face: string; turn?: number; k?: number }, turn = 0) => {
    cafeSit(me, St.cafe.me, meLayers, meFace, turn);
    if (her) cafeSit(aiko, herSeat(her.k ?? 0), her.layers, her.face, her.turn ?? 0);
  };
  // people walking on the far (west) sidewalk, both ways
  const passers = () => crowdAt((i) => { const dir = i % 2 ? 1 : -1, z = 80 - i * 7 + dir * local * 4.2; return V(-CITY.half - 3 - (i % 3) * 2.4, CITY.curb, z); }, (i) => (i % 2 ? 0 : PI), (i) => [{ clip: C.walk, at: -i * 0.21 }], ["neutral", "happy", "determined", "smug"], true);

  switch (id) {
    // ------------------------------------------------ the day street
    case "k01": {
      out.stopCars = true;
      crowdAt((i) => { const dir = i % 2 ? 1 : -1, row = i % 3, x = -16 + ((i * 5.3) % 30) + dir * local * 3.6; return V(x, Math.abs(x) > CITY.half ? CITY.curb : 0, CITY.zebra - 2.4 + row * 2.4); },
        (i) => (i % 2 ? PI / 2 : -PI / 2), (i) => [{ clip: C.walk, at: -i * 0.17 }], ["determined", "smug", "happy", "neutral", "grin"]);
      break;
    }
    case "k02": {
      // grandma and the baby side by side on the bench (both hacking), the dog at their feet with a phone
      const b = S.bench;
      place(grandma, b.x, b.z - 1.3, -PI / 2); act(grandma, [{ clip: C.sit }, { clip: C.type }], local, faceOf(shot, "grandma", "smug"), b.y, ON_SEAT);
      place(baby, b.x, b.z + 1.4, -PI / 2); baby.rig.object.scale.setScalar(0.55); act(baby, [{ clip: C.sit }, { clip: C.type, at: 0.2 }], local, faceOf(shot, "baby", "laugh"), b.y, ON_SEAT);
      const lg = W.laptops[0], lb = W.laptops[1];
      lg.show(sekaiApp("NMAP")!, p); lb.show(sekaiApp("WHOAMI")!, p);
      // (blockrig/video useDevice: the keyboard under their hands, the screen turned to them)
      for (const [q, l, k] of [[grandma, lg, 0.75], [baby, lb, 0.45]] as const) useDevice(l, q.rig, { scale: k });
      W.dog.visible = true; W.dog.position.set(b.x - 4.6, CITY.curb, b.z + 6.2); W.dog.rotation.set(0, PI * 0.85, 0);
      W.dogPhone.visible = true; W.dogPhone.show(sekaiApp("OSINT")!, p); W.dogPhone.position.set(b.x - 4.4, CITY.curb + 0.1, b.z + 4.3); W.dogPhone.rotation.set(-PI / 2, 0, PI * 0.1); W.dogPhone.scale.setScalar(0.75);
      passers();
      break;
    }
    case "k03": {
      // everyone stops on the crossing and looks up at the big billboard (west, above the side street)
      const look = V(-36, 46, 6);
      crowdAt((i) => V(-11 + (i % 6) * 4.4 + (i > 5 ? 1.8 : 0), 0, CITY.zebra - 3 + (i > 5 ? 4 : 0) + (i % 2) * 0.8), (i) => facing(V(-11 + (i % 6) * 4.4, 0, CITY.zebra), look) + ((i % 3) - 1) * 0.15,
        (i) => [{ clip: C.idle, at: -i * 0.3 }, { clip: C.lookUp, fade: 0.3 + i * 0.03 }], ["shocked", "happy", "determined", "happy", "grin", "neutral"], false);
      stand(hero, V(4, 0, CITY.zebra + 1.2), facing(V(4, 0, CITY.zebra), look), [{ clip: C.idle }, { clip: C.lookUp }], faceOf(shot, "hero", "happy"));
      out.stopCars = true;
      break;
    }
    case "k04": { out.stopCars = true; break; }
    case "k05": case "k06": {
      atCafe(hero, id === "k06" && p > 0.6 ? [{ clip: C.shrug, fade: 0.2 }] : [{ clip: C.type }], id === "k06" ? beat([0, "deadpan"], [0.6, "smug"]) : faceOf(shot, "hero", "embarrassed"));
      cafeSit(aiko, St.cafe.her, [{ clip: C.type }], "neutral", 0);
      passers();
      break;
    }
    case "k07": {
      atCafe(hero, [{ clip: C.point, weight: p > 0.5 ? 0.8 : 0 }], beat([0, "happy"], [0.5, "grin"]), { layers: [{ clip: C.lean, weight: 0.7 }, { clip: C.point, weight: p < 0.5 ? 0.8 : 0 }], face: faceOf(shot, "aiko", "happy"), turn: -0.9 }, 0.6);
      passers();
      break;
    }
    case "k07a": { // she asks, leaning over, a little shy
      atCafe(hero, [{ clip: C.type }], faceOf(shot, "hero", "happy"), { layers: [{ clip: C.lean, weight: 0.7 }, { clip: C.point, weight: 0.5 }], face: faceOf(shot, "aiko", "embarrassed"), turn: -0.9 }, 0.6);
      passers();
      break;
    }
    case "k07c": case "k07d": { // she cuts in softly, right beside me now; I freeze
      atCafe(hero, [{ clip: C.point, weight: id === "k07d" ? 0 : 0.4 }], faceOf(shot, "hero", "shocked"), { layers: [{ clip: C.lean, weight: id === "k07d" ? 0 : 0.25 }], face: faceOf(shot, "aiko", "embarrassed"), turn: -0.75, k: 1 }, 0.35);
      passers();
      break;
    }
    case "k07b": { // she leans in closer, a little shy; I keep explaining
      atCafe(hero, [{ clip: C.point, weight: p < 0.4 ? 0.8 : 0 }], beat([0, "grin"], [0.4, "happy"], [0.7, "nervous"]), { layers: [{ clip: C.lean, weight: 0.5 * (1 - easeInOut(clamp01(p / 0.45))) }], face: "embarrassed", turn: -1.1 + 0.35 * easeInOut(clamp01(p / 0.45)), k: easeInOut(clamp01(p / 0.45)) }, 0.6 - 0.25 * easeInOut(clamp01(p / 0.45)));
      passers();
      break;
    }
    case "k08": {
      atCafe(hero, [{ clip: C.gasp, weight: 0.8 }], faceOf(shot, "hero", "shocked"), { layers: [{ clip: C.type }], face: "smug" }, 0.4);
      passers();
      break;
    }
    case "k09": case "k10": case "k10b": case "k10c": {
      atCafe(hero, id === "k10b" ? [{ clip: C.type, weight: p < 0.3 ? 1 : 0.3 }] : [{ clip: C.type }], id === "k10b" ? beat([0, "shocked"], [0.35, "grin"]) : faceOf(shot, "hero"), { layers: [{ clip: C.type }], face: "smug", turn: -0.4 });
      passers();
      break;
    }
    // ------------------------------------------------ midnight, the hideout roof
    case "k11": {
      const from = W.roof.aDoor.clone(), to = from.clone().add(V(-7, 0, -2)), at = from.clone().lerp(to, easeInOut(clamp01(p * 1.2)));
      stand(hero, at, facing(from, to), [{ clip: p < 0.85 ? C.walk : C.idle, speed: 0.7 }], faceOf(shot, "hero", "scared"));
      break;
    }
    case "k12": case "k13": case "k14": {
      const team = [aikoN, tm1, tm2, tm3];
      const meAt = S.meA.clone().add(V(id === "k12" ? 0 : -3, 0, 0));
      stand(hero, meAt, -PI / 2, id === "k13" && p > 0.35 ? [{ clip: C.holdUp, weight: 0.8 }] : [{ clip: C.gasp, weight: id === "k14" ? 1 : 0.6 }], faceOf(shot, "hero", "shocked"));
      if (id === "k13" && p > 0.35) { inHand(W.card, hero, "RightHand", V(0, 0.4, 0.3)); W.card.rotation.set(-0.3, hero.rig.object.rotation.y + PI, 0); }
      // close together on the edge in k12 / k13 (all four fit a vertical frame), spread out for the run in k14
      const midZ = S.team.reduce((m, v) => m + v.z, 0) / 4;
      team.forEach((q, i) => {
        const at = S.team[i].clone(); if (id !== "k14") at.z = midZ + (at.z - midZ) * 0.55;
        if (id === "k14") {
          // they turn and run off the edge, one after another, and drop out of sight
          const t0 = i * 0.16, u = (p - t0) / 0.5;
          if (u < 0) { stand(q, at, -PI / 2, [{ clip: C.idle }], "determined"); return; }
          const run = clamp01(u / 0.5), air = Math.max(0, u - 0.5) * shot.dur * 0.5;
          const x = at.x + 3 - 5.5 * run - air * 12, y = A.h + (air > 0 ? 7 * air - 16 * air * air : 0);
          stand(q, V(x, A.h, at.z), -PI / 2, air > 0 ? [{ clip: C.leap }] : [{ clip: C.sprint, at: -i * 0.1 }], "determined");
          if (air > 0) { q.rig.object.position.y = y; q.rig.object.userData.noKeep = true; }
          if (y < A.h - 25) q.rig.object.visible = false;
          return;
        }
        stand(q, at, PI / 2 + (i === 0 ? 0 : i % 2 ? -0.25 : 0.25), i === 0 && id === "k13" ? [{ clip: C.idle }, { clip: C.flick, at: 0.1 * shot.dur }] : i === 0 ? [{ clip: C.idle }, { clip: C.smug, weight: 0.6 }] : [{ clip: C.idle, at: -i * 0.4 }, { clip: gestures.crossArms, weight: i === 2 ? 0.9 : 0 }],
          q === aikoN ? faceOf(shot, "aiko", "smug") : "smug");
      });
      // their usernames pop out of their heads one after another, and stay while she throws the card
      // (staggered heights, so long names side by side don't overlap; only in k12, not over k13's close-ups)
      // the rest of the team: a masked row behind the four (k12, k13), then off the edge after them (k14)
      members.forEach((q, i) => {
        const at = V(S.team[0].x - 4.2 - (i % 2) * 1.0, A.h, midZ + (i - 3) * 2.0);
        if (id === "k14") {
          const t0 = 0.12 + i * 0.06, u = (p - t0) / 0.5;
          if (u < 0) { stand(q, at, -PI / 2, [{ clip: C.idle }], "determined"); return; }
          const run = clamp01(u / 0.5), air = Math.max(0, u - 0.5) * shot.dur * 0.5;
          const x = at.x + 3 - 8.5 * run - air * 12, y = A.h + (air > 0 ? 7 * air - 16 * air * air : 0);
          stand(q, V(x, A.h, at.z), -PI / 2, air > 0 ? [{ clip: C.leap }] : [{ clip: C.sprint, at: -i * 0.1 }], "determined");
          if (air > 0) { q.rig.object.position.y = y; q.rig.object.userData.noKeep = true; }
          if (y < A.h - 25) q.rig.object.visible = false;
          return;
        }
        stand(q, at, PI / 2 + 0.2 * ((i % 3) - 1), [{ clip: C.idle, at: -i * 0.37 }, { clip: gestures.crossArms, weight: i % 3 === 1 ? 0.9 : 0 }], "smug");
      });
      // usernames: the four first, then the row behind (higher, so the two rows' names don't overlap)
      if (id === "k12") { const tg = teamTags(W);
        team.forEach((q, i) => tg[i] && placeTag(tg[i]!, q.rig, local, { from: 0.25 + i * 0.18, lift: 0.5 + (i % 2) * 0.9 }));
        members.forEach((q, i) => tg[4 + i] && placeTag(tg[4 + i]!, q.rig, local, { from: 0.85 + i * 0.1, lift: 1.9 + (i % 2) * 0.9 })); }
      if (id === "k13" && p <= 0.35) {
        // the card spins from her fingers across the roof into my hand
        const from = hand(aikoN), to = hand(hero).add(V(0, 0.4, 0)), u = clamp01((p - 0.1) / 0.25), at = from.lerp(to, u); at.y += Math.sin(u * PI) * 1.4;
        W.card.visible = true; W.card.position.copy(at); W.card.rotation.set(0.4, u * 14, 0.2);
      }
      break;
    }
    case "k15": {
      // the team fires its hooks into the crane's jib and swings across the avenue one after another: a real
      // pendulum under the jib (blockrig/video pendulum), the body along the rope, slow motion through the bottom,
      // then a release over B's roof and a running landing
      const team = [aikoN, tm1, tm2, tm3], anchor = W.roof.anchorAB, t = k15Time(p) * shot.dur;
      team.forEach((q, i) => {
        const u = k15U(i, p), a = S.swingFrom(i), b = S.swingTo(i);
        if (u < 0) { // aim, fire: the hook flies up to the jib
          stand(q, V(34.5 + 0.8 * clamp01(1 + u * 3), A.h, a.z), -PI / 2, [{ clip: C.aimUp }], "determined"); inHand(W.guns[i], q, "RightHand", V(0, 0, 0.6));
          const h = hand(q); W.setRope(i, h, h.clone().lerp(anchor, clamp01(1 + u * 5))); return;
        }
        if (u <= 1) { const s = pendulum(anchor, a, b, u); hang(W, i, q, s.grip, s.heading, anchor, t, "determined"); return; }
        // let go at the top of the arc: a short flight onto B's roof, then running
        const end = pendulum(anchor, a, b, 1), fly = (u - 1) * 0.62 * shot.dur, hit = 0.28;
        if (fly < hit) { const at = releaseArc(end.grip, end.vel.clone().normalize().multiplyScalar(14).add(V(0, 6, 0)), fly); stand(q, V(at.x, B.h, at.z), -PI / 2, [{ clip: C.leap }], "determined"); q.rig.object.position.y = Math.max(B.h, at.y - 4.5); q.rig.object.userData.noKeep = true; return; }
        const land = releaseArc(end.grip, end.vel.clone().normalize().multiplyScalar(14).add(V(0, 6, 0)), hit), run = clamp01((fly - hit) / 0.8);
        stand(q, V(land.x, B.h, land.z).lerp(S.landB(i), run), -PI / 2, [{ clip: C.sprint }], "determined");
      });
      break;
    }
    case "k16": {
      // a spare hook: I run at the edge and jump, toward the camera
      const from = V(46, A.h, A.z + 1), edge = V(34.5, A.h, A.z + 1);
      if (p < 0.55) stand(hero, from.clone().lerp(edge, easeInOut(clamp01(p / 0.55))), -PI / 2, [{ clip: C.sprint }], faceOf(shot, "hero", "scared"));
      else { const u = (p - 0.55) / 0.45, at = edge.clone().add(V(-5 * u, 3 * Math.sin(u * PI * 0.7), 0)); stand(hero, V(at.x, A.h, at.z), -PI / 2, [{ clip: C.leap }], "panic"); hero.rig.object.position.y = at.y; hero.rig.object.userData.noKeep = true; }
      inHand(W.guns[4], hero, "RightHand", V(0, 0, 0.5));
      break;
    }
    case "k17": {
      // my swing: the same pendulum under the jib, flailing, slowing over the traffic
      const a = S.swingFrom(1), b = S.swingTo(1), s = pendulum(W.roof.anchorAB, a, b, k17U(p));
      hang(W, 0, hero, s.grip, s.heading, W.roof.anchorAB, local, faceOf(shot, "hero", "scared"), true);
      break;
    }
    case "k18": {
      // I hit the roof, tumble and end flat on my back; the team runs past
      const a = S.swingFrom(1), b = S.swingTo(1), land = V(b.x - 2, B.h, b.z), stop = V(b.x - 10, B.h, b.z - 1);
      if (p < 0.22) { const s = pendulum(W.roof.anchorAB, a, b, 0.9 + 0.1 * (p / 0.22)); hang(W, 0, hero, s.grip, s.heading, W.roof.anchorAB, local, "scared", true); }
      else {
        const u = clamp01((p - 0.22) / 0.4), at = land.clone().lerp(stop, 1 - Math.pow(1 - u, 2));
        place(hero, at.x, at.z, -PI / 2, B.h); act(hero, [{ clip: C.sprawl }], local, faceOf(shot, "hero", "dazed"), 0, []);
        hero.rig.object.rotation.order = "YXZ"; hero.rig.object.rotation.set(-PI / 2, -PI / 2 + (1 - u) * 6.3, 0);
        hero.rig.object.position.y = B.h + 0.9 + Math.abs(Math.sin(u * PI * 2)) * (1 - u) * 1.5;
        hero.rig.object.userData.noKeep = true;
      }
      [aikoN, tm1, tm2].forEach((q, i) => stand(q, V(-46 - i * 2.5, B.h, B.z + 14 - i * 3 - p * 22), PI, [{ clip: C.sprint, at: -i * 0.13 }], "determined"));
      break;
    }
    case "k19": {
      // the team runs south across B, C, D, leaping the gaps
      const team = [aikoN, tm1, tm2, tm3], zStart = B.z + 8, zEnd = D.z - 4, pt = k19Time(p);
      team.forEach((q, i) => {
        const z = zStart + (zEnd - zStart) * clamp01(pt * 1.05 - i * 0.05) + i * 3, x = -42 + (i % 2) * 5;
        const roofH = z > B.z - B.w / 2 ? B.h : z > Cc.z - Cc.w / 2 ? Cc.h : D.h;
        let y = roofH; for (const gz of [B.z - B.w / 2 - 3, Cc.z - Cc.w / 2 - 3]) { const d = (z - gz) / 8; if (Math.abs(d) < 1) y = Math.max(y, Math.max(B.h, Cc.h, D.h) + 3 * (1 - d * d)); }
        const air = y > roofH + 0.5;
        stand(q, V(x, roofH, z), PI, air ? [{ clip: C.leap }] : [{ clip: C.sprint, at: -i * 0.11 }], q === aikoN ? faceOf(shot, "aiko", "determined") : "determined");
        if (air) { q.rig.object.position.y = y; q.rig.object.userData.noKeep = true; }
      });
      stand(hero, V(-38, B.h, B.z + 14 - p * 16), PI, [{ clip: C.sprint }], "scared");
      break;
    }
    case "k20": {
      const box = V(D.x + 6, D.h, D.z - 14), r = PI / 2 + 0.6, at = box.clone().add(V(Math.sin(r) * 2.8, 0, Math.cos(r) * 2.8));
      stand(tm1, at, r + PI, [{ clip: C.type }], "smug");
      W.ctrlScreen.show(sekaiApp("LOGIN")!, p);
      stand(aikoN, at.clone().add(V(2.4, 0, -3.2)), facing(at.clone().add(V(2.4, 0, -3.2)), box), [{ clip: C.idle }, { clip: gestures.crossArms }], faceOf(shot, "aiko", "smug"));
      stand(hero, at.clone().add(V(4.5, 0, 3.5)), facing(at.clone().add(V(4.5, 0, 3.5)), box), [{ clip: C.gasp, weight: 0.5 }], "shocked");
      break;
    }
    // ------------------------------------------------ the street at night
    case "k20b": {
      const v = (W.vendScreen.parent as THREE.Object3D).position;
      crowdAt((i) => V(v.x + 5 + (i % 4) * 1.9, CITY.curb, v.z - 6 + Math.floor(i / 4) * 3.6 + (i % 2) * 0.6), () => -PI / 2,
        (i) => [{ clip: C.idle, at: -i * 0.2 }, { clip: i % 3 ? C.cheer : C.gasp, weight: 0.8, at: -i * 0.1 }], ["laugh", "shocked", "grin"], false);
      W.cans.forEach((c, i) => { const r = rng(100 + i), t = (local * 1.6 + r() * 1.2) % 1.2; c.visible = p < 0.6; c.position.set(v.x + 1.4 + t * (4 + r() * 6), CITY.curb + 3.2 + t * 7 - 9 * t * t, v.z + (r() - 0.5) * 6 * t); c.rotation.set(t * 9, r() * 6, t * 5); });
      out.stopCars = p < 0.6;
      break;
    }
    case "k21": {
      crowdAt((i) => V(CITY.half + 2 + (i % 4) * 2.2, CITY.curb, 30 - Math.floor(i / 4) * 5 - (i % 2) * 1.3), () => -PI / 2 + 0.3, (i) => [{ clip: C.idle, at: -i * 0.3 }, { clip: C.lookUp, fade: 0.3 }], ["shocked", "happy", "grin"], false);
      break;
    }
    // ------------------------------------------------ "this is a crime!" on D's roof
    case "k22": case "k23": case "k24": case "k25": {
      const herAt = dEdge(), meAt = herAt.clone().add(id === "k24" || id === "k25" ? V(5, 0, 1) : V(3.2, 0, 4.6));
      if (id === "k24") stand(aikoN, herAt, PI, [{ clip: C.spread }], faceOf(shot, "aiko", "grin"));
      else stand(aikoN, herAt, facing(herAt, meAt), id === "k23" ? [{ clip: C.showPhone }] : [{ clip: C.idle }, { clip: gestures.crossArms, weight: 0.8 }], faceOf(shot, "aiko", "smug"));
      if (id === "k23") showPhone(aikoN, 0, "CONTRACT", { out: 0.2 });
      stand(hero, meAt, id === "k24" || id === "k25" ? PI + 0.3 : facing(meAt, herAt), id === "k22" ? [{ clip: C.handsHead }] : [{ clip: C.idle }], id === "k22" ? "panic" : faceOf(shot, "hero", "shocked"));
      [tm1, tm2, tm3].forEach((q, i) => stand(q, herAt.clone().add(V(-4 - i * 3.2, 0, 2 + i * 1.5)), PI + 0.2 * (i - 1), [{ clip: C.idle, at: -i * 0.5 }], "smug"));
      backRow(herAt.clone().add(V(-6, 0, 7)), PI, (i) => [{ clip: C.idle, at: -i * 0.5 }], "smug");
      break;
    }
    // ------------------------------------------------ City Hall's top
    case "k26": {
      // the (orange) firewall floods Sekai cyan and shatters; the team swings in from the dark and lands
      const k = clamp01((p - 0.3) / 0.55), H = S.hall;
      ((W.firewall.children[0] as any).material as THREE.MeshBasicMaterial).color.set(new THREE.Color(p < 0.3 ? "#ff9a2e" : Math.floor(local * 14) % 2 ? "#00e5ea" : "#ff9a2e").multiplyScalar(2.2));
      W.firewall.children.forEach((b: any) => { const d = b.userData.dir as THREE.Vector3, sp = b.userData.spin as THREE.Vector3, t = k * 1.4;
        b.position.copy(b.userData.home).addScaledVector(d, t * 30); b.position.y -= 18 * t * t; b.rotation.set(sp.x * t * 9, (b.userData.rot ?? 0) + sp.y * t * 6, sp.z * t * 9); });
      [aikoN, tm1, tm2, tm3, hero].forEach((q, i) => {
        const a = V(H.x - 30 + i * 12, H.y + 34, H.z + 60), b = V(H.x - 6 + i * 3, H.y + 5, H.z + 8 - (i % 2) * 3), u = (p - 0.12 - i * 0.07) / 0.5;
        if (u < 0) return;
        if (u <= 1) { const sw = pendulum(S.spire, a, b, u); hang(W, i, q, sw.grip, sw.heading, S.spire, local, "determined", q === hero); return; }
        stand(q, V(b.x, H.y, b.z), PI, [{ clip: C.idle }], q === aikoN ? faceOf(shot, "aiko", "determined") : q === hero ? "scared" : "determined");
      });
      break;
    }
    case "k27": case "k28": case "k29": case "k30": {
      W.firewall.visible = false;
      const T = S.termUser, aside = T.clone().add(V(-3.8, 0, -1.6)), aikoAt = id === "k27" ? T : aside;
      stand(aikoN, aikoAt, id === "k27" ? 0.35 : facing(aikoAt, T) + 0.3, id === "k27" ? [{ clip: C.idle }, { clip: C.handsHead, weight: 0.6 }] : [{ clip: C.idle }], faceOf(shot, "aiko", id === "k27" ? "sad" : id === "k30" ? "happy" : "shocked"));
      const meFrom = T.clone().add(V(-1.5, 0, -6)), meAt = id === "k27" ? T.clone().add(V(-4.5, 0, -4.5)) : id === "k28" ? meFrom.lerp(T, easeInOut(clamp01(p * 1.3))) : id === "k30" ? T.clone().add(V(-5, 0, 3)) : T;
      stand(hero, meAt, id === "k30" ? PI / 4 : id === "k27" ? facing(meAt, T) : 0.35, id === "k28" && p < 0.75 ? [{ clip: C.walk }] : id === "k29" ? [{ clip: C.type, speed: 2.2 }] : id === "k30" ? [{ clip: C.fists }] : [{ clip: C.idle }],
        id === "k30" ? faceOf(shot, "hero", "laugh") : faceOf(shot, "hero", "determined"));
      [tm1, tm2, tm3].forEach((q, i) => stand(q, T.clone().add(V(-9 + i * 3.3, 0, -6.5 - (i % 2) * 2)), 0.2 * (1 - i), id === "k30" ? [{ clip: C.cheer, at: -i * 0.15 }] : [{ clip: C.idle, at: -i * 0.4 }], id === "k30" ? "happy" : "shocked"));
      backRow(T.clone().add(V(-10, 0, -6.5)), 0.2, (i) => id === "k30" ? [{ clip: C.cheer, at: -i * 0.15 }] : [{ clip: C.idle, at: -i * 0.4 }], id === "k30" ? "happy" : "shocked");
      W.term.show(sekaiApp(id === "k29" ? "DECODE" : id === "k30" ? "FLAG" : "CIPHER")!, id === "k29" || id === "k30" ? p : 0);
      if (id === "k30") W.setSparks(W.flag.position.clone(), local - 0.2);
      break;
    }
    case "k31": case "k32": case "k33": case "k34a": case "k34": case "k34b": case "k34c": {
      W.firewall.visible = false; W.term.show(sekaiApp("FLAG")!, 1);
      // a step back from the terminal, so the cameras on the open side see us both
      const T = S.termUser, meAt = T.clone().add(V(-2, 0, -4)), herAt = meAt.clone().add(id === "k34c" ? V(-2.5, 0, 1.0) : V(-3.6, 0, 1.4)); // k34c: she steps in close
      const mk = cast.masks.get(aikoN); if (mk) mk.visible = id === "k31" ? local < 0.72 : false;
      if (id === "k34a" || (id === "k34" && p < 0.32)) { // the flashback: the café, me explaining, her nodding
        out.flash = "day"; W.myLaptop.visible = W.herLaptop.visible = true; W.myLaptop.show(sekaiApp("HINT")!, 0);
        atCafe(hero, [{ clip: C.point, weight: 0.8 }], "happy", { layers: [{ clip: C.nod }, { clip: C.lean, weight: 0.6 }], face: id === "k34a" ? faceOf(shot, "aiko", "happy") : "happy", turn: -0.9 }, 0.6);
        break;
      }
      stand(aikoN, herAt, facing(herAt, meAt), id === "k31" ? [{ clip: C.idle }, { clip: C.unmask }] : id === "k33" ? [{ clip: C.selfie, weight: 0.85 }] : id === "k34b" ? [{ clip: C.point, weight: 0.7 }] : id === "k34c" ? [{ clip: C.idle }, { clip: C.nod, weight: 0.5 }] : [{ clip: C.idle }],
        id === "k33" ? "wink" : faceOf(shot, "aiko", "happy"));
      if (id === "k33") showPhone(aikoN, 0, "AUTHOR");
      if (id === "k34") { place(hero, meAt.x, meAt.z, facing(meAt, herAt), HALL.top); act(hero, [{ clip: C.groundSit }], local, faceOf(shot, "hero", "dazed"), HALL.top, []); hero.rig.object.position.y = HALL.top - 1.9 + 2.2 * Math.max(0, 1 - (p - 0.32) * 8); }
      else stand(hero, meAt, facing(meAt, herAt), id === "k34b" ? [{ clip: C.holdUp, weight: 0.7 }] : [{ clip: C.idle }, { clip: C.gasp, weight: 0.5 }], faceOf(shot, "hero", "shocked"));
      if (id === "k34b") { const c = p > 0.5 ? W.cardPassed : W.card; inHand(c, hero, "RightHand", V(0, 0.45, 0.3)); c.rotation.set(-0.2, hero.rig.object.rotation.y + PI + (p > 0.42 && p < 0.58 ? ((p - 0.42) / 0.16) * PI : 0), 0); }
      if (id !== "k34c") [tm1, tm2, tm3].forEach((q, i) => stand(q, T.clone().add(V(-9 + i * 3.3, 0, -6.5 - (i % 2) * 2)), 0.3, [{ clip: C.idle, at: -i * 0.4 }, { clip: C.cheer, weight: id === "k32" ? 0.6 : 0 }], "happy")); // k34c: just the two of us
      if (id !== "k34c") backRow(T.clone().add(V(-10, 0, -6.5)), 0.3, (i) => [{ clip: C.idle, at: -i * 0.4 }, { clip: C.cheer, weight: id === "k32" ? 0.6 : 0 }], "happy");
      break;
    }
    // ------------------------------------------------ the morning after
    case "k35": {
      out.me = heroTeam; if (cast.headset) cast.headset.visible = false; W.myLaptop.visible = W.herLaptop.visible = false;
      cafeSit(heroTeam, St.cafe.me, [{ clip: C.idle }], faceOf(shot, "hero", "happy"), 0.45);
      cafeSit(aiko, St.cafe.her, [{ clip: C.idle }], faceOf(shot, "aiko", "happy"), -0.7);
      passers();
      break;
    }
    case "k36": {
      out.me = heroTeam; W.myLaptop.visible = W.herLaptop.visible = false;
      cafeSit(heroTeam, St.cafe.me, [{ clip: C.selfie }], faceOf(shot, "hero", "smug"), 0.3);
      cafeSit(aiko, St.cafe.her, [{ clip: C.type }], "smug", -0.4);
      showPhone(heroTeam, 0, "MY CHALL", { out: 0.3 });
      passers();
      break;
    }
  }
  return out;
}
