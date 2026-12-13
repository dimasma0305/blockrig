// Render-speed benchmark: renders the same frames under different settings and prints frames per second after the
// tabs have started (startup is printed apart). For tuning renders, not part of the pipeline.
//   blockrig bench [from] [count]       default: 120 frames from frame 600
//   VARIANTS=c1,c2,c4,c8 SHARED=1 blockrig bench 501 84   tab startup vs tabs, in one shared browser
//                                                                 (as render.mjs runs them)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { selectComposition, renderFrames, ensureBrowser, openBrowser } = await fromProject("@remotion/renderer");
import { getBundle, withStory } from "./bundle.mjs";
import { fromProject } from "./project.mjs";

const from = Number(process.argv[2] ?? 600), count = Number(process.argv[3] ?? 120);
const { serveUrl } = await getBundle();
const browserExecutable = fs.existsSync(".browser-path") ? fs.readFileSync(".browser-path", "utf8").trim() : null;
await ensureBrowser({ browserExecutable });
const chromiumOptions = { gl: "angle" };
const roblox = fs.existsSync("assets/roblox/cast.json");
// SHARED=1: one browser for every variant, as render.mjs does (otherwise each variant launches its own)
const shared = process.env.SHARED ? await openBrowser("chrome", { browserExecutable, chromiumOptions }) : undefined;
const variants = (process.env.VARIANTS ?? "base,nopost,c4,c12,q80").split(",");
const V = { base: {}, c1: { concurrency: 1 }, c2: { concurrency: 2 }, c8: { concurrency: 8 }, nopost: { props: { post: false } }, c4: { concurrency: 4 }, c6: { concurrency: 6 }, c12: { concurrency: 12 }, c16: { concurrency: 16 }, q80: { quality: 80 }, png: { format: "png" } };
// Compare the same frames with production concurrency and one quality prop per run.
for (const quality of ["draft","high","cinematic","ultra"]) V[quality] = {concurrency: 4, props: {quality}};
for (const name of variants) {
  const v = V[name]; const inputProps = withStory({ roblox, debug: false, ...(v.props ?? {}) });
  const composition = await selectComposition({ serveUrl, id: "Story", browserExecutable, chromiumOptions, inputProps, puppeteerInstance: shared });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bench-"));
  const t0 = Date.now(); let first = 0;
  await renderFrames({ composition, serveUrl, inputProps, outputDir: dir, frameRange: [from, from + count - 1], imageFormat: v.format ?? "jpeg", jpegQuality: v.quality ?? 95, concurrency: v.concurrency ?? 8,
    browserExecutable, chromiumOptions, puppeteerInstance: shared, timeoutInMilliseconds: 180000,
    onBrowserLog: ({text}) => {
      if (text.startsWith("GPU ") && !v.gpu) { console.log(text); v.gpu = true; }
      if (/CONTEXT LOST|Shader Error/.test(text)) console.error(text);
    }, onStart: () => {}, onFrameUpdate: (done) => { if (done === 1) first = Date.now(); } });
  const t1 = Date.now();
  console.log(`${name.padEnd(7)} startup ${((first - t0) / 1000).toFixed(1)} s, then ${((count - 1) / ((t1 - first) / 1000)).toFixed(2)} frames/s (${((t1 - t0) / 1000).toFixed(1)} s total)`);
  fs.rmSync(dir, { recursive: true, force: true });
}
await shared?.close({ silent: true });
