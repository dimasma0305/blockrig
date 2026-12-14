# Template: viral Roblox-style story shorts

A self-contained project for narrated vertical shorts made with **BlockRig** characters, a **three.js** world and
**Remotion**. Copy it for each new video:

```sh
cd examples/template
npm run new -- ../my-video "My Video"
cd ../my-video && npm install
npm run assets        # download the models, skies and textures in assets/manifest.json (Kenney, Poly Haven, ambientCG, poly.pizza)
npm run setup-voice  # local Fish Speech S2 Pro, once per machine
```

Fish Speech needs Git, uv and hf. Downloading weights takes about 11 GB plus dependencies. Review [setup and commercial terms](docs/audio.md) before using the default. To use Chatterbox JS, set `- engine: chatterbox-js` in `docs/audio.md` and skip setup.

Then write `docs/story.md`, `docs/visuals.md` and `docs/audio.md`, and:

```sh
npm run voice     # narration + timings + music
npm run check     # the voice says the right words, pace, captions
npm run collide   # Rapier staging check: cameras in walls, hidden faces, characters in props or floating
npm run studio    # preview; Debug folder: Sandbox (one character, orbit with the mouse), Shot, Lineup, FaceBoard, PoseLab, MaterialBoard, WeatherLab, MapLab, PlanLab
npm run fast-gpu  # once per Windows laptop with two GPUs: render on the fast one (about 4x faster)
npm run stills    # out/contact-sheet.jpg
npm run stills -- --comp FaceBoard 0 1 2 3 4 5  # compare starter expressions after voice and roblox
npm run stills -- --comp FaceBoard 6 7 8 9 10 11 12 13 14 15 16 17  # Roblox comic reactions
npm run render    # out/<slug>.mp4
npm run make      # all of it (docs, voice if none, check, stills, collide) -> out/report.html; -- --render to render too
npm run pack -- bundle:<id> <name>   # a whole Roblox pack by id (also user:<name>, outfit:<id>, asset:<id>)
```

For a classic fox-eared schoolgirl, open the **Mika** composition or run `npm run stills -- --comp Mika 0 36 56 92`. Set `storyStyles` to `{ sister: "mika" }` in `src/cast/characters.ts` to cast her.

For [five other character styles](docs/visuals.md#cast), use the classic Roblox body and wardrobe from `npm run roblox`, then preview with `npm run stills -- --comp BodyBoard`. Choose roles in `storyStyles` in `src/cast/characters.ts`.

[AltiWyre's Face Pack](docs/visuals.md#cast) is registered as `altiWyre`. On Windows, run `npm run faces:setup` once to save a personal Open Cloud key and download the gallery. Run `npm run faces` to resume or update the cast after choosing expressions.

With real Roblox items (dynamic heads with expressions, anime face accessories, hair, shirts, pants, and free
Toolbox maps for the house and bedroom), signed in to Roblox in the browser pane: `npm run roblox` (see the assets
skill). Renders then use them by default (`--no-roblox` for an all-original/CC0 cut). Roblox allows its avatars and
catalog items in videos, monetized too; the downloaded files stay git-ignored.

The sample story, "The Rain Knows" (*In this town, it rains every time someone lies*), shows every system: a suburban
street and bedroom built from downloaded CC0 assets (Kenney houses, roads, cars, furniture; Poly Haven HDRI skies and
textures; clouds, birds and an animated dog), drawn clothes and hair, faces, a storm with lightning, wet ground,
golden hour, a lone rain cloud, and an expressive narrator with an emotion per line.

| Folder | What |
|---|---|
| `docs/` | source of truth: story, visuals (look bible, materials, weather), audio, feedback log, references |
| `src/kit/` | reusable: captions, soundtrack, weather, textures, structures, overlays, post effects, debug overlay; plus BlockRig's `blockrig/video` (timeline, posing, camera recipes, lighting, Roblox maps, staging check, boards), re-exported from `src/kit/index.ts` |
| `src/cast`, `src/world`, `src/direction` | this video's characters, places, acting and camera |
| `src/debug/` | debug compositions |
| `assets/` | Remotion public folder: generated audio, downloads (git-ignored), `manifest.json` |
| `npx blockrig <command>` | docs compiler, voice engines and setup, asset and Roblox fetchers, stills, render, preview, checks, new video (BlockRig `src/cli`; the npm scripts call it) |
| `.agents/skills/` | one skill per stage, for coding agents ([`AGENTS.md`](AGENTS.md) is the entry point) |

Everything committed is original (MIT). Downloads are never committed; `assets/credits.json` lists each one's source
and licence, and `npm run assets` prints the credits a video description needs (the sample's bird is CC-BY 3.0,
"Bird" by Poly by Google via poly.pizza). Roblox items appear in the videos (Roblox allows it) but their files are never committed.
