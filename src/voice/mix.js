/**
 * BlockRig extra. Return background gain at video time in seconds. The measured lines act like a
 * sidechain, with lookahead and a fixed reduction in dB instead of a level-dependent compressor.
 * https://create.roblox.com/docs/reference/engine/classes/AudioCompressor
 * Merge short gaps so a bed won't surge between sentences. Seeking doesn't depend on the previous sample.
 * @param {{start: number, audioDuration?: number}[]} shots Timeline shots in chronological order.
 * @param {number} [duckDb] Positive reduction in dB, 0 disables ducking.
 */
export function speechGain(shots, duckDb = 0) {
  const attack = 0.08, release = 0.32, low = 10 ** (-duckDb / 20);
  if (!(duckDb > 0)) return () => 1;
  const spans = [];
  for (const { start, audioDuration } of shots) {
    if (!(audioDuration > 0)) continue;
    const end = start + audioDuration, last = spans[spans.length - 1];
    if (last && start - last.end <= attack + release) last.end = Math.max(last.end, end);
    else spans.push({ start, end });
  }
  return (time) => {
    let lo = 0, hi = spans.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (spans[mid].end + release <= time) lo = mid + 1;
      else hi = mid;
    }
    const span = spans[lo];
    if (!span || time <= span.start - attack) return 1;
    const u = Math.max(0, (span.start - time) / attack, (time - span.end) / release);
    return low + (1 - low) * u * u * (3 - 2 * u);
  };
}
