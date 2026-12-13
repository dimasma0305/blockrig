import { accentTrack, footfallTrack, fovPunch, impactShake, orbitPath, smooth, speedRamp, V } from "blockrig/video";
import type { Cast } from "../cast/characters";
import { steps } from "../cast/clips";
import { WIN_BPM } from "../story";

// Shot-local seconds. The mix has its own added hits at the cut and beats 4 and 8.
// Use detected attacks in the recording between them, with passing steps on subdivisions.
const period = 60/WIN_BPM;
export const RETURN = 8*period;
import { contacts, encore } from "./cues.js";
export { contacts };
export const streetWalk = footfallTrack(contacts, {movingStart:true});
export const rimHit = accentTrack([
  {time:0, strength:.61}, {time:contacts[3], strength:.35}, {time:RETURN},
  {time:contacts[7], strength:.35}, {time:contacts[10], strength:.53},
  {time:encore.open}, {time:encore.leap}, {time:encore.catch}, {time:encore.fist},
], {attack:.046, release:.32});
// Save the fastest accents for the return. Release the contrast well before
// the longer streaks, so the face reads in natural light as the lens pulls out.
export const impact = accentTrack([{time:0,strength:.45},{time:RETURN},{time:encore.leap,strength:.43},{time:encore.catch,strength:.64}], {attack:0,release:.095});
export const rush = accentTrack([{time:0,strength:.54},{time:RETURN+.078},{time:encore.leap+.078},{time:encore.catch+.078,strength:.65}], {attack:.078,release:.42});
export const echoHit = accentTrack([{time:RETURN+.128}], {attack:.128,release:.28});
export const gust = accentTrack([{time:0,strength:.52},{time:RETURN},{time:encore.leap},{time:encore.catch}], {attack:.16, release:1.15});

// Moon and Eclipse retain their own timing.
export function strides(b: number, location: string) {
  if (location === "street") return streetWalk(b * period);
  if (location === "eclipse") return 0;
  if (b < 6) return b / 3;
  const t = Math.min(1, (b - 6) / 3);
  return 2 + .5 * t * (2 - t);
}

const fold = {
  name: "fold", priority: "Action", length: 3, loop: false,
  keyframes: [0, .36, .78, 1.02, 1.6, 3].map((t, i) => {
    const rot = (x: number, y = 0, z = 0) => ({ r: [x,y,z], ease: "Cubic", dir: "InOut" });
    const l = [0,.82,1,1,1,1][i], r = [0,.14,.89,1,1,1][i];
    return {t, poses: {
      LeftUpperArm: rot(.55*l, -.34*l, -.15+.56*l),
      LeftLowerArm: rot(.31+.4*l, -.16*l, .58*l),
      RightUpperArm: rot(1.04*r, .22*r, .14-.46*r),
      RightLowerArm: rot(.3+.54*r, .68*r, -.61*r),
      RightHand: rot(.12*r, 0, .2*r), LeftHand: rot(.12*l, 0, -.24*l),
    }};
  }),
};

// The shoulders settle behind the last step. Keep the timing shared with the camera and water.
export function finalePerformance(cast: Cast, location: string, b: number) {
  const {rig} = cast.hero;
  const flying = location === "eclipse", street = location === "street";
  const cycles = strides(b, location), distance = cycles * steps.stride(rig);
  const stop = street ? 0 : flying ? 1 : smooth((b-7.9)/1.35);
  const gait = steps.layer(rig, distance);
  const cross = b - 7.16;
  const float = flying ? smooth((b-2.5)/4.4) : 0;
  return {
    distance, float,
    layers: [
      {...gait, weight: 1-stop},
      {clip: fold, weight: street ? 0 : smooth((cross+.48)/.48), timePosition: Math.max(0,cross)},
    ],
    finish() {
      // Hold the lower body in a staggered stance, then let the shoulders and eyes follow.
      const swing = Math.cos(cycles * 2 * Math.PI), breathe = Math.sin(b*1.63);
      const settle = street ? smooth((b*period-6.82)/.57) : 0;
      const rise = street ? smooth((b-7.69)/.62) : smooth((b-7.74)/.65);
      rig.nudgeJoint("UpperTorso", .084 + .014*breathe, -.25*stop + .05*swing, -.05*stop);
      rig.nudgeJoint("Neck", -.18 - .22*smooth((b-5.65)/1.66) + .36*rise + .027*breathe,
        street ? -.39*smooth((b-5)/2)+.55*smooth((b-7.7)/1.6) : .19*stop - .06*swing, .045);
      if (street) {
        // Shoulder roll trails the pelvis by a fraction of a beat.
        rig.nudgeJoint("UpperTorso", .042*settle, -.16*settle,
          -.046 * Math.sin(cycles * 2 * Math.PI - .48) - .055*settle);
        const flick = Math.sin(cycles*2*Math.PI-.83);
        for(const [i,side] of ["Right","Left"].entries()){
          const lag=(i ? -1 : 1)*flick*(1-settle);
          rig.nudgeJoint(side+"LowerArm",.096+.086*lag,0,0);
          rig.nudgeJoint(side+"Hand",-.088*lag, .096*lag,0);
        }
        // The chin dips during the pause and recovers before the low pullback.
        rig.nudgeJoint("Neck", -.089*smooth((b-6.85)/.77)*(1-rise) + .032*settle, .065*settle, -.042*rise);
      }
      for(const s of [-1,1]) {
        const limb = s > 0 ? "Right" : "Left";
        // Slide the shoulders forward before the wrists pass, leaving the lower arm room underneath.
        if (!street) {
          const close = smooth((cross-(s>0?.29:0))/.73);
          rig.setJointOffset(limb+"UpperArm", -s*.24*close, (s*.145-.13)*close, (s>0?-.23:-.42)*close);
        }
        rig.nudgeJoint(limb+"UpperLeg", stop*(s*.13+.065), -s*.09*stop, s*.13*stop);
        rig.nudgeJoint(limb+"LowerLeg", -stop*(.12 + (s>0 ? .12 : 0)));
        rig.nudgeJoint(limb+"Foot", stop*(.05-s*.09) - .29*float, 0, -s*.11*stop);
        rig.nudgeJoint(limb+"UpperArm", -.16*s*swing*(street ? 1-settle : 1-smooth((cross+.75)/.5)), 0, 0);
        if (settle) rig.nudgeJoint(limb+"UpperArm", .32*s*settle, 0, -.047*s*settle);
      }
    },
  };
}

const walk = [
  {t:0, angle:-.69, radius:5.16, height:.24, aim:1.18, fov:47, roll:-.09},
  {t:.72, angle:-.46, radius:6.19, height:.39, aim:1.73, fov:46, roll:-.075},
  {t:1.96, angle:-.21, radius:10.4, height:.81, aim:2.67, fov:44, roll:-.035},
  {t:3.9, angle:.065, radius:9.3, height:1.1, aim:2.83, fov:41, roll:0},
  {t:5.1, angle:.33, radius:7.55, height:1.64, aim:3.42, fov:43, roll:.028},
  {t:6, angle:1.08, radius:5.8, height:3.7, aim:4.07, fov:46, roll:.075},
];
const streetTrack = [
  {t:0, angle:.34, radius:8.1, height:.67, aim:2.66, fov:54, roll:.065},
  {t:2.4, angle:.11, radius:10.5, height:1.34, aim:2.83, fov:47, roll:.025},
  {t:5.8, angle:-.21, radius:7.45, height:2.05, aim:3.46, fov:47, roll:-.028},
  {t:7.82, angle:-.52, radius:4.64, height:3.68, aim:4.24, fov:39, roll:-.046},
  {t:9.24, angle:-.23, radius:8.65, height:.72, aim:2.79, fov:52, roll:-.018},
  {t:11.7, angle:.14, radius:9.67, height:.71, aim:2.66, fov:46, roll:.015},
  {t:13.3, angle:.24, radius:9.46, height:.84, aim:2.71, fov:48, roll:.024},
  {t:14, angle:.25, radius:9.35, height:.89, aim:2.74, fov:48, roll:.023},
];
const ascent = [
  {t:0, angle:2.9, radius:9.8, height:1.3, aim:2.93, fov:45, roll:.14},
  {t:2, angle:2.27, radius:9, height:2.2, aim:2.91, fov:46, roll:.08},
  {t:4.5, angle:.72, radius:10.2, height:3.74, aim:3.04, fov:48, roll:-.12},
  {t:6, angle:.23, radius:7.58, height:1.1, aim:3.67, fov:47, roll:-.05},
];
const stare = [
  {t:6,angle:.3,radius:4.9,height:-.22,aim:-.18,fov:40,roll:.04},
  {t:7.4,angle:.04,radius:3.79,height:-.3,aim:-.03,fov:36,roll:0},
  {t:8,angle:-.045,radius:3.52,height:-.34,aim:0,fov:36,roll:0},
];
const stance = [
  {t:8, angle:-.68, radius:6.12, height:1.21, aim:3.5, fov:53, roll:-.12},
  {t:8.59, angle:-.45, radius:8.71, height:.38, aim:2.96, fov:49, roll:-.053},
  {t:10, angle:-.12, radius:10.55, height:.54, aim:2.62, fov:42, roll:-.012},
  {t:12.15, angle:.12, radius:9.1, height:.91, aim:2.86, fov:43, roll:.015},
  {t:14, angle:.28, radius:7.18, height:1.92, aim:3.48, fov:43, roll:.035},
];
const wings = [
  {t:8, angle:-.87, radius:7.54, height:1.67, aim:3.26, fov:54, roll:-.22},
  {t:9.25, angle:-.53, radius:14.3, height:-.2, aim:2.82, fov:48, roll:-.11},
  {t:10.65, angle:-.12, radius:22.2, height:-.43, aim:2.69, fov:51, roll:-.02},
  {t:12.1, angle:.12, radius:19.3, height:-.27, aim:2.84, fov:50, roll:.014},
  {t:14, angle:.48, radius:9.43, height:.64, aim:3.12, fov:45, roll:.07},
];
export function finaleCamera(cast: Cast, location: string, b: number) {
  const {rig} = cast.hero, flying = location === "eclipse";
  const root = V(0, flying ? rig.object.position.y : 0, rig.object.position.z);
  if (location === "street") {
    // Linger on the dip. Retiming just the lens keeps travel locked to the soles.
    const t = b<=6 || b>=10 ? b : 6+4*speedRamp((b-6)/4,[{at:.5,width:.23,speed:.54}]);
    const view = orbitPath(root, streetTrack, t);
    view.fov += fovPunch(b*period, RETURN, {amount:2.6,decay:.23});
    view.shake = impactShake(b*period, RETURN, {amount:.038,decay:.24});
    return view;
  }
  if (b < 6) return orbitPath(root, flying ? ascent : walk, b);
  if (b < 8) return orbitPath(rig.jointPosition("Neck").add(V(0,.53,0)), stare, b);
  return orbitPath(root, flying ? wings : stance, b);
}
