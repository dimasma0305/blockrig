// Render stills before a full render: one per shot (at 60% through it, half scale) into out/stills/, tiled into
// out/contact-sheet.jpg. Look at the sheet before every full render.
//   blockrig stills              every shot
//   blockrig stills s03 s05      only these shots (no sheet)
//   blockrig stills s03@0.2      a shot at 20% through it
//   blockrig stills --comp Lineup   frame 0 of another composition (Lineup, MaterialBoard, WeatherLab...)
//   DEBUG=1 blockrig stills      with the debug overlay (shot notes, caption band, app zones)
//   ROBLOX=0 blockrig stills     without the Roblox items (they are used by default once downloaded)
//   SCALE=1 blockrig stills ...  full resolution (default half)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const { renderStill, selectComposition, ensureBrowser } = await fromProject("@remotion/renderer");
import { createTimeline } from "blockrig/video";
import { getBundle, withStory } from "./bundle.mjs";
import { fromProject } from "./project.mjs";

const story = JSON.parse(fs.readFileSync("src/generated/story.json", "utf8"));
const timings = JSON.parse(fs.readFileSync("assets/audio/timings.json", "utf8"));
// the shots as the video places them (blockrig/video createTimeline)
const shots = createTimeline(story, timings).SHOTS.map((s) => ({ id: s.id, start: s.start, dur: s.dur }));
const args = process.argv.slice(2), ci = args.indexOf("--comp"), compId = ci >= 0 ? args[ci + 1] : "Story";
const only = args.filter((a, i) => !a.startsWith("--") && !(ci >= 0 && i === ci + 1));
const inputProps = withStory({ debug: !!process.env.DEBUG, roblox: process.env.ROBLOX !== "0" && fs.existsSync("assets/roblox/cast.json"), ...(process.env.PROPS ? JSON.parse(process.env.PROPS) : {}) }); // ROBLOX=0: without Roblox items; PROPS='{"post":false}': more props (Sandbox)

const browserExecutable = fs.existsSync(".browser-path") ? fs.readFileSync(".browser-path", "utf8").trim() : null;
await ensureBrowser({ browserExecutable });
const { serveUrl } = await getBundle(); // built once, reused until the code changes (blockrig/src/cli/bundle.mjs)
const chromiumOptions = { gl: "angle" };
const composition = await selectComposition({ serveUrl, id: compId, browserExecutable, chromiumOptions, inputProps });
fs.mkdirSync("out/stills", { recursive: true });
const still = async (name, frame) => {
  const output = `out/stills/${name}.jpg`;
  await renderStill({ composition, serveUrl, output, frame, scale: Number(process.env.SCALE ?? 0.5), imageFormat: "jpeg", jpegQuality: 88, browserExecutable, chromiumOptions, inputProps, timeoutInMilliseconds: 180000,
    onBrowserLog: (l) => { if (l.type === "error" || l.text.startsWith("[framing]") || l.text.startsWith("[camera]") || process.env.LOGS) console.log(`  [browser ${l.type}] ${l.text.slice(0, 400)}`); } });
  console.log(`${output} (frame ${frame})`);
  return output;
};

// other compositions: the frames given (`--comp MapLab 0 70 130`), frame 0 by default
if (compId !== "Story") { for (const f of only.length ? only : ["0"]) await still(only.length > 1 ? `${compId}-${f}` : compId, Math.min(composition.durationInFrames - 1, Number(f))); process.exit(0); }
const picks = only.length ? only.map((a) => { const [id, at] = a.split("@"); return { s: shots.find((x) => x.id === id), at: at ? Number(at) : 0.6 }; }).filter((p) => p.s) : shots.map((s) => ({ s, at: 0.6 }));
const files = [];
for (const { s, at } of picks) files.push(await still(only.length && at !== 0.6 ? `${s.id}@${at}` : s.id, Math.min(composition.durationInFrames - 1, Math.round((s.start + s.dur * at) * composition.fps))));
if (!only.length) {
  const cols = Math.min(7, files.length);
  execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", ...files.flatMap((f) => ["-i", f]), "-filter_complex",
    files.length === 1 ? "[0:v]scale=270:-1" : `${files.map((_, i) => `[${i}:v]scale=270:-1[v${i}]`).join(";")};${files.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * 270}_${Math.floor(i / cols) * 480}`).join("|")}`,
    "out/contact-sheet.jpg"]);
  console.log("out/contact-sheet.jpg");
}
