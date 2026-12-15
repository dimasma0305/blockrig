---
name: viral-short
description: Read first when making or revising a Roblox story video, animation or viral short. Covers the template format, stage order, defaults and required checks.
---

# Viral Roblox-style story short

Read the [BlockRig feature guide](../blockrig-api/SKILL.md) next. Start with `npx blockrig guide start` for a new project or `npx blockrig guide --story` for a revision. Pick one goal for the shot, follow the relevant stage skill, then compare the result with the brief. The [command list](../blockrig-api/references/commands.md) covers project scripts and preview compositions.

## The format

A narrated mini-story, 15–60 s, vertical, first person, over Roblox-style scenes: an ordinary place (street,
bedroom, school, shop) with one strange rule ("In this town, …"). The narrator barely pauses, the picture changes
every 1–3 s, and 2–4 words of caption are always on screen. One twist at the end that reframes the hook.

## Order (each stage has a skill)

1. **story** → `docs/story.md`. Show the user the hook and one-line plot before anything else.
2. **look / world / materials** → `docs/visuals.md`, then `src/cast`, `src/world`. Start with classic blocky R15 bodies.
   Use `npm run pack -- bundle:<id> <name>` for requested bundles. Lay each location out on the 2D
   plan first (`world` skill: zones, a stage per shot, footprints). Check `Lineup`, `PlanLab`, `MaterialBoard`, `WeatherLab`.
3. **voice** → `docs/audio.md`, `npm run voice`, `npm run check`.
4. **camera / vfx** → `src/direction`, effects. Stills after every change, then `npm run collide` until it finds nothing.
5. **review / render** → the quality bar below, contact sheet, full render, frame sheet from the MP4, report.

If the video will use Roblox items or packs, ask the user to sign in to roblox.com in the browser pane at the start:
those downloads wait on it, nothing else does.

For a first version, shrink everything (5–7 shots, ~15 s) rather than skip a stage. The user's reaction to a real
video is worth more than questions up front.

## The standard (what users asked for again and again; keep it unless told otherwise)

Reference shorts in docs/references.md: https://www.youtube.com/shorts/Xd_yEnAdiGo (faces, hair, bodies),
https://www.youtube.com/shorts/I_GV7PBFtCU (facial acting and reaction shots),
https://www.youtube.com/shorts/wVjP5B-94MM (shade, texture, light, sky). Open them and compare stills side by side.
When the user shares a new reference or says something looks off, look at several frames of it first (pause, zoom
into a character, render our `Lineup` or the same shot) and list the differences before changing anything. Copy its
format and feel, never its story, characters or scenes.

- **Assets first, don't reinvent:** models, textures, skies, clouds, animals, props, faces, clothes, hair and
  animations come from downloadable assets (`assets` skill, `assets/manifest.json`; Roblox catalog items and Toolbox maps
  first: Roblox allows them in videos). Code-built pieces are a fallback, with the reason in `docs/visuals.md`.
- **Characters** (`look` skill): whole Roblox avatars from packs by id (`rigFromPack`), moving with a Roblox animation
  pack (`packs.rthro.clip("walk")`), or classic blocky bodies, very pale slightly pink skin, big fluffy hair with bangs that
  never hides the eyes, expressive faces that change on story beats, layered detailed outfits, an accent each; evenly
  lit (`avatarAmbient`). Girl and boy leads that look like they belong in a popular Roblox story channel.
- **Light and sky** (`world` skill, "The look"): warm low afternoon sun, long crisp shadows, little flat fill, deep
  blue sky with big cumulus, saturated contrast (`applyLook`), clear days crisp to the horizon. Low cameras show the sky.
- **Surfaces** (`materials` skill): everything textured at its real size with visible grain and relief; soft things
  give way (`restOn`: beds, sofas), floors do not.
- **Places** (`world` skill): planned, not scattered: houses (few windows) set back behind lawns facing the road, roads along the
  street, paths, fences with gaps, trees in yards, lamps, cars at the kerb, people walking in lanes; detailed rooms
  (Toolbox maps). Weather and time of day per shot.
- **Voice** (`voice` skill) uses one consistent narrator by default. Assign a stable voice to each dialogue speaker.
  Express emotion through performance. Keep the hook clear and allow breaths at punctuation.
  Aim for 150–190 wpm overall with 0.35–0.45 s between lines.
- **Staging** (`camera` skill): faces never under captions; nobody inside walls, props or each other; seated people
  sink into soft seats; the camera never inside anything. `npm run collide` proves it.
- **Licences:** Roblox allows Roblox avatars and catalog items in videos, monetized too (Developer Relations, devforum.roblox.com/t/1843674, 2022): use them freely in the shorts. The downloaded FILES stay out of git (assets/roblox, fetched per machine by `npm run roblox` / `npm run pack`; packs are cached once per machine in ~/.cache/blockrig/roblox): videos yes, redistributing asset files no. Everything else committed is original or CC0; music is original unless the user asks for a CC-BY track (voice skill).

## Quality bar (every item, before every full render)

Look at stills next to the reference shorts and tick each line; anything that fails is fixed first.

1. `npm run check` passes with clear words, pitch within limits for each speaker and pace in range.
2. `npm run collide` (with the Roblox items, the default) says "nothing found".
3. `PlanLab` shows no overlaps; every shot's spot is a clear stage.
4. Lineup: every character has hair, a face that reads at phone size, a detailed outfit, pale skin, even light.
5. Contact sheet: no frame is washed out, blank, or a wall; sky visible in outdoor shots that look level or up;
   every surface textured; weather matches the line.
6. Captions clear of faces and app buttons on every shot (`DEBUG=1 npm run stills`).
7. The user's latest feedback (docs/feedback.md) is visibly addressed.

## Where things live

BlockRig does the shared work, tested: characters (`blockrig`), Roblox packs by id (`blockrig/pack`), the video
toolkit (`blockrig/video`: timeline, cameras, lighting, Roblox maps, layout plan, staging check, boards) and the
narration decisions (`blockrig/voice`). When a video turns up a problem that would hit the next video too, fix it
there with a test (BlockRig's AGENTS.md), not only in this copy.

## Hand-over

Send the MP4. Say what is original, what was downloaded (with licences), that you checked frames by eye and the
voice with speech recognition but cannot hear it, and what is still a stand-in. Give the credit lines to paste into
the video description for anything CC-BY (poly.pizza models, a Kevin MacLeod track). Posting is the user's job: never
upload or post it yourself.
