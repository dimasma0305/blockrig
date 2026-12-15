// Collision check (Rapier): renders every Nth frame small and fast with { collide: true }; the scene logs what it
// finds (src/kit/collide.ts) and this prints one line per problem with the shot and frames it spans.
//   blockrig collide              every 6th frame, the public version
//   blockrig collide --no-roblox  without the Roblox items and maps (used by default once downloaded)
//   blockrig collide --every 2    denser sampling
// Writes out/collide.json. Exit code 1 when something is found, so it can gate a render.
import {motionReports} from "./motion-reports.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { renderFrames, selectComposition, ensureBrowser } = await fromProject("@remotion/renderer");
import { getBundle, withStory } from "./bundle.mjs";
import { fromProject } from "./project.mjs";

const args = process.argv.slice(2), roblox = !args.includes("--no-roblox") && fs.existsSync("assets/roblox/cast.json"), ei = args.indexOf("--every"), every = ei >= 0 ? Number(args[ei + 1]) : 6;
if(!Number.isSafeInteger(every) || every<1) throw new Error("--every requires a positive integer");
const inputProps = withStory({ collide: true, roblox, debug: false });
const browserExecutable = fs.existsSync(".browser-path") ? fs.readFileSync(".browser-path", "utf8").trim() : null;
await ensureBrowser({ browserExecutable });
const { serveUrl } = await getBundle(); // built once, reused until the code changes (blockrig/src/cli/bundle.mjs)
const chromiumOptions = { gl: "angle" };
const composition = await selectComposition({ serveUrl, id: "Story", browserExecutable, chromiumOptions, inputProps });
const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), "collide-"));
const frames = new Map();
let errors = 0;
await renderFrames({
  composition, serveUrl, inputProps, outputDir, browserExecutable, chromiumOptions, everyNthFrame: every, imageFormat: "jpeg", jpegQuality: 30, scale: 0.15, muted: true, // no audio: only the logs matter
  concurrency: Math.max(1, Math.min(4, os.cpus().length >> 1)), timeoutInMilliseconds: 180000,
  onStart: ({ frameCount }) => console.log(`checking ${frameCount} frames (step ${every})${roblox ? " with the Roblox items" : ""}...`),
  onFrameUpdate: () => {},
  onBrowserLog: (l) => {
    if (l.text.startsWith("COLLIDE ")) { const r = JSON.parse(l.text.slice(8)); frames.set(r.frame, r); }
    else if (l.type === "error") { errors++; if (errors < 5) console.log(`  [browser error] ${l.text.slice(0, 300)}`); }
  },
});
fs.rmSync(outputDir, { recursive: true, force: true });

const review = motionReports([...frames.values()],composition.fps);
if(review){
  fs.mkdirSync("out",{recursive:true});
  fs.writeFileSync("out/motion.json",JSON.stringify(review,null,1));
  const {feet,comparisons,hands,joints,weather,warnings}=review;
  const b=review.bodies;
  if(b.checked)console.log("body bounds: "+b.checked+" part samples, "+b.fixed+" corrected, "+b.contacts+" accepted contacts, "+b.unresolved+" unresolved");
  console.log("motion: "+feet+" stance samples, "+comparisons+" slide comparisons, "+hands+" hand checks, "+joints+" joint checks, "+weather.fields+" weather fields");
  const {checked,fixed,protected:held,review:unresolved}=review.limbs;
  if(checked) console.log("limbs: "+checked+" samples, "+fixed+" corrected, "+held+" protected, "+unresolved+" unresolved. See out/motion.json");
  for(const w of warnings.slice(0,20)) console.log("  review "+w.shot+" frame "+w.frame+" "+w.who+" "+w.what+" "+w.kind);
  if(warnings.length>20) console.log("  "+(warnings.length-20)+" more warnings in out/motion.json");
  for(const {frame,shot,...issue} of review.issues) frames.get(frame).issues.push(issue);
}

// group: one line per (shot, kind, who, what) with its frame span and worst amount
const groups = new Map();
for (const r of [...frames.values()].sort((a, b) => a.frame - b.frame)) for (const i of r.issues) {
  const key = [r.shot, i.kind, i.who, i.what].join("|");
  const g = groups.get(key) ?? { shot: r.shot, ...i, first: r.frame, last: r.frame, count: 0, worst: i.amount ?? 0 };
  g.last = r.frame; g.count++; g.worst = Math.max(g.worst, i.amount ?? 0); groups.set(key, g);
}
const fps = composition.fps, sec = (f) => (f / fps).toFixed(2);
const say = {
  "body-clip": g=>g.who+" "+g.what+" bounds overlap by "+g.worst+" studs",
  "seat-clip": g=>g.who+" "+g.what+" intersects the seat under the hips",
  "foot-slide": g=>g.who+" "+g.what+" slides "+g.worst+" studs",
  "foot-float": g=>g.who+" "+g.what+" floats "+g.worst+" studs",
  "foot-clip": g=>g.who+" "+g.what+" penetrates the ground by "+g.worst+" studs",
  "foot-miss": g=>g.who+" "+g.what+" misses its stance by "+g.worst+" studs",
  "hand-miss": g=>g.who+" "+g.what+" misses contact"+(g.amount==null?"":" by "+g.worst+" studs"),
  "joint-extreme": g=>g.who+" "+g.what+" reaches "+g.worst+" degrees",
  "camera-shake": g=>"camera reverses repeatedly by "+g.worst+" "+g.what,
  "weather-tracking": g=>g.who+" moves "+g.worst+" studs with the lens",
  "asset-scale": g => g.who + " " + g.what + (g.amount == null ? "" : " (measured " + g.amount + " m)"),
  "asset-empty": g => g.who + " has " + g.what,
  "asset-shadow": g => g.who + " " + g.what,
  "asset-material": g => g.who + " " + g.what,
  "camera-inside": (g) => `camera is inside ${g.what}`,
  hidden: (g) => `${g.who}'s face is hidden by ${g.what}`,
  inside: (g) => `${g.who} is inside ${g.what}`,
  floating: (g) => `${g.who} floats ${g.worst} studs above ${g.what}`,
  sunk: (g) => `${g.who} is sunk ${g.worst} studs into ${g.what}`,
  stiff: (g) => `${g.who} rests on top of ${g.what} without sinking in (it is soft: ~${g.worst} studs, use restOn())`,
  overlap: (g) => `${g.who} and ${g.what} stand inside each other`,
  "caption-over-face": (g) => `${g.who}'s face is behind the captions (at ${Math.round(g.worst * 100)}% of the frame height): aim lower or keep the face in the upper half`,
};
const describe = (g) => (say[g.kind] ?? ((x) => `${x.kind}: ${x.who} / ${x.what}`))(g);
const list = [...groups.values()];
const expected=Math.ceil(composition.durationInFrames/every);
const wrongIndex=[...frames.keys()].filter(f=>!Number.isInteger(f) || f<0 || f>=composition.durationInFrames || f%every).length;
if(frames.size!==expected || errors || wrongIndex){
  list.push({shot:"staging",kind:"missing-frames",who:"browser",what:frames.size+"/"+expected+" frames, "+errors+" errors, "+wrongIndex+" unexpected indices",
    first:0,last:composition.durationInFrames-1,count:Math.max(errors,wrongIndex,Math.abs(expected-frames.size))});
}
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync("out/collide.json", JSON.stringify({ every, roblox, frames: frames.size, problems: list }, null, 1));
if (!frames.size) { console.log("no frames reported: is the probe wired into Video.tsx (collide prop)?"); process.exit(2); }
if (!list.length) { console.log(`collide: ${frames.size} frames, nothing found`); process.exit(0); }
for (const g of list) console.log(`${g.shot}  ${describe(g)}  (frames ${g.first}-${g.last}, ${sec(g.first)}-${sec(g.last)} s, ${g.count}x)`);
console.log(`collide: ${list.length} problem(s) in ${frames.size} frames -> out/collide.json. Check each with: npm run stills -- <shot>@<0..1>`);
process.exit(1);
