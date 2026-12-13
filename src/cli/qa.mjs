// Frame QA of a rendered video: what a viewer sees go wrong between frames, found without watching it. Decodes the
// video small and grey (ffmpeg), compares each frame with the last, and reports per shot:
//   - cut    a hard change inside a shot (the camera jumped); a shot that means one (a second angle, a screen
//            popping on) says `- qa: cut` in docs/story.md. The first frames of a shot are skipped (its transition)
//   - flicker one or two frames that pop to something else and back (a camera choosing between two angles, a prop
//            blinking in and out): the picture at i-1 and i+1 agree, i is different
//   - black  black frames (a gap between segments, a camera inside a wall)
//   - frozen the picture standing still for over a second inside a shot (a stalled clip, a render that repeated)
// Found by hand, video after video (examples/sekai, 2026-12-04: a laptop zoom flickering between two angles, a black
// frame between two segments), with scdet and blackdetect; now one command. Writes out/qa.json; exit code 1 on a cut,
// flicker or black frame. BlockRig extra.
//   blockrig qa                 out/<slug>.mp4
//   blockrig qa out/other.mp4
import fs from "node:fs";
import { qaAudio } from "./audio-qa.mjs";
import { exposureReport, exposureSample } from "./exposure.mjs";
import { spawn, execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const W = 72, H = 128; // small and grey: enough to see a cut, cheap to compare

/** Mean absolute difference of two grey frames, 0..255. */
export function frameDiff(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };

/**
 * The analysis, on numbers alone (tested without a video). `d[i]`: frameDiff(frame i-1, frame i) (d[0] = 0);
 * `skip[i]`: frameDiff(frame i-1, frame i+1); `luma[i]`: the frame's mean; `starts`: the frames where shots start
 * (cuts there are meant). Returns [{ kind, frame, frames?, value }].
 */
export function findProblems({ d, skip, luma, starts, fps, cutOk = () => false }) {
  const out = [], n = d.length, nearStart = (i) => starts.some((s) => i >= s - 1 && i <= s + 6); // a cut and its transition (a glitch, a flash)
  const local = (i) => { const w = []; for (let j = Math.max(1, i - 15); j < Math.min(n, i + 16); j++) if (Math.abs(j - i) > 2) w.push(d[j]); w.sort((x, y) => x - y); return w[w.length >> 1] ?? 0; };
  for (let i = 1; i < n; i++) {
    if (nearStart(i)) continue;
    const base = local(i), big = Math.max(18, base * 4);
    // a pop: i differs from both neighbours, which agree with each other (one frame), or i..i+1 differ and i+2 is back
    if (d[i] > big && i + 1 < n && d[i + 1] > big && skip[i] < Math.min(d[i], d[i + 1]) * 0.35) { out.push({ kind: "flicker", frame: i, value: +d[i].toFixed(1) }); i++; continue; }
    if (d[i] > Math.max(30, base * 5) && !cutOk(i)) out.push({ kind: "cut", frame: i, value: +d[i].toFixed(1) });
  }
  // black runs (2+ frames) and frozen runs (over a second with no change, not at the very start or end)
  const runs = (test, min, kind) => { let s = -1; for (let i = 0; i <= n; i++) { const on = i < n && test(i); if (on && s < 0) s = i; if (!on && s >= 0) { if (i - s >= min) out.push({ kind, frame: s, frames: i - s }); s = -1; } } };
  runs((i) => luma[i] < 6, 2, "black");
  runs((i) => i > 0 && d[i] < 0.05 && !nearStart(i), Math.round(fps * 1.2), "frozen");
  return out.sort((a, b) => a.frame - b.frame);
}

/** Decode `file` to small grey frames and run findProblems. */
export async function qaVideo(file, { starts = [], cutOk } = {}) {
  const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", file], { encoding: "utf8" }).trim();
  const [num, den] = probe.split("/").map(Number), fps = num / (den || 1);
  if (!Number.isFinite(fps) || fps<=0) throw new Error("No timed video stream in " + file);
  const ff = spawn("ffmpeg", ["-v", "error", "-xerror", "-i", file, "-vf", `scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  // A missing or damaged stream must not pass as a clean zero-frame render.
  const finished = new Promise(resolve => {
    ff.once("error",resolve);
    ff.once("close",code => resolve(code===0 ? null : new Error("Frame decoding failed: " + code)));
  });
  const size = W * H, d = [], skip = [], luma = [], samples = [];
  let buf = Buffer.alloc(0), prev2 = null, prev = null;
  for await (const chunk of ff.stdout) {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= size) {
      const f = Uint8Array.from(buf.subarray(0, size)); buf = buf.subarray(size);
      samples.push(exposureSample(f));
      d.push(prev ? frameDiff(prev, f) : 0); luma.push(mean(f));
      if (prev2) skip[d.length - 2] = frameDiff(prev2, f);
      prev2 = prev; prev = f;
    }
  }
  const failure = await finished;
  if (failure) throw failure;
  if (!d.length || buf.length) throw new Error("Missing or partial frame data in " + file);
  skip[d.length - 1] = Infinity; skip[0] = Infinity;
  const timing = {starts: starts.map(s=>Math.round(s*fps)), fps, cutOk: cutOk ? i=>cutOk(i/fps) : undefined};
  return {fps,frames:d.length,problems:findProblems({d,skip,luma,...timing}),exposure:exposureReport(samples,timing)};
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const story = JSON.parse(fs.readFileSync("src/generated/story.json", "utf8"));
  const file = process.argv[2] ?? `out/${story.slug}.mp4`;
  if (!fs.existsSync(file)) { console.error(`blockrig qa: no ${file} (render first)`); process.exit(1); }
  const { createTimeline } = await import("../video/timeline.js");
  const T = createTimeline(story, JSON.parse(fs.readFileSync("assets/audio/timings.json", "utf8")));
  const shotAt = (sec) => T.SHOTS.find((s) => sec >= s.start && sec < s.end) ?? T.SHOTS[T.SHOTS.length - 1];
  const cutOk = (sec) => /\bcut\b/.test(story.shots.find((s) => s.id === shotAt(sec).id)?.qa ?? "");
  console.log(`qa: ${file}...`);
  const r = await qaVideo(file, { starts: T.SHOTS.map((s) => s.start), cutOk });
  if(r.fps!==T.FPS || r.frames!==T.TOTAL_FRAMES){
    r.timelineMismatch={expectedFrames:T.TOTAL_FRAMES,expectedFps:T.FPS};
    console.error("Timeline mismatch. Expected "+T.TOTAL_FRAMES+" frames at "+T.FPS+" fps, found "+r.frames+" at "+r.fps+". Check the export and project timing before interpreting shot warnings.");
  }
  const settings="docs/mix-check.json";
  let audioErrors=0;
  if(fs.existsSync(settings)){
    const options=JSON.parse(fs.readFileSync(settings,"utf8"));
    if(process.argv.includes("--alternate-track")) options.beats={};
    try {
      r.audio=qaAudio(file,T,options);
    } catch(error) {
      r.audio={error:error.message};
      console.error(error.message);
      audioErrors++;
    }
    if(!r.audio.error){
      const a=r.audio;
      console.log("  audio "+a.lufs+" LUFS, "+a.peakDbTP+" dBTP, "+a.peakDbFS+" dBFS, "+a.sync.length+" music cues");
      for(const issue of a.warnings){
        console.log("  audio "+issue);
        if(["silent","overload","clipping-risk"].includes(issue)) audioErrors++;
      }
      for(const cue of a.sync){
        if(cue.state==="ok") continue;
        console.log("  "+cue.id+" +"+cue.time+"s music "+cue.state+(cue.offsetMs==null?"":" "+cue.offsetMs+" ms"));
        if(cue.state==="drift") audioErrors++;
      }
    }
  }
  const tc = (f) => { const s = f / r.fps; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`; };
  for (const p of r.problems) console.log(`  ${p.kind.padEnd(7)} ${tc(p.frame)}  ${shotAt(p.frame / r.fps).id}${p.frames ? `  ${p.frames} frames` : ""}${p.value != null ? `  (change ${p.value})` : ""}`);
  for (const p of r.exposure.warnings) console.log("  review " + p.kind + " at " + tc(p.frame) + " in " + shotAt(p.frame/r.fps).id);
  const bad = r.problems.filter((p) => p.kind !== "frozen");
  console.log(r.problems.length || r.exposure.warnings.length ? `${bad.length} problem(s), ${r.problems.length - bad.length + r.exposure.warnings.length} note(s) in ${r.frames} frames` : `picture clean: ${r.frames} frames, no cuts inside shots, no flicker, no black frames`);
  r.exposure.shots = r.exposure.shots.map(s => ({...s,id:shotAt((s.start+.5)/r.fps).id}));
  fs.writeFileSync("out/qa.json", JSON.stringify({ file, ...r, problems: r.problems.map((p) => ({ ...p, time: tc(p.frame), shot: shotAt(p.frame / r.fps).id })) }, null, 1));
  process.exit(bad.length || audioErrors || r.timelineMismatch ? 1 : 0);
}
