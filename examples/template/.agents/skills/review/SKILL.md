---
name: review
description: Check a video before and after rendering - docs and voice checks, stills and contact sheet with the debug overlay, frame sheets from the MP4, measuring a reference video's pace, and logging user feedback. Use before every full render, after every user comment, and when comparing against a reference video.
---

# Review

For Qwen, verify the speaker and instruction in the selected audition trial, listen for added syllables, and confirm the final word after encoding. On an expressive voice revision, compare the audition with the approved take using the same words. Read `terminal` in `out/voice-audition/report.json` for final pitch movement. A null value means too little voiced material to measure. Check the last word by ear and keep pitch limits and transcript checks intact.

If a VRM reaction looks flat, compare the peak pose with the preceding neutral frame at the same scale. Verify that `actor.morphNames` actually contains the channels. Inspect a blink and a speaking frame in each strong pose and watch muted to check the emotional change.

For [anime actors](../blockrig-api/references/anime.md), check the same hair pose in isolated and consecutive frames. Inspect the thumb, sleeve, feet and prop silhouettes. R15 body checks do not cover a VRM skin.

For hand or head flicker, compare consecutive frames around the reported time and the end of each spoken phrase. Run `npm run collide -- --every 1` and inspect same-shot changes in wrist position, head direction and POV aim. Check the picture too. A brief change in a small part of the frame can pass whole-frame QA. Compare earlier renders at the same time before attributing a jump to the encoder.

For reflective floors, inspect a close POV turn and the lowest wide shot. Check that reflections follow the camera, reach the physical rim and continue across joined surfaces. Check the cut to an empty set for stale actors.

For [physics shots](../blockrig-api/references/physics.md), inspect the contact frame and either side of it. Sample the last, first and middle frames twice in different orders. Verify identical transforms, held grips, planted feet and no unplanned drift.

Run `npm run collide -- --every 1` for final limb review. In `out/motion.json` inspect `limbs.events` by shot, actor and frame. `fixed` records a correction, `protected` marks a locked pose, and `review` needs attention. Check warnings for sudden local turns (degrees) and jumps (studs). Compare the adjacent frames and contact targets before changing the authored motion. Preserve cuts and intentional holds.

For a folded wrist, inspect both cuffs on the rise, reversal and release. Check the grip residual from `reachHand` at each extreme and confirm that `refineLimbs` preserves the contact before drawing the frame. For a backwards shoe, inspect the heel and toe from behind at push-off, peak lift and landing. Check `plant` with `audit: true` for stance drift. A stationary footprint alone cannot verify the swing.

For high narration compare the original and pitched recording with `npx blockrig pitch take.wav`. Inspect the selected take's `shift` report and `npm run check`. Review flagged pitch drift, lost inflection and sharp edges with the line in context. Recheck the encoded words after a timing change.

Use `npx blockrig guide --story` to choose representative shots. Run `npx blockrig guide --shot ID "problem"` with an observed symptom to get a check and the relevant helpers. Compare matching frames before and after the change. A topic match alone is no evidence of a defect.

For POV, check the first frame, a head turn and the cut back to third person. The viewer’s face and hair must stay out of the lens and return on the reverse cut. Check hands and nearby props for clipping, keep the target’s eyes above captions and run `npm run collide`. Pass the viewer rig to the probe so its body and surrounding walls still get checked.

Use [direction and performance](../blockrig-api/references/direction.md) for `reviewFaces` and `reviewMotion`, [world checks](../blockrig-api/references/world.md) for `auditAssets` and `auditWeather`, and [production commands](../blockrig-api/references/commands.md) to choose a debug composition and verify the encoded output.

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
   The torso can touch its seat. Keep `seatLegs: true` in `probe.check` to catch `seat-clip` on the supporting collider. Inspect both legs at the widest view and use `fitSeat` for upright sits.
   Keep `body: guardBodies(...)` in the COLLIDE row alongside motion. Run `npm run collide -- --every 1` for full coverage. Inspect `out/motion.json` for bodies.events and unresolved body-clip entries. Check rendered frames before and after each correction for pops, separation, and missed grips. Hair and loose clothing need a separate visual pass.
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
