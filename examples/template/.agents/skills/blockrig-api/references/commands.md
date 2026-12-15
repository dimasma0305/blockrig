# Production commands and previews

Run commands in the active video directory. Prefer `npm run <script> -- <arguments>` for project defaults. Use `npx blockrig <command>` for direct CLI access. The project scripts can also compile docs, rebuild Foley or run TypeScript checks. Inspect the project’s package.json when working on an older video.

The template uses its npm-installed Bun for `npm run docs`, `npm run guide` and `npm run physics`. Run `npm install` in the project after updating. No global Bun installation is needed. Direct `npx blockrig` commands, the final renderer and tests still use Node. For a runtime comparison run `npm run benchmark:runtimes` from the BlockRig checkout.

## `blockrig/render`

| Names | How to use them |
|---|---|
| `streamEncoder` | Probe FFmpeg at the output width and height in Node. Returns h264_nvenc on a successful encode, otherwise libx264. |
| `streamShots` | Use npm run render -- --stream for a separate MP4 and cache. For custom Node exports supply fps, optional encoder (default libx264), imageFormat (jpeg by default or png) and sorted shots with start, exclusive end and file. Pass capture as request => renderFrames({...options, ...request}). Await each buffer callback and inspect cuts with blockrig qa. |

## `blockrig CLI`

| Names | How to use them |
|---|---|
| `help` | Print the installed command list. `--help` also works at the top level. |
| `guide` | Run `npx blockrig guide "first person"` for an ordered workflow, `--story` for an overview or `--shot ID` to inspect one shot in docs/story.md. Pass `--json` for tools. |
| `new` | From the template run `npm run new -- ../my-video "My Video"`. Work inside the resulting project. |
| `docs` | Compile Markdown and validate the generated story before timing or rendering. |
| `assets`, `asset-sizes` | Restore missing manifest files, then inspect GLB dimensions before placing models. Use `--only music` for songs and `--only sfx` for the effects preload list and project recordings. |
| `pack`, `roblox` | Fetch complete packs by reference or individual manifest items. See the [asset workflows](assets.md). |
| `setup-voice`, `voice`, `audition` | Install Qwen3-TTS by default (`setup-voice --qwen` forces it, `--fish` selects Fish). Run `voice` to generate narration, word timings and music, or compare local takes. Use `voice --music-only` to retain speech. |
| `direct`, `foley`, `beats` | Apply delivery changes to existing voice clips, rebuild stereo effects or measure tempo and accents into `out/beats.json`. |
| `pitch` | Try `npx blockrig pitch take.wav --target 180 --limit 1.22` on dry audio. Listen to the comparison, inspect the report and find the pitched WAV in the printed folder under `out/voice-pitch`. |
| `music`, `sfx` | List themes or recordings. Audition with `npx blockrig music happy` or `npx blockrig sfx whoosh`. Use `npx blockrig sfx --all` to prepare all effects for offline editing. |
| `check`, `stills`, `collide` | Check narration and captions, inspect a contact sheet or selected frames and test camera clearance, faces and actor placement. |
| `make` | Run through staging and inspect `out/report.html`. Add `--render` for an export. |
| `cinematic` | Review and refine trial frames, stage the story and export. Use `--preview` to inspect first. The starter enables film direction. |
| `render` | Export `out/<slug>.mp4` with a shot cache. Use `--stream` for a separate in-memory export with NVENC detection, `--hq` for PNG capture, `--only s03,s05` for selected shots or `--fresh` to bypass the cache. Use `--track s13 music.wav --offset 12.5` to replace a section for one export. Add `--audio-only` for M4A or `--audio-only --wav` for a 48 kHz float WAV before further editing. |
| `qa` | Inspect the encoded film for broken cuts, flicker, black or frozen frames. Configure `docs/mix-check.json` for audio checks. Read `out/qa.json` and verify the frame count against the timeline. |
| `preview` | Make a smaller MP4 and GIF. Limit the excerpt with `--start` and `--len` in seconds and choose a directory with `--to`. |
| `bench`, `fast-gpu` | Benchmark render settings. On a dual-GPU Windows laptop use the interactive GPU selection only when requested. |

## `template scripts`

| Names | How to use them |
|---|---|
| `new`, `docs` | Scaffold from the template or rebuild story data in a video. |
| `guide` | Run `npm run guide -- "typing on a laptop"` in a new project. Use `npx blockrig guide` directly in earlier projects. |
| `assets`, `pack`, `roblox` | Restore general assets, fetch a pack or resolve the Roblox manifest. |
| `faces:setup`, `faces`, `bodies` | Configure local Open Cloud access, then fetch the configured decal pack or R15 bodies when required. |
| `setup-voice`, `voice`, `audition` | Install the engine once. For Qwen compare 1–10 takes with `npm run audition -- --shots s03 --takes 3`. Voice and audition compile docs before producing or comparing takes. |
| `direct`, `foley`, `beats` | Direct also regenerates Foley. The Foley and beat scripts compile docs first. |
| `studio` | Compile docs, check automatic assets and build Foley before opening Remotion Studio. |
| `refine`, `stills` | Compare trial frames in `out/refine/index.html` or inspect a specific shot with `npm run stills -- s01`. |
| `physics` | Bake the optional PhysicsLab examples into the video’s local assets with `npm run physics`. |
| `check`, `collide` | Run docs, Foley, voice and type checks, then inspect physical staging separately. |
| `make`, `cinematic` | Choose a production report or use `npm run cinematic -- --preview` before the full film pass. |
| `render`, `preview` | Export after docs and Foley, then generate review copies. |
| `fast-gpu` | Open the Windows GPU preference workflow. |

## `compositions`

| Names | How to use them |
|---|---|
| `Story`, `Shot` | Review the complete timeline or isolate one shot with its composition props. |
| `Sandbox` | Try changes interactively before moving them into a scene. |
| `FaceBoard`, `BodyBoard`, `Lineup`, `PresetLineup`, `Mika` | Compare faces, body shapes, cast silhouettes, preset outfits and the individual character study. |
| `PoseLab` | Inspect clips across their motion range. |
| `MaterialBoard`, `WeatherLab` | Compare surface response and weather presets. |
| `PhysicsLab` | After `npm run physics`, inspect motion, constraints, deformation, fractures and fluid loads at 30 fps. |
| `MapLab`, `PlanLab` | Inspect imported maps and the top-down placement plan. |

Select these IDs in Studio or request a board frame with `npm run stills -- --comp FaceBoard 6 7 8`. Follow the [review](../../review/SKILL.md) and [render](../../render/SKILL.md) skills for final checks.
