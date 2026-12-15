// What every character does in every shot: where they stand, which clips play, their face. Pure function of
// (shot, local time): call it every frame. Unused characters are hidden. Follow docs/story.md "action" notes.
import * as THREE from "three";
import { shotAccent, actingBeat, seedOf, footfallTrack, poseAt, groundRig, fitSeat, FEET, ON_SEAT, type Layer } from "blockrig/video";
import type { Shot } from "../kit";
import { T, SHOTS, direction } from "../story";
import * as C from "../cast/clips";
import { showExpression } from "../cast/reactions.js";
import type { Cast, Person } from "../cast/characters";
import { LOCATIONS, type World } from "../world/World";

const PI = Math.PI;
// The opening bed measures 94 BPM. Leave spare contacts after the cut
// so the walk carries through it at speed even when the voice is retimed.
import { openingContacts } from "./cues.js";
const openingWalk = footfallTrack(openingContacts(SHOTS.find(s => s.id === "s01")?.dur ?? 0), { movingStart:true });
export function place(p: Person, x: number, z: number, rotY: number, y = 0) { p.rig.object.visible = true; p.rig.object.position.set(x, y, z); p.rig.object.rotation.set(0, rotY, 0); }
/** Pose a person from clip layers at local time t, set the face, and stand them on the ground (or seat them). */
export function act(p: Person, layers: Layer[], t: number, face: string | undefined, ground = 0, contacts = FEET, beat: Parameters<typeof actingBeat>[2] = {}) {
  poseAt(p.rig, layers, t);
  showExpression(p, face);
  const gait = layers.find(l => l.clip === C.steps.clip);
  for (const update of p.loose ?? []) update(beat.clock ?? t, {
    cycles: gait && (gait.timePosition ?? 0) / gait.clip.length,
    cue: beat.cue == null ? undefined : (beat.clock ?? t) - t + beat.cue,
  });
  actingBeat(p.rig, t, { seed: seedOf(p.name), stance: gait ? .28 : .72, arms: layers.every(l => l.clip === C.idle || l.clip === C.crowdIdle), expression: p.dynamic ? face ?? "neutral" : undefined, ...beat });
  groundRig(p.rig, ground, contacts, { preserveLift: layers.some(l => l.clip === C.celebrate || l.clip === C.cheer) });
}
const faceOf = (shot: Shot, who: string, fallback = "neutral") => shot.faces?.[who] ?? fallback;
/** Face a point on the ground: the rotation to give rig.object.rotation.y (rigs face +Z). */
export const facing = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

export type Perform = { cloudAt: THREE.Vector3 | null };

export function perform(shot: Shot, local: number, p: number, cast: Cast, world: World, audit=false): Perform {
  const { hero, sister, neighbours } = cast;
  const clock = shot.start + local;
  const accent = shotAccent(shot, T.CAPTIONS, local);
  for (const q of cast.all) q.rig.object.visible = false;
  world.dog.visible = false;
  const out: Perform = { cloudAt: null };
  const lawn = world.lawn, sidewalkX = world.roadHalf + 3;
  const neighbourSpots = [new THREE.Vector3(sidewalkX + 1, 0, lawn.z - 12), new THREE.Vector3(sidewalkX + 2.5, 0, lawn.z - 9), new THREE.Vector3(-sidewalkX, 0, lawn.z - 6), new THREE.Vector3(-sidewalkX - 2, 0, lawn.z - 2)];

  const plan=direction.shots[shot.id];
  if(!plan.authored){
    // Keep the two actors on the same marks when reversing a POV conversation.
    const main = plan.pov?.target ? "hero" : plan.lead;
    const lead=cast[main], other=lead===hero?sister:hero;
    const room=shot.location==="bedroom", walking=plan.steps.length>1;
    const travel=walking?footfallTrack(plan.steps,{movingStart:true})(local)*C.steps.stride(lead.rig):0;
    const mark=room?world.bedSpot.seat:walking?new THREE.Vector3(sidewalkX,world.sidewalkY,lawn.z-28+travel):lawn;
    const rotation=room?world.bedSpot.normal.x*PI/2:walking?0:-PI/2;
    const side=room?mark.clone().lerp(world.bedView.from,.34).add(new THREE.Vector3(-1,0,0)):mark.clone().add(new THREE.Vector3(-1,0,-5));
    place(lead,mark.x,mark.z,room ? rotation : plan.pov?.target ? facing(mark,side) : rotation-(plan.pair?.32:0));
    const action=shot.action?.toLowerCase()??"";
    const gesture=/point/.test(action)?C.point:/shrug/.test(action)?C.shrug:/gasp|shock/.test(action)?C.gasp:
      plan.style==="comic-failure"?C.shrug:plan.style==="cinematic-victory"?C.celebrate:
      plan.style==="superstar"?C.cheer:plan.style==="aura-farming"?C.armsCrossed:
      plan.style==="emotional-reveal"?C.slump:C.idle;
    const layers:Layer[]=walking?[C.steps.layer(lead.rig,travel)]:room?[{clip:C.sit}]:
      [{clip:C.idle},...(gesture===C.idle?[]:[{clip:gesture,weight:gesture===C.slump?.34:1,at:Math.max(0,plan.cue-.19),fade:.19}])];
    const expression=shot.faces?.[main]??(main==="hero"?shot.faces?.me:undefined)??(local>=plan.cue?plan.face:"neutral");
    act(lead,layers,local,expression,room?world.bedSpot.top:mark.y,room?ON_SEAT:FEET,
      {clock,cue:plan.cue,reaction:plan.power,target:plan.pair?side.clone().setY(4):undefined,attention:.36});
    if(room && lead.rig.rigType==="R15")fitSeat(lead.rig,world.bedSpot);
    if(walking) C.steps.plant(lead.rig,travel,{audit,ankleRoll:true,shinClearance:true,ground:mark.y});
    const focus=lead.rig.jointPosition("Neck");
    if(plan.pair){
      place(other,side.x,side.z,facing(side,mark));
      act(other,[{clip:C.idle}],local,faceOf(shot,other===hero?"hero":"sister"),room?0:lawn.y,FEET,
        {clock,cue:plan.cue+.15,reaction:.48,target:focus,attention:.76});
    }
    if(plan.crowd && !room) neighbours.forEach((n,i)=>{
      const spot=walking||plan.pair?neighbourSpots[i]:
        lawn.clone().add(new THREE.Vector3(i<2?3.35:.75,0,(i%2?1:-1)*(i<2?3.25:7.4)));
      const cue=plan.cue+.065*i;
      place(n,spot.x,spot.z,facing(spot,mark));
      act(n,[{clip:C.crowdIdle,at:-.4*i},{clip:i%3?C.cheer:C.point,at:cue,fade:.16}],local,
        local<cue?"neutral":i%2?"happy":"shocked",walking||plan.pair?world.sidewalkY:lawn.y,FEET,{clock,cue,reaction:.64,target:focus,attention:.65});
    });
    return out;
  }
  switch (shot.id) {
    case "s01": { // hero walks down the sunny sidewalk with the dog; neighbours chat
      const distance = openingWalk(local) * C.steps.stride(hero.rig), z = lawn.z - 40 + distance;
      place(hero, sidewalkX, z, 0); act(hero, [C.steps.layer(hero.rig, distance)], local, faceOf(shot, "hero"), world.sidewalkY);
      C.steps.plant(hero.rig, distance, { audit, ankleRoll: true, shinClearance: true, ground: world.sidewalkY });
      world.dog.visible = true; world.dog.position.set(sidewalkX + 2.2, world.sidewalkY, z + 1.5); world.dog.rotation.y = 0; world.lib.pose(world.dog, "Walk", local);
      neighbours.forEach((n, i) => { const s = neighbourSpots[i]; place(n, s.x, s.z + 14, i % 2 ? -PI / 2 : PI / 2); act(n, [{ clip: C.crowdIdle, at: -i * 0.7 }], local, faceOf(shot, n.name), world.sidewalkY, FEET, {clock, cue: (accent.cue ?? .4) + .08*i, reaction: .38, target: hero.rig.jointPosition("Neck"), attention: .42}); });
      break;
    }
    case "s02": case "s03": { // bedroom: sister accuses, hero on the bed
      const seat = world.bedSpot.seat;
      // the hero sits on the side of the bed, turned a little toward the camera; the sister faces him
      place(hero, seat.x, seat.z, world.bedSpot.normal.x * (PI / 2 - .08));
      // the sister stands between the bed and the wide camera, so both kids share the frame in any room
      const toCam = world.bedView.from.clone().sub(seat).setY(0).normalize(), st = seat.clone().addScaledVector(toCam, 3.6).add(new THREE.Vector3(toCam.z, 0, -toCam.x).multiplyScalar(-1.3));
      place(sister, st.x, st.z, facing(st, seat));
      // Keep the guilty look until the spoken denial, even after retiming the voice.
      const denial = shot.id === "s03" ? T.CAPTIONS.find(c => c.shot === shot.id && /\bnot\b/i.test(c.text)) : undefined;
      const cue = shot.voiceCue ?? (denial ? denial.start - shot.start : .27);
      const waiting = denial && local < cue;
      act(hero, [{ clip: C.sit }, ...(shot.id === "s03" ? [{ clip: C.shrug, at: Math.max(0, cue - .15), fade: 0.15 }] : [])],
        local, waiting ? "embarrassed" : faceOf(shot, "hero"), world.bedSpot.top, ON_SEAT, {
          clock, cue, reaction: .45, target: st.clone().setY(4), attention: .4,
        });
      if (hero.rig.rigType === "R15") fitSeat(hero.rig, world.bedSpot);
      act(sister, [{ clip: C.armsCrossed }], local, faceOf(shot, "sister", "angry"), 0, FEET, {
        clock, cue: .18, reaction: -.35, target: hero.rig.jointPosition("Neck"),
      });
      break;
    }
    case "s04": case "s05": case "s06": { // the storm over the street; the hero on his lawn
      place(hero, lawn.x, lawn.z, -PI / 2);
      const clip = shot.id === "s06" ? C.slump : shot.id === "s04" ? C.lookUp : C.gasp;
      act(hero, [{ clip }], local, faceOf(shot, "hero"), lawn.y, FEET, {
        clock, cue: accent.cue ?? .25, reaction: shot.id === "s04" ? .85 : .2,
      });
      if (shot.id === "s05") neighbours.forEach((n, i) => {
        const s = neighbourSpots[i]; place(n, s.x, s.z, facing(s, lawn));
        act(n, [{ clip: C.point, at: .07 * i, fade: .2 }], local, "shocked", world.sidewalkY, FEET, {
          clock, cue: .07 * i, reaction: .6, target: hero.rig.jointPosition("Neck"), attention: .44,
        });
      });
      break;
    }
    case "s07": { // golden hour: the sister smiles under her own little rain cloud
      place(hero, lawn.x - 1.5, lawn.z + 2.5, -PI / 2 - 0.5); act(hero, [{ clip: C.smug }], local, faceOf(shot, "hero"), lawn.y);
      const at = new THREE.Vector3(lawn.x - 4, 0.3, lawn.z - 3.2);
      place(sister, at.x, at.z, -PI / 2 + 0.35); // facing the road and the camera
      act(sister, [{ clip: C.idle }], local, faceOf(shot, "sister", "happy"), lawn.y);
      out.cloudAt = new THREE.Vector3(at.x, 0.3, at.z);
      world.dog.visible = true; world.dog.position.set(lawn.x - 2, lawn.y, lawn.z + 6); world.dog.rotation.y = -PI / 2 - 0.6; world.lib.pose(world.dog, "Idle", local);
      break;
    }
  }
  return out;
}
