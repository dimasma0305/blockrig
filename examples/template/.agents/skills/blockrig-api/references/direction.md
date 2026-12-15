# Story, acting and camera

Start in `docs/story.md`, `docs/visuals.md` and `docs/audio.md`. Run `npm run docs`. Keep the generated JSON disposable. Use `src/direction/performance.ts` for actors and `src/direction/camera.ts` for shots. Import every name below from `blockrig/video`.

```js
import { createTimeline, directStory, editAt } from "blockrig/video";

const T = createTimeline({ fps: 30, width: 1080, height: 1920,
  shots: [{ id: "arrival", minSeconds: 2, narration: "" }] });
const plan = directStory(T, { film: true });
const { shot, local } = T.shotAt(15 / T.FPS);
const edit = editAt(plan.shots[shot.id], local, shot.dur);
console.log(shot.id, edit.push);
```

For production, pass the measured timings as the second argument to `createTimeline`. Sample `T.shotAt(frame / T.FPS)` for the current shot, local seconds and progress `p`. Use `T.byId(id)` for a specific shot and `T.captionAt(seconds)` for text. Recompute the plan when timing changes. Leave custom staging intact.

## `blockrig/video`

| Names | How to use them |
|---|---|
| `parseStory`, `parseAudio`, `checkStory`, `compileStory`, `WEATHER_NAMES`, `LIGHT_PRESET_NAMES` | Inspect Markdown inputs, validate supported cues and compile. Resolve errors before rendering. Use the preset lists to check weather and lighting names. |
| `CHARACTER_PRESETS`, `presetGroups`, `castPreset`, `parseCast`, `checkCast` | Browse grouped cast choices, resolve a preset and validate the cast sheet before building rigs. |
| `createTimeline`, `speakersOf`, `seedOf`, `shotClock` | Build frame-aligned timings, resolve speaker tags and derive repeatable per-shot seeds and secondary motion clocks. |
| `directStory`, `editAt`, `chooseDressing` | Generate shot direction, transitions and sound events once. Sample local emphasis each frame. Select measured props that fit a slot. |
| `captionLayout`, `ZONES`, `captionBand` | Measure the actual font and wrap highlighted words clear of interface regions. Share the rectangles with staging and [Remotion](remotion.md). |
| `transitionAt`, `shotAccent` | Sample transitions with a global frame. Sample the lens push with the shot, timed captions and local seconds. |
| `rng`, `clamp01`, `smooth`, `easeInOut`, `easeOut`, `lerp`, `travelProgress` | Use a stable seed and shape progress for starts, stops and interpolation. |
| `poseAt`, `groundRig`, `FEET`, `KNEEL`, `SEAT`, `ON_SEAT` | Seek clip layers each frame, then ground the relevant contacts. Preserve lift for jumps. See the [pose example](characters.md). |
| `surfaces`, `placeOn`, `surfaceOf`, `restOn`, `fitSeat` | Query support and surface softness. For hanging legs in `src/direction/performance.ts`, call `fitSeat(rig, {edge, normal})` after grounding. Verify the returned gap and check for `seat-clip`. |
| `stepTimes`, `footfallTrack`, `accentTrack`, `walkCycle` | Derive footsteps from a gait clock or lock half cycles to measured contact times. Use `plant` with `ankleRoll: true` for heel lift. Match Foley to contacts. |
| `walkPath`, `walkAlong`, `keepApart`, `bodyRadius`, `solidBoxes`, `segmentHits` | Compute obstacles and clearance, route a path, sample position and heading, then separate nearby actors. For static collision sets use `solidBoxes(roots,{minSize:0,instances:true})` once. Refresh moving props after posing. |
| `createKeyTrack`, `reachHand` | Convert key presses to fingertip targets. Aim fixed contacts with `orientation` or wave with `followForearm: true`. Check the elbow pole and residual in studs immediately after posing. Grip and contact offsets use the current wrist transform before rendering. |
| `lookAt`, `talkBeats`, `actingBeat`, `followThrough` | Add gaze, word-driven gestures, expression and accessory lag after the base pose. Sample talkBeats throughout the shot, including the smooth nod and sway release after the final word. Keep all sample times in the same clock. |
| `liveFace`, `mouthSet`, `gazeToward`, `MOUTH_FALLBACK` | Drive eyes and speech with gaze targets and mouth images, using a fallback for missing shapes. |
| `paintedMouth`, `paintedFace`, `fitEyewear`, `faceState`, `MOUTH_SIZE` | Draw facial layers, map expression state and fit glasses to the head. Check close-ups from the side. |
| `createVisualRefiner`, `faceDecalFit` | Inspect face clearance after welding accessories. The pose pass distributes small cheek corrections between the shoulder and elbow before searching wider for an obscured face. Check adjacent poses near contact and protect held grips with lockedArms. |
| `V`, `move`, `pushIn`, `orbit`, `orbitPath`, `cameraPath` | Build vectors, sample a camera move or key a path. Specify vertical FOV in degrees or a subject span at each key. |
| `follow`, `lowAngle`, `topDown`, `overShoulder`, `tracking`, `drift`, `dutch` | Follow action, establish geography, compose dialogue or add restrained drift and roll. |
| `matchCut`, `cameraKick`, `whipPan`, `shakeOffset`, `applyCamera` | Match a subject across a cut or add timed camera motion. Apply the final recipe to the perspective camera with the frame number. |
| `pendulum`, `releaseArc`, `hangFrom`, `chaseCam`, `ropeCam`, `speedRamp`, `fovPunch`, `impactShake` | Sample a swing and release, attach the actor, then follow the trajectory and time lens or shake accents to impact. |
| `cameraIntent`, `SHOT_TYPES`, `planShot`, `planShots`, `shoot`, `scoreShot`, `shotIssues` | Parse a camera note, sample the posed scene at several progress values and score candidate views. Inspect issues before locking the angle. |
| `eyePosition`, `povCamera`, `hideForPOV` | Sample the posed eyes in world space. Track a rig or world point. Hide the viewer for this pass and restore the previous layers at the cut. |
| `guardCamera`, `guardShot` | Protect third-person sight lines and lens clearance. Use one stable shot key and a deterministic sampling function to keep the same solution across frames. Keep these positional corrections off POV shots. |
| `shotChoice`, `withChoices`, `resolveChoices` | For a custom multi-angle helper, collect per-sample votes and replay the resolved option across the shot. Handle a return of −1 when none fit. |
| `screenRect`, `screenShot` | Inspect a device screen in world space and frame a readable insert after placing the device. |
| `nameTag`, `placeTag`, `tagPop` | Make a label, place it above the subject and animate its entrance relative to the cue. |
| `subjectFocus`, `rackFocus` | Measure subject depth or interpolate a focus pull. Apply through the existing post pass. |
| `frame`, `screenOf`, `rigSubject`, `reviewFaces`, `checkFraming` | Fit faces, project points, turn rigs into named subjects and check size, visibility and caption overlap at both ends and the midpoint. |
| `refineLimbs`, `motionSample`, `reviewMotion` | In `src/Video.tsx` run `const limbs = refineLimbs(cast.all)` after IK and visual fitting, including POV. Pass `{limbs}` to `motionSample` and inspect `reviewMotion(rows).limbs` and warnings. Use `fix:false` for diagnostics or `locked(who,joint)` for authored contacts. |

For failures, inspect `npm run stills -- s01 s01@0.2` and run `npm run collide`. Check [world geometry and the collision probe](world.md) when changing the angle alone cannot clear a sight line.

### First-person POV

Use `- camera: POV hero -> sister` in the template. The lead becomes the viewer. For an authored shot place both actors before sampling. For other casts use the public helpers directly.

```js
import { createRig } from "blockrig";
import { applyCamera, hideForPOV, povCamera } from "blockrig/video";
import { PerspectiveCamera } from "three";

const viewer = createRig(), listener = createRig();
listener.object.position.z = 5;
listener.object.rotation.y = Math.PI;
const camera = new PerspectiveCamera(70, 9 / 16);
const view = povCamera(viewer, { target: listener, faceY: 0.4 });
applyCamera(camera, view, 0);
const restore = hideForPOV(viewer);
try {
  // Draw the scene here. In React see the layout effect in src/Video.tsx.
  console.log(camera.position.toArray(), camera.fov);
} finally {
  restore();
  viewer.dispose();
  listener.dispose();
}
```

Omit `target` to follow the posed head. Set `horizon: false` for head roll. `offset` is a Three.js vector in head-local studs relative to FaceCenterAttachment. Use `eyePosition(rig, offset)` to calibrate a custom target too. Defaults are 70° vertical FOV, 0.05 studs near clipping and 8 studs of forward focus. `faceY` defaults to the centre. The template uses 0.4 for dialogue. Use `showBody: true` on `hideForPOV` to retain arms and clothing. Pass `viewer: viewerRig` to `probe.check` to exclude only the viewer’s face.
