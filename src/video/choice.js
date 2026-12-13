// One choice for a whole shot. A camera helper that picks between options (screenShot: the least turn of the angle
// that sees past the people) and decides on each frame alone flips between options whenever something moves across
// the line (a typing hand): the picture jumps back and forth (found 2026-12-04, examples/sekai: a laptop zoom
// flickered between two angles). Inside guardShot, every sample of the shot votes, and every frame then uses the first
// option that worked on all of them (else the one that worked on most). Outside a guardShot it decides per call, as
// before. Frame-pure: the same samples in every render tab. BlockRig extra.
//
//   const k = shotChoice("my-helper:" + device.uuid, options.length, (i) => works(options[i]));  // -1 = none works
let ctx = null;

/**
 * The option to use (0..count-1), or -1 when none works. `ok(i)`: does option i work for the scene as posed now.
 * @param {string} name what is being chosen (unique per helper and subject within a shot)
 * @param {number} count
 * @param {(i: number) => boolean} ok
 */
export function shotChoice(name, count, ok) {
  if (ctx?.fixed?.has(name)) return ctx.fixed.get(name);
  if (ctx?.votes) {
    const row = []; for (let i = 0; i < count; i++) row.push(!!ok(i));
    (ctx.votes.get(name) ?? ctx.votes.set(name, []).get(name)).push(row);
    return row.indexOf(true);
  }
  for (let i = 0; i < count; i++) if (ok(i)) return i;
  return -1;
}

/** Run `fn` with a choice context: { votes: Map } collects, { fixed: Map } replays. (guardShot does this.) */
export function withChoices(c, fn) { const prev = ctx; ctx = c; try { return fn(); } finally { ctx = prev; } }

/** From the votes: the first option that worked on every sample, else the one that worked on the most (-1: none). */
export function resolveChoices(votes) {
  const out = new Map();
  for (const [name, rows] of votes) {
    const n = Math.max(0, ...rows.map((r) => r.length)); let best = -1, most = 0;
    for (let i = 0; i < n; i++) { const c = rows.filter((r) => r[i]).length; if (c === rows.length) { best = i; break; } if (c > most) { most = c; best = i; } }
    out.set(name, best);
  }
  return out;
}
