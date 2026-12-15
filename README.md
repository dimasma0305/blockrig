<div align="center">

# BlockRig

**Make narrated Roblox-style shorts with three.js and Remotion.**

[![CI](https://github.com/dimasma0305/blockrig/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasma0305/blockrig/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/blockrig?color=e3172f)](https://www.npmjs.com/package/blockrig)
[![three](https://img.shields.io/badge/three.js-r128%20%E2%86%92%20r184-black)](https://threejs.org)
[![license](https://img.shields.io/badge/license-MIT-f4c430)](LICENSE)

<a href="docs/ctf.mp4"><img src="docs/ctf-crowd.jpg" width="32%" alt="Fans catch the winner under a shower of confetti"></a>
<a href="docs/ctf.mp4"><img src="docs/ctf-preview.gif" width="32%" alt="The crowned winner walks down the street and jumps into the crowd"></a>
<a href="docs/ctf.mp4"><img src="docs/ctf-concert.jpg" width="32%" alt="The winner takes the stage at a neon concert"></a>

[**▶ Watch Everybody Plays CTF**](docs/ctf.mp4) · MP4 with sound · 1:06 · 720p60

[Make a video](#make-a-video) · [Explore the film](#made-with-blockrig) · [Live demo](https://dimasma0305.github.io/blockrig/) · [Modules](#modules) · [Character API](#api)

</div>

Write a scene in Markdown. BlockRig uses the recorded words to time the shots, captions and reactions. The starter adds cameras, lighting, music and sound effects, then checks the cast and set for collisions before export. You can also use the [R6 and R15 characters](#characters) in a three.js scene on their own.

## Make a video

Start in the repository root with Node.js 24, FFmpeg and ffprobe on your path. See the [template package](examples/template/package.json) for other supported Node versions. Create a project from [the template](examples/template/README.md) so you can edit your copy freely.

```sh
npm ci
cd examples/template
npm ci
npm run new -- ../my-video "My Video"
cd ../my-video
npm install
npm run setup-voice
```

Qwen3-TTS CustomVoice 1.7B is the default local engine. Run `npm run setup-voice` with uv, hf and FFmpeg installed. Set `voice: Vivian` or `voice: Ryan` and add a shot `instruct` for specific acting. For optional Fish Speech, see [audio settings](examples/template/docs/audio.md). [Fish Audio’s license](https://huggingface.co/fishaudio/s2-pro/blob/main/LICENSE.md) requires separate commercial permission. For the Node-only engine, set `- engine: chatterbox-js` in [audio.md](examples/template/docs/audio.md) and skip setup.

1. **Write the story.** Edit [`docs/story.md`](examples/template/docs/story.md) in your copy. Set the cast and locations in [`docs/visuals.md`](examples/template/docs/visuals.md) and the voices and music in [`docs/audio.md`](examples/template/docs/audio.md). Remove `staging: directed` when replacing a demo shot so BlockRig can plan the new action.
2. **Prepare the cast.** The starter restores missing models, textures, skies and configured music before rendering (`$autoFetch` in the manifest, a BlockRig extra). Run `npm run assets` to fetch them early. For a Roblox cast, follow [Roblox items](#a-videos-roblox-items) and run `npm run refine` to review clothing, hair and faces.
3. **Compare frames.** Run `npm run cinematic -- --preview`. The starter prepares missing narration, checks the takes and renders two versions of each shot. Open the run listed in `out/cinematic/latest.json` and compare the frames in `index.html`.
4. **Export.** Run `npm run cinematic`. It checks every frame for staging issues, writes an HQ movie ending in `-hq-film.mp4` under `out/` and checks the finished picture and sound.

Use `npm run studio` to explore a shot, `npm run stills -- s01` to inspect a frame, or `npm run render` for a standard export. See the [cinematic guide](examples/template/docs/cinematic.md) and [template instructions](examples/template/AGENTS.md).

The [feature guide](examples/template/.agents/skills/blockrig-api/SKILL.md) (BlockRig extra) finds steps, imports and checks offline. In a video, try `npx blockrig guide --story` then `npx blockrig guide --shot s01 "sliding feet"`. Pass `--json` for tools.

## Made with BlockRig

In **[Everybody Plays CTF](examples/ctf/README.md)**, even the baker hides a flag in his receipts. The player in last place spots something the pros missed.

<p align="center">
<a href="docs/ctf-bakery.jpg"><img src="docs/ctf-bakery.jpg" width="23%" alt="A baker holds up a receipt with a hidden flag"></a>
<a href="docs/ctf-vault.jpg"><img src="docs/ctf-vault.jpg" width="23%" alt="A glowing shield protects the vault in the rain"></a>
<a href="docs/ctf-reaction.jpg"><img src="docs/ctf-reaction.jpg" width="23%" alt="A rival tears up at a laptop under blue rim light"></a>
<a href="docs/ctf-phone.jpg"><img src="docs/ctf-phone.jpg" width="23%" alt="A fan records the winner on a phone"></a>
</p>

| In the film | Where to look |
|---|---|
| The rain stays over the plaza as the camera moves. The shield reflects in wet tiles. | [World and weather](examples/ctf/src/world/World.ts) |
| The winner plants his feet on the beat, then leaps into a crowd of raised phones. | [Walk and camera](examples/ctf/src/direction/Finale.ts) · [Crowd](examples/ctf/src/direction/CrowdSurf.ts) · [Live phone screens](examples/ctf/src/world/Fans.ts) |
| A raised fist connects the street to the concert. The lighting shifts from gold to pink and blue. | [Concert and ending](examples/ctf/src/direction/AfterShow.tsx) · [Shot notes](examples/ctf/docs/cinematic-pass.md) |

The [story](examples/ctf/docs/story.md) and [audio sheet](examples/ctf/docs/audio.md) drive the edit. The README movie uses BlockRig’s original instrumental for the victory sequence.

## Modules

The library ships ES modules and TypeScript declarations. Only `three` is required for the core. The video project supplies React, Remotion and the optional rendering dependencies.

| Import | Use it for |
|---|---|
| `blockrig/video` | Shot direction, walking, staging, posing, lighting, maps and screens. Frames can render in any order. |
| `blockrig/physics` | BlockRig extra. Bake collisions and joints with the project's Rapier, then play back by time. |
| `blockrig/anime` | BlockRig extra. Animate a rigged VRM in metres. See [Rain Check](examples/raincheck/README.md) for the loader, props, speech and spring playback. |
| `blockrig/render` | BlockRig extra for Node. Run `npm run render -- --stream` to send frames directly to FFmpeg and reuse browser tabs across missing shots. |
| `blockrig/voice` | Speaker choices, take checks, timing, pitch, pauses, music cues and ducking. The video project runs the speech models. |
| `blockrig/remotion` | Word-timed captions, sound, overlays and cuts. The BlockRig extra `<ShotTransition timeline={T} cues={[{to:"s04",kind:"blink"}]} />` spans both sides of a cut. |
| `blockrig/remotion/post` | Ambient occlusion, bloom, depth of field and color. Try the BlockRig extra `post.film({look:"storm", pulse})` and reset with `post.film()`. |
| `blockrig/roblox` | Load a cast with `loadRobloxCast`, build avatars with `avatarRig` and map clips with `robloxLayer`. The Node entry point is `blockrig/roblox/fetch`. |
| `blockrig/pack` | Turn cached [Roblox packs](#roblox-packs-by-id) into characters, clothing, animations or maps. |
| `blockrig` | [Characters](#characters), accessories, faces, animation, IK and Roblox file readers. |
| `blockrig` CLI | Run `npx blockrig help` for commands, `npx blockrig music` for themes or `npx blockrig sfx key` to audition a recorded effect. |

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
| first-person POV | `eyePosition`, `povCamera`, `hideForPOV` | BlockRig extras. Use `- camera: POV hero -> sister` in the template or `povCamera(viewer, {target: listener, faceY: .4})` after posing. Scope viewer visibility to the pass with the [POV example](examples/template/.agents/skills/blockrig-api/references/direction.md#first-person-pov). |
| camera | `pushIn`, `orbit`, `orbitPath`, `move`, `follow`, `overShoulder`, `tracking`, `drift`, `dutch`, `lowAngle`, `topDown`, `V`, `applyCamera`, `subjectFocus`, `rackFocus` | Camera recipes and seeded shake. For a continuous turn use the BlockRig extra `orbitPath(subject, keys, time)` with timed angle and radius keys. BlockRig extras `post.focus(target, camera, heads)` and `rackFocus(camera, a, b, p)` keep a group sharp or shift focus between subjects. |
| motion | `rng`, `easeInOut`, `easeOut`, `smooth`, `lerp`, `clamp01`, `travelProgress` | Seeded randomness, easing and the BlockRig extra `travelProgress(p)` for smooth starts and stops. |
| hands | `reachHand`, `createKeyTrack` | BlockRig extras for reaching and typing. Use `reachHand(rig, "Left", target, {followForearm: true})` for a wave or `{orientation}` for a fixed grip. |
| acting | `lookAt`, `talkBeats`, `actingBeat`, `followThrough`, `shotAccent` | BlockRig extras for breathing, attention and delayed movement. Use `shotAccent(shot, T.CAPTIONS, t).frame(cam)` before guarding the lens and `actingBeat(rig, t, {stance: .6, arms: true})` for free hands. |
| pose | `poseAt`, `groundRig`, `FEET`, `KNEEL`, `SEAT`, `ON_SEAT` | Frame-pure posing with the Animator; feet or hips on a surface. |
| place, surfaces | `surfaces`, `placeOn`, `surfaceOf`, `restOn`, `fitSeat` | Settle characters on furniture. After grounding, `fitSeat(rig, {edge, normal})` clears R15 shins and boots past a straight seat edge (BlockRig extra). Check with `probe.check(camera, people, {seatLegs:true})`. |
| face, mouth | `liveFace`, `mouthSet`, `gazeToward`, `MOUTH_FALLBACK`, `paintedMouth`, `paintedFace`, `fitEyewear`, `faceState`, `MOUTH_SIZE` | Talking, blinking faces. The BlockRig extra `fitEyewear(rig, layer, eyes)` aligns glasses with painted eyes. |
| ui | `drawApp`, `appScreen`, `appDevice`, `holdDevice`, `appScreenOn`, `DEVICES`, `APPS`, `windowFrame`, `UI_FONTS`, `REPORT_STATUS` | Screens that look like the real thing (desktops, terminals, browsers, phones, chats, social media, bug bounty), and the devices that show them in the scene ([Screens](#screens)). |
| props, screens | `humanScale`, `robloxProp`, `decalPoster`, `screenSurface`, `fitToScreen` | Size props with the BlockRig extra `humanScale(adultRig)(0.95)` for a 95 cm counter. Roblox props, decals as posters, and content drawn on a device's own screen. |
| quality | `renderQuality` | BlockRig extra. Pass `renderQuality("cinematic").shadows` to `createCascades` and its `post` options to `usePost`. Template exports take `npm run render -- --quality cinematic --hq`. Choose draft, high (default), cinematic or ultra. |
| contact and reflections | `contactShadows`, `localReflection`, `lightShaft` | BlockRig extras. Add `contactShadows(rigs).root` to the scene and call the returned helper's `update()` after posing. Place `localReflection({width, height}).mesh` on a surface facing local +Z and call its `update(gl, camera, actors, { puddles: .8 })` on wet pavement. For a curved rink, reuse its outline with `localReflection({shape, instances: true})`. Aim a `lightShaft()` with `update(from, toward, seconds)`. |
| lighting, lights | `createSkyCache`, `createLighting`, `TIMES`, `daylight`, `mixDaylight`, `LOOK`, `applyLook`, `avatarAmbient`, `HAZE`, `applyHaze`, `sunbeam`, `lightsByLocation` | BlockRig extra. Use `const skies = createSkyCache(gl)` and `scene.background = skies.get(panorama)` before rendering. Call `skies.dispose()` on teardown. Add the BlockRig extra `bounce: {color: "#dfc9aa"}` to the lighting update for diffuse ground light. |
| precipitation | `createPrecipitation`, `rainCover`, `wetGlass` | BlockRig extras. Pass `const cover = rainCover()` to `createPrecipitation({ cover })`. Each frame call `cover.clear()`, `cover.actor(rig)` and `cover.object(roof)` before `fx.update({ rain: 1 }, seconds, camera)`. Add `fx.root` to the scene. Attach `wetGlass({width, height}).mesh` to a pane and update the layer with seconds and wetness. |
| motion checks | `guardBodies`, `refineLimbs`, `motionSample`, `reviewMotion`, `auditWeather` | BlockRig extras. After posing and IK, `const limbs = refineLimbs(people)` corrects excessive R15 wrist and ankle bends. Run `guardBodies(people,{solids:[world.root]})` next for bounded part corrections against objects and other actors. Review remaining box overlaps in `.issues`. Pass `{limbs,hands,angle}` to `motionSample` and run `reviewMotion(rows)`. Replay rain with `auditWeather(field.root,camera,draw,{area})`. |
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
<summary><b><code>blockrig/render</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| encoder | `streamEncoder` | Probe the output size with `streamEncoder(width, height)` for NVIDIA H.264 or software fallback. |
| capture | `streamShots` | Use `await streamShots({ shots, fps, encoder, capture: request => renderFrames({...options, ...request}) })` with sorted shots containing `start`, exclusive `end` and MP4 `file`. |

</details>

<details>
<summary><b><code>blockrig/anime</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| load | `loadAnimeAvatar`, `animeMorphPlugin` | With a GLTFLoader configured for three-vrm, use `const actor = await loadAnimeAvatar(loader, url)`. For older VRoid files first call `loader.register(animeMorphPlugin)` to recover primitive-level face names. |
| facial acting | Actor methods | Choose a brow or eye target from `actor.morphNames` and pass `actor.pose({morphs:{[name]:0.8},expressions:{aa:0.5}})`. Exact names override presets for this frame. |
| wrap | `createAnimeActor` | Wrap a fresh three-vrm instance with `const actor = createAnimeActor(vrm)`. Add `actor.root` to the scene. |
| animate | Actor methods | Call `actor.pose({grips:{right:1},expressions:{happy:0.6}})` each frame. For hair call `const replay = actor.bakeSprings(frames, fps, direct)` once, then `direct(t)` and `replay(t)` each frame. |

</details>

<details>
<summary><b><code>blockrig/physics</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| rigid bodies | `bakePhysics` | With initialized Rapier, `const clip = bakePhysics(R, { duration: 1, bodies: [{ id: "ball", radius: .5 }] })` records a fall. |
| playback | `samplePhysics`, `applyPhysics` | Read one track or set Three.js props with `applyPhysics(clip, seconds, { ball })`. |
| deformation | `applySurface` | Use `applySurface(clip, "cushion", seconds, geometry)` for a simulated cushion or cloth mesh. Set weld area and break stress for fracture along seams. |
| water and wind | `bakeWater`, `sampleWater`, `fluidLoads`, `windAt` | Bake shallow water, read flow and pressure, and drive props with buoyancy, drag, lift and gusts. Compare [solvers and runtimes](docs/physics-benchmarks.md) with `npm run benchmark:physics` and `npm run benchmark:runtimes`. |
| characters | `captureBody`, `physicsActor`, `applyRagdoll` | Capture posed part boxes, make kinematic or ragdoll bodies and replay the ragdoll. See the [physics guide](examples/template/.agents/skills/blockrig-api/references/physics.md). |

</details>

<details>
<summary><b><code>blockrig/voice</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| text | `spellNumbers`, `normalizeWords`, `matchScore` | Did the take say the line ("$5,000" = "five thousand dollars", homophones)? |
| acting | `planVoiceTake` | BlockRig extra. `planVoiceTake({text:"Wait, what?!",tones:"shocked"})` returns Qwen directions in `options.instruct` and clean speech in `script`. In expressive shots set `- inflection: rise` to prefer a rising final word. [Voice guide](examples/template/.agents/skills/blockrig-api/references/voice.md) |
| takes | `moodOf`, `emotionSettings`, `voiceOf`, `judgeTake`, `alignWords` | One voice per speaker in every mood (no pitch shifting); takes judged on words, then pitch, then length. |
| shift | `planVoiceShift`, `reviewVoiceShift` | BlockRig extra. Raise a low narrator take toward a target in one playback-rate change. Run `npx blockrig pitch take.wav --target 180 --limit 1.22` to hear both versions and inspect warnings. |
| performance | `DEFAULT_VOICE_ENGINE`, `fishPrompt`, `planPerformance`, `scorePerformance`, `dialogueGroups`, `splitDialogue`, `cueBreath` | BlockRig extras. Set `- expressive: 3` under Voice in [audio.md](examples/template/docs/audio.md) to audition three takes, time a gesture to a word and duck music by mood. Try `npm run audition -- --shots s03,s06` in the starter. |
| delivery | `directSpeech`, `whisperWords` | BlockRig extra. `directSpeech(pcm, 48000, words, {emphasis: {last: -2}})` adjusts word levels and can move a pause without changing clip length. The JS voice pipeline uses the timestamped Whisper model. In the template, edit `docs/delivery.json` and run `npm run direct` on existing takes. |
| beats | `detectBeats`, `musicStructure` | `musicStructure(pcm, rate, grid)` marks energy changes in seconds. BlockRig extra. `detectBeats(monoPCM, 24000)` estimates constant tempo, grid and attacks in seconds or returns null. In a video run `npm run beats -- s01` to analyse the music under one shot, or omit the shot for whole cues. |
| audio, mix | `medianPitch`, `trimToSpeech`, `addPauses`, `encodeWav`, `speechGain`, `backgroundGain`, `spatialGain` | Pitch, trimming, pauses and background ducking. Set `- duckDb: 4` under Voice in `docs/audio.md` to lower music, effects and ambience by 4 dB during narration (BlockRig extra). |
| checks | `pace`, `pitchReport`, `wordTimeProblems`, `musicSections` | Pace (~160 wpm), pitch outliers, caption times, music sections. |

</details>

## Shots and staging

Give each shot an action, a camera note and a place. This example uses the starter’s street and hero. The `aura-farming` style adds a low camera and a beat accent. The film pass adds the floating crown.

```md
### entrance · street
> Then they started cheering.
- captions: THEN THEY | STARTED *CHEERING*
- action: hero walks past the cheering crowd
- camera: low tracking shot
- style: aura-farming
- faces: hero=smug
- weather: clear
- time: golden
```

The starter handles familiar locations. For a custom set, supply the marks, props and performance in your project. Use `staging: directed` for a shot with its own choreography or `locked: true` to protect an insert from automatic adjustments.

For a custom renderer, build the timeline once and sample it at the current frame. The BlockRig extra `directStory` chooses a lighting palette and accent timing. Use the `sections` array from `out/beats.json` for beat detection.

```js
import { createTimeline, directStory, editAt } from "blockrig/video";

const timeline = createTimeline(story, timings, { captionWords: true });
const { shots } = directStory(timeline, { film: true, sections });

function lightFrame(post, frame) {
  const { shot, local } = timeline.shotAt(frame / timeline.FPS);
  const plan = shots[shot.id];
  const { pulse } = editAt(plan, local, shot.dur);
  post.film(plan.film ? { look: plan.film.look, pulse } : undefined);
}
```

- **Cameras.** Use `cameraIntent` and `planShots` to turn camera notes into views. Pass the sampled view to `applyCamera` and check faces with `checkFraming`.
- **Movement.** Sample `walkPath` with `walkAlong` and drive `walkCycle` by distance. After posing, `cycle.plant(rig, distance, {ankleRoll: true, shinClearance: true})` rolls the foot in swing and lifts the heel when a thick shin would cross level ground (BlockRig extra). For musical steps, `footfallTrack([0, .6, 1.3])` maps seconds to gait cycles.
- **Sound.** Time steps and cloth in [`scripts/foley.mjs`](examples/template/scripts/foley.mjs). This BlockRig extra restores [recorded effects](examples/template/.agents/skills/assets/SKILL.md#recorded-sound-effects) on demand with `npm run foley`. Use `npx blockrig sfx --all` before going offline and `npm run render -- --audio-only --wav` for a mix you can edit.
- **Staging.** Run `npm run collide -- --every 1` to check every frame. Review hidden faces, cameras in walls, floating feet and intersections with furniture. Use `out/qa.json` to review the final render.

## Screens

Use `drawApp` for a canvas, `appDevice` for a phone or laptop, or `appScreenOn` for an existing 3D model. The [screen gallery](examples/screens.html) shows desktop, browser, chat, terminal and phone layouts.

```js
import { appDevice, holdDevice } from "blockrig/video";

const chat = { app: "whatsapp", title: "Mom", reveal: true, messages: [
  { from: "them", text: "Did you win?" }, { from: "me", text: "Check the scoreboard." }
] };
const phone = appDevice("iphone", chat);
scene.add(phone);
phone.show(chat, p);
holdDevice(phone, rig);
```

## A video's Roblox items

List the cast, clothing, animations and maps in [`assets/manifest.json`](examples/template/assets/manifest.json). Run `npm run roblox` in the video folder and follow the browser prompts. Sign in yourself. Keep downloaded files under the project’s ignored `assets/roblox/` folder.

The starter uses classic R15 bodies. For optional body bundles or face collections, follow the [Open Cloud setup](examples/template/docs/visuals.md#cast), then run `npm run bodies` or `npm run faces`. Preview the chosen reactions with `npm run stills -- --comp FaceBoard 6 7 8`.

```js
import { loadRobloxCast, avatarRig, defaultAvatar } from "blockrig/roblox";

const rb = await loadRobloxCast({ bytes, image });
const rig = avatarRig({ avatar: defaultAvatar(rb), skin, clothing: { shirt: rb.clothing.heroShirt } });
```

## Roblox packs by id

```sh
npm run pack -- bundle:356 rthro      # an animation package, named "rthro" in assets/manifest.json
npm run pack -- bundle:192 korblox    # a body package (parts, hood, outfit colours)
npm run pack -- user:Roblox player    # a player's whole avatar
npm run pack -- asset:376548738 hair  # one catalog item or Toolbox model
```

Run the pack command inside the video project and follow its browser prompts. Packs are cached in `~/.cache/blockrig/roblox` or `BLOCKRIG_CACHE` and copied to `assets/roblox/packs/`.

```ts
const rig = rigFromPack(packs.korblox, { outline: 0.035 });   // body parts, head, accessories, clothing
poseAt(rig, [{ clip: packs.rthro.clip("run") }], t);      // by Roblox slot: idle, walk, run, jump, emote...
```

## Characters

Run `npm install blockrig three` to use the rigs without the video project. In a three.js scene, add a character and play a wave over a looping idle.

```js
import { Animator, clips, createRig, makeCoat } from "blockrig";

const rig = createRig({ outline: 0.025 });
scene.add(rig.object);
rig.addLayeredClothing(makeCoat());
const animator = new Animator(rig);
animator.play(clips.idle);
animator.play(clips.wave, { fade: 0.3 });
let last;
renderer.setAnimationLoop((ms) => {
  animator.update((ms - (last ?? ms)) / 1000);
  last = ms;
  renderer.render(scene, camera);
});
```

### Bodies and avatars

Try the [body gallery](examples/bodies.html) and [clothing demo](examples/clothing.html). Classic shirts and pants use template images. A downloaded body package can supply meshes and joint attachments through `bodyParts`.

```js
const avatar = createRig({
  shape: "classic",
  bodyColors: { HeadColor3: "#f5cd30", TorsoColor3: "#0d69ac" },
  clothing: { shirt: shirtImage, pants: pantsImage }
});
const r6 = createRig({ rigType: "R6" });
new Animator(r6).play(toR6(clips.run));
```

### Layered clothing, accessories, heads and tools

An R15 garment follows the bones of a `SkinnedMesh`. Pass the reference and outer cages to fit a WrapLayer, or weld a rigid item to a named attachment.

```js
const acc = describeAccessory(parseRbxm(hoodieBytes, { zstd }));
rig.addLayeredClothing(parseMesh(hoodieMeshBytes), {
  map: loadRobloxTexture(colorMapUrl),
  wrap: { inner: parseMesh(referenceBytes), innerOrigin: acc.layered.referenceOrigin,
          outer: parseMesh(cageBytes), outerOrigin: acc.layered.cageOrigin, order: acc.layered.order },
});
rig.addAccessory(parseMesh(hairBytes), { attachment: hair.attachment, map });
rig.equipTool(handleMesh, { grip: describeTool(parseRbxm(gearBytes)).grip });
```

### HipHeight and IK

The Animator applies IK after the clip pose. Use a pole to guide the elbow or knee. See the [interactive IK demo](examples/ik.html).

```js
rig.hipHeight += 0.5;
rig.addIKControl({ type: "Position", chainRoot: "RightUpperArm", endEffector: "RightHand", target: orb, pole: elbow });
rig.addIKControl({ type: "LookAt", chainRoot: "UpperTorso", endEffector: "Head", target: orb, weight: 0.8 });
```

### Faces

Classic heads swap a face decal instantly. Dynamic heads use `FaceControls` to move facial bones. Supply your own images or a compatible head.

```js
const actor = createRig({ face: createFace({ images: { calm, angry }, expression: "calm" }) });
actor.setExpression("angry");
```

### Animations

Use `robloxClip` for automatic rig detection and retargeting, or read a KeyframeSequence or CurveAnimation directly. Use `maskClip(clip, UPPER_BODY)` to layer an emote over a walk.

```js
const clip = keyframeSequenceToClip(parseRbxm(bytes, { zstd }), { name: "wave" });
const track = animator.loadAnimation(clip);
track.play(0.2, 1, 1);
track.getMarkerReachedSignal("Footstep").connect(playStep);
track.timePosition = 1.25;
animator.update(0);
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
| `occluder` · `mergeOccluders` · `triangleCoverage` · `coveredTriangles` | Find body triangles hidden under clothing with `coveredTriangles(bodyXYZ, indices, occluder(coatXYZ, coatIndices))` in bind-pose space. |

See the [character](src/index.d.ts), [video](src/video/index.d.ts), [voice](src/voice/index.d.ts) and [post effects](src/remotion/post.d.ts) types.

## How it works

- **Joints:** Roblox moves a joint with `Part1 = Part0 · C0 · Transform · C1⁻¹`. Clothing skeletons store each bone's world bind CFrame `W`, so a rotation `R` in character axes becomes the bone-local `W⁻¹ · R · W`.
- **Skinning:** `.mesh` weights index into a subset's bone list. BlockRig resolves them to global bones and uses the garment's own bind CFrames, so a garment made on a slightly different body still sits right.
- **Blending:** tracks at one priority are weight-averaged with slerp; each higher priority is laid over by its total weight, so an `Action` wave overrides only the arm it keys.

## Testing

```bash
npm test             # unit + regression tests (node:test, no browser)
npm run test:update  # refresh golden snapshots after an intentional change
npm run screenshots  # regenerate the rig demo PNGs with Chrome or Edge
npm run demo         # http://127.0.0.1:8787/examples/
```

## Assets and trademarks

The example movie and stills show rendered scenes. Downloaded Roblox models, textures, animations and face decals stay in the project’s ignored `assets/` directory. See the [film credits](examples/ctf/README.md#credits-and-licences) for the cast, scenery, voice and music. Roblox items belong to their creators and Roblox’s Terms of Use apply.

The `.mesh` reader follows the [community spec](https://devforum.roblox.com/t/roblox-mesh-format/326114), the `.rbxm` reader [Rojo's docs](https://dom.rojo.space/binary.html).

*Roblox is a trademark of Roblox Corporation. This project is not affiliated with, endorsed by or sponsored by Roblox Corporation.*

[MIT](LICENSE) © dimasma0305
