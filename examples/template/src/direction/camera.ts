// One camera recipe per shot (docs/story.md "camera" notes), built from the kit's recipes. Targets follow the
// cast's joints, so a change in staging keeps the framing. Check each changed shot: npm run stills -- s03
import * as THREE from "three";
import {direction, fixFor} from "../story";
import { editAt, cameraPath, cameraKick, drift, orbitPath, povCamera } from "blockrig/video";
import { V, move, follow, lowAngle, frame, type Cam, type Shot } from "../kit";
import type { Cast } from "../cast/characters";
import { LOCATIONS, type World } from "../world/World";

const head = (rig: any) => rig.jointPosition("Neck", new THREE.Vector3()).add(V(0, 0.6, 0));
const chest = (rig: any) => rig.jointPosition("Neck", new THREE.Vector3()).add(V(0, -0.8, 0));

export function cameraFor(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam {
  const plan=direction.shots[shot.id], fix=fixFor(shot);
  if (plan.pov) {
    const viewer = cast[plan.lead], subject = plan.pov.target && cast[plan.pov.target];
    if (!viewer.rig.object.visible || (subject && !subject.rig.object.visible))
      throw new Error(shot.id + " needs both the POV viewer and any named target on stage");
    return povCamera(viewer.rig, { target: subject?.rig, faceY: subject ? .4 : .5 });
  }
  const auto=()=>{
    const lead=cast[plan.lead], angle=lead.rig.object.rotation.y+.16*(p-.5);
    const points=[head(lead.rig)];
    if(plan.pair) points.push(head(lead===cast.hero?cast.sister.rig:cast.hero.rig));
    const cam=frame(points,{from:V(Math.sin(angle),plan.elevation,Math.cos(angle)),fov:plan.fov,
      faceY:.35,size:plan.crowd&&!plan.close?.057:plan.wide?.07:plan.close?.22:plan.pair?.107:.135});
    if(plan.locked) return cam;
    const edit=editAt(plan,local,shot.dur);
    cam.pos.lerp(cam.target,edit.push);
    return cameraKick(cam,local-plan.cue,{amount:.12*plan.power,roll:.013*plan.power,duration:.21});
  };
  const cam = plan.authored ? shotCamera(shot, p, local, cast, world) : auto();
  cam.fov*=fix.zoom??1;
  if(fix.yaw) cam.pos.sub(cam.target).applyAxisAngle(V(0,1,0),fix.yaw).add(cam.target);
  // a closed room (the Roblox bedroom): keep the camera inside its walls, or the frame goes blank
  if (shot.location === "bedroom" && world.roomBox) world.roomBox.clampPoint(cam.pos, cam.pos);
  return cam;
}

function shotCamera(shot: Shot, p: number, local: number, cast: Cast, world: World): Cam {
  const { hero, sister } = cast, B = LOCATIONS.bedroom, lawn = world.lawn;
  switch (shot.id) {
    case "s01": { // high wide crane down onto the street, ending behind the hero
      const h = hero.rig.object.position;
      // keep his head above the caption band all the way (npm run collide, caption-over-face): start aimed just past
      // him, not far down the street; settle by 2 s, before "SOMEONE LIES"; end low, aimed down the street
      return cameraPath([
        { t: 0, pos: V(h.x - 10, 38, h.z - 30), target: V(h.x, 0, h.z + 6), fov: 52 },
        { t: 1, pos: V(h.x - 5.8, 21, h.z - 20), target: V(h.x + .5, .8, h.z + 7), fov: 54 },
        { t: 2, pos: V(h.x - 3, 5, h.z - 10), target: V(h.x + 1, 1.6, h.z + 8), fov: 52 },
      ], local);
    }
    case "s02": { const { from, to } = world.bedView; return move([from, to], [from.clone().lerp(to, 0.15).add(V(0, -0.6, 0)), to.clone().add(V(0, 0.2, 0))], p, 56); } // both kids and the bed (the room sets the view)
    case "s03": { const r = hero.rig.object.rotation.y - 0.4; return orbitPath(head(hero.rig).add(V(0, -1.1, 0)), [
      { t: 0, angle: r, radius: 10, height: 1.1, fov: 40 },
      { t: .5, angle: r + .05, radius: 8.75, height: 1, fov: 40 },
      { t: 1, angle: r + .09, radius: 7.5, height: .9, fov: 40 },
    ], p); } // from the front, away from the sister
    case "s04": return cameraKick(drift({ pos: lawn.clone().add(V(-9, 1.3, -1.6)), target: world.heroHouse.door.clone().add(V(0, 6, 1)).lerp(head(hero.rig), 0.45), fov: 58, shake: 0 },local,{amount:.08}),local-.22,{amount:.44,roll:.045,duration:.38}); // low, in front of the hero, up past him at the house
    case "s05": return move([V(lawn.x - 22, 5.5, lawn.z - 16), chest(hero.rig)], [V(lawn.x - 19, 5, lawn.z - 13), chest(hero.rig)], p, 46);
    case "s06": { const t = chest(hero.rig).add(V(0, 0.4, 0)); return move([t.clone().add(V(-6, -0.6, 2.4)), t], [t.clone().add(V(-10, 0.6, 4.5)), t], p, 44); }
    case "s07": // both kids from the road: frame() puts both faces in the upper third, inside the margins, clear of the captions
      return frame([head(hero.rig), head(sister.rig)], { from: V(-1, 0.06, 0), fov: 56, faceY: 0.34, size: 0.07 });
  }
  return follow(hero.rig.object.position, V(0, 6, 14));
}
