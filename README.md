<div align="center">

<a href="docs/crypto.mp4"><img src="docs/crypto-preview.gif" width="300" alt="My Crypto Teammate, made with BlockRig: a CTF player finds out his crypto teammate, only ever known online, is a girl"></a>

# BlockRig

**Make Roblox-style story videos in code, fast, and make them good.**

Write the story; BlockRig turns it into a narrated vertical short (YouTube Shorts, TikTok) with three.js and Remotion: real Roblox characters, animations, props and maps, a voice that sets the timing, cameras planned from the story's own notes, people who walk around tables instead of through them, a staging check before you render, and captions on the beat. A template takes you from `story.md` to an MP4.

[![CI](https://github.com/dimasma0305/blockrig/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasma0305/blockrig/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/blockrig?color=e3172f)](https://www.npmjs.com/package/blockrig)
[![three](https://img.shields.io/badge/three.js-r128%20%E2%86%92%20r184-black)](https://threejs.org)
[![license](https://img.shields.io/badge/license-MIT-f4c430)](LICENSE)

▶ [**Watch the example**](docs/crypto.mp4) · [**Live demo**](https://dimasma0305.github.io/blockrig/): a scene planned in your browser · [Make a video](#make-a-video) · [Examples](#made-with-blockrig) · [Modules](#modules) · [Shots and staging](#shots-and-staging) · [Screens](#screens) · [Roblox items](#a-videos-roblox-items) · [Characters](#characters) · [API](#api)

</div>

## Make a video

Every video starts as a copy of [`examples/template`](examples/template/README.md). A coding agent can run the whole pipeline; [`AGENTS.md`](examples/template/AGENTS.md) in the template is its source of truth.

```sh
cd examples/template
npm run new -- ../my-video "My Video" && cd ../my-video && npm install
```

1. **Story:** `docs/story.md` holds the hook, the twist and one line per shot: what happens, a camera note in plain words ("close on her", "over my shoulder onto her"), `speaker:`, `note:`, lighting. `docs/visuals.md` covers the cast and places, `docs/audio.md` the voices and music. A cast row can name a ready-made character in its Preset column (`| vixen | fox-baddie | smug |`): `fox-girl`, `fox-baddie`, `popular-girl`, `grandpa`, `baby`, `superhero`, `dog` and the rest of `CHARACTER_PRESETS`; the template's `PresetLineup` composition shows them all.
2. **Voice:** `npm run voice` voices every line offline in Node, one voice per character. Speech recognition checks each take, and the word timings set shot lengths and captions. `npm run check` checks words and pace.
3. **Assets:** `npm run roblox` downloads the video's [Roblox items](#a-videos-roblox-items) (Roblox's default avatar, catalog clothing and hair, animations and emotes, Toolbox props and maps) through your signed-in browser; `npm run assets` adds CC0 skies and textures, `npm run pack -- bundle:356 rthro` [whole packs](#roblox-packs-by-id). All of them stay out of git.
4. **Automatic finish.** In the [current starter](examples/template/docs/cinematic.md), `npm run cinematic -- --preview` compares two rendered versions per shot. `npm run cinematic` also checks every frame for staging issues, exports a separate HQ movie and runs QA.

   **Review:** `npm run stills` gives one frame per shot and a contact sheet. `npm run collide` runs the [staging check](#shots-and-staging) (cameras in walls, hidden faces, characters inside furniture or each other, floating or sunk).
5. **Render** with `npm run render` to write `out/<slug>.mp4` (1080×1920, voice, music, captions). For a final export, `npm run render -- --hq` uses lossless PNG frames and H.264 CRF 16, takes more disk space and writes a separate `out/<slug>-hq.mp4`. Add `--track s13 none` to mute the music section starting at s13, or `--track s13 song.wav --offset 12.5` to use a local track from 12.5 seconds into it for that export. Check `out/qa.json` for cuts, freezes and per-shot exposure warnings. The template enables mix checks with `docs/mix-check.json` (BlockRig extra). Use `{}` for levels only or `{"beats":{"s01":[0.5,1.2]}}` to check music sync at those shot-local seconds.

The npm scripts are the `blockrig` command (`npx blockrig help`), which lives in the library: videos carry no scripts of their own.

`npm run make` runs everything up to collide and writes `out/report.html`; add `-- --render` to render as well. Renders cache each shot by content and frame range. An unchanged export rejoins the segments without launching a browser. Only lines whose text, voice or mood changed are voiced again.

## Made with BlockRig

<table><tr>
<td width="300"><a href="docs/crypto.mp4"><img src="docs/crypto-preview.gif" width="300" alt="My Crypto Teammate: a CTF player finds out his crypto teammate, only ever known online, is a girl"></a></td>
<td>

**"My Crypto Teammate"** ([`examples/crypto`](examples/crypto/README.md)): a CTF player meets the crypto teammate he only knew online, and she turns out to be a girl. Real Roblox assets only: the default blocky body, catalog clothing and hair, Roblox animations and emotes, Toolbox props and a Roblox map. Every camera is planned automatically from the story's notes, people walk around tables, and the framing check keeps faces in view. ▶ [**Watch**](docs/crypto.mp4)

</td>
</tr><tr>
<td width="300"><a href="docs/opsec.mp4"><img src="docs/opsec-preview.gif" width="300" alt="OPSEC Level: everyone has an OPSEC level over their head, until Mom posts a baby photo with the answer to a security question"></a></td>
<td>

**"OPSEC Level"** ([`examples/opsec`](examples/opsec/README.md)): in this world, everyone's OPSEC level floats above their head. The neighbor posts his house keys in 4K, the teacher's password is on a sticky note on the projector, Dad posts every boarding pass. I'm a 99, until Mom posts my baby photo with the answer to my security question. Level signs that count, drawn social posts on held-up phones, and the dog is still a thousand. ▶ [**Watch**](docs/opsec.mp4)

</td>
</tr></table>

**[Everybody Plays CTF](examples/ctf/README.md)** matches footsteps to distance and reactions to spoken words. Start your own video from [`examples/template`](examples/template/README.md).

## Modules

ESM with TypeScript types. `three` is the only required peer dependency; the Remotion parts use the video's own React, Remotion and post-processing.

| Import | For |
|---|---|
| `blockrig/video` | **The video**, framework-free and frame-pure (a frame depends only on its time, so frames render in any order): timeline, automatic shots, walking, staging, posing, lighting, maps, screens and props. |
| `blockrig/roblox` | **A video's Roblox items, Roblox-only:** `loadRobloxCast` (hair, faces, clothing, dynamic heads, body bundles, Roblox's default avatar, maps and props with their unions, decals, animations), `avatarRig` (strict rigs from Roblox meshes only), `ROBLOX_ANIMATIONS` / `robloxLayer` (Roblox animations for your clip names). `blockrig/roblox/fetch` downloads them in Node from one manifest. |
| `blockrig/remotion` | **2D layers:** word-synced captions with speaker tags, soundtrack, vignette, glitch and flash cuts, debug overlay. BlockRig extra `<ShotTransition timeline={T} cues={[{to:"s04",kind:"blink"}]} />` covers both sides of a cut. `blockrig/remotion/post` adds N8AO, bloom, SMAA and ACES. BlockRig extra `usePost({ splitTone: .4 })` cools shade and warms highlights. Use `post.film({look:"storm", pulse})` for depth lighting and a cool print, then `post.film()` to reset. For a BlockRig extra hit, call `post.impact({ time, lines: .3, fringe: .2 })` and clear it with `post.impact()`. |
| `blockrig/voice` | **Narration decisions:** moods, take judging, pauses, pitch and pace checks. No dependencies; the video runs the models and ffmpeg. |
| `blockrig` (command) | **The pipeline:** `npx blockrig docs | voice | music | check | stills | collide | render | make | preview | assets | roblox | pack | new`, run inside a video project. Music is original and synthesized: `npx blockrig music` lists the themes, ten of them written 8-bar earworm hooks in sounds familiar from viral Roblox shorts, arranged with [scribbletune](https://github.com/scribbletune/scribbletune), played on BlockRig's own synths and made as seamless loops that repeat under each section (each also as `<theme>-hook`, tune forward, and `<theme>-bed`, no tune). Every video's npm scripts call it, so a fix reaches every video; Remotion and the voice models load from the video's own `node_modules`. |
| `blockrig/pack` | **Whole Roblox packs by id** (`bundle:356`, `user:Roblox`, `outfit:<id>`, `asset:<id>`), cached once per machine (`blockrig/pack/cache`) and turned into rig parts, accessories, clothing, clips or a map. |
| `blockrig` | **The characters underneath:** R15/R6 rigs, Roblox `.mesh` / `.rbxm` / `.rbxmx` readers, layered clothing, accessories, welds and tools, faces (Decals, FACS), the Animator, IK. See [Characters](#characters). |

<details>
<summary><b><code>blockrig/video</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| timeline | `createTimeline`, `captionLayout`, `speakersOf`, `seedOf`, `shotClock` | Shots (whole frames) and captions from the story and the measured voice. `shotClock` gives a shot its own clock, so a moved shot renders the same. |
| direction | `directStory`, `editAt`, `chooseDressing` | BlockRig extras. `directStory(T, {sections, film:true}).shots` maps shots to acting, music, lens and palette cues. `editAt(plan, local, dur)` samples one. `chooseDressing(models, slot)` selects a model by its bounds. |
| shoot | `cameraIntent`, `planShots`, `planShot`, `shoot`, `scoreShot`, `shotIssues`, `SHOT_TYPES` | Automatic shots: a camera note becomes an intent, and the library finds the camera for the whole shot ([Shots and staging](#shots-and-staging)). |
| frame | `checkFraming`, `rigSubject`, `reviewFaces`, `frame`, `screenOf`, `ZONES`, `captionBand` | Frame subjects and check visibility. The BlockRig extra `reviewFaces(camera, subjects)` gives normalized head bounds for rendered previews. |
| walk, space, obstacles | `walkPath`, `walkAlong`, `walkCycle`, `stepTimes`, `footfallTrack`, `accentTrack`, `keepApart`, `bodyRadius`, `solidBoxes`, `segmentHits` | Walks that go around tables and chairs, people who never stand inside each other, and the solid boxes both use. |
| film transitions | `transitionAt` | BlockRig extra. Sample `transitionAt(T, frame, [{to:"s04", kind:"wipe", before:.12, after:.2}])` for a dip, flare, blink or wipe. Set `loop:true` on the opening cue to bridge the last frame. Place the layer below captions. |
| camera motion | `cameraPath`, `matchCut`, `cameraKick`, `whipPan`, `guardCamera`, `guardShot` | BlockRig extras. Pass increasing keys with `t`, `pos`, `target` and either vertical `fov` or `span` in studs to `cameraPath(keys, t)`. Use `matchCut(cam, head, {y: .35})` to align subjects, `cameraKick(cam, t-hit)` for recoil or `whipPan(cam, "out", remaining)` before a cut and `"in"` with elapsed seconds after it. Guard with `protectLens: true` to check near-plane corners. Pass `{cuts: [.6]}` to `guardShot` to plan each side of a cut separately. |
| camera | `pushIn`, `orbit`, `orbitPath`, `move`, `follow`, `overShoulder`, `tracking`, `drift`, `dutch`, `lowAngle`, `topDown`, `V`, `applyCamera`, `subjectFocus`, `rackFocus` | Camera recipes and seeded shake. For a continuous turn use the BlockRig extra `orbitPath(subject, keys, time)` with timed angle and radius keys. BlockRig extras `post.focus(target, camera, heads)` and `rackFocus(camera, a, b, p)` keep a group sharp or shift focus between subjects. |
| motion | `rng`, `easeInOut`, `easeOut`, `smooth`, `lerp`, `clamp01`, `travelProgress` | Seeded randomness, easing and the BlockRig extra `travelProgress(p)` for smooth starts and stops. |
| hands | `reachHand`, `createKeyTrack` | BlockRig extras for contact with props. Use `reachHand(rig, "Left", target)` after posing, or sample timed key presses with `createKeyTrack(presses, keyPosition)(t)`. |
| acting | `lookAt`, `talkBeats`, `actingBeat`, `followThrough`, `shotAccent` | BlockRig extras for breathing, attention and delayed movement. Use `shotAccent(shot, T.CAPTIONS, t).frame(cam)` before guarding the lens and `actingBeat(rig, t, {stance: .6, arms: true})` for free hands. |
| pose | `poseAt`, `groundRig`, `FEET`, `KNEEL`, `SEAT`, `ON_SEAT` | Frame-pure posing with the Animator; feet or hips on a surface. |
| place, surfaces | `surfaces`, `placeOn`, `surfaceOf`, `restOn` | Characters rest on what is under them (raycast), sinking into beds and sofas. |
| face, mouth | `liveFace`, `mouthSet`, `gazeToward`, `MOUTH_FALLBACK`, `paintedMouth`, `paintedFace`, `faceState`, `MOUTH_SIZE` | Talking, blinking faces that look at whoever they talk to. |
| ui | `drawApp`, `appScreen`, `appDevice`, `holdDevice`, `appScreenOn`, `DEVICES`, `APPS`, `windowFrame`, `UI_FONTS`, `REPORT_STATUS` | Screens that look like the real thing (desktops, terminals, browsers, phones, chats, social media, bug bounty), and the devices that show them in the scene ([Screens](#screens)). |
| props, screens | `humanScale`, `robloxProp`, `decalPoster`, `screenSurface`, `fitToScreen` | Size props with the BlockRig extra `humanScale(adultRig)(0.95)` for a 95 cm counter. Roblox props, decals as posters, and content drawn on a device's own screen. |
| quality | `renderQuality` | BlockRig extra. Pass `renderQuality("cinematic").shadows` to `createCascades` and its `post` options to `usePost`. Template exports take `npm run render -- --quality cinematic --hq`. Choose draft, high (default), cinematic or ultra. |
| contact and reflections | `contactShadows`, `localReflection`, `lightShaft` | BlockRig extras. Add `contactShadows(rigs).root` to the scene and call the returned helper's `update()` after posing. Place `localReflection({width, height}).mesh` on a surface facing local +Z and call its `update(gl, camera, actors, { puddles: .8 })` on wet pavement. Aim a `lightShaft()` with `update(from, toward, seconds)`. |
| lighting, lights | `createSkyCache`, `createLighting`, `TIMES`, `daylight`, `mixDaylight`, `LOOK`, `applyLook`, `avatarAmbient`, `HAZE`, `applyHaze`, `sunbeam`, `lightsByLocation` | BlockRig extra. Use `const skies = createSkyCache(gl)` and `scene.background = skies.get(panorama)` before rendering. Call `skies.dispose()` on teardown. Add the BlockRig extra `bounce: {color: "#dfc9aa"}` to the lighting update for diffuse ground light. |
| precipitation | `createPrecipitation`, `rainCover`, `wetGlass` | BlockRig extras. Pass `const cover = rainCover()` to `createPrecipitation({ cover })`. Each frame call `cover.clear()`, `cover.actor(rig)` and `cover.object(roof)` before `fx.update({ rain: 1 }, seconds, camera)`. Add `fx.root` to the scene. Attach `wetGlass({width, height}).mesh` to a pane and update the layer with seconds and wetness. |
| motion checks | `motionSample`, `reviewMotion`, `auditWeather` | BlockRig extras. Pass `{audit:true}` to `cycle.plant`. Collect `{frame,shot,motion:motionSample(camera,people,{hands,angle})}` and call `reviewMotion(rows)`. Replay rain with `auditWeather(field.root,camera,draw,{area})`. |
| character fit | `createVisualRefiner`, `faceDecalFit` | BlockRig extras. Use `rig.addFaceDecal(face, faceDecalFit(rig, fullFaceImage))` and `const fit = createVisualRefiner(rig, { hair: [fringe] })` after dressing. Call `fit.expression(name)` on face changes and `fit.update(camera)` after sampling each pose. Inspect `fit.fit.issues` and the returned view report. |
| asset checks | `auditAssets` | BlockRig extra. Tag a model with `userData.asset = "bench"` and run `auditAssets(root, humanScale(adult), { bench: { width: [1, 2], lit: true, shadows: true } })` to check size in metres, materials and shadows. |
| impacts | `lightningAt`, `strikeTrack`, `shockAt`, `particleBurst`, `shardFall`, `forkedBolt` | BlockRig extras. Use `lightningAt([.25, .9], seconds)` for flash brightness and `strikeTrack([{time: 1}])(seconds)` for path fractions and impact age. Pass `shockAt(camera, point, age)` to `post.impact`. Add the root of `particleBurst({trail: .06})`, `shardFall(chips)` or `forkedBolt(a, b)` and call its `update(age)`. |
| echoes | `poseEcho` | BlockRig extra. Add `poseEcho(actor).root` at the world origin and call the helper's `update(seconds, .25, pose)`. The callback poses the actor at each requested time and restores the current frame. |
| wind | `treeWind`, `windMotion`, `leafSpray`, `grassPatch`, `driftCloud`, `dustMotes` | BlockRig extras for world-space wind. Build `const trees = treeWind([crown])` once and call `trees.update(seconds, wind)`. Use `grassPatch(model, points)` for an instanced stand of grass. |
| street | `streetTrim`, `vehiclePass`, `laneStart` | BlockRig extras. Avoid a busy stretch with `laneStart(z, travel, [[-5, 5]])`. Add `streetTrim({ width: 12, length: 90, crossing: -7 }).root` to the road. Build `const drive = vehiclePass(car, { start, end, speed: 12 })` once and call `drive(seconds)` on each frame. |
| prop detail | `beveledBox`, `keyBank`, `windowBlinds` | BlockRig extras. Try `beveledBox(2, 1, 3, .04)`, `keyBank().press([{ key: 2, depth: .02 }])` or `windowBlinds(3, 2).set(.6)`. Pass `{ detailed: true }` to `appDevice` for laptop keys and a trackpad. |
| finishes | `exposureMultiplier`, `tileRelief`, `wetSurface`, `fabricFinish` | BlockRig extra `fabricFinish(rig, { normalMap })` adds a weave over classic clothing. Multiply exposure by `exposureMultiplier(-1)` to halve the light. BlockRig extras give paving a bevel with `...tileRelief({ tiles: 8 })` in a standard material and wet it with `const rain = wetSurface(mat)` then `rain(wetness)` each frame. |
| outdoors | `createCascades`, `treeCanopy` | BlockRig extras for long-range shadows and lit, layered foliage. Pass the video's CSM constructor and add `treeCanopy({ height: 10, seed: 7 })` to a tree rooted at ground level. Cascade option `transmission: { foliage: [tree], skin: [rig.parts.Head] }` adds soft backlight to those standard materials. |
| aura | `eclipseAura`, `heroAura`, `auraDance`, `victoryCrown` | BlockRig extras. Attach `const crown = victoryCrown()` via `crown.root` and call `crown.update(t, {head, pulse})` for floating gold and sparks. Use the others for a cosmic backdrop and crystal wings (`eclipseAura({ bpm: 130 }).update(t, camera, { halo: 1, lightning: 0.6 })`), an R15 emote (`auraDance({ bpm: 130 })`, or add `style: "pacu"` for a longer dance and raised-hand finish) and an animated halo, streamers, embers and shockwaves. In the template set `- aura: 0.8` on a shot to start on the first drop of the original 150 BPM `phonk` music theme. |
| robloxMap | `buildRobloxMap`, `partGeometry`, `facePlane`, `materialLook`, `swallowingUnions`, `trimUnion` | Draws Toolbox maps (parts, wedges, MeshParts, unions, Decals, lights), merged per material, with collider boxes. |
| collide | `createProbe`, `loadRapier` | The staging check (Rapier, which you install): `camera-inside`, `hidden`, `inside`, `floating`, `sunk`, `stiff`, `overlap`, `caption-over-face`. |
| boards, images | `panel`, `text`, `pic`, `videoCard`, `browserWindow`, `banner`, `poster`, `standee`, `loadImages` | Drawn screens, signs and cut-outs with real images. |
| plan, ground | `Plan`, `rect`, `circle`, `polygon`, `layer`, `checkGround` | 2D layout with keep-out zones; flicker-free ground layers. |
| story | `compileStory`, `checkStory`, `parseStory`, `parseAudio` | Compiles `docs/story.md` and `docs/audio.md`, and catches broken shots before any voice or render time. |
| cast | `CHARACTER_PRESETS`, `castPreset`, `parseCast`, `checkCast`, `presetGroups` | Ready-made characters (kids, teens, popular kids, a fox baddie, grown-ups, grandparents, a baby, superheroes, a dog) a `docs/visuals.md` Cast row names in its Preset column. BlockRig extra. |

</details>

<details>
<summary><b><code>blockrig/voice</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| text | `spellNumbers`, `normalizeWords`, `matchScore` | Did the take say the line ("$5,000" = "five thousand dollars", homophones)? |
| takes | `moodOf`, `emotionSettings`, `voiceOf`, `judgeTake`, `alignWords` | One voice per speaker in every mood (no pitch shifting); takes judged on words, then pitch, then length. |
| delivery | `directSpeech`, `whisperWords` | BlockRig extra. `directSpeech(pcm, 48000, words, {emphasis: {last: -2}})` adjusts word levels and can move a pause without changing clip length. The JS voice pipeline uses the timestamped Whisper model. In the template, edit `docs/delivery.json` and run `npm run direct` on existing takes. |
| beats | `detectBeats`, `musicStructure` | `musicStructure(pcm, rate, grid)` marks energy changes in seconds. BlockRig extra. `detectBeats(monoPCM, 24000)` estimates constant tempo, grid and attacks in seconds or returns null. In a video run `npm run beats -- s01` to analyse the music under one shot, or omit the shot for whole cues. |
| audio, mix | `medianPitch`, `trimToSpeech`, `addPauses`, `encodeWav`, `speechGain`, `backgroundGain`, `spatialGain` | Pitch, trimming, pauses and background ducking. Set `- duckDb: 4` under Voice in `docs/audio.md` to lower music, effects and ambience by 4 dB during narration (BlockRig extra). |
| checks | `pace`, `pitchReport`, `wordTimeProblems`, `musicSections` | Pace (~160 wpm), pitch outliers, caption times, music sections. |

</details>

React components, post-processing, the template's own look (houses, weather, textures) and running the voice models stay in each video. A fix that would help every video moves into the library with a test ([AGENTS.md](AGENTS.md#the-video-toolkit-blockrigvideo)).

One frame of a video:

```js
import { createTimeline, poseAt, applyCamera, walkPath, walkAlong, walkCycle, keepApart, createProbe, loadRapier } from "blockrig/video";

const T = createTimeline(story, timings);                  // story.json + the voice's timings.json
const { shot, local, p } = T.shotAt(frame / T.FPS);
const path = walkPath(door, seat, { obstacles: [world.root] });            // around the tables, once per shot
const cycle = walkCycle();                                 // create once, or use walkCycle({ jog: true })
const { pos, heading, length } = walkAlong(path, p);
hero.object.position.copy(pos); hero.object.rotation.y = heading;
poseAt(hero, [cycle.layer(hero, length * p)], local);
cycle.plant(hero, length * p, { path: d => walkAlong(path, d / length) });
keepApart([hero, friend]);                                  // nobody stands inside anybody
applyCamera(camera, plans.get(shot.id)(p), frame);          // the automatic shot (below)
const probe = createProbe(await loadRapier(() => import("@dimforge/rapier3d-compat")), world.root);
probe.check(camera, [{ name: "me", rig: hero }]);           // [] when the staging is clean
```

## Shots and staging

**Say what a shot is, and the library finds the camera.** `cameraIntent("over my shoulder onto her", names)` reads a story note into an intent (close, medium, wide, establishing, twoShot, overShoulder, reaction, tracking, lowAngle). `planShot(intent, sceneAt)` then searches angle, tilt and distance, and scores each camera on:

- the framing rules: faces in the upper third, inside the app's margins and clear of the captions;
- faces turned to the camera, and nothing hiding them (a laptop lid, a chair back, the other person);
- nothing big right in front of the lens (a bystander at the next table), and an over-the-shoulder foreground kept at the side of the frame;
- the floor, the room and the 180-degree line.

It solves at the shot's keys, follows its subjects in between (a walk is tracked), and then checks the whole shot: where a face gets hidden partway through, it solves that moment again. A face that turns away briefly (sitting down) doesn't send the camera chasing it; one that stays turned away gets a camera that goes round to it. `planShots` plans every shot once, up front, so render tabs that draw frames in parallel all get the same cameras. A shot of a thing (a screen) stays hand-made, and a hand-made camera always wins.

```js
const plans = planShots(shots.map((s) => ({ id: s.id, intent: cameraIntent(s.camera, { me: "hero", her: "xor" }), sceneAt: (k) => sceneOf(s, k) })));
applyCamera(camera, plans.get(shot.id)(p), frame);
checkFraming(camera, subjects, { occluders: [world.root] });   // [] or "xor: hidden", "hero: under the captions", ...
```

**Caption timing.** With `createTimeline(story, timings, {captionWords: true})`, each phrase carries its word starts. The BlockRig extra `captionLayout(cap, measure, {time, holdHighlight: true})` fits two lines and delays a final highlighted word. Measure widths at 100 px. In Remotion use `useCaptionLayout(T, font, {holdHighlight: true, emphasis: true})` with a loaded font and share the layout between `Captions` and the probe's `captionBoxes`.

**Sound effects.** In the template, return `{events: [{shot: "s01", at: .4, sound: "step", material: "Asphalt", space: "street", pan: -.3, distance: 6, gain: .18}]}` from `scripts/foley.mjs`. Run `npm run foley` for the stereo stem or `npm run render -- --audio-only` to hear the mix. These BlockRig extras use `spatialGain(pan, studs)` and `backgroundGain(shots, duckDb, quiet)`.

**Movement.** To match a score, build the BlockRig extra `const cycles = footfallTrack([0, .6, 1.3])` and travel `cycles(t) * cycle.stride(rig)` studs. Recover contact seconds from a moving stride with `stepTimes(duration, cycles)`. Drive a light with `accentTrack([{ time: 1 }])(t)`. `walkPath` finds a route around furniture and `walkAlong` gives position and heading. The BlockRig extra `walkCycle` turns distance in studs into an R15 walk or jog layer. Call its optional `plant` after posing to transfer weight and keep feet fixed through turns. Supply a height in studs or a `ground(x, z)` function for changing terrain. Pass `preserveLift: true` to `groundRig` to keep jumps and airborne steps. `keepApart` separates overlapping people.

**Before you render**, `npm run collide` (`createProbe`) puts the cast and set into Rapier and reports cameras inside walls, hidden faces, characters inside furniture or each other, and feet floating or sunk, with the frames where each happens.

## Screens

Every screen in a video (a laptop, a phone, a monitor, a billboard) can show a real-looking app with one spec. `drawApp(g, spec, p)` draws it on a canvas; `appScreen(w, h, spec)` is a glowing 3D screen that shows it; specs nest (a terminal in a desktop window, an app in a phone, a page in a browser). It is frame-pure: with `reveal: true`, messages arrive, the last command types itself and counts grow across p.

- **Desktops:** `windows` (Windows 11: taskbar, Mica title bars), `mac` (menu bar, dock, traffic lights), `linux` (Ubuntu GNOME: top bar, dock, header bars).
- **Terminals:** `terminal` with the real prompt and chrome per system: Windows Terminal with PowerShell or cmd, macOS Terminal with zsh, GNOME Terminal with bash.
- **Browsers:** `chrome`, `edge`, `firefox`, `safari`, each with its own tabs, toolbar and address bar; the page is another spec or your own drawing.
- **Phones:** `iphone`, `android` (status bar, Dynamic Island, home indicator) around any app, plus `camera` (the selfie view, photo or recording), `lockscreen` (notifications) and `call` (incoming, voice or video).
- **Devices in the scene:** `appDevice("iphone" | "android" | "tablet" | "laptop" | "monitor" | "tv", spec)` is a real-size device with its bezel showing the app (a phone wraps the app in its system bars), `holdDevice(device, rig, { toward: "camera" | "self" })` holds it up at a BlockRig rig's hand, and `appScreenOn(model, spec, facing)` puts an app on a downloaded model's own display (`screenSurface` + `fitToScreen`).
- **Bug bounty:** `hackerone` and `bugcrowd` report pages (status, severity with CVSS score or P1-P5, the activity timeline, the bounty, the sidebar), and `payout` (the "bounty awarded" card, the earnings page with payout history).
- **Chats:** `whatsapp`, `telegram`, `imessage`, `discord`. **Social media:** `x`, `facebook`, `instagram`, `linkedin`, `reddit`. On a wide screen they draw their web / desktop version (X's three columns, WhatsApp Web, Discord with servers and channels), on a tall one the phone app; `layout: "web" | "mobile"` to choose.

```js
import { drawApp, appScreen, appDevice, holdDevice, appScreenOn } from "blockrig/video";

const chat = { app: "whatsapp", title: "Mom", reveal: true, messages: [
  { from: "them", text: "Did you post your baby photo?" }, { from: "me", text: "MOM" }] };
const phone = appDevice("iphone", chat); scene.add(phone);   // a real-size iPhone showing the chat
phone.show(chat, p); holdDevice(phone, rig);                 // each frame: messages arrive; held up at the hand
appScreenOn(laptopModel, { app: "linux", windows: [{ content: { app: "terminal", reveal: true,
  lines: [{ cmd: "nmap -sV 10.10.11.42" }, { out: "22/tcp open ssh" }] } }] }, towardViewer);   // on a downloaded laptop's own display
drawApp(g, { app: "chrome", url: "https://x.com/leo/status/1", page: { app: "x", post: { name: "Leo", handle: "leo", verified: true, text: "gm" } } });
```

Layouts, colours, fonts and spacing follow each app (X's measured on x.com; MiniMock's chat themes, MIT, were the starting point). Brand names are drawn as text: no logos are reproduced. Every screen is in [`examples/screens.html`](examples/screens.html).

## A video's Roblox items

One manifest lists everything a video takes from Roblox; `blockrig/roblox/fetch` downloads it and `blockrig/roblox` loads it:

```js
// assets/manifest.json "roblox": { "blocky": { "kind": "default" }, "heroHair": { "assetId": 376548738, "kind": "hair" },
//   "heroShirt": { "assetId": 382537702, "kind": "shirt" }, "propLaptop": { "assetId": 10714947596, "kind": "map" },
//   "poster1": { "assetId": 86092989, "kind": "decal" }, ...ROBLOX_ANIMATIONS.entries() }
await robloxCli(process.argv.slice(2), { decodeDraco });                 // what `blockrig roblox` runs (Node)
const rb = await loadRobloxCast({ bytes, image });                       // anywhere
const rig = avatarRig({ avatar: defaultAvatar(rb), skin, clothing: { shirt: rb.clothing.heroShirt } });   // strict
poseAt(rig, layers.map((L) => robloxLayer(L, rb.animations)), t);        // Roblox's walk, sit, emotes for your clips
const laptop = robloxProp(rb.maps.propLaptop, { width: 1.6 });           // blockrig/video
fitToScreen(chatPanel, screenSurface(laptop, towardViewer));             // content on its own screen
```

- **Roblox's default avatar** (`"kind": "default"`) comes from the Roblox install (`content/avatar`: the R15 character, the classic head mesh, the default face and the R15 clothing compositing meshes) plus its 15 body meshes. `avatarRig` builds every character from it (or from a body bundle) with `strict: true`: a part that isn't a Roblox mesh is an error, not a drawn stand-in.
- **Body bundles** (BlockRig extra). With a personal Open Cloud key, `blockrig roblox --open-cloud --bodies` caches complete R15 torso and limb sets for manifest entries such as `"girlBody": { "kind": "body", "bundle": 108 }`. The [five template outfits](examples/template/docs/visuals.md#cast) use the classic body. Set `optional: true` on alternate body entries to skip their downloads in browser rounds.
- **Decal collections** (BlockRig extra). With `"altiWyre": { "kind": "decalPack", "assetId": 6557969904 }` in the manifest, [set up Open Cloud](examples/template/docs/visuals.md#cast) and run `blockrig roblox --open-cloud altiWyre` to cache the faces and browse a local gallery. Only selected reactions load into the cast.
- **Unions** (CSG) in maps and props draw as their real shapes: `decodeCsgMesh` reads PartOperationAsset MeshData (CSGMDL 2, 4 and 5).
- **Browser downloads.** Each round of `npm run roblox` downloads what it has links for and prints a script for a signed-in tab on assetdelivery.roblox.com, which posts the missing links to `npx blockrig roblox receive` (127.0.0.1 only). Nothing reads cookies.

## Roblox packs by id

```sh
npm run pack -- bundle:356 rthro      # an animation package, named "rthro" in assets/manifest.json
npm run pack -- bundle:192 korblox    # a body package (parts, hood, outfit colours)
npm run pack -- user:Roblox player    # a player's whole avatar
npm run pack -- asset:376548738 hair  # one catalog item or Toolbox model
```

Bundle details come from Roblox's public catalog. The files need your Roblox sign-in: run `assets/roblox/pack-links.js` on assetdelivery.roblox.com in Chrome, or `pack-round.js` in the in-app browser, saving its output as `pack-links.txt`. `npm run pack` waits until every pack is ready. Files are cached once in `~/.cache/blockrig/roblox` (or `BLOCKRIG_CACHE`) and copied into the video's git-ignored `assets/roblox/packs/`.

```ts
const rig = rigFromPack(packs.boy, { outline: 0.035 });   // body parts, head, accessories, clothing
poseAt(rig, [{ clip: packs.rthro.clip("run") }], t);      // by Roblox slot: idle, walk, run, jump, emote...
```

## Characters

The characters in a video are `blockrig` rigs, usable on their own in any three.js scene.

| <img src="docs/wave.png" width="200" alt="wave clip"> | <img src="docs/run.png" width="200" alt="run clip"> | <img src="docs/card.png" width="200" alt="card throw clip"> | <img src="docs/victory.png" width="200" alt="victory jump clip"> |
|:-:|:-:|:-:|:-:|
| `wave` | `run` | `card` | `victory` |

Roblox's layered clothing ships skin weights for all 15 R15 bones inside the binary `.mesh` file. BlockRig reads them and binds the garment to a three.js `SkinnedMesh`, so sleeves bend at the elbow and coat tails follow the legs, as in-game. It follows Roblox's own mechanisms wherever they exist (Motor6D joints, attachment welds, KeyframeSequence clips, AnimationTrack priorities); anything else is opt-in and labelled ([AGENTS.md](AGENTS.md)).

- **Bodies:** R6 and R15 in five shapes or your own proportions, Roblox-style scales, body packages built from their rig attachments, R15 ⇄ R6 retargeting.
- **Avatars:** `BodyColors` and classic Shirt / Pants / T-shirt composited the Roblox way.
- **Layered clothing** fitted through WrapLayer/WrapTarget cages and stacked by `Order`, with Hidden Surface Removal.
- **Accessories, welds and tools** on Roblox attachments (`Humanoid:EquipTool`'s RightGrip included).
- **Faces the Roblox way:** dynamic heads (50 FACS `FaceControls`), face accessories, and classic face Decals that swap instantly.
- **Animator:** Roblox easing, priorities, weighted blending, fades, markers, root motion and `AnimationTrack`s. HipHeight and IKControl run on top.
- **File readers:** `.mesh` v1–v7, binary `.rbxm` (LZ4/ZSTD) and XML `.rbxmx`; a mesh writer and a procedural coat for tests.
- **Imports:** `KeyframeSequence` and `CurveAnimation` files, for R15 and R6.
- No runtime dependencies, a UMD build for `<script>` tags, tested on Node 20/22/24 × three.js r128/r184.

```bash
npm install blockrig three
```

```js
import { createRig, Animator, clips, makeCoat, parseMesh, loadRobloxTexture } from "blockrig";

const rig = createRig({ outline: 0.025 });                 // feet on y = 0, facing +Z
scene.add(rig.object);
rig.addLayeredClothing(makeCoat());                         // or a real garment:
rig.addLayeredClothing(parseMesh(jacketBytes), { map: loadRobloxTexture("jacket.png") });

const anim = new Animator(rig);
anim.play(clips.idle);                                      // Idle priority, loops
anim.play(clips.wave, { fade: 0.3 });                       // Action: overrides only the arm it keys
renderer.setAnimationLoop(() => { anim.update(clock.getDelta()); renderer.render(scene, camera); });
```

In a `<script>` tag: load `three.min.js` (r128+), then `https://cdn.jsdelivr.net/npm/blockrig/dist/blockrig.umd.min.js`, and use `BlockRig.createRig()`.

### Bodies and avatars

<img src="docs/bodies.png" alt="Six original blocky characters: an R6 rig and R15 rigs in classic, slender, buff, tall and child shapes" width="100%">

```js
createRig({ rigType: "R6" });                                     // Torso, Left Arm, ... with classic pivots
createRig({ shape: "slender" });                                  // classic | slender | buff | tall | child | { top, arm, limbs, ... }
createRig({ scale: { height: 1.2, width: 0.9, depth: 1, head: 1.3 } });
new Animator(createRig({ rigType: "R6" })).play(toR6(clips.run)); // retarget R15 clips (toR6, toR15, retargetAll)
```

<img src="docs/clothing.png" alt="Four original characters: plain BodyColors, a shirt with pants and a T-shirt, an R6 rig in the same clothes, and a body package with longer limbs" width="100%">

```js
const rig = createRig({
  bodyColors: { HeadColor3: "#f5cd30", TorsoColor3: "#0d69ac" },
  clothing: { shirt: shirtImage, pants: pantsImage, tshirt: logoImage },  // 585×559 templates
  bodyParts,                                                               // a body package: describeBodyParts(roots) + meshes
});
rig.setClothing({ tshirt: null }); rig.setBodyColors({ TorsoColor3: "#ffffff" });
```

Clothing is composited per region (colour, Pants, Shirt, T-shirt) and projected onto body-package meshes from their shape. **Roblox's default blocky avatar** is real Roblox data too: its character model (`characterR15.rbxm`), the classic head mesh, the default face and the R15 compositing meshes ship with the Roblox client (`content/avatar`), and its 15 body meshes are Roblox assets. Pass the compositing meshes as `createRig({ composite })` and clothing goes onto any R15 body exactly as Roblox composites it (the mesh's own UVs, the 388x272 torso and 264x284 limb layouts); `strict: true` refuses any part that isn't a Roblox mesh. Any catalog body works: classic (ROBLOX Boy, Woman), Rthro, robots and UGC bodies. A part with its own texture (TextureID, or a UGC body's SurfaceAppearance) shows it on its own UVs over the body colour, and the shirt and pants are laid over it, as Roblox composites them. A body package's joints sit where its `<Joint>RigAttachment`s meet (`BuildRigFromAttachments`). Layered clothing needs R15 and follows every shape. See [`examples/clothing.html`](examples/clothing.html).

### Layered clothing, accessories, heads and tools

```js
const acc = describeAccessory(parseRbxm(hoodieBytes, { zstd }));  // name, meshId, attachment, layered cage ids
rig.addLayeredClothing(parseMesh(hoodieMeshBytes), {
  map: loadRobloxTexture(colorMapUrl),
  wrap: { inner: parseMesh(referenceBytes), innerOrigin: acc.layered.referenceOrigin,
          outer: parseMesh(cageBytes), outerOrigin: acc.layered.cageOrigin, order: acc.layered.order },
});
rig.addAccessory(parseMesh(hairBytes), { attachment: hair.attachment, map });   // rigid: welded by attachment
rig.setHead(parseMesh(headMeshBytes), describeHead(parseRbxm(headModelBytes))); // on NeckRigAttachment
rig.equipTool(handleMesh, { grip: describeTool(parseRbxm(gearBytes)).grip });   // the RightGrip weld
rig.weld(sign, "UpperTorso", { c0: { pos: [0, 0, -0.6] } });                    // Part * C0 * C1⁻¹
```

Cages are matched by template UV, as Roblox does, so the same garments fit different bodies and layer under one another (checked with Roblox's Zip Hoodie, Knit Sweater and Casual Sweats on the ROBLOX Boy and Woman bodies). Body triangles a garment covers aren't drawn (`hideCovered: false` keeps them). Download layered accessories with the `Roblox-AssetFormat: avatar_meshpart_accessory` header to get their `WrapLayer`. Also: `rig.clone()`, `rig.dispose()`, `shadows: true`, and any three.js geometry where a parsed mesh goes.

### HipHeight and IK

<img src="docs/ik.png" alt="Two original characters: one reaching for a glowing orb while looking at it, one with a foot planted on a step" width="100%">

```js
rig.hipHeight += 0.5;                                     // Humanoid.HipHeight, kept through animation
rig.addIKControl({ type: "Position", chainRoot: "RightUpperArm", endEffector: "RightGripAttachment", target: orb, pole: elbowHint });
rig.addIKControl({ type: "LookAt", chainRoot: "UpperTorso", endEffector: "Head", target: orb, weight: 0.8 });
```

IK runs after the Animator, in `priority` order: `Position`, `Rotation`, `Transform` and `LookAt`, with pole and weight. See [`examples/ik.html`](examples/ik.html).

### Faces

```js
rig.faceControls.JawDrop = 0.8; rig.applyFaceControls();        // dynamic head (FACS); the Animator applies them each update
Object.assign(rig.faceControls, facsExpression("sad"));           // presets: happy, sad, shocked, ...
const rig2 = createRig({ face: createFace({ images: { calm, angry }, expression: "calm" }) });
rig2.setExpression("angry");                                      // a face Decal: instant swap (or a "face:angry" marker)
```

Face accessories (anime faces, face shells) go on `FaceCenterAttachment` / `FaceFrontAttachment` with `addAccessory`. BlockRig draws no faces of its own and ships no face images.

### Animations

```js
const clip = keyframeSequenceToClip(parseRbxm(bytes, { zstd }), { name: "wave" }); // or a CurveAnimation; rigType: "R6"
const track = new Animator(rig).loadAnimation(clip);
track.play(0.2, 1, 1);                                     // fadeTime, weight, speed
track.timePosition = 1.25;                                 // seek: animator.update(0) poses an exact time
track.getMarkerReachedSignal("Footstep").connect(playStep);
```

Any Roblox animation, Roblox's own (walk, idle, the /e emotes), a catalog emote, an animation pack item or a Creator Store animation, comes in with one call. `robloxClip` detects the rig it was made for and retargets an R6 animation to your R15 rig. An emote or pack item is a small model that points at its animation, and `animationsIn` reads the AnimationIds to fetch next:

```js
const roots = parseRbxm(bytes);                                  // an Animation asset from asset delivery
const clip = robloxClip(roots, { loop: false, speed: 1 });       // R6 or R15 source, R15 clip (or { rig: "R6" })
animationsIn(parseRbxm(emoteBytes));                             // [{ id, slot, weight, name }]: fetch id, then robloxClip
```

Emotes key the legs too: `maskClip(clip, UPPER_BODY)` keeps only the joints above the hips, so an emote layered on a seated or walking character leaves the legs alone. Roblox's walk is made for a 16 studs/s jog. For a stroll, play it at about half weight, as Roblox's own Animate script does at low speed.

Poses, `Weight`, Roblox easing (legacy Cubic included), `Loop`, `Priority`, named keyframes and markers come across as they are. FaceControls keys drive dynamic heads, and joints your rig lacks are skipped. CurveAnimations decode to within 0.000001 of Roblox Studio's own values (`test/fixtures/studio-curves.json`). BlockRig ships no Roblox animations.

Your own clips are plain JSON shaped like a KeyframeSequence; `ease`/`dir` shape the move from a keyframe to the next:

```js
const salute = { name: "salute", priority: "Action", length: 1.2, markers: [{ t: 0.4, name: "snap" }], keyframes: [
  { t: 0,   poses: { RightUpperArm: { r: [0, 0, 0.1], ease: "Cubic", dir: "Out" } } },
  { t: 0.4, poses: { RightUpperArm: { r: [2.4, 0, 0.6] }, RightLowerArm: { r: [1.9, 0, 0], ease: "Elastic", dir: "Out" } } },
  { t: 1.2, poses: { RightUpperArm: { r: [0, 0, 0.1] }, RightLowerArm: { r: [0, 0, 0] } } },
] };
```

| Joint (character space, faces −Z) | `+X` | `+Y` | `+Z` |
|---|---|---|---|
| arms / legs | swing forward (`π` = straight up) | twist | right arm out |
| `LowerLeg` / `LowerArm` | `−X` bends the knee, `+X` the elbow | | |
| `UpperTorso` / `LowerTorso` | lean back | turn left | tilt |
| `Neck` | look up | look left | tilt |
| `HumanoidRootPart` | `{ p: [x, y, z] }` moves the body (studs) | | |

## API

| | |
|---|---|
| `createRig({ rigType?, shape?, scale?, bodyParts?, bodyColors?, clothing?, face?, outline?, shadows? })` | Builds the rig. `face`: a face Decal from `createFace`. |
| `rig.setBodyPart` · `setHead` · `setBodyColors` · `setClothing` | Swap parts, the head, colours and classic clothing. |
| `rig.addLayeredClothing(mesh, { map?, wrap?, hideCovered? })` · `rig.addAccessory(mesh, { attachment, map? })` | Skinned garments (fitted by cages) and rigid accessories. |
| `rig.weld` · `attachTo` · `equipTool` · `unequipTool` · `partCFrame` | Props: welds, attachments, tools. |
| `rig.setPose` · `setRootOffset` · `rootOffset` · `setJoint` · `setJointQuat` · `nudgeJoint` · `setJointOffset` · `resetPose` | Poses in character axes (radians, studs). |
| `rig.hipHeight` · `addIKControl` · `faceControls` · `applyFaceControls` · `setExpression` · `clone` · `dispose` | Humanoid, IK, faces, lifecycle. |
| `createFace({ images, expression })` · `facsExpression(name)` | Face Decal; FACS presets. |
| `new Animator(rig)` | `.play(clip, { fade, weight, speed })` · `.loadAnimation` · `.stop` · `.update(dt)` · `.onMarker` |
| `AnimationTrack` | `.play` · `.stop` · `.adjustSpeed` · `.adjustWeight` · `.timePosition` · `.looped` · `.priority` · `.getMarkerReachedSignal` · events `stopped` `ended` `didLoop` `keyframeReached` |
| `keyframeSequenceToClip` · `curveAnimationToClip` · `robloxClip` · `animationsIn` · `animationRigType` · `maskClip` · `UPPER_BODY` · `toR6` · `toR15` · `retargetAll` | Import and retarget clips. |
| `parseMesh(bytes, { decodeDraco? })` · `writeMesh` · `parseRbxm` · `parseRbxmx` | Files. |
| `describeAccessory` · `describeHead` · `describeTool` · `describeBodyParts` · `describeBodyColors` · `describeClothing` | Read Roblox instances. |
| `cframeToMatrix` · `matrixToCFrame` · `makeCoat` · `clips` | CFrame maths, a procedural coat, original clips (`idle`, `wave`, `showtime`, `run`, `card`, `victory`). |

Full typings: [`src/index.d.ts`](src/index.d.ts), [`src/video/index.d.ts`](src/video/index.d.ts).

## How it works

- **Joints:** Roblox moves a joint with `Part1 = Part0 · C0 · Transform · C1⁻¹`. Clothing skeletons store each bone's world bind CFrame `W`, so a rotation `R` in character axes becomes the bone-local `W⁻¹ · R · W`.
- **Skinning:** `.mesh` weights index into a subset's bone list. BlockRig resolves them to global bones and uses the garment's own bind CFrames, so a garment made on a slightly different body still sits right.
- **Blending:** tracks at one priority are weight-averaged with slerp; each higher priority is laid over by its total weight, so an `Action` wave overrides only the arm it keys.

## Testing

```bash
npm test             # unit + regression tests (node:test, no browser)
npm run test:update  # refresh golden snapshots after an intentional change
npm run screenshots  # re-render docs/*.png with a local Chrome/Edge
npm run demo         # http://127.0.0.1:8787/examples/ (the live demo; examples/rig.html is the character playground)
```

Tests cover the video toolkit (timeline, automatic shots, framing, walking and spacing, posing, maps and unions, the staging check against real Rapier, boards, layout, story checks), Roblox items and animations, every narration rule, and the characters underneath (file readers and writer, joints and bodies, skinning, accessories, the Animator). Golden snapshots pin the writer's bytes and the posed joints of every clip and body. CI runs on Node 20/22/24 × three.js r128/r184 and builds and smoke-tests the UMD bundle. A `v*` tag publishes to npm.

## Assets and trademarks

BlockRig contains **no Roblox assets**: the example videos are renders of a video's own downloads, and screenshots and tests use `makeCoat()` and original animations. Roblox items belong to their creators and Roblox's Terms of Use apply; keep them, and any real creator images, in a video's git-ignored `assets/`. The `.mesh` reader follows the [community spec](https://devforum.roblox.com/t/roblox-mesh-format/326114), the `.rbxm` reader [Rojo's docs](https://dom.rojo.space/binary.html).

*Roblox is a trademark of Roblox Corporation. This project is not affiliated with, endorsed by or sponsored by Roblox Corporation.*

[MIT](LICENSE) © dimasma0305
