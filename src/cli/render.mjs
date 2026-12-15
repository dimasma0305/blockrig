// Full render to out/<slug>.mp4 (1080x1920, 60 fps, H.264 CRF 18), with caching so a re-render only redoes what changed:
//   - the bundle is reused until the code changes (blockrig/src/cli/bundle.mjs);
//   - every shot is rendered into its own video segment, cached under out/.cache/shots by a key made of the code (not
//     the story data), the story's shared settings, the shot's own story entry and voice clip, its length in frames,
//     the assets it can see, absolute start time and the render settings;
//   - the soundtrack is mixed by ffmpeg (no browser) once per voice / music change;
//   - each segment is encoded as soon as its shot is drawn, while the browser draws the next shots;
//   - the final MP4 is the cached segments joined without re-encoding, plus the soundtrack (seconds).
//   blockrig render [--debug] [--no-roblox] [--only s03,s05] [--fresh] [--hq]
//     --audio-only    mix out/<slug>-mix.m4a without launching a browser
//     --wav           with --audio-only, keep 48 kHz float stereo for further editing
//     --quality NAME  draft, high, cinematic or ultra in videos that take a quality prop
//     --hq            lossless intermediate frames, H.264 CRF 16, separate -hq.mp4
//     --stream        capture missing shots together and pipe frames to FFmpeg in memory
//     --only s03,s05  re-render just these shots, and reuse every other shot's latest segment even if the code
//                     changed (when you know your change only touched these shots)
//     --track s13 none | --track s13 music.wav --offset 12.5   replace one music section for this export
//     --fresh         ignore the cache
//     --debug         burns the debug overlay in (for review, never for posting)
//     --no-roblox     without Roblox items (they are used by default once npm run roblox downloaded them)
// Prints where the time went (bundle, each render run in frames per second, audio, join).
import fs from "node:fs";
import {reelGain} from "./audio-qa.mjs";
import {pictureKey,warmSize} from "./visual-cache.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createTimeline } from "blockrig/video";
import { streamShots, streamEncoder } from "blockrig/render";
import { backgroundGain } from "blockrig/voice";
import { musicEdit } from "./music-edit.mjs";
import { frameFormat, segmentList } from "./frame-format.mjs";
import { getBundle, withStory } from "./bundle.mjs";
import { fromProject } from "./project.mjs";
import { prepareFoley } from "./foley.mjs";
// framing problems the video reports (blockrig/video checkFraming), each printed once
const framingSeen = new Set();

const args = process.argv.slice(2), has = (f) => args.includes(f), after = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const T0 = Date.now(), times = [], lap = (what, t) => times.push(`${what} ${((Date.now() - t) / 1000).toFixed(1)} s`);
const story = JSON.parse(fs.readFileSync("src/generated/story.json", "utf8"));
// Resolve recordings before reading timings and computing the soundtrack cache key.
const wavMix=has("--audio-only") && has("--wav");
if(has("--wav") && !wavMix) throw new Error("Use --audio-only --wav to export the uncompressed mix.");
const timelineFile="assets/audio/timings.json";
const timings=JSON.parse(fs.readFileSync(timelineFile,"utf8"));
if (fs.existsSync("scripts/foley.mjs") || story.shots.some(s=>s.sfx) || story.ambience?.length || timings.foley?.sha256)
  await prepareFoley(timings);
const debug = has("--debug"), roblox = !has("--no-roblox") && fs.existsSync("assets/roblox/cast.json");
const only = (after("--only") ?? "").split(",").filter(Boolean), fresh = has("--fresh");
const quality = has("--quality") ? after("--quality") ?? "" : undefined;
const format = frameFormat(has("--hq"), quality), ext = format.capture.imageFormat;
const stream = has("--stream") && !has("--audio-only");
if (stream) format.suffix += "-stream";
const edit = musicEdit(args, story);
const inputProps = { debug, roblox, ...(quality ? {quality} : {}) }, props = withStory(inputProps); // props: what the video gets (with the story data)
const out = `out/${story.slug}${roblox ? "" : "-cc0"}${debug ? "-debug" : ""}${format.suffix}${props.cinematic?.film ? "-film" : process.env.BLOCKRIG_CINEMA_PLAN ? "-directed" : ""}${edit?.suffix ?? ""}.mp4`;
// 4 tabs in the one shared browser: measured on an RTX 4060 laptop (blockrig/src/cli/bench.mjs, SHARED=1), 4 tabs draw 15
// frames/s and start in 7.5 s, 8 tabs 10-11 frames/s and 10 s (full render under the same load: 107 s vs 167 s).
// remotion.config.ts keeps 8 for the plain Remotion CLI, which starts a fresh browser each time.
const concurrency = Number(process.env.CONCURRENCY) || 4;
const CRF = format.crf, CACHE = path.resolve("out/.cache"), SHOTS = path.join(CACHE, "shots" + format.suffix);
fs.mkdirSync(SHOTS, { recursive: true });
// ffmpeg never reads stdin (-nostdin, stdin closed: from a background shell it can wait on it), and no ffmpeg step
// may take longer than 10 minutes: a stuck step fails the render instead of holding it for hours.
const ffmpeg = (a) => execFileSync("ffmpeg", ["-nostdin", ...a], { stdio: ["ignore", "pipe", "pipe"], timeout: 600000, maxBuffer: 2 ** 31 - 1 });
const sha = (...parts) => { const h = crypto.createHash("sha1"); for (const p of parts) h.update(typeof p === "string" ? p : JSON.stringify(p)); return h.digest("hex").slice(0, 16); };

// ---- what the frames depend on besides the code: the assets a frame can show (not the audio), the timings
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const visualAssets = sha(...walk("assets").filter((f) => !/[\\/]audio[\\/]|[\\/]credits\.json$|[\\/]roblox[\\/](locations|needs|pack-links|pack-round)/.test(f)).sort().map((f) => { const s = fs.statSync(f); return `${f}|${s.size}|${s.mtimeMs}`; }));
const audioKey = sha(...walk("assets/audio").sort().map((f) => { const s = fs.statSync(f); return `${f}|${s.size}|${s.mtimeMs}`; }));

// ---- each shot's frames, from the same timeline the video uses (whole frames per shot)
const T = createTimeline(story, timings);
const shots = T.SHOTS.map((s) => ({ id: s.id, start: s.startFrame, end: s.endFrame }));
const fps = T.FPS, total = T.TOTAL_FRAMES;
let t;
// ---- the soundtrack, mixed from the same timeline the video uses (voice clips on their shots at full volume, music
// sections at 0.13, about 14 dB under the narration, as blockrig/remotion Soundtrack plays them). ffmpeg decodes each clip and encodes the result; the
// mix itself is a sum in Node, at exact sample offsets. ffmpeg's amix over many delayed inputs hung on some runs (1 in 4
// on the template, for hours on a 49-input video) and with a fixed-length pad gave a different length on some runs.
const duckDb = story.voice?.duckDb ?? 0;
const scoreOnly=!!props.cinematic && !edit && T.MUSIC.length>0 && !T.SHOTS.some(s=>s.audio);
const mixExt = wavMix ? ".wav" : ".m4a";
const audio = path.join(CACHE, `audio-${sha(audioKey, scoreOnly, edit, shots.map(s => [s.id, s.start, s.end]), total, fps, 6, T.FOLEY ?? null, duckDb, T.SHOTS.map(s=>s.duckOffset))}${mixExt}`);
if (!fs.existsSync(audio) || fresh) {
  t = Date.now();
  const RATE = 48000, at = (sec) => Math.round(sec * RATE), mix = new Float32Array(at(total / fps) * 2);
  const decode = (f) => { const b = ffmpeg(["-v", "error", "-i", f, "-f", "f32le", "-ar", String(RATE), "-ac", "2", "pipe:1"]); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
  const add = (f, from, len, volume) => { const x = decode(f), o = at(from) * 2, n = Math.min(x.length, at(len) * 2, mix.length - o); for (let i = 0; i < n; i++) mix[o + i] += x[i] * volume; };
  // a looped music section (scored themes): the loop repeated for the section, faded in 0.05 s and out 0.6 s, as Soundtrack plays it
  const addLoop = (f, from, len, volume) => { const x = decode(f), o = at(from) * 2, n = Math.min(at(len) * 2, mix.length - o), fi = at(0.05) * 2, fo = at(0.6) * 2; for (let i = 0; i < n; i++) mix[o + i] += x[i % x.length] * volume * Math.min(1, i / fi, (n - i) / fo); };
  for (const [i, m] of (timings.music ?? []).entries()) {
    const from = Math.round(m.from * fps) / fps, len = Math.max(1, Math.round((m.to - m.from) * fps)) / fps;
    if (edit?.index === i) {
      if (edit.file) {
        const b = ffmpeg(["-v", "error", "-ss", String(edit.offset), "-i", edit.file, "-t", String(len),
          "-af", `afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, len - 0.18)}:d=0.18`,
          "-f", "f32le", "-ar", String(RATE), "-ac", "2", "pipe:1"]);
        const samples = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
        if (samples.length < (len - 1 / fps) * RATE * 2) throw new Error("The selected music excerpt is shorter than the section");
        const start = at(from) * 2;
        for (let j = 0; j < samples.length && start + j < mix.length; j++) mix[start + j] += samples[j] * 0.25;
      }
      continue;
    }
    const f = m.file && path.resolve("assets", m.file);
    if (f && fs.existsSync(f)) (m.loop ? addLoop : add)(f, from, len, 0.13 * (m.gain ?? 1));
  }
  // The same stem as Studio includes named cues, ambience and spatial Foley once.
  if(T.FOLEY) add(path.resolve("assets",T.FOLEY.file),0,T.TOTAL,1);
  // Lower only the background bus. Both channels get the same gain at each sample.
  if (duckDb > 0 || T.FOLEY?.quiet.length) {
    const gain = backgroundGain(T.SHOTS, duckDb, T.FOLEY?.quiet);
    for (let i = 0; i < mix.length; i += 2) {
      const k = gain(i / (2 * RATE));
      mix[i] *= k; mix[i + 1] *= k;
    }
  }
  for(const s of T.SHOTS){
    if(!s.audio) continue;
    const f=path.resolve("assets",s.audio);
    if(timings.clips[s.id].directed && !fs.existsSync(f)) throw new Error(s.id+": missing directed take, run blockrig direct");
    if(fs.existsSync(f)) add(f,s.start,s.dur+.5,1);
  }
  const raw = path.join(CACHE, "soundtrack.f32"); fs.writeFileSync(raw, Buffer.from(mix.buffer));
  const input=["-f","f32le","-ar",String(RATE),"-ac","2","-i",raw];
  let gain=0;
  if(scoreOnly){
    const scan=spawnSync("ffmpeg",["-nostdin","-hide_banner","-nostats",...input,"-af",
      "loudnorm=I=-17:TP=-2:LRA=11:print_format=json","-f","null","pipe:1"],
      {stdio:["ignore","ignore","pipe"],encoding:"utf8"}).stderr;
    gain=reelGain(JSON.parse(scan.slice(scan.lastIndexOf("{"),scan.lastIndexOf("}")+1)));
    console.log("Music-only gain "+gain.toFixed(2)+" dB");
  }
  const codec=wavMix?["-c:a","pcm_f32le"]:["-c:a","aac","-b:a","192k"];
  ffmpeg(["-y","-v","error",...input,...(gain?["-af","volume="+gain+"dB"]:[]), ...codec, audio]);
  fs.rmSync(raw);
  lap("soundtrack", t);
} else times.push("soundtrack (cached)");

if (has("--audio-only")) {
  const target = out.replace(/\.mp4$/, "-mix"+mixExt);
  fs.copyFileSync(audio, target);
  console.log(target);
  process.exit(0);
}

t = Date.now();
const { selectComposition, renderFrames, ensureBrowser, openBrowser } = await fromProject("@remotion/renderer");
const { serveUrl, hash: code, reused } = await getBundle(); // code: the bundle without the story data
lap(reused ? "bundle (cached)" : "bundle", t);
const browserExecutable = fs.existsSync(".browser-path") ? fs.readFileSync(".browser-path", "utf8").trim() : null;
// what every shot can see of the story: its settings (cast, look, voice...) and what the video reads across shots
// (any shot naming a light preset turns soft shadows on everywhere). Add here anything Video.tsx reads across shots.
// (sound effects and ambience are only in the soundtrack: changing them re-mixes the audio, not the pictures)
const shared = { ...story, voice: { ...story.voice, duckDb: undefined }, shots: undefined, ambience: undefined, anyLight: story.shots.some((s) => s.light) };
const latestFile = path.join(SHOTS, "latest.json"), latest = fs.existsSync(latestFile) ? JSON.parse(fs.readFileSync(latestFile, "utf8")) : {};
const baseVariant=props.cinematic ? sha([inputProps,props.cinematic]) : JSON.stringify(inputProps);
let variant = baseVariant, encoder;
function plan(composition){
  if (stream) {
    encoder ??= streamEncoder(composition.width, composition.height);
    variant = baseVariant + "|" + encoder;
  }
  const settings = { w: composition.width, h: composition.height, fps, CRF, encoder, inputProps, cinematic:props.cinematic, v: 4 };
  return shots.map(shot=>{
    const s={...shot};
    const entry = { ...story.shots.find((x) => x.id === s.id), sfx: undefined, qa: undefined }, clip = timings.clips?.[s.id] ?? null;
    s.key = pictureKey(sha,code,shared,entry,clip,s,visualAssets,settings);
    s.file = path.join(SHOTS, `${s.key}.mp4`);
    // --only: other shots may reuse their latest segment if it covers the same frames
    const prev = latest[`${s.id}|${variant}`];
    if (!fresh && only.length && !only.includes(s.id) && !fs.existsSync(s.file) && prev && prev.start===s.start && prev.frames === s.end - s.start && fs.existsSync(prev.file)) { s.file = prev.file; s.reusedOld = true; }
    s.cached = !fresh && !only.includes(s.id) && fs.existsSync(s.file);
    return s;
  });
}
const sizeFile=path.join(SHOTS,"composition.json");
const signature=sha([code,props,visualAssets,total,fps]);
const size=warmSize(sizeFile,signature,{fresh,only});
let planned=size && plan(size), browser, composition;
const chromiumOptions = { gl: "angle" };
if(!planned || planned.some(s=>!s.cached)){
  await ensureBrowser({browserExecutable});
  browser = await openBrowser("chrome", { browserExecutable, chromiumOptions });
  composition = await selectComposition({ serveUrl, id: "Story", browserExecutable, chromiumOptions, inputProps: props, puppeteerInstance: browser });
  if (composition.durationInFrames !== total || composition.fps !== fps) throw new Error(`composition ${composition.durationInFrames} frames at ${composition.fps} fps, timeline ${total} at ${fps}: rebuild (npm run docs)`);
  planned=plan(composition);
  fs.writeFileSync(sizeFile,JSON.stringify({signature,width:composition.width,height:composition.height}));
}else{
  times.push("all picture segments cached (no browser)");
}
const todo = planned.filter(s=>!s.cached);
console.log(`${shots.length} shots, ${total} frames: ${shots.length - todo.length} cached${planned.some((s) => s.reusedOld) ? ` (${planned.filter((s) => s.reusedOld).map((s) => s.id).join(", ")} from the last render)` : ""}, ${todo.length} to render`);

function watchBrowser(onError) {
  return ({ text }) => {
    if (/CONTEXT LOST|Shader Error/i.test(text)) onError(text);
    if (text.startsWith("[framing]") || text.startsWith("[camera]")) {
      const key = text.split(" (")[0];
      if (!framingSeen.has(key)) { framingSeen.add(key); console.log("  " + text); }
    }
  };
}

if (stream && todo.length) {
  t = Date.now();
  let glLost, first;
  const count = todo.reduce((sum, s) => sum + s.end - s.start, 0);
  console.log(`Streaming ${count} frames to ${encoder} in one capture`);
  try {
    await streamShots({ shots: todo, fps, encoder, imageFormat: ext, capture: async request => {
      await renderFrames({ composition, serveUrl, inputProps: props, ...format.capture, ...request,
        concurrency, browserExecutable, chromiumOptions, puppeteerInstance: browser,
        timeoutInMilliseconds: 180000, muted: true, onStart: () => {},
        onBrowserLog: watchBrowser(text => { glLost ??= text; }),
        onFrameUpdate: done => { first ??= Date.now(); if (done % 60 === 0) process.stdout.write("."); },
      });
      if (glLost) throw new Error("WebGL failed during capture, discarding segments. " + glLost.slice(0, 120));
    } });
    for (const s of todo) latest[`${s.id}|${variant}`] = { file: s.file, start: s.start, frames: s.end - s.start };
    const seconds = (Date.now() - t) / 1000;
    console.log(` ${(count / seconds).toFixed(1)} frames/s including encoding, first frame at ${((first - t) / 1000).toFixed(1)} s`);
    lap("stream " + encoder, t);
  } finally {
    await browser.close({ silent: true });
    browser = null;
  }
}

// ---- on disk, render contiguous missing shots in one run (each run starts the render tabs once)
const runs = [];
for (const s of stream ? [] : todo) { const r = runs.at(-1); if (r && r.at(-1).end === s.start) r.push(s); else runs.push([s]); }
// one shot's frames -> its own H.264 segment: an exact numbered sequence (hard links), so a segment has exactly the
// shot's frames and the segments join back without a dropped or doubled frame. Encoded as soon as the shot's last
// frame is drawn, while the browser draws the next shots (same settings, so the same video; at most 2 at a time).
// Written to a temporary name first: a render stopped halfway never leaves a broken segment in the cache.
const run$ = (cmd, argv) => new Promise((ok, fail) => { const p = spawn(cmd, argv, { stdio: ["ignore", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => (err += d)); p.on("error", fail); p.on("close", (c) => (c ? fail(new Error(`${cmd} exited ${c}: ${err}`)) : ok())); });
const encodeSegment = async (dir, files, outFile) => {
  const seq = fs.mkdtempSync(path.join(dir, "seq-")), part = outFile.replace(/\.mp4$/, ".part.mp4");
  files.forEach((f, i) => { const to = path.join(seq, `${String(i).padStart(6, "0")}.${ext}`); try { fs.linkSync(f, to); } catch { fs.copyFileSync(f, to); } });
  await run$("ffmpeg", ["-nostdin", "-y", "-v", "error", "-framerate", String(fps), "-i", path.join(seq, "%06d." + ext), ...format.colour, "-c:v", "libx264", "-preset", "fast", "-crf", String(CRF), "-pix_fmt", "yuv420p", "-r", String(fps), part]);
  fs.renameSync(part, outFile);
  fs.rmSync(seq, { recursive: true, force: true });
};
let encodeBusy = 0; const encodeWaiting = [];
const encodeSlot = () => (encodeBusy < 2 ? (encodeBusy++, Promise.resolve()) : new Promise((ok) => encodeWaiting.push(ok)));
const encodeDone = () => { const next = encodeWaiting.shift(); if (next) next(); else encodeBusy--; };
let encodeSeconds = 0;
for (const run of runs) {
  const a = run[0].start, b = run.at(-1).end - 1, n = b - a + 1;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "render-"));
  t = Date.now(); let first = 0, glLost = null;
  process.stdout.write(`rendering ${run.map((s) => s.id).join(" ")} (frames ${a}-${b})`);
  const frameFile = () => {
    const files = new Map();
    for (const name of fs.readdirSync(dir)) {
      const index = format.frameIndex(name);
      if (index !== undefined) files.set(index, path.join(dir, name));
    }
    return (frame) => files.get(frame);
  };
  const left = new Map(run.map((s) => [s.id, s.end - s.start])), encodes = [];
  const encodeShot = (s) => encodes.push((async () => {
    await encodeSlot();
    try {
      const t1 = Date.now(), get = frameFile(), files = [];
      for (let f = s.start; f < s.end; f++) { const p = get(f); if (!p) throw new Error(`frame ${f} missing`); files.push(p); }
      await encodeSegment(dir, files, s.file);
      encodeSeconds += (Date.now() - t1) / 1000;
      latest[`${s.id}|${variant}`] = { file: s.file, start:s.start, frames: s.end - s.start };
    } finally { encodeDone(); }
  })());
  await renderFrames({ composition, serveUrl, inputProps: props, outputDir: dir, frameRange: [a, b], ...format.capture, concurrency, browserExecutable, chromiumOptions, puppeteerInstance: browser, timeoutInMilliseconds: 180000,
    // the GPU dropping out (WebGL context lost, shaders failing) renders blank white frames: noted here, and the run's
    // segments are thrown away below instead of being cached (a cached blank shot came back on every later render)
    onBrowserLog: watchBrowser(text => { glLost ??= text; }),
    onStart: () => {}, onFrameUpdate: (done, frameIndex) => {
      if (done === 1) first = Date.now(); if (done % 60 === 0) process.stdout.write(".");
      // the shot this frame belongs to: when its last frame is in, encode it now
      const f = frameIndex, s = run.find((x) => f >= x.start && f < x.end);
      if (s && left.set(s.id, left.get(s.id) - 1).get(s.id) === 0) encodeShot(s);
    } });
  if (glLost) { await Promise.allSettled(encodes); for (const s of run) fs.rmSync(s.file, { force: true });
    throw new Error(`WebGL failed while rendering (${glLost.trim().slice(0, 80)}): the frames are blank, nothing was cached. Run the render again (close other GPU apps; CONCURRENCY=2 uses less GPU).`); }
  const secs = (Date.now() - t) / 1000;
  console.log(` ${secs.toFixed(0)} s, ${(n / secs).toFixed(1)} frames/s (first frame after ${((first - t) / 1000).toFixed(0)} s: tabs starting)`);
  times.push(`render ${run.map((s) => s.id).join(",")} ${secs.toFixed(1)} s`);
  for (const s of run) if (left.get(s.id) > 0) encodeShot(s); // a frame update missed: encode it now (frameFile checks every frame)
  const t2 = Date.now();
  await Promise.all(encodes);
  lap(`encode ${run.length} segment(s) (${encodeSeconds.toFixed(1)} s of encoding, the rest overlapped the render); waited`, t2);
  encodeSeconds = 0;
  fs.rmSync(dir, { recursive: true, force: true });
}
fs.writeFileSync(latestFile, JSON.stringify(latest, null, 1));
await browser?.close({ silent: true });

// ---- join: the segments as they are (no re-encode) + the soundtrack
t = Date.now();
const list = path.join(SHOTS, "segments.txt");
fs.writeFileSync(list, segmentList(planned, fps));
fs.mkdirSync("out", { recursive: true });
ffmpeg(["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-movflags", "+faststart", out]);
lap("join", t);

// ---- keep the cache from growing without end: segments not used by this render and older than a week
const used = new Set(planned.map((s) => path.resolve(s.file)));
for (const f of fs.readdirSync(SHOTS).filter((f) => f.endsWith(".mp4"))) { const p = path.join(SHOTS, f); if (!used.has(p) && Date.now() - fs.statSync(p).mtimeMs > 7 * 864e5) fs.rmSync(p); }

const probe = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,r_frame_rate,nb_frames", "-of", "compact", out]).toString();
console.log(probe.trim());
if (!/codec_type=audio/.test(probe)) console.log("warning: no audio stream (run npm run voice)");
// ---- frame QA of what was just made (blockrig qa): cuts inside shots, flicker, black and frozen frames
if (!debug) { try { execFileSync(process.execPath, [fileURLToPath(new URL("./qa.mjs", import.meta.url)), out, ...(edit ? ["--alternate-track"] : [])], { stdio: "inherit" }); } catch (error) { if(process.env.BLOCKRIG_CINEMA_PLAN) throw error; console.log("qa found problems: see above and out/qa.json"); } }
if (roblox) console.log("Uses Roblox items (allowed in videos, monetized too). Keep assets/roblox out of git.");
console.log(`\ntimes: ${times.join(" · ")} · total ${((Date.now() - T0) / 1000).toFixed(0)} s`);
console.log(`${out}\nNext: pull a frame sheet from the MP4 (see the render skill) and look at it.`);
