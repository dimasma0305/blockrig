# Feedback log

- 2026-12-15 — Use Qwen3-TTS CustomVoice as the default for all projects after the Rain Check audition. Preserve explicit alternatives and keep each character on one preset.

- 2026-12-14 — Make props, clothing, surfaces and weather respond physically. Use the optional shared `blockrig/physics` library, preserve performance marks and bake motion for seekable playback.

- 2026-12-14 — Replace generated effects with downloadable, credited audio. Reuse recordings across videos, support project-specific replacements and check the mixed result.

What the user asked for and what changed, newest first. Read this before changing anything, so a fix is not
undone later. One line per item: date, what they said, what we did, where.

- 2026-12-14 — Make features easier for an AI to choose in the right order. Start with the shot goal, surface a short workflow, link to the public API and check the result before adding more effects.

- 2026-12-14 — Make first-person POV shots easier and more accurate. Anchor the lens to the posed head, support a second actor as the gaze target and restore character visibility at the cut.

- 2026-12-14 — Cover the full BlockRig library in the template skills. Route each stage through the blockrig-api guide and check its inventory against the package, CLI and starter scripts on every change.

- 2026-12-14 — Restore missing template assets automatically. Use the user’s “Lost Kitten” MP3 from Downloads as an optional local music asset and reuse it from the shared music cache. Keep the starter score unchanged.

- 2026-12-14 — The user preferred Fish Speech in the Santa CTF comparison. Make Fish Speech the BlockRig and starter default, retaining explicit engine selections.

- 2026-12-14 — Compare emotional takes before choosing one. Keep each speaker recognizable, carry the same performance across connected cuts, and time gestures and the background mix to the selected reading. Check the Christmas CTF skit against the previous takes.

- 2026-12-14 — Use the full CTF director’s cut as a read-only benchmark for the automatic production workflow. Evaluate rendered previews before accepting corrections. Carry direction, camera choices, crowd reactions, lighting and sound into newly generated projects.

- 2026-12-14 — Direct the full CTF film shot by shot. Bring repeatable acting, camera, lighting, caption and sound improvements into BlockRig and the starter video. Preserve the approved plot and Street Walk.

- 2026-12-14 — Replace the generic resting expression with character-specific Roblox faces. Compare softer, cheeky and cool looks on the classic body. Keep directed story reactions.

- 2026-12-14 — Automatically fit Roblox hair, facial layers and headwear and protect facial visibility after posing. Apply the library's geometry checks to the template and log unresolved issues on review.

- 2026-12-14 — Make a cute girl in the classic Roblox style. Mika pairs the pale hair and school colours in [the dance Short](https://www.youtube.com/shorts/U0XVupdn39s) with expressive eyes and ears inspired by [the forest Short](https://www.youtube.com/shorts/Z1dV2oEbYC8). Use the existing Roblox face accessories.

- 2026-12-14 — Prefer the classic blocky Roblox body. Keep it for all five outfits and starter roles. Use alternate body bundles only on request.

- 2026-12-14 — Add cute and varied R15 characters. Use `npm run bodies` for Roblox bundles and check the dressed characters on BodyBoard before choosing them for a story.

- 2026-12-14 — Automate AltiWyre downloads with Roblox Open Cloud. Use `npm run faces` after local key setup. Keep keys, model files and images out of git.

- 2026-12-14 — Add [AltiWyre's Face Pack](https://create.roblox.com/store/asset/6557969904/AltiWyres-Face-Pack) as a Roblox model. Index its decals locally and select actual texture IDs for reactions. Keep the model and images out of git.

- 2026-12-13 — Use only Roblox assets for the comic reactions from the reference Short. Check the catalog IDs in assets/manifest.json and map the story names in assets/reactions.json. Use FaceBoard to flag missing files. Keep creator assets local.

- 2026-12-13 — Use https://www.youtube.com/shorts/I_GV7PBFtCU as the template reference for facial acting. Compare the actual face sets on FaceBoard and time reactions to the story.

- 2026-12-13 — Improve character acting, cameras, rendering, environments, sound, editing and quality checks through shared BlockRig tools. Keep downloaded assets local and compare changes against CTF Street Walk.
- 2026-12-13 — Rain appeared stuck to the camera. Anchor drops and flakes in world space and draw splash rings flat at the impact points. Keep the explicit cloud position for local showers.
- 2026-12-13 — CTF's camera reset every beat. Use orbitPath to ease the lens and camera around a moving subject in a single take.
- 2026-12-13 — Refine the animation starting with Everybody Plays CTF. Use the current BlockRig video tools and match footsteps to distance traveled.

## Carried over from earlier videos (defaults for every new video)

- The narration must not feel rushed: aim for ~160 wpm overall (measured on a reference short), with short gaps. 305 wpm was "too fast". → audio.md pace, `tempo`, `gap`.
- The voice needs intonation, not a flat read; lines with "!" should sound panicked. → Chatterbox engine with `panic` settings.
- The narrator must sound like the meaning of each line ("Rank... last" said happily was wrong). → `emotion:` per shot (sad, excited, shocked, smug...), with mood-specific voice samples.
- Use online assets (models, environment, weather, clouds, sun, birds, roads, lamps, wood, grass, faces, clothes, hair) instead of reinventing them in code. → assets-first rule in AGENTS.md and the skills.
- Use real Roblox items (expressions, clothes, hair) where possible → Roblox mode (the default render): dynamic heads with FaceControls expressions, catalog hair, shirts, pants (`--roblox`; never published).
- Preferred narrator: Kokoro `am_adam`, pitched 1.35, as the voice sample for Chatterbox.
- Characters must not look plain: real clothes, hair, accessories, an accent colour each. → look skill.
- Worlds need weather and structure, not empty boxes: houses with roofs, windows, fences, trees, lamps, power lines; rain/snow/fog/lightning per shot. → world skill, kit/weather.ts, kit/structures.ts.
- Every surface needs a texture (road, sidewalk, bed, lamp, walls...). → materials skill, kit/textures.ts.
- Body parts must not poke through layered clothing. → BlockRig HSR (on by default).
- Use visually attractive, good-quality assets, like popular Roblox story channels (girl and boy with anime faces, real hair, detailed houses and rooms). → Roblox items (default): anime face accessories, free Toolbox maps for the house and the bedroom (`buildRobloxMap`).
- Roads must run along the street, not sideways. → road tiles turned π/2 in World.ts.
- Every word of the narration must be clear (e.g. "in this town"). → voice takes need per-word clarity ≥0.45 and stricter word match.
- Pasted a transcription of "Numbers" (94 bpm, Db / Bbm / A-aug arpeggios, ~451 Hz tuning) → `quirky-arp`: same tempo, tuning, chords and texture, our own arpeggio order and top line (default).
- Music brief: "instrumental only, lo-fi bedroom pop, cheap 90s Casio toy keyboard preset, bouncy staccato bassline, slightly detuned retro synth lead, quirky awkward comedy background loop, 120 bpm, no vocals" → `casio` theme.
- Asked for "Numbers" by TEMPOREX (thought free; it is a registered release, lyrics only, no licence) "only the melody in loop" → original `bedroom` guitar melody loop in that vibe.
- Wanted more melody, neither happy nor sad → `story` theme (D Dorian, singable 8-bar tune).
- Music must be easy to remember and to echo, brainrot; a full piano tune was "too complex" → `brainrot` earworm: 4-note chant hook, sung, repeated, loudest in the mix.
- "Memory" record music was "not good"; wanted piano, brainrot music → original `goofy-piano` / `sneaky-piano` themes (default from now on).
- Background music like "Everywhere at the End of Time" (copyrighted, so not used) → original `memory` / `memory-faded` themes: a worn 1930s ballroom record far away.
- Premium, good Roblox assets: most-favourited hair and outfits (premium UGC included), not plain free basics → new cast items; faces Roblox-accurate: textures untouched, skin set to the face plate colour (as players do).
- Use Roblox assets freely: Roblox allows avatars and catalog items in (monetized) videos → the Roblox version is the default render; files stay git-ignored (`npm run roblox`).
- Faces, hair and bodies like https://www.youtube.com/shorts/Xd_yEnAdiGo; shade, texture, lighting and sky like https://www.youtube.com/shorts/wVjP5B-94MM. → kit look: ACES Filmic, strong warm low sun, little fill, crisp clear-day fog, grain on map surfaces, pale skin, `avatarAmbient` on characters; low cameras show the sky (look, world, camera skills).
- Town layout must be realistic: objects placed by rules, not overlapping. → 2D plan (blockrig/video `Plan`): zones, lots, footprints, scatter/along; PlanLab shows it.
- The narrator sounded like different people from line to line, and was hard to follow. → one voice sample for every mood (emotion = performance strength, tempo within 5%); hook calm at normal speed; stricter clarity bar. Never per-mood voice samples.
- Commas must be heard ("In this town, it rains..."): the flat take ran through it. → the voice script enforces real silence at commas (0.22 s) and inner "..."/stops (0.4 s).
- The hook "In this town..." should be flat, like viral narrators. → `flat` emotion (deadpan, fast), measured against 4 viral shorts with analyze_ref.py; 0.45 s gaps between lines. Narrator pitch (ours ~145 Hz vs viral ~200 Hz): comparison sent, user to choose.
- Materials behave physically: a bed is soft, so a seated body sinks in a little; floors do not give. → blockrig/video `surfaceOf` (`restOn`, softness table), checked by `npm run collide` ("stiff", "sunk").
- Staging mistakes (camera in a wall, hidden faces, floating or sunk characters) must be caught before rendering. → `npm run collide` (Rapier, blockrig/video `createProbe`).
- Captions or floating tags must not cover faces. → camera skill, debug overlay.

## This video

- (add items here)
