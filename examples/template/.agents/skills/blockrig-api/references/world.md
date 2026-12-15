# World, lighting, screens and effects

Build sets in `src/world/` and reuse the weather, texture and lighting setup in `src/kit/`. Plan the acting area first. A footprint is an X/Z polygon in studs. A road or acting zone should reject intersecting props.

```js
import { Plan, rect, rng } from "blockrig/video";

const plan = new Plan();
plan.zone("stage", rect(0, 0, 8, 6));
const garden = plan.area("garden", rect(10, 0, 8, 12));
if (plan.place("bench", rect(0, 0, 3, 1))) throw Error("Stage blocked");
const trees = plan.scatter(garden, { count: 2, radius: 1, gap: 3, rng: rng(7) });
console.log(trees, plan.conflicts());
```

## `blockrig/video`

| Names | How to use them |
|---|---|
| `Plan`, `polygon`, `rect`, `circle`, `points`, `inside`, `intersects` | Mark occupied space, draw footprints and test containment or overlap before adding scenery. Inspect PlanLab. |
| `layer`, `groundConflicts`, `checkGround`, `LAYER_STEP` | Separate coplanar markings and pavement by layer index. Inspect conflicts and assert that surfaces are clear. |
| `buildRobloxMap`, `partGeometry`, `facePlane`, `materialLook`, `swallowingUnions`, `trimUnion` | Build a parsed map with meshes and images. Inspect primitive shapes, oriented face decals and material mapping. Supply decoded unions when available. Trim obstructing fallback slabs and check MapLab. |
| `createProbe`, `loadRapier` | Initialize Rapier once with `await loadRapier(() => import("@dimforge/rapier3d-compat"))`. Build `createProbe(R, root)`, inspect `solidAt`, call `check(camera, people, {captionBoxes})` and `free()` on teardown. |
| `guardBodies` | Run after `refineLimbs` with the cast and `{solids:[world.root]}`. Uses R6/R15 part bounds including the head. The default 0.05 stud tolerance ignores shallow contact. The solver limits center movement to 0.35 studs and protects authored grips, gait plants and seated roots. Use `fix:false` to measure, `locked(who,part)` to protect a pose and `allow(hit)` for reviewed pairs only. Inspect `fixed`, `contacts` and remaining `issues`. |
| `humanScale`, `robloxProp`, `decalPoster`, `auditAssets` | Scale people and props consistently and apply artwork. Tag imported models with `userData.asset` before comparing the measured bounding box with the brief. Check units when comparing metres and studs. |
| `streetTrim`, `vehiclePass`, `laneStart` | Detail kerbs, pick a clear lane start and sample passing traffic from absolute time. |
| `beveledBox`, `windowBlinds`, `keyBank` | Add rounded edges, window slats or individual keys to hero props. Save fine geometry for visible close-ups. |
| `LOOK`, `applyLook`, `renderQuality`, `avatarAmbient` | Apply the renderer look, choose a shadow and post quality budget, then tune avatar fill. Compare the same frame at delivery quality. |
| `TIMES`, `daylight`, `mixDaylight`, `createLighting`, `createSkyCache` | Select or blend daylight presets. Prepare the panorama before sampling. Add the lighting root and call `update({time, focus})` with the daylight object and shadow target. |
| `HAZE`, `applyHaze`, `sunbeam`, `lightShaft` | Set atmospheric distance and add visible shafts where the scene provides an opening and light source. |
| `lightsByLocation`, `subjectLights`, `SUBJECT_LIGHT` | Show lamps for the active location and position subject lights to separate faces from the background. |
| `contactShadows`, `localReflection` | Anchor objects and reflect selected roots. Use `localReflection({width,height})` for rectangles or `localReflection({shape,instances:true})` with the floor's XY THREE.Shape to include repeated scenery. Place local +Z toward the viewer. Call `update(gl,camera,roots,{strength,weight})` after posing. The optional `weight(root)` returns 0–1 per root. Check the full edge during a camera turn. |
| `exposureMultiplier`, `tileRelief`, `wetSurface`, `fabricFinish` | Convert exposure stops, add tile relief, wet highlights and cloth detail. Verify under both sun and shade in MaterialBoard. |
| `createCascades`, `treeCanopy` | Supply the cascade implementation for long views and place layered foliage. Check moving shadow edges as the camera follows the actor. |
| `createPrecipitation`, `rainCover`, `wetGlass`, `auditWeather` | Sample world-space rain or snow, query shelter and add window droplets. Audit density and movement from the active camera in WeatherLab. |
| `windMotion`, `treeWind`, `leafSpray`, `grassPatch`, `driftCloud`, `dustMotes` | Use a consistent world wind and deterministic time across trees, leaves, grass, clouds and airborne particles. |
| `setCanvasFactory`, `createCanvas`, `loadImage`, `loadImages` | Inject a canvas factory for headless drawing. Resolve image paths and await loading before creating cached panels. |
| `panel`, `fill`, `text`, `coverFit`, `pic`, `BOARD_FONT` | Build `panel(w, h, px, draw)`. Paint a background, fit images and measure text. Call `set(key, p)` with a key that changes whenever the displayed content changes. |
| `videoCard`, `browserWindow`, `banner`, `poster`, `standee` | Compose a media card, browser frame, readable sign or freestanding cutout using the supplied imagery. |
| `screenSurface`, `fitToScreen` | Locate the display surface on an imported prop and fit content to its orientation and aspect ratio. |
| `drawApp`, `appScreen`, `APPS`, `windowFrame`, `UI_FONTS`, `REPORT_STATUS` | Select supported app and status data. Draw a window into a canvas or use a ready-made screen panel. |
| `appDevice`, `DEVICES`, `holdDevice`, `useDevice`, `appScreenOn` | Build a phone, tablet, laptop or display, attach or align it to the hands, or add a screen to an existing model. Frame with `screenShot`. |
| `strikeTrack`, `lightningAt`, `forkedBolt`, `shockAt` | Share the strike time between the forked bolt, scene flash and projected shockwave. Check the first and last visible frames. |
| `particleBurst`, `shardFall`, `poseEcho` | Time debris and sparks from the impact. For trails, re-sample earlier rigid poses and restore the current pose before drawing. |
| `auraDance`, `eclipseAura`, `heroAura`, `victoryCrown` | Choose a dance clip, backdrop, halo or crown for a musical payoff. Add effect roots once and update them from time and sampled world positions. |

## `Plan`

| Names | How to use them |
|---|---|
| `zone`, `area` | Reserve a keep-out shape or mark a candidate region for placement. |
| `free`, `place`, `conflicts`, `blocked` | Test a footprint, place if accepted and inspect overlaps after any forced placement. Call `blocked(shape)` to identify the first obstacle. |
| `scatter`, `along` | Use seeded spacing in a region or place regular points along a segment while respecting clearances. |

For a victory shot, add `const crown = victoryCrown()` and `scene.add(crown.root)` once. After posing, call `crown.update(local, {head: rig.jointPosition("Head"), pulse})` with a pulse in [0, 1]. Inspect the widest and tightest frames. See [direction](direction.md) for rhythmic accents and [Remotion](remotion.md) for grade and transitions.
