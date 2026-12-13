// Per-shot staging: where everyone stands, what they play, their faces, IK, tags and the world's state.
// Everything is computed from the shot and the time, so any frame can be rendered on its own.
import * as THREE from "three";
import { robloxLayer } from "blockrig/roblox";
import type { Cast, Person } from "../cast/characters";
import type { Shot } from "../kit";
import type { WorldState } from "../world/World";
import { auraDance, poseAt, groundRig, FEET, ON_SEAT, type Layer, lookAt, talkBeats, placeTag, useDevice, walkAlong, V, smooth } from "blockrig/video";
import * as C from "../cast/clips";
import { clamp01, easeInOut, easeOut } from "blockrig/video";
import { BAKERY, SCHOOL, HERO_STREET, PX, VAULT, TERMINAL, BARRIER_Z, STREET, LANES } from "../world/layout";
import { SHOTS, WIN_BPM, wordsOf } from "../story";

const win = auraDance({ bpm: WIN_BPM, style: "pacu" });
const paddle = { name: "stroke", priority: "Action", length: 1, loop: true,
  keyframes: [0, .25, .5, .75, 1].map(t => {
    const a = t * Math.PI * 2, reach = Math.cos(a), lift = -Math.sin(a);
    return { t, poses: {
      UpperTorso: { r: [-.15 - .28 * reach, .16 * reach, 0] }, Neck: { r: [.12 + .18 * reach, 0, 0] },
      LeftUpperLeg: { r: [1.49, .15, -.14] }, RightUpperLeg: { r: [1.49, -.15, .14] },
      LeftLowerLeg: { r: [-1.43, 0, 0] }, RightLowerLeg: { r: [-1.43, 0, 0] },
      RightUpperArm: { r: [.71 + .52 * reach + .26 * lift, 0, .43] },
      LeftUpperArm: { r: [.71 + .52 * reach + .26 * lift, 0, -.43] },
      LeftLowerArm: { r: [.57 + lift * .26, 0, 0] }, RightLowerArm: { r: [.57 + lift * .26, 0, 0] },
    }};
  }) };
export const strokeTime = (beat: number, i: number) => (beat * .75 + 1 - i * .018) % 1;
const PI = Math.PI;
const at = (id: string) => SHOTS.find((s) => s.id === id)!;
export function place(p: Person, x: number, z: number, rotY: number) { p.rig.object.visible = true; p.rig.object.position.set(x, 0, z); p.rig.object.rotation.set(0, rotY, 0); }
export function act(p: Person, layers: Layer[], t: number, expr?: string, animations?: Cast["animations"]) {
  // Keep distance-driven strides and our timed jump. Catalog gestures keep the original clip priority.
  const tracks = layers.map(layer => layer.timePosition !== undefined || layer.clip === C.celebrate
    ? layer : robloxLayer(layer, animations));
  poseAt(p.rig, tracks, t);
  if (p.faceSets) { // Roblox face accessories: show the set for this emotion
    const show = new Set(p.faceSets[expr ?? "neutral"] ?? p.faceSets.neutral ?? []);
    for (const set of Object.values(p.faceSets)) for (const o of set) o.visible = show.has(o);
  }
  const x = Math.abs(p.rig.object.position.x);
  const pavement = x > STREET.roadHalf && x < STREET.buildingsAt;
  groundRig(p.rig, pavement ? 0.245 : 0, FEET, {
    preserveLift: layers.some(l => l.clip === win || l.clip === C.celebrate || l.clip === C.jog.clip || l.clip === C.cheer),
  });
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
  const id = shot.id, street = ["s01", "s02", "s03", "s04", "s14", "s15"].includes(id);
  const focus = new THREE.Vector3(), words = wordsOf(id);
  function play(q: Person, layers: Layer[], t: number, expr?: string) {
    act(q, layers, t, expr, cast.animations);
  }
  const rank = words.find(w => /^rank/i.test(w.word))?.start ?? 0.8;
  const payoff = words[words.length - 1]?.start ?? shot.dur * 0.72;

  if (street && id !== "s14" && id !== "s15") {
    // townsfolk walking both ways along the pavements: one lane per direction (layout.ts LANES) and one speed per
    // lane, so nobody walks through anybody (npm run collide checks it)
    crowd.forEach((c, i) => {
      const dir = i % 2 ? 1 : -1, side = i % 4 < 2 ? 1 : -1, speed = 3.2 + (i % 4) * 0.25;
      // Keep walkers on the far pavement for the whole close-up. Nobody disappears mid-step.
      if (id === "s03" || (id === "s02" && side > 0) || (id === "s04" && side < 0)) return;
      const z = ((((time * speed * dir + i * 9.3) % 84) + 84) % 84) - 60;
      place(c, side * (dir > 0 ? LANES.outer : LANES.inner), z, dir > 0 ? 0 : PI);
      play(c, [C.steps.layer(c.rig, time * speed + i * 1.17)], time);
      // Look at the shop window, then turn back into the direction of travel.
      const shop = side > 0 ? BAKERY : SCHOOL;
      lookAt(c.rig, V(shop.x, 5, shop.z), { weight: 0.55 * smooth(1 - Math.abs(z - shop.z) / 9), body: 0.12 });
      walkers.add(c);
    });
    place(baker, BAKERY.x + 0.9, BAKERY.z, -PI / 2); play(baker, [{ clip: C.idle, at: -0.4 }], time, "happy");
    kids.forEach((k, i) => { place(k, SCHOOL.x + 2.2, SCHOOL.z - 1.75 + i * 3.5, PI / 2 + (i ? -0.3 : 0.3)); play(k, [{ clip: C.idle, at: -i }], time, "grin"); });
    place(hero, HERO_STREET.x, HERO_STREET.z, 0); play(hero, [{ clip: C.idle }], time, "neutral");
  }
  if (id === "s01") focus.set(0, 3, -10);
  if (id === "s02") {
    const cust = crowd[0]; place(cust, BAKERY.x - 2.4, BAKERY.z - 2.43, PI / 2 + 0.4); play(cust, [{ clip: C.idle }], time, "happy");
    const handoff = words.find(w => w.word === "hides")?.start ?? 1;
    play(baker, [{ clip: C.idle }, { clip: C.handOver, at: handoff - 0.45, fade: 0.22, weight: 1 - smooth((local - handoff - 0.5) / 0.46) }], local, "happy");
    lookAt(cust.rig, baker.rig.jointPosition("Neck"));
    lookAt(baker.rig, V(5, 4.3, 1), { weight: 0.85 });
    s.receipt = easeOut(clamp01((local - handoff + 0.08) / 0.25)); focus.set(BAKERY.x, 3, BAKERY.z);
  }
  if (id === "s03") {
    kids.forEach((k, i) => {
      const gesture = i ? C.applaud : C.cheer;
      play(k, [{ clip: C.idle }, { clip: gesture, at: 0.12 + i * 0.24, fade: 0.21 }], local, local < 0.7 ? "grin" : "laugh");
      const glance = smooth((local - 1.6) / 0.4) * smooth((2.75 - local) / 0.4);
      lookAt(k.rig, kids[1 - i].rig.object.position.clone().setY(4), { weight: 0.55 * glance });
    });
    s.sql = easeOut(clamp01(local / 0.25)); s.schoolGlitch = 0.5 + 0.5 * Math.sin(local * 18); focus.set(SCHOOL.x + 2, 2.5, SCHOOL.z);
  }
  if (id === "s04") {
    const glance = smooth((local - rank + 0.22) / 0.25) * smooth((payoff - local) / 0.28);
    play(hero, [{ clip: C.idle }, { clip: C.lookUp, weight: 0.54 * glance },
      { clip: C.slump, at: payoff - 0.16, fade: 0.3, speed: 1.15, weight: 0.67 }], local,
      local < rank ? "neutral" : local < payoff ? "embarrassed" : "sad");
    hero.rig.nudgeJoint("Neck", -0.29 * smooth((local - payoff + 0.08) / 0.29), 0, 0);
    talkBeats(hero.rig, words, local, { amount: 0.65 });
    focus.set(HERO_STREET.x, 3, HERO_STREET.z);
  }
  if (id === "s14") {
    // The whole street checks the result.
    crowd.forEach((c, i) => { const row = Math.floor(i / 4), col = i % 4; place(c, -6 + col * 4 + (row % 2) * 1.5, -4 - row * 5, 0); play(c, [{ clip: C.idle }, { clip: C.type, at: -i * 0.25, weight: 0.75 }], local, i % 3 ? "smug" : "grin"); if (c.laptop) useDevice(c.laptop, c.rig, { scale: 0.75, drop: 0.43 }); });
    place(hero, 0, 6, 0); play(hero, [{ clip: C.idle }, { clip: C.armsCrossed, fade: 0.22 }], local, "smug");
    talkBeats(hero.rig, words, local, { amount: 0.7 });
    place(baker, -7, 2, 0.3); play(baker, [{ clip: C.type }], local, "smug");
    kids.forEach((k, i) => { place(k, 6 + i * 2, 2.5, -0.3); play(k, [{ clip: C.type, at: -i * 0.2 }], local, "grin"); });
    for (const q of [baker, ...kids]) if (q.laptop) useDevice(q.laptop, q.rig, { scale: q === baker ? 0.88 : 0.62 });
    s.heroRank = "one"; s.streetSource = 1; focus.set(0, 3, 0);
  }

  if (id === "s15") {
    const b = local * WIN_BPM / 60;
    if (b >= 7 && b < 8) {
      place(hero, 0, 6, 0);
      play(hero, [{ clip: C.idle }, { clip: C.slump, weight: 0.67 }], 0.52 + (b - 7) * 0.16, "sad");
      hero.rig.nudgeJoint("Neck", -0.18 - 0.11 * (b - 7), 0, 0);
    } else {
      place(hero, 0, 6, b < 7 ? .14 * Math.sin(b * Math.PI) : .24 - .36 * smooth((b - 8) / 3));
      play(hero, [{ clip: win, timePosition: local }], local, b >= 8 && b < 10 ? "determined" : "smug");
      if (b < 7) crowd.slice(0, 9).forEach((c, i) => {
        place(c, 0, 1.3 - i * 3.7, 0);
        play(c, [{ clip: paddle, timePosition: strokeTime(b, i) }], local, "determined");
        // Feet in the footwell, hips on the cross bench below the bow.
        groundRig(c.rig, -.66, ON_SEAT);
      });
    }
    s.heroRank = "one"; focus.set(0, 3, 6);
  }
  if (!street) {
    // the plaza: the crowd behind the barrier, the pros in front, the hero among the crowd until s09
    crowd.forEach((c, i) => {
      const x = PX - 22 + (i % 6) * 8.2 + (i > 5 ? 3 : 0), z = BARRIER_Z + 4.5 + (i > 5 ? 3 : 0); // an open strip in front of the barrier
      place(c, x, z, PI + (x - PX) * -0.012);
      const react = id === "s12" || id === "s13";
      const delay = 0.06 * (i % 5);
      const reaction = id === "s12" ? C.gasp : i % 3 ? C.applaud : C.cheer;
      const layers: Layer[] = [{ clip: C.crowdIdle, at: -i * 0.6 },
        react ? { clip: reaction, at: delay, fade: 0.24, speed: 0.88 + (i % 4) * 0.08 }
          : { clip: C.lookUp, weight: 0.36 + 0.22 * Math.sin(1.8 * time + i) }];
      play(c, layers, react ? local : time, react ? (id === "s12" ? "shocked" : "laugh") : id === "s08" ? "sad" : "neutral");
    });
    pros.forEach((q, i) => {
      const x = PX - 7.5 + i * 5, stepTime = local - i * 0.075, stepIn = id === "s06" ? easeInOut(clamp01(stepTime / 0.6)) : ["s07", "s08", "s09", "s10", "s11", "s12", "s13"].includes(id) ? 1 : 0;
      place(q, x, BARRIER_Z - 3 - stepIn * 3, PI + (x - PX) * 0.03);
      const mood = id === "s08" || id === "s09" ? "sad" : id === "s12" || id === "s13" ? "shocked" : id === "s07" ? "furious" : "determined";
      const layers: Layer[] = [{ clip: C.idle, at: -i }];
      if (id === "s08" || id === "s09") {
        const drop = id === "s08" ? smooth((local - i * 0.08) / 0.45) : 1;
        layers.push({ clip: C.aim, weight: 1 - drop }, { clip: C.slump, at: i * 0.08, weight: drop });
      } else if (id === "s12" || id === "s13") {
        layers.push({ clip: C.gasp, at: -i * 0.05 });
      } else if (id !== "s05") {
        layers.push({ clip: C.aim, at: id === "s06" ? 0.42 + i * 0.075 : -i * 0.1, fade: 0.25 });
      }
      if (id === "s06") layers.push({ ...C.steps.layer(q.rig, stepIn * 3), weight: 1 - smooth((stepTime - 0.42) / 0.2) });
      play(q, layers, id === "s06" || id === "s08" ? local : time, mood);
      if (q.laptop) useDevice(q.laptop, q.rig, { scale: 0.88 });
    });
  }
  if (id === "s05") { place(hero, PX + 9, BARRIER_Z + 3, PI); play(hero, [{ clip: C.lookUp }], time, "neutral"); focus.set(PX, 10, VAULT.z); }
  if (id === "s06") { place(hero, PX + 9, BARRIER_Z + 3, PI); play(hero, [{ clip: C.idle }], time, "neutral"); focus.set(PX, 3, BARRIER_Z - 5); }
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
    place(hero, PX + 9, BARRIER_Z + 3, PI); play(hero, [{ clip: C.lookUp }], time, "neutral");
    focus.set(PX, 8, VAULT.z + 8);
  }
  if (id === "s09") {
    const u = progress(p), { pos, heading, length } = walkAlong(approach, u, { ahead: 2.3 });
    place(hero, pos.x, pos.z, heading);
    const weight = smooth(p / 0.1) * smooth((1 - p) / 0.12);
    play(hero, [{ clip: C.idle }, { ...C.jog.layer(hero.rig, u * length), weight }], local, "determined");
    lookAt(hero.rig, V(TERMINAL.x, 3.2, TERMINAL.z), { weight: 0.55, body: 0.18 });
    s.flicker = 0.4; focus.set(hero.rig.object.position.x, 2.5, hero.rig.object.position.z);
  }
  if (id === "s10" || id === "s11") {
    place(hero, TERMINAL.x, TERMINAL.z + 1.6, PI);
    const typing = id === "s10";
    play(hero, typing ? [{ clip: C.type }] : [{ clip: C.type, weight: 0.6 }, { clip: C.gasp, weight: 0.5, fade: 0.2 }], local, typing ? "determined" : "shocked");
    if (typing) {
      lookAt(hero.rig, V(TERMINAL.x, 3.54, TERMINAL.z), { weight: 0.65, body: 0 });
      // IKControl.Target uses world positions. Facing -Z, the left hand belongs on the -X keys.
      // https://create.roblox.com/docs/reference/engine/classes/IKControl
      const [l, r] = hero.rig.ikControls;
      const typingTime = Math.min(local, payoff + 0.09);
      const key = (side: number) => {
        const beat = typingTime * 3.7 + (side === 1 ? 0 : 0.5);
        const up = Math.sin(Math.PI * beat) ** 2;
        return V(TERMINAL.x + side * (0.56 + 0.07 * Math.cos(beat * 2)),
          3.05 + 0.16 * up, TERMINAL.z + 0.36 + 0.12 * Math.sin(beat * 1.5));
      };
      l.target = key(-1); r.target = key(1);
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
    if (id === "s12") play(hero, [{ clip: C.idle }, { clip: C.cheer, at: 0.16, fade: 0.2 }], local, "laugh");
    else {
      s.heroRank = local >= rank ? "one" : "last";
      play(hero, [{ clip: C.idle }, { clip: C.celebrate, at: Math.max(0, payoff - 0.51), fade: 0.12 }], local, local < rank ? "happy" : "grin");
      talkBeats(hero.rig, words, local, { amount: 0.7 });
    }
    focus.set(PX, 5, VAULT.z + 10);
  }
  for (const q of all) if (q.rig.object.visible) q.rig.updateFace(0);
  // a walker who would walk through someone standing still (the kids, the hero, the baker's customer) steps out of
  // the shot instead
  if (street && id !== "s14" && id !== "s15") {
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
    if (id === "s14" && shot.dur - local < 0.54) continue;
    if (id === "s15" || (q === hero && id === "s10")) continue; // tight over-shoulder insert
    const won = q === hero && s.heroRank === "one";
    const from = q === hero && (id === "s04" || id === "s13") ? rank : -1;
    placeTag(won ? cast.winner : q.tag, q.rig, local, { from });
  }
  return { state: s, focus };
}
