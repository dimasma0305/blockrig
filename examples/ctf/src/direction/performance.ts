// Per-shot staging: where everyone stands, what they play, their faces, IK, tags and the world's state.
// Everything is computed from the shot and the time, so any frame can be rendered on its own.
import * as THREE from "three";
import type { Cast, Person } from "../cast/characters";
import type { Shot } from "../kit";
import type { WorldState } from "../world/World";
import { poseAt, groundRig, FEET, type Layer, lookAt, talkBeats, placeTag, useDevice, walkAlong, V, smooth } from "blockrig/video";
import * as C from "../cast/clips";
import { clamp01, easeInOut, easeOut } from "blockrig/video";
import { BAKERY, SCHOOL, HERO_STREET, PX, VAULT, TERMINAL, BARRIER_Z, LANES } from "../world/layout";
import { SHOTS, wordsOf } from "../story";

const PI = Math.PI;
const at = (id: string) => SHOTS.find((s) => s.id === id)!;
export function place(p: Person, x: number, z: number, rotY: number) { p.rig.object.visible = true; p.rig.object.position.set(x, 0, z); p.rig.object.rotation.set(0, rotY, 0); }
export function act(p: Person, layers: Layer[], t: number, expr?: string) {
  poseAt(p.rig, layers, t);
  if (p.faceSets) { // Roblox face accessories: show the set for this emotion
    const show = new Set(p.faceSets[expr ?? "neutral"] ?? p.faceSets.neutral ?? []);
    for (const set of Object.values(p.faceSets)) for (const o of set) o.visible = show.has(o);
  }
  groundRig(p.rig, 0, FEET, { preserveLift: layers.some(l => l.clip === C.celebrate || l.clip === C.jog.clip || l.clip === C.cheer) });
}
// Keep both bends inside the open strip beside the barrier. Approach the typing mark facing the terminal.
const approach = [V(PX + 9, 0, BARRIER_Z + 3), V(PX + 8.2, 0, BARRIER_Z + 0.9),
  V(PX + 0.5, 0, BARRIER_Z + 0.9), V(TERMINAL.x, 0, TERMINAL.z + 1.6)];

// Integrate a short acceleration and braking interval with steady travel between them.
function progress(p: number, ramp = 0.13): number {
  if (p > 1 - ramp) return 1 - progress(1 - p, ramp);
  return (p < ramp ? p * p / (2 * ramp) : p - ramp / 2) / (1 - ramp);
}

export function emptyState(): WorldState {
  return { attackTime: 0, receipt: 0, sql: 0, schoolGlitch: 0, hits: [], alarm: 0, flicker: 0, shatter: 0, beams: [], drones: 0, dronesFall: 0, sparks: [], vaultOpen: 0, confetti: -1, heroRank: "last", screen: 0, screenReveal: 0, streetSource: 0 };
}

// the attack on the dome (shot s07 onwards): hit points on the dome surface, at fixed times
function domePoint(az: number, el: number) { return new THREE.Vector3(PX + Math.sin(az) * Math.cos(el) * VAULT.radius, Math.sin(el) * VAULT.radius, VAULT.z + Math.cos(az) * Math.cos(el) * VAULT.radius); }
const HITS = [0.15, 0.32, 0.5, 0.7, 0.9, 1.1, 1.3, 1.5, 1.7, 1.9].map((t, i) => ({ t, p: domePoint(-0.7 + (i % 5) * 0.35, 0.35 + (i % 3) * 0.18) }));

export function perform(shot: Shot, local: number, p: number, time: number, cast: Cast): { state: WorldState; focus: THREE.Vector3 } {
  const s = emptyState(), { hero, baker, kids, pros, crowd, all } = cast, walkers = new Set<Person>();
  for (const q of all) { q.rig.object.visible = false; q.tag.visible = false; if (q.laptop) q.laptop.visible = false; }
  for (const c of hero.rig.ikControls) c.enabled = false;
  cast.winner.visible = false;
  const id = shot.id, street = ["s01", "s02", "s03", "s04", "s14"].includes(id);
  const focus = new THREE.Vector3(), words = wordsOf(id);
  const rank = words.find(w => /^rank/i.test(w.word))?.start ?? 0.8;
  const payoff = words[words.length - 1]?.start ?? shot.dur * 0.72;

  if (street && id !== "s14") {
    // townsfolk walking both ways along the pavements: one lane per direction (layout.ts LANES) and one speed per
    // lane, so nobody walks through anybody (npm run collide checks it)
    crowd.forEach((c, i) => {
      const dir = i % 2 ? 1 : -1, side = i % 4 < 2 ? 1 : -1, speed = 3.2 + (i % 4) * 0.25;
      // Keep walkers on the far pavement for the whole close-up. Nobody disappears mid-step.
      if ((id === "s02" && side > 0) || (["s03", "s04"].includes(id) && side < 0)) return;
      const z = ((((time * speed * dir + i * 9.3) % 84) + 84) % 84) - 60;
      place(c, side * (dir > 0 ? LANES.outer : LANES.inner), z, dir > 0 ? 0 : PI);
      act(c, [C.steps.layer(c.rig, time * speed + i * 1.17)], time);
      walkers.add(c);
    });
    place(baker, BAKERY.x + 0.9, BAKERY.z, -PI / 2); act(baker, [{ clip: C.idle, at: -0.4 }], time, "happy");
    kids.forEach((k, i) => { place(k, SCHOOL.x + 2.2, SCHOOL.z - 1.4 + i * 2.8, PI / 2 + (i ? -0.3 : 0.3)); act(k, [{ clip: C.idle, at: -i }], time, "grin"); });
    place(hero, HERO_STREET.x, HERO_STREET.z, 0); act(hero, [{ clip: C.idle }], time, "neutral");
  }
  if (id === "s01") focus.set(0, 3, -10);
  if (id === "s02") {
    const cust = crowd[0]; place(cust, BAKERY.x - 2.4, BAKERY.z - 1.8, PI / 2 + 0.4); act(cust, [{ clip: C.idle }], time, "happy");
    act(baker, [{ clip: C.handOver, at: 0.05, fade: 0.2 }], local, "happy");
    lookAt(cust.rig, baker.rig.jointPosition("Neck"));
    lookAt(baker.rig, V(5, 4.3, 1), { weight: 0.85 });
    s.receipt = easeOut(clamp01((local - 0.35) / 0.3)); focus.set(BAKERY.x, 3, BAKERY.z);
  }
  if (id === "s03") {
    kids.forEach((k, i) => act(k, [{ clip: C.cheer, at: -i * 0.17 }], local, "grin"));
    s.sql = easeOut(clamp01(local / 0.25)); s.schoolGlitch = 0.5 + 0.5 * Math.sin(local * 18); focus.set(SCHOOL.x + 2, 2.5, SCHOOL.z);
  }
  if (id === "s04") {
    act(hero, [{ clip: C.idle }, { clip: C.slump, at: payoff - 0.17, fade: 0.34 }], local, local < payoff - 0.12 ? "neutral" : "sad");
    talkBeats(hero.rig, words, local, { amount: 0.65 });
    focus.set(HERO_STREET.x, 3, HERO_STREET.z);
  }
  if (id === "s14") {
    // The whole street checks the result.
    crowd.forEach((c, i) => { const row = Math.floor(i / 4), col = i % 4; place(c, -6 + col * 4 + (row % 2) * 1.5, -4 - row * 5, 0); act(c, [{ clip: C.type, at: -i * 0.1 }], local, i % 3 ? "smug" : "grin"); if (c.laptop) useDevice(c.laptop, c.rig, { scale: 0.88 }); });
    place(hero, 0, 6, 0); act(hero, [{ clip: C.smug, fade: 0.2 }], local, "smug");
    place(baker, -7, 2, 0.3); act(baker, [{ clip: C.type }], local, "smug");
    kids.forEach((k, i) => { place(k, 6 + i * 2, 2.5, -0.3); act(k, [{ clip: C.type, at: -i * 0.2 }], local, "grin"); });
    for (const q of [baker, ...kids]) if (q.laptop) useDevice(q.laptop, q.rig, { scale: q === baker ? 0.88 : 0.62 });
    s.heroRank = "one"; s.streetSource = 1; focus.set(0, 3, 0);
  }

  if (!street) {
    // the plaza: the crowd behind the barrier, the pros in front, the hero among the crowd until s09
    crowd.forEach((c, i) => {
      const x = PX - 22 + (i % 6) * 8.2 + (i > 5 ? 3 : 0), z = BARRIER_Z + 4.5 + (i > 5 ? 3 : 0); // an open strip in front of the barrier
      place(c, x, z, PI + (x - PX) * -0.012);
      const react = id === "s12" || id === "s13";
      act(c, react ? [{ clip: id === "s12" ? C.gasp : C.cheer, at: -i * 0.07 }] : [{ clip: C.crowdIdle, at: -i * 0.6 }, { clip: C.lookUp, weight: 0.6 }], time, react ? (id === "s12" ? "shocked" : "laugh") : id === "s08" ? "sad" : "neutral");
    });
    pros.forEach((q, i) => {
      const x = PX - 7.5 + i * 5, stepIn = id === "s06" ? easeInOut(clamp01(local / 0.6)) : ["s07", "s08", "s09", "s10", "s11", "s12", "s13"].includes(id) ? 1 : 0;
      place(q, x, BARRIER_Z - 3 - stepIn * 3, PI + (x - PX) * 0.03);
      const mood = id === "s08" || id === "s09" ? "sad" : id === "s12" || id === "s13" ? "shocked" : id === "s07" ? "furious" : "determined";
      const layers: Layer[] = id === "s05" ? [{ clip: C.idle, at: -i }] : id === "s08" || id === "s09" ? [{ clip: C.slump, fade: 0.3 }] : id === "s12" || id === "s13" ? [{ clip: C.gasp, at: -i * 0.05 }] : [{ clip: C.idle, at: -i }, { clip: C.aim, at: id === "s06" ? 0.42 : -i * 0.1, fade: 0.25 }];
      if (id === "s06") layers.push({ ...C.steps.layer(q.rig, stepIn * 3), weight: 1 - smooth((local - 0.42) / 0.2) });
      act(q, layers, id === "s06" || id === "s08" ? local : time, mood);
      if (q.laptop) useDevice(q.laptop, q.rig, { scale: 0.88 });
    });
  }
  if (id === "s05") { place(hero, PX + 9, BARRIER_Z + 3, PI); act(hero, [{ clip: C.lookUp }], time, "neutral"); focus.set(PX, 10, VAULT.z); }
  if (id === "s06") { place(hero, PX + 9, BARRIER_Z + 3, PI); act(hero, [{ clip: C.idle }], time, "neutral"); focus.set(PX, 3, BARRIER_Z - 5); }
  if (id === "s07" || id === "s08") {
    const t7 = id === "s07" ? local : at("s07").dur + local, d7 = at("s07").dur;
    // laptops fire at the dome: one beam per pro, the rainbow table from the third, then the botnet
    pros.forEach((q, i) => {
      if (!q.laptop) return;
      q.rig.object.updateMatrixWorld(true);
      const from = q.laptop.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0));
      const target = HITS[(i * 2 + Math.floor(t7 / 0.4)) % HITS.length].p;
      const rainbow = i === 2 && t7 > d7 * 0.35;
      s.beams.push({ from, to: target, on: id === "s08" ? Math.max(0, 1 - local * 3) : clamp01((t7 - i * 0.08) / 0.25), rainbow, colour: rainbow ? "#ffffff" : "#ff2e88" });
    });
    s.attackTime = t7;
    s.hits = HITS.filter((h) => h.t <= t7);
    s.sparks = s.hits.slice(-6).map((h, i) => ({ at: s.hits.indexOf(h), age: t7 - h.t })).filter((e) => e.age < 0.8);
    s.drones = clamp01((t7 - d7 * 0.62) / 0.4); s.dronesFall = id === "s08" ? easeOut(clamp01(local / 0.8)) : 0;
    s.flicker = id === "s08" ? 1 : 0.5; s.alarm = id === "s07" ? 0.35 + 0.35 * Math.sin(t7 * 14) : Math.max(0, 0.5 - local);
    place(hero, PX + 9, BARRIER_Z + 3, PI); act(hero, [{ clip: C.lookUp }], time, "neutral");
    focus.set(PX, 8, VAULT.z + 8);
  }
  if (id === "s09") {
    const u = progress(p), { pos, heading, length } = walkAlong(approach, u, { ahead: 2.3 });
    place(hero, pos.x, pos.z, heading);
    const weight = smooth(p / 0.1) * smooth((1 - p) / 0.12);
    act(hero, [{ clip: C.idle }, { ...C.jog.layer(hero.rig, u * length), weight }], local, "determined");
    lookAt(hero.rig, V(TERMINAL.x, 3.2, TERMINAL.z), { weight: 0.55, body: 0.18 });
    s.flicker = 0.4; focus.set(hero.rig.object.position.x, 2.5, hero.rig.object.position.z);
  }
  if (id === "s10" || id === "s11") {
    place(hero, TERMINAL.x, TERMINAL.z + 1.6, PI);
    const typing = id === "s10";
    act(hero, typing ? [{ clip: C.type }] : [{ clip: C.type, weight: 0.6 }, { clip: C.gasp, weight: 0.5, fade: 0.2 }], local, typing ? "smug" : "shocked");
    if (typing) {
      // IK: fingertips on the keyboard, tapping
      const kb = new THREE.Vector3(TERMINAL.x, 2.74, TERMINAL.z + 0.4), tap = (o: number) => 0.11 * (0.5 + 0.5 * Math.sin(local * 22 + o));
      const [l, r] = hero.rig.ikControls;
      l.target = kb.clone().add(new THREE.Vector3(0.28, tap(0), 0)); r.target = kb.clone().add(new THREE.Vector3(-0.28, tap(1.7), 0));
      l.enabled = r.enabled = true; hero.rig.solveIK(); groundRig(hero.rig, 0, FEET);
    }
    s.screen = 1; s.screenReveal = id === "s11" ? clamp01(local / 0.5) : 0; s.flicker = 0.3;
    if (id === "s11") hero.rig.object.visible = false; // the camera is where the hero's head would be
    focus.set(TERMINAL.x, 2.8, TERMINAL.z);
  }
  if (id === "s12" || id === "s13") {
    const t12 = id === "s12" ? local : at("s12").dur + local;
    s.shatter = clamp01(t12 / 1.1); s.vaultOpen = easeInOut(clamp01((t12 - 0.3) / 0.9)); s.confetti = t12 - 0.35;
    s.screen = 1; s.screenReveal = 1;
    place(hero, TERMINAL.x - 1.5, TERMINAL.z + 2.2, PI * 0.15);
    if (id === "s12") act(hero, [{ clip: C.cheer }], local, "laugh");
    else {
      s.heroRank = local >= rank ? "one" : "last";
      act(hero, [{ clip: C.idle }, { clip: C.celebrate, at: Math.max(0, payoff - 0.4), fade: 0.12 }], local, "grin");
      talkBeats(hero.rig, words, local, { amount: 0.7 });
    }
    focus.set(PX, 5, VAULT.z + 10);
  }
  for (const q of all) if (q.rig.object.visible) q.rig.updateFace(0);
  // a walker who would walk through someone standing still (the kids, the hero, the baker's customer) steps out of
  // the shot instead
  if (street && id !== "s14") {
    if (id === "s02") walkers.delete(crowd[0]); // the baker's customer stands at the counter
    const still = all.filter((q) => q.rig.object.visible && !walkers.has(q));
    for (const c of walkers) {
      if (!c.rig.object.visible) continue;
      const a = c.rig.object.position;
      if (a.x > BAKERY.x - 2 && Math.abs(a.z - BAKERY.z) < 4) { c.rig.object.visible = false; continue; } // the bakery counter
      if (still.some((q) => q !== c && Math.hypot(q.rig.object.position.x - a.x, q.rig.object.position.z - a.z) < 2.4)) c.rig.object.visible = false;
    }
  }
  for (const q of all) {
    if (!q.rig.object.visible) continue;
    // Let the skyline and the dome read clearly above the crowd in the plaza wides.
    if (!street && (crowd.includes(q) || id === "s08")) continue;
    if (q === hero && id === "s10") continue; // tight over-shoulder insert
    const won = q === hero && s.heroRank === "one";
    const from = q === hero && (id === "s04" || id === "s13") ? rank : -1;
    placeTag(won ? cast.winner : q.tag, q.rig, local, { from });
  }
  return { state: s, focus };
}
