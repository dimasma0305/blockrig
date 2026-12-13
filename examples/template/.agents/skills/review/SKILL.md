---
name: review
description: Check a video before and after rendering - docs and voice checks, stills and contact sheet with the debug overlay, frame sheets from the MP4, measuring a reference video's pace, and logging user feedback. Use before every full render, after every user comment, and when comparing against a reference video.
---

# Review

For character changes run `npm run refine` after loading local Roblox assets. Compare the paired stills and unresolved warnings in `out/refine/index.html`. Check the actual shot camera too, using the [cast review instructions](../../../docs/visuals.md#cast).

## Try it on one character first: the Sandbox

`npm run studio` → Debug → **Sandbox**: one character on a small lit stage with the full look (sky, soft shadows,
post effects). Drag to orbit, scroll to zoom; edit its props (`who`, `clip` or "all" or a pack's slot like "rthro:run", `face` or "cycle", `hair` or "cycle", `light` (a preset, or "hdri" for the sky), `soft`, `time`,
`post`, `ao`, `bloom`). Rendered (`npm run stills -- --comp Sandbox 0 150 300`, or `PROPS='{"post":false}'` for a
comparison), the camera turns around the character. Check faces, hair, clothes, clips and the light there before a
shot or a full render.

## Compare the rendered alternatives

Use `npm run cinematic -- --preview` in the current starter. Open the run's `index.html` and read `report.json` for the exact shot decisions and continuity notes. A lower loss is a prompt to check the picture. Inspect eyes, important props and lettering at export size and listen to delivery before approval.

## One command: `npm run make`

Runs docs → voice (if none yet) → check → stills → collide and writes `out/report.html`: what passed, each problem with
its shot and frames, what needs the user (a sign-in, a missing pack), pace and pitch, the contact sheet and every
shot's still. Read the report (and the stills it links) after every run; `npm run make -- --render` renders when
nothing is wrong. The steps below are what it runs, one by one.

## Before a full render

1. `npm run check` — docs compile, every take says its line (speech recognition), pace ~150–170 wpm, caption timing, types.
2. `npm run stills` → look at `out/contact-sheet.jpg`. Then `DEBUG=1 npm run stills -- <ids>` for anything doubtful. Check:
   - faces visible and clear of the caption band and app zones;
   - nothing between the camera and the hero; camera not inside a model;
   - every surface textured, every outdoor shot with its weather and time of day;
   - characters on the ground (not floating, not sunk), seated ones on the seat;
   - expressions match the line;
   - held torches, flags and swords upright (equipTool + toolHold, look skill); mouths whole (no head showing through);
   - no flickering ground: the build fails on overlapping ground layers (world skill), but also watch a few frames
     of wide shots across ground seams.
3. `npm run collide` (run it with the FIRST stills, not after a render: on the nasa video it found the hero inside a desk in 40 shots that looked "fine" at contact-sheet size) (with the Roblox items by default; `-- --no-roblox` for the all-original cut): Rapier checks every 6th frame of the real render
   (blockrig/video `createProbe`) and prints each problem with its shot and frames:
   - camera inside a wall or prop (blank or wall-back frames);
   - a character's face hidden from the camera by something solid;
   - a character inside a wall, prop or furniture; feet (or seated hips) floating above or sunk deeper than the
     surface's softness (blockrig/video `surfaceOf`), or "stiff": resting exactly on top of something soft like a bed;
   - two characters inside each other;
   - a watched face behind the captions ("caption-over-face", while a caption is on screen).
   A character seated with `ON_SEAT` never counts as inside its own seat.
   Fix the staging (World.ts spots, performance.ts, camera.ts) and run it again until it says "nothing found".
   Use `npm run collide -- --every 1` for final delivery. Read `out/motion.json` for stance drift, missed hand contacts, excessive joint rotation, repeated framing, camera jitter and camera-relative rain. Mark each hard cut with a different `angle` in `motionSample`. Supply intended hand targets in world studs and opt into `audit` on planted walks. Repeated setups are review notes. Inspect reported frames in context before changing a tolerance.

   Things that move (clouds, birds, the dog, weather) carry `userData.noCollide`; a Roblox map collides with
   one solid box per part, like in Roblox.
4. For face changes compare `npm run stills -- --comp FaceBoard 0 1 2 3 4 5` with the [acting references](../../../docs/references.md#facial-acting). Then inspect the story on either side of the swap, e.g. `npm run stills -- s03@0.2 s03@0.7`. A missing face or two identical expressions can be hard to spot in a wide lineup.
5. Debug compositions when relevant: `--comp Lineup`, `PoseLab`, `MaterialBoard`, `WeatherLab`, `MapLab` (several frames: `--comp MapLab 480 510 540 570`), and `PlanLab 0 1` for the layout.

## After rendering

`ffprobe` (duration, 60 fps, audio stream), then a frame sheet from the MP4 itself:
`ffmpeg -i out/<slug>.mp4 -vf "fps=1,scale=240:-1,tile=10x3" -frames:v 1 out/mp4-sheet.jpg`, and look at it.

## Feedback loop

Every user comment goes into `docs/feedback.md` (what they said → what changed → where) before you change code. When
they say "too fast", "plain", "not good enough", measure first (wpm, stills), change one thing, show them.

## Measuring a reference video

Open it in the browser pane with captions on and record each caption change with `video.currentTime` (play muted,
poll the caption DOM every 80 ms, in chunks under 45 s per script call). Count words over the spoken span → wpm.
Write the link and numbers in `docs/references.md`. Keep its text and audio local (out/ref, git-ignored); copy pace
and format, never content.

The probe rebuilds its colliders for every shot (Video.tsx `probe`, keyed on the shot): props that move or show
only in some shots used to leave ghost colliders from the very first frame ("face hidden by laptop" where no laptop
was). Things that move WITHIN a shot (a box being carried) still need `userData.noCollide`.

## Replay

Compare the last half second and the opening half second at phone size. The starter's first transition uses `loop: true` to span the seam. Pick a colour from the setting and keep the first subject legible. With caption emphasis enabled check both words of a short highlighted phrase and keep the measured boxes enabled during the staging pass. Check the peak of a camera push as well as the midpoint.
