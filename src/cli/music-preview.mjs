// blockrig music: hear a music theme without re-voicing the video.
//   blockrig music                       list the themes (the scored ones say what they sound like)
//   blockrig music happy                 out/music-happy.wav: the scored theme's seamless 8-bar loop (play it on repeat)
//   blockrig music happy-hook            the hook-forward mix (happy-bed: no tune, underscore only)
//   blockrig music happy 30              30 s of it, the loop repeated (as the video plays it)
//   blockrig music cyber --seed 3        another tune (each music section of a video gets its own seed)
//   blockrig music all                   every theme
import fs from "node:fs";
import { compose, loopOf, scored, writeWav, THEME_NAMES } from "./music.mjs";
import { SCORE_ABOUT, loopSeconds } from "./music-score.mjs";
import { DEFAULT_MUSIC } from "blockrig/voice";

const HAND = { "phonk-130": "130 bpm guide with the first bass hit at 0.8 s", phonk: "150 bpm cowbell hook and sliding bass, drops on beat three (0.8 s)", "quirky-arp-dream": "the quirky-arp loop on soft piano and dream synths, no drums, big reverb", "quirky-arp": "bouncy awkward arpeggio, 94 bpm tuned to A=451: staccato piano, detuned synth, lo-fi beat" };
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const seed = +flag("--seed", 1), outDir = flag("--out", "out"), [theme, secs] = args;
if (!theme) {
  console.log("Music themes (docs/audio.md, ## Music: `- <shot>: <theme>`):\n");
  for (const t of THEME_NAMES) if (!/-(hook|bed)$/.test(t)) console.log(`  ${t.padEnd(13)} ${SCORE_ABOUT[t] ? `${loopSeconds(t).toFixed(1)}s loop, ${SCORE_ABOUT[t]}` : (HAND[t] ?? "hand-written track (blockrig/src/cli/music-*.mjs)")}${t === DEFAULT_MUSIC ? "  <- the default (a video with no music listed gets it)" : ""}`);
  console.log("\nEach scored theme is the voice-safe mix; <theme>-hook brings the tune forward (shots with no narration), <theme>-bed drops it.");
  console.log("\nHear one: blockrig music <theme> [seconds] [--seed n]  (writes out/music-<theme>.wav)");
  process.exit(0);
}
const list = theme === "all" ? THEME_NAMES : [theme];
for (const t of list) if (!THEME_NAMES.includes(t)) { console.error(`blockrig music: no theme "${t}" (${THEME_NAMES.join(", ")})`); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
for (const t of list) {
  const t0 = Date.now(), file = `${outDir}/music-${t}.wav`, loop = !secs && loopOf(t, seed);
  writeWav(file, loop || compose(t, +(secs ?? 30), seed));
  console.log(`${file}  ${loop ? `a ${loopSeconds(scored(t).theme).toFixed(1)} s loop (play on repeat)` : `${secs ?? 30} s`}  (${((Date.now() - t0) / 1000).toFixed(1)} s to make)`);
}
