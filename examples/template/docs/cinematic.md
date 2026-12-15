# Cinematic workflow

Work from a new copy of the starter. Keep the classic cast and the project's own approved assets. Finish the story and audio sheets, install dependencies and run `npm run cinematic -- --preview`. For the full pass run `npm run cinematic`. Both commands start from the story and the original takes.

The CLI compiles the story, prepares missing starter assets and narration, directs recorded words, measures the music and builds a stereo effects stem. It checks the project and renders two sets of stills. The full pass stages every frame, rolls back revised shots with reported issues once, exports an HQ movie and runs frame QA. Any unresolved staging problem stops the export.

The starter runs `blockrig cinematic --film`. Both sets of stills include the film treatment so the comparison isolates framing and exposure corrections. On unlocked shots, `directStory` selects sunlight, storm, triumph, stage, twilight or dawn. Aura and superstar shots add a gold crown above the lead. The movie ends in `-hq-film.mp4`. Use `npm run cinematic -- --classic` to render the previous finish to `-hq-directed.mp4`.

## First-person POV

Use `- camera: POV hero` to follow the hero’s head, or `- camera: POV hero -> sister` to keep her eyes 40% down the picture. Swap the names to reverse the shot. `POV` alone follows the inferred lead. Append ` +body` to keep the viewer’s body visible. The viewer’s head stays hidden. Equipped Tools remain visible in both modes.

Automatic staging places the viewer and named target on consistent marks. For `staging: directed` place both actors in `performance.ts`. POV skips automatic camera moves so the lens stays at the eyes. Check the sight line with `npm run collide`.

## Direct a new shot

```md
### entrance · street
> Nobody saw her coming.
- captions: NOBODY SAW | *HER* COMING
- speaker: sister
- action: sister walks past the fans
- camera: medium low angle
- faces: sister=determined
- style: cold-walk
- time: golden
- weather: clear
```

Set the speaker's voice in the audio sheet. Use `faces` to select the featured characters. The two starter roles are hero and sister. The automatic stage uses the street, sidewalk and bedroom marks in this project. Each new location and custom interaction needs its own blocking. For a hand gripping a particular object, author the target and grip in the performance recipe.

| Optional style | Direction |
| --- | --- |
| cold-walk | Low tracking view and shared foot contacts for walking and sound |
| superstar | Wide low push, staggered cheering and camera shutters |
| aura-farming | Tight low push, folded arms, aura and beat accent |
| comic-failure | High pullback, embarrassed slump and wipe |
| emotional-reveal | Gentle push, quieter word stress and dip |
| cinematic-victory | Celebration, widening frame and chime |
| dream-sequence | Elevated drift, sleepy reaction and blink |

Omit the style for keyword-based selection. A normal speaking shot uses a gentle push. Camera notes can specify wide, close or two-shot coverage. Highlight a word to time the gesture. A supplied aura time takes priority over a detected energy jump, then a caption accent or beat. Low-confidence grids fall back to a regular stride. Music sections are estimates from short RMS windows. They cannot identify a chorus by its lyrics.

- Remove `- staging: directed` from a demo shot when replacing its story. Use it only for shot IDs with your own matching acting and camera recipes. Keep authored sound events in `scripts/foley.mjs`.
- `- locked: true` or `- style: manual` skips trial corrections, automatic accent effects and generated sound cues. It still needs a stage. Explicit face and delivery choices take priority. A null entry in `docs/delivery.json` opts a line out of automatic word stress.
- Use `- wardrobe: school` or `- prop: phone` to track changes within a location. Set `- continuity: reset` for an intentional jump. Review the pacing, weather, time and continuity notes under `direction.notes`.
- Pass `--voice` after changing voice settings and `--assets` after changing the asset manifest. The command uses the local approved Roblox cast if present. `--no-roblox` uses the starter fallback. The command never signs in or fetches Roblox items.
- `--quality draft|high|cinematic|ultra` and the `CONCURRENCY` environment variable override automatic settings. The CLI checks NVIDIA memory and the actual WebGL renderer. It reduces the budget on an unexpected adapter. No system settings change.

## Review and undo

`out/cinematic/latest.json` points to the current run. Open its `index.html` for paired previews. The left image is the starting shot. The right is the trial, including rejected trials. Inspect the underlying JPEGs for other moments. `report.json` lists both scores, the decision, GPU, music and continuity findings. `plan.json` contains the applied corrections. To replay a plan for stills, set `BLOCKRIG_CINEMA_PLAN` to its absolute path, then unset the variable afterwards. A regular render uses the uncorrected camera. Run `npm run direct` to restore only your explicit voice edits from the original WAVs. Keep a copy of the directed movie before another full pass if you want multiple versions.

In music-only exports the offline mixer uses the measured loudness and true peak to raise quiet mixes towards −17 LUFS. It limits the increase to 14 dB with a −2 dB true-peak ceiling before encoding. Check the AAC reading in the QA file.

The reference is the 3,959-frame CTF director's cut. In the CTF folder, `node ../../src/cli/index.js cinematic --benchmark out/ctf-directors-cut.mp4` decodes the existing export without rebuilding it. Only the resulting numerical profile ships. Both reference and exported picture are sampled every 0.4 seconds at 144 by 256. The report shows the 10th, 50th and 90th percentiles. Subject regions in trial stills are projected from the rig, so detail is a proxy for readability. The MP4 comparison uses the entire image. Keep night scenes dark and review any intentional flash.

The single candidate may change exposure by up to 0.21 stops, subject light by 20%, wet response by 22%, field of view by 5.5%, camera yaw by 0.025 radians, depth of field and caption placement. A tie keeps the starting shot. Lost subjects, increased framing risks and excess clipping disqualify changes. Review motion, expression, fine print, music and narration in the actual export before release.

## Offline rendering study

The shipping workflow uses WebGL. For an offline experiment, start with one still of the hero at the music drop. Bake posed geometry, UVs, visible decals, the vertical camera and selected materials locally, then compare a Blender Cycles render with the same frame. Keep captions and the timed grade in the existing compositor. Check eye visibility, alpha edges, shadows, render time and memory before attempting a sequence. Custom aura shaders, wet reflections and procedural weather need separate passes or baking. The project has no Cycles exporter. A GPU preference alone does not enable path tracing.
