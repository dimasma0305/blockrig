import { smooth } from "./motion.js";

/**
 * BlockRig extra. Sample a film transition centred on the first frame of the
 * destination shot, without overlapping the scenes or shifting speech. Times
 * are in seconds. Each half fits inside its adjacent shot. The strongest
 * cover wins a tie with a nearby cut (first cue wins equal amounts).
 * Set loop on the first shot to cover the seam from the final shot.
 * Missing shots are ignored so a recipe also works on a shorter edit.
 */
export function transitionAt(timeline, frame, cues) {
  let best = null;
  for (const { to, kind, before = .14, after = .22, strength = 1, colour, loop = false } of cues) {
    const index = timeline.SHOTS.findIndex(s => s.id === to);
    if (index < 0) continue;
    const shot = timeline.SHOTS[index], prev = timeline.SHOTS[index - 1];
    const last=timeline.SHOTS[timeline.SHOTS.length-1];
    const wrap=loop && index===0 && last!==shot && frame>=last.startFrame && frame<last.endFrame;
    const delta=frame-(wrap ? last.endFrame : shot.startFrame);
    if (!wrap && (frame < (prev ?? shot).startFrame || frame >= shot.endFrame)) continue;
    const span = delta < 0
      ? Math.min(before * timeline.FPS, wrap ? last.endFrame-last.startFrame : shot.startFrame-prev.startFrame)
      : Math.min(after * timeline.FPS, shot.endFrame - shot.startFrame);
    if (!(span > Math.abs(delta))) continue;
    const cover = smooth(1 - Math.abs(delta) / span);
    const amount = cover * Math.min(1, strength);
    if (!(amount > (best?.amount ?? 0))) continue;
    best = { kind, colour, amount, progress: delta < 0 ? cover / 2 : 1 - cover / 2 };
  }
  return best;
}
