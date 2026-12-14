# CTF example: "Everybody Plays CTF"

A vertical short (1080×1920, 60 fps) set in a world where everyone, from bakers to schoolkids, plays capture-the-flag hacking competitions. The cast is made with **BlockRig**; the city is built from downloaded CC0 assets (Kenney City Kit Commercial, Suburban, Roads and Car Kit, plus Poly Haven skies and textures) plus custom shaders and particle effects in **three.js**, all rendered by **Remotion**.

> *In this world, everybody plays CTF… The pros threw everything. Nothing worked. So I tried the one thing nobody did. I viewed the page source.*

[**▶ Watch the film with sound**](../../docs/ctf.mp4) · [Shot notes](docs/cinematic-pass.md) · [Back to BlockRig](../../README.md)

The repository copy uses the cinematic picture and an original BlockRig instrumental timed to the winner’s first step. The local music edit stays outside Git.

## Run it

Made from [`examples/template`](../template/README.md), so it works the same way: `docs/` is the source of truth.

```sh
cd examples/ctf
npm install            # also links the library from ../.. (blockrig: file:../..)
npm run roblox         # R15 avatar, clothing, hair, facial accessories and animation clips
npm run faces          # register the selected AltiWyre decals with a configured Open Cloud key
npm run assets         # Kenney kits and Poly Haven skies and textures (CC0) listed in assets/manifest.json
# voice: plain Node, no Python (chatterbox-js; first run downloads ~1.6 GB of models)
npm run voice          # narration from docs/story.md + docs/audio.md, timings, music
npx blockrig music phonk-130 8.18333 --seed 5  # preview the victory cue in out/music-phonk-130.wav
npm run check          # every take says its line, pace, captions
npm run collide        # Rapier staging check: cameras in walls, hidden faces, people in props or in each other
npm run stills         # one still per shot + out/contact-sheet.jpg
npm run cinematic -- --preview  # compare the starting frames with trial corrections
npm run cinematic      # full staging check, film lighting, HQ export and QA
npm run render         # out/ctf.mp4
npm run render -- --hq # out/ctf-hq.mp4 with lossless intermediate frames
npm run render -- --hq --track s13 none  # keep the voice and effects for adding the song in an editor
npm run preview        # a smaller mp4 and a preview gif
```

**Voice.** Chatterbox copies one unshifted Kokoro `am_adam` sample. Each shot gets a delivery in `docs/story.md`. The same pitch and speed settings in `docs/audio.md` apply to the finished narration. Whisper checks the words before the captions and reactions follow them. The final mix lowers the background by 4 dB during speech.

**Weather and structure.** The opening crane shot descends from a rooftop scoreboard into a sunny shopping street. A storm gathers over the glass Vault. Rain stops during the reveal and the clouds clear for the victory jump.

## What it shows off

The shared BlockRig CLI compiles the shot list, loads the measured narration and mixes sound effects and ambience during rendering. The street layout uses `Plan`. Inspect it with `npm run stills -- --comp PlanLab 0 1`. Check the cast four at a time with `npm run stills -- --comp Lineup 0 48 96 144 192`. Use `ROBLOX=0` for the procedural fallback. To check the run and the victory jump, use `npm run stills -- s09@0.35 s13@0.72`.

| BlockRig feature | Where in the video |
|---|---|
| `defaultAvatar`, `avatarRig`, `robloxLayer` | the R15 body, catalog clothing, and gestures such as applause and crossed arms |
| Classic Shirt/Pants templates drawn on canvases | hoodies, numbered team jackets, a chef jacket, school uniforms, cargo pants (`src/cast/wardrobe.ts`) |
| Attachments (`HairAttachment`, `HatAttachment`, `FaceFrontAttachment`, `BodyBackAttachment`) | layered gradient hair, caps, a chef hat, headphones, visors, glasses, backpacks (`src/cast/props.ts`) |
| `appDevice`, `useDevice`, `nameTag`, `placeTag` | laptops follow both hands and rank tags pop above the cast |
| IKControl | the hero's hands land on the terminal keyboard |
| `walkCycle`, `walkAlong`, `poseAt`, `groundRig` | the run to the terminal and the victory jump |
| `talkBeats`, `lookAt` | the rank announcements and the exchange at the bakery |
| `guardShot`, `frame`, `screenShot`, `subjectLights` | the team lineup, terminal reveal and character lighting |
| `createLighting`, `daylight`, `mixDaylight` | sunlight and lightning under Poly Haven sky panoramas |

The world, built in this project:

- **Shaders:**
  - a hex force-field dome with impact ripples, an alarm, flicker and a shatter;
  - holograms with scanlines and RGB split.
- **Effects and props:**
  - attack beams, GPU particle sparks, shards and confetti;
  - searchlights, drones and a live scoreboard;
  - a view-source terminal.

For agents: [`AGENTS.md`](AGENTS.md) points to the template's rules and skills ([`../template/AGENTS.md`](../template/AGENTS.md), [`../template/.agents/skills/`](../template/.agents/skills/): one per stage), kept in one place for every video, plus this video's own notes.

For a local recording, run `npm run render -- --hq --track s13 song.wav --offset 0` with a file you can use. Set the offset in seconds to start the excerpt 0.8 seconds before a strong downbeat. The 130 BPM guide pairs the rank reveal with that downbeat and starts the dance eight beats later. The recording stays local and this export writes `out/ctf-hq-track.mp4`.

For the AMV ending the local source is `out/amv/insvnia.webm`, starting at zero in the [linked recording](https://www.youtube.com/watch?v=Y2_gApid9L4) and covering at least 40 seconds. After a timing change, run `npm run voice -- --music-only` and `npm run render -- --quality cinematic --hq` with the existing takes. Without that file the project uses the original guide.

## Credits and licences

- **Code, story, characters, synthesized music, shaders:** original, MIT like the rest of BlockRig.
- **Ending variants**. Street Walk (B) now runs 15.2 seconds. The first 7.6 seconds carry the walk, followed by a challenge to the crowd, a backward jump and a crowd surf. A concert, a glide over his pool and a wake-up call that reveals the entire contest was a dream follow in s16 through s18. In s19 through s21 he gets up and enters the real contest. The shared timing marks are in `src/direction/cues.js`. For Blood Moon (A) or Ascension (C), change the s15 location in `docs/story.md` to `moon` or `eclipse` and set `time: night` and `min: 7.6`. Keep only the first eleven s15 checks in `docs/mix-check.json` for those short versions, rebuild the mix and rerender the ending with `npm run render -- --hq --only s15,s16,s17,s18,s19,s20,s21` after a full HQ render.
- **Local victory edit** uses Mustafa Saboori's *Aura Farming* (INSVNIA extended edit). The recording is excluded from the MIT licence and the repository.
- **Voice:** generated with Chatterbox (Resemble AI, MIT; its output carries an inaudible watermark) from a Kokoro voice (Apache 2.0).
- **Roblox items** are listed in `assets/manifest.json`. Downloaded avatar parts, accessories, outfits and animations stay local.
- **City models, skies and textures:** Kenney (kenney.nl) and Poly Haven, CC0; listed in `assets/credits.json` after `npm run assets`.
- **Font:** Montserrat, SIL Open Font License, via `@remotion/google-fonts`.
