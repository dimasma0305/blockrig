---
name: render
description: Render and verify a final video, debug render, preview MP4 or GIF after review. Use for export settings, Windows browser issues, audio-only updates and checking the encoded file.
---

# Render

For a browser-free hardware trial on the original PhysicsLab impact example, run `npm run physics`, `npm install --prefix out/dawn --no-save webgpu@0.6.2` and `node scripts/native-physics.mjs` in the template. Inspect `out/native-physics.mp4`. This standalone Node experiment draws the baked spheres and boxes with a separate WebGPU shader. Compare startup-inclusive and steady render times separately. It cannot draw the Story composition.

Use the project scripts for Bun preparation and the Node render. When comparing runtimes, keep the bundle warm and check the same frame range and output hashes. Measure encoding separately.

For a revision with separated shots, try `npm run render -- --stream`. The first run populates a separate cache and produces `-stream.mp4`. Repeat with `--stream --only s03,s05` for edits, substituting actual IDs. The renderer still uses Chromium for WebGL, keeps one set of tabs for all missing ranges and sends the frames to FFmpeg without intermediate files. The log identifies NVENC or libx264. With `--hq` the input is PNG. NVENC uses CQ 16 or 14 with HQ. Software uses CRF 18 or 16 with HQ. Compare the same ranges and inspect cuts, fine edges, reflections and audio sync before choosing a delivery file.

Check [production commands](../blockrig-api/references/commands.md) for render options and [Remotion](../blockrig-api/references/remotion.md) for the composition and post pass. `npm run render -- --audio-only` writes a separate M4A mix. For an MP4 with a replacement cue, use `npm run render -- --track s13 music.wav --offset 12.5` with the actual cue ID, file and offset.

For a second mixing pass, use `npm run render -- --audio-only --wav`. Feed the resulting stereo `-mix.wav` to the final encoder so the narration and effects pass through AAC only once. Map only the picture from the previous master. Check duration, cue alignment and encoded audio levels.

For automatic review and export in the current starter, run `npm run cinematic`. Check the run's GPU line, selected shots, staging and QA. Preserve the original movie for comparison. See [the workflow](../../../docs/cinematic.md) for locks and rollback.

1. Run the review skill's checks first, including `npm run collide` (a full render takes minutes; a still takes seconds).
2. `npm run render` → `out/<slug>.mp4` (1080×1920, 60 fps, H.264 CRF 18). Run it in the background. It prints an ffprobe summary (a missing audio stream means no voice yet) and where the time went.
   Renders are cached, so re-render freely:
   - **The bundle** is built once and reused by stills, collide and render until the code changes (`blockrig/src/cli/bundle.mjs`). The story data (story.json, timings.json) goes in as input props (`withStory`), so a re-voice or story edit needs no new bundle. Assets are linked, so new audio or textures don't need one either. It is built without source maps (29 MB instead of 63 MB).
   - **Every shot** has its own segment under `out/.cache`. Its key covers picture code, settings, assets, shared story details, the shot entry, voice clip and absolute frame range. A shifted shot can have different breathing and accessory poses. Prefer `shotClock(shot, local)` for repeatable shot effects. Include cross-shot dependencies in `shared` in `blockrig/src/cli/render.mjs`. A complete hit with matching composition metadata skips the browser.
   - **The soundtrack** is mixed once per voice or music change: ffmpeg decodes each clip, Node adds them at exact sample offsets, ffmpeg encodes the result. Not ffmpeg's `amix`: over many delayed inputs it hung on some runs and on others came out at a different length.
   - **Each segment is encoded** as soon as its shot's frames are drawn, while the next shots draw.
   - **4 render tabs** in one shared browser (`CONCURRENCY` overrides it): measured faster than 8 (15 against 10–11 frames/s, 7.5 s against 10 s to start).
   - **The MP4** is the segments joined without re-encoding.

   Changed code, but it only affects some shots? `npm run render -- --only s03,s05` re-renders those and reuses the other shots when their start and length still match. `--fresh` ignores the cache.
   Measured on the template (980 frames, RTX 4060): first render 72–157 s (the frame rate varies between runs), no change 3 s, one shot re-rendered 25 s, a re-voiced line the same (before: 168 s every time).
   Every ffmpeg call has `-nostdin` and a 10-minute limit, so a stuck step fails the render instead of holding it for hours.
3. `npx blockrig render --debug` → `out/<slug>-debug.mp4` with the overlay burned in, for reviewing framing with the user (never for posting).
4. `npm run preview -- --to <dir> [--start s --len s]` → a 720p MP4 and a short GIF (GitHub shows GIFs inline, not MP4s from a repo).
5. Verify the current video with `npx blockrig qa out/<slug>.mp4`. Read `out/qa.json` and check that the project frame count and rate match. With `docs/mix-check.json` enabled, review the decoded mix levels and music cue offsets. Recheck uncertain matches by ear. The standalone QA command fails for hard errors even when the render command saved the MP4.
6. Pull a frame sheet from the MP4 and look at it (review skill), and scan it for black frames:
   `ffmpeg -i out/<slug>.mp4 -vf "fps=2,scale=64:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=out/yavg.txt" -f null -`
   then list times with YAVG under ~15 that are not night shots. Then send the MP4 to the user.

## Notes

- **Speed.** Renders run 8 frames at a time (`remotion.config.ts`; measured on a 24-core laptop with an RTX 4060:
  2 tabs 108 s, 8 tabs 27 s, 12 tabs 30 s per 180 frames) through ANGLE on the GPU. On a Windows laptop with two
  GPUs, headless Chrome starts on the slow integrated one: run `npm run fast-gpu` once per machine (sets "High
  performance" for the render browser, current user only; ask the user first, it is a system setting).
  `LOGS=1 npm run stills -- s01` prints the GPU each tab uses ("GPU ANGLE (NVIDIA ...").
- The post effects (src/kit/post.ts: ambient occlusion, bloom, SMAA, ACES) cost about half again (27 s -> 40 s
  per 180 frames) and are on by default; `{ "post": false }` in out/props.json renders without them for a quick draft.
- Windows: if the browser fails with a misleading `ENOENT`, the path is too long: copy `chrome-headless-shell` to a short path and put that path in `.browser-path`.
- `THREE.Clock deprecated` warnings from three r184 are harmless.
- You can check frames but not hear audio: say so when handing over. Posting is the user's job.

## Preview before rendering

The user can watch it live before any render: Remotion Studio (`npm run studio`, or preview_start with a
.claude/launch.json entry `npm --prefix <video> run studio -- --port 3123 --no-open`), composition Story with the
`roblox` prop on (this video's Root sets it by default). Offer it whenever the user wants to check changes.

## Speed

`npx blockrig bench [from] [count]` renders the same frames under several settings (`VARIANTS=base,nopost,c6,c12,q80`) and prints frames per second after the tabs start. On the template the same settings ranged 6.4–10.1 frames/s between runs, so repeat a variant before trusting a difference. Tab startup is 15–24 s per run: one long run beats many short ones, which is why the render groups neighbouring shots and shares one browser.


Measured on the nasa video (8 tabs, RTX 4060): a 2:32 video at 60 fps took 11 min 18 s (~13.5 frames/s, about 45 s
of it bundling and browser start). Lights switched per location plus soft-shadow samples 16 → 10 saved 11% on the
same 600 room frames (85 s → 76 s). The frame rate is the big lever: 30 fps halves the frames (the user chose it
there; ask first, it is a quality call). Post effects off (`{ post: false }`) only for drafts. Time an A/B on the same
frames (`npx remotion render Story out/bench.mp4 --frames=a-b --props=out/props.json`) before claiming a speed-up.
