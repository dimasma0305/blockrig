// BlockRig extras. Keep the director's camera paths, timed inserts and screen space
// match cuts. Compare a second composition only where the camera can move.
import {editAt, reviewFaces, V, type Cam, type CaptionBox, type FramingSubject, type Shot} from "blockrig/video";
import type {PerspectiveCamera} from "three";
import {cinema, direction, fixFor} from "../story";

const fixedLens = new Set(["s01","s09","s10","s11","s14","s15","s16","s18","s20"]);
const fixedCaptions = new Set(["s09","s10","s12","s14","s18","s20"]);

export function shotFinish(shot:Shot, local:number) {
  const plan = direction.shots[shot.id], fix = fixFor(shot);
  const pulse = cinema && !plan.locked ? editAt(plan, local, shot.dur).pulse : 0;
  return {
    pulse,
    exposure: 2 ** (fix.ev ?? 0),
    fill: fix.fill ?? 1,
    gloss: fix.gloss ?? 1,
    caption: fixedCaptions.has(shot.id) ? undefined : fix.top,
    focus: (base:number) => base * (fix.softness ?? 3) / 3,
    lens(cam:Cam):Cam {
      if (fixedLens.has(shot.id) || (!fix.zoom && !fix.yaw)) return cam;
      // Keep the look target and lens height fixed. Never move a cached camera in place.
      const pos = cam.pos.clone().sub(cam.target).applyAxisAngle(V(0,1,0),fix.yaw ?? 0).add(cam.target);
      return {...cam, pos, fov:cam.fov * (fix.zoom ?? 1)};
    },
  };
}

export function reviewShot(frame:number, camera:PerspectiveCamera, featured:()=>FramingSubject[], captions:CaptionBox[] = []) {
  if (!cinema?.review) return;
  const faces = reviewFaces(camera, featured());
  console.log("CINE " + JSON.stringify({frame, faces, captions}));
}
