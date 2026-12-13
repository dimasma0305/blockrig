// One timing source for animation, camera and the offline effects mix.
import { V, speedRamp, travelProgress } from "blockrig/video";

// Seconds from the bedroom cut. The clock ticks on whole seconds from the first ring.
export const wake = {ring:.22, eyes:.36, sit:.51, turn:1.04, phone:1.55, reaction:2.95, flop:3.39, land:3.86};
/** @param {{start:number}[]} words */
export const enterAt = words => words[5]?.start ?? .72;
export const WIN_BPM = 110.5;
const period = 60/WIN_BPM;
// Times in the continuing instrumental phrase, measured from the first step.
export const encore = {start:7.6, ear:8.38, open:9.46, wide:10, leap:11.1, overhead:12.18, catch:12.73, lift:13.27, fist:14.35};
// Camera flashes and the matching stereo shutter transients share one clock.
export function shutterTimes(i,arena=false){
  const offset=(i*7%13)*.092;
  return (arena ? [.14,2.7,4.63] : [8.26,11.09,12.32,14.04]).map(t=>t+offset);
}
export const contacts = [0, .665, 1.51, 4*period, 2.865, 3.675, 8*period, 5.015, 5.84, 6.645, 7.195];

export const arrivals = [
  [.15,0,-.21,.26], [.32,1,-.12,.39], [.5,3,.42,.34], [.7,2,.14,.23],
  [.9,0,-.08,.29], [1.1,1,.17,.41], [1.3,2,.21,.25], [1.6,2,.17,.37],
  [1.79,3,.32,.29], [1.99,0,-.14,.35], [2.21,2,.09,.29], [2.42,4,.38,.62],
  [2.63,3,.34,.26], [2.84,25,.21,.58], [3.05,2,.16,.36],
];

export const PX = 400;                           // plaza origin
export const TERMINAL = { x: PX, z: -30 + 25.2 }; // just outside the dome, at the vault door
export const BARRIER_Z = 10;
// Keep both bends inside the open strip beside the barrier. Approach the typing mark facing the terminal.
export const approach = [V(PX + 9, 0, BARRIER_Z + 3), V(PX + 8.2, 0, BARRIER_Z + 0.9),
  V(PX + 0.5, 0, BARRIER_Z + 0.9), V(TERMINAL.x, 0, TERMINAL.z + 1.6)];

export const approachProgress = p => travelProgress(speedRamp(p, [{at:.43,width:.18,speed:.59}]));

/** @param {{word:string,start:number}[]} words */
export function handCues(words){
  const lastPress=words.find(w=>/^source/i.test(w.word))?.start ?? 1.82;
  return (/** @type {const} */ (["Left","Right"])).map((side,i)=>{
    const keys = i ? [19, 31, 20, 30, 32, 20] : [23, 13, 24, 12, 23, 13];
    const times = i ? [.052, .16, .28, .72, .856, 1] : [0, .11, .214, .646, .793, .935];
    return {side,presses:keys.map((key,j)=>({key,at:times[j]*lastPress}))};
  });
}

export const stepDelay = .075;
export const formation = seconds => travelProgress(seconds / .6, {start:.24,stop:.32});
export const jumpStart = payoff => Math.max(0,payoff-.51);
export const flight = .52;
