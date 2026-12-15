#!/usr/bin/env node
// The video pipeline as one command (BlockRig extra): run it inside a video project made from examples/template.
// Each video's package.json calls it ("voice": "blockrig docs && blockrig voice"), so a fix here reaches every video;
// the commands read and write the current folder (docs/, assets/, src/generated, out/) and load Remotion and the voice
// models from the video's own node_modules (project.mjs).
//   npx blockrig stills s03 s05        npx blockrig render --only s03        npx blockrig help
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CLI_DIR } from "./project.mjs";

/** command -> [file in src/cli, what it does] */
export const COMMANDS = {
  guide: ["guide.mjs", "find a workflow or API by goal, --shot ID or --story, with optional --json"],
  docs: ["docs.mjs", "compile and check docs/story.md + docs/audio.md into src/generated/story.json"],
  voice: ["voice.mjs", "narration (one clip per shot), word timings and music; --music-only keeps the narration"],
  audition: ["audition.mjs", "compare expressive readings with local recordings (--shots s01,s03 --takes 5)"],
  pitch: ["pitch.mjs", "audition a dry voice without revoicing (pitch FILE.wav --target 180 --limit 1.22)"],
  direct: ["direct.mjs", "apply docs/delivery.json to existing voice clips without changing shot lengths"],
  foley: ["foley.mjs", "mix shot-local movement and location sound from scripts/foley.mjs into a stereo effects track"],
  cinematic: ["cinematic.mjs", "review, refine, stage and render the story (--preview or --benchmark FILE)"],
  beats: ["beats.mjs", "estimate tempo and attack times for each music cue or one shot (beats s15) in out/beats.json"],
  music: ["music-preview.mjs", "list the music themes, or hear one: blockrig music happy (its loop in out/music-happy.wav)"],
  sfx: ["sfx.mjs", "list recorded effects, audition one (sfx whoosh) or prepare the whole bank (sfx --all)"],
  check: ["check.mjs", "the voice says the right words, pace, captions (run after voice)"],
  stills: ["stills.mjs", "one still per shot and out/contact-sheet.jpg; `stills s03 s05@0.2`, SCALE=1, DEBUG=1"],
  collide: ["collide.mjs", "the staging check: cameras in walls, hidden faces, people in props or each other"],
  render: ["render.mjs", "the video to out/<slug>.mp4, cached per shot, --stream for in-memory capture and optional NVENC, --hq for lossless frames, --only s03,s05, --fresh, --debug, --audio-only [--wav]"],
  make: ["make.mjs", "everything up to collide and out/report.html; --render to render too"],
  qa: ["qa.mjs", "frame QA of the rendered video: cuts inside shots, flicker, black and frozen frames, optional mix checks (out/qa.json)"],
  preview: ["preview.mjs", "a small mp4 and a gif for sharing; --to <dir> --start <s> --len <s>"],
  assets: ["fetch-assets.mjs", "restore models, skies, textures, music and recorded effects in assets/manifest.json (--only sfx)"],
  roblox: ["fetch-roblox.mjs", "download Roblox items via browser, or --open-cloud <decalPack|--bodies> for automatic face or R15 body downloads"],
  pack: ["pack.mjs", "whole Roblox packs by id: bundle:356 rthro, user:Roblox player, asset:<id> name"],
  new: ["new-video.mjs", "start a new video from the template: blockrig new ../my-video \"Title\""],
  "setup-voice": ["setup-voice.mjs", "set up local Qwen3-TTS (--qwen), Fish Speech (--fish) or Python Chatterbox and Kokoro (--legacy)"],
  bench: ["bench.mjs", "render-speed benchmark: frames per second under different settings"],
  "fast-gpu": ["fast-gpu.mjs", "render on the fast GPU on a Windows laptop with two (asks first)"],
  "asset-sizes": ["asset-sizes.mjs", "print GLB model sizes, to pick a scale before placing"],
};

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === "help" || cmd === "--help" || !COMMANDS[cmd]) {
  if (cmd && !COMMANDS[cmd] && cmd !== "help" && cmd !== "--help") console.error(`blockrig: unknown command "${cmd}"\n`);
  console.log("blockrig <command> [args]   (run inside a video project)\n");
  for (const [k, [, what]] of Object.entries(COMMANDS)) console.log(`  ${k.padEnd(12)} ${what}`);
  process.exit(cmd && !COMMANDS[cmd] && cmd !== "help" && cmd !== "--help" ? 1 : 0);
}
const file = path.join(CLI_DIR, COMMANDS[cmd][0]);
process.argv = [process.argv[0], file, ...rest]; // the command reads its own arguments from process.argv.slice(2)
if (cmd === "assets") {
  const { fetchAssets } = await import("./fetch-assets.mjs");
  const i = rest.indexOf("--only");
  await fetchAssets({ only: i < 0 ? null : rest[i + 1], automatic: rest.includes("--auto") });
} else {
  if (["render", "stills", "collide", "make"].includes(cmd)) {
    const { fetchAssets } = await import("./fetch-assets.mjs");
    const i = rest.indexOf("--track");
    await fetchAssets({ automatic: true, only: rest.includes("--audio-only") ? "music" : null,
      track: i < 0 ? null : rest[i + 2] });
  }
  await import(pathToFileURL(file).href);
}
