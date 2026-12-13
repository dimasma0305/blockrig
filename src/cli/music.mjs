// The music composer: original, synthesised background tracks for a mood (no samples, nothing to credit).
// compose(theme, seconds, seed) -> Float32Array (mono) or [left, right] (stereo), 48 kHz; writeWav(path, samples)
import fs from "node:fs";
import { phonk } from "./music-phonk.mjs";
import { memory } from "./music-memory.mjs";
import { piano } from "./music-piano.mjs";
import { brainrot } from "./music-brainrot.mjs";
import { story } from "./music-story.mjs";
import { bedroom } from "./music-bedroom.mjs";
import { casio } from "./music-casio.mjs";
import { quirkyArp, quirkyArpDream } from "./music-arp.mjs";
import { score, SCORE_THEMES } from "./music-score.mjs";
export { SCORE_THEMES };

export const SR = 48000;
// The scored themes (blockrig/src/cli/music-score.mjs): 8-bar earworm loops arranged with scribbletune and played by
// blockrig's synths, stereo: happy, comedy, mystery, suspense, action, cyber, triumph, sad, chill, heartfelt. Each also
// comes as <theme>-hook (hook-forward, for shots with no narration) and <theme>-bed (underscore only, no tune); the
// plain name is the voice-safe mix.
// memory / memory-faded: a worn 1930s ballroom record far away (blockrig/src/cli/music-memory.mjs)
// goofy-piano / sneaky-piano: bouncy brainrot-style piano (blockrig/src/cli/music-piano.mjs)
/** The mood names docs/audio.md can use. */
export const THEME_NAMES = [...SCORE_THEMES.flatMap((t) => [t, `${t}-hook`, `${t}-bed`]), "phonk", "phonk-130", "memory", "memory-faded", "goofy-piano", "sneaky-piano", "brainrot", "story", "bedroom", "casio", "quirky-arp", "quirky-arp-dream"];
/** "happy-hook" -> { theme: "happy", mix: "hook" }; null when it isn't a scored theme. */
export function scored(name) {
  const m = /^(.*?)(?:-(hook|bed))?$/.exec(name);
  return SCORE_THEMES.includes(m[1]) ? { theme: m[1], mix: m[2] ?? "voice" } : null;
}

/**
 * A scored theme's seamless loop ([left, right], 48 kHz, 8 bars: 13-27 s), meant to repeat under a section: the video's
 * music players loop it (timings.json `loop: true`). null for the hand-written themes (they play once, full length).
 */
export function loopOf(name, seed = 1) { const s = scored(name); return s ? score(s.theme, seed, { mix: s.mix }) : null; }
/** Repeat a loop for `seconds`, with a short fade in and a fade out (what the players do with a looped section). */
export function repeatLoop([L, R], seconds, { fadeIn = 0.05, fadeOut = 0.6 } = {}) {
  const n = Math.ceil(seconds * SR), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const f = Math.min(1, i / (fadeIn * SR), (n - i) / (fadeOut * SR)); a[i] = L[i % L.length] * f; b[i] = R[i % R.length] * f; }
  return [a, b];
}

/** A theme's track for `seconds`: a Float32Array (mono) or [left, right] (the scored themes: their loop, repeated), 48 kHz. */
export function compose(theme, seconds, seed = 1) {
  if (theme === "phonk" || theme === "phonk-130") return phonk(seconds, seed, theme === "phonk" ? 150 : 130);
  if (scored(theme)) return repeatLoop(loopOf(theme, seed), seconds);
  if (theme === "memory" || theme === "memory-faded") return memory(seconds, seed, theme === "memory-faded");
  if (theme === "quirky-arp-dream") return quirkyArpDream(seconds, seed); // the same, on soft piano and dream synths (blockrig/src/cli/music-arp.mjs)
  if (theme === "quirky-arp") return quirkyArp(seconds, seed); // the default: 94 bpm awkward arpeggio loop, A=451 (blockrig/src/cli/music-arp.mjs)
  if (theme === "casio") return casio(seconds, seed); // quirky toy-keyboard comedy loop (blockrig/src/cli/music-casio.mjs)
  if (theme === "bedroom") return bedroom(seconds, seed); // dreamy guitar melody loop (blockrig/src/cli/music-bedroom.mjs)
  if (theme === "story") return story(seconds, seed); // melodic, neither happy nor sad (blockrig/src/cli/music-story.mjs)
  if (theme === "brainrot") return brainrot(seconds, seed); // the earworm (blockrig/src/cli/music-brainrot.mjs)
  if (theme === "goofy-piano" || theme === "sneaky-piano") return piano(seconds, seed, theme.split("-")[0]);
  throw new Error(`unknown theme ${theme} (${THEME_NAMES.join(", ")})`);
}

/** Write 16-bit PCM: a Float32Array (mono) or [left, right] (stereo). */
export function writeWav(path, x) {
  const ch = Array.isArray(x) ? x : [x], nc = ch.length, len = ch[0].length, bytes = len * nc * 2, b = Buffer.alloc(44 + bytes);
  b.write("RIFF", 0); b.writeUInt32LE(36 + bytes, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(nc, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * nc * 2, 28); b.writeUInt16LE(nc * 2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(bytes, 40);
  for (let i = 0, o = 44; i < len; i++) for (let c = 0; c < nc; c++, o += 2) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(ch[c][i] * 32767))), o);
  fs.writeFileSync(path, b);
}
