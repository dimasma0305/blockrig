<div align="center">

<img src="docs/hero.png" alt="A blocky character in a crimson coat striking a pose, rendered with BlockRig" width="820">

# BlockRig

**Make Roblox-style story videos fast, and make them good.**

Narrated vertical shorts (YouTube Shorts, TikTok) made in code with three.js and Remotion: R6/R15 characters that wear real Roblox items and play Roblox animations the Roblox way, plus the rest of the video (Roblox maps, a staging check, voice-timed shots and captions, cameras, lighting, drawn screens) and a template that goes from story to MP4.

[![CI](https://github.com/dimasma0305/blockrig/actions/workflows/ci.yml/badge.svg)](https://github.com/dimasma0305/blockrig/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/blockrig?color=e3172f)](https://www.npmjs.com/package/blockrig)
[![three](https://img.shields.io/badge/three.js-r128%20%E2%86%92%20r184-black)](https://threejs.org)
[![license](https://img.shields.io/badge/license-MIT-f4c430)](LICENSE)

[**Live demo**](https://dimasma0305.github.io/blockrig/) · [Make a video](#make-a-video) · [Modules](#modules) · [Examples](#made-with-blockrig) · [Characters](#characters) · [API](#api)

</div>

| <img src="docs/wave.png" width="200" alt="wave clip"> | <img src="docs/run.png" width="200" alt="run clip"> | <img src="docs/card.png" width="200" alt="card throw clip"> | <img src="docs/victory.png" width="200" alt="victory jump clip"> |
|:-:|:-:|:-:|:-:|
| `wave` | `run` | `card` | `victory` |

## Make a video

Every video starts as a copy of [`examples/template`](examples/template/README.md). A coding agent can run the whole pipeline; [`AGENTS.md`](examples/template/AGENTS.md) in the template is its source of truth.

```sh
cd examples/template
npm run new -- ../my-video "My Video" && cd ../my-video && npm install
```

1. **Story:** `docs/story.md` holds the hook, the twist and one line per shot (camera, `speaker:`, `note:`, lighting). `docs/visuals.md` covers the cast and places, `docs/audio.md` the voices and music.
2. **Voice:** `npm run voice` voices every line offline in Node, one voice per character. Speech recognition checks each take, and the word timings set shot lengths and captions. `npm run check` checks words and pace.
3. **Assets:** `npm run assets` (CC0 models, skies, textures), `npm run roblox` (catalog items and Toolbox maps through your signed-in browser), `npm run pack -- bundle:356 rthro` ([whole packs](#roblox-packs-by-id)). All of them stay out of git.
4. **Review:** `npm run stills` gives one frame per shot and a contact sheet. `npm run collide` runs the staging check (cameras in walls, hidden faces, characters inside furniture, floating or sunk).
5. **Render:** `npm run render` writes `out/<slug>.mp4` (1080×1920, voice, music, captions).

`npm run make` runs everything up to collide and writes `out/report.html`; add `-- --render` to render as well. Renders are cached per shot: no change takes 3 s, and one re-voiced or rewritten line takes about 25 s (168 s before). Only lines whose text, voice or mood changed are voiced again.

## Modules

ESM with TypeScript types. `three` is the only required peer dependency; the Remotion parts use the video's own React, Remotion and post-processing.

| Import | For |
|---|---|
| `blockrig` | **Characters:** R15/R6 rigs, Roblox `.mesh` / `.rbxm` / `.rbxmx` readers, layered clothing, accessories, welds and tools, faces (Decals, FACS), the Animator, IK. |
| `blockrig/video` | **The rest of the video**, framework-free and frame-pure (a frame depends only on its time, so frames render in any order). |
| `blockrig/pack` | **Whole Roblox packs by id** (`bundle:356`, `user:Roblox`, `outfit:<id>`, `asset:<id>`), cached once per machine (`blockrig/pack/cache`) and turned into rig parts, accessories, clothing, clips or a map. |
| `blockrig/remotion` | **2D layers:** word-synced captions with speaker tags, soundtrack, vignette, glitch and flash cuts, debug overlay. `blockrig/remotion/post` adds N8AO, bloom, SMAA and ACES. |
| `blockrig/voice` | **Narration decisions:** moods, take judging, pauses, pitch and pace checks. No dependencies; the video runs the models and ffmpeg. |

<details>
<summary><b><code>blockrig/video</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| timeline | `createTimeline`, `speakersOf`, `seedOf`, `shotClock` | Shots (whole frames) and captions from the story and the measured voice. `shotClock` gives a shot its own clock, so a moved shot renders the same. |
| motion | `rng`, `easeInOut`, `easeOut`, `smooth`, `lerp`, `clamp01` | Seeded randomness and easing. |
| pose | `poseAt`, `groundRig`, `FEET`, `KNEEL`, `SEAT`, `ON_SEAT` | Frame-pure posing with the Animator; feet or hips on a surface. |
| camera | `pushIn`, `orbit`, `move`, `follow`, `lowAngle`, `topDown`, `applyCamera` | Camera recipes with seeded shake. |
| frame | `frame`, `screenOf`, `ZONES`, `captionBand` | Places the camera so faces land at a chosen height, inside the app's margins and clear of captions. |
| place, surfaces | `surfaces`, `placeOn`, `surfaceOf`, `restOn` | Characters rest on what is under them (raycast), sinking into beds and sofas. |
| lighting, lights | `createLighting`, `TIMES`, `daylight`, `mixDaylight`, `LOOK`, `applyLook`, `lightsByLocation` | Sky, sun, fill, times of day that blend across a shot; lamps on only where the camera is. |
| robloxMap | `buildRobloxMap`, `partGeometry`, `materialLook`, `trimUnion` | Draws Toolbox maps (parts, wedges, MeshParts, Decals, lights), merged per material, with collider boxes. |
| collide | `createProbe`, `loadRapier` | The staging check (Rapier, which you install): `camera-inside`, `hidden`, `inside`, `floating`, `sunk`, `stiff`, `overlap`, `caption-over-face`. |
| boards, images | `panel`, `text`, `pic`, `videoCard`, `browserWindow`, `banner`, `poster`, `standee`, `loadImages` | Drawn screens, signs and cut-outs with real images. |
| plan, ground | `Plan`, `rect`, `circle`, `polygon`, `layer`, `checkGround` | 2D layout with keep-out zones; flicker-free ground layers. |
| story | `compileStory`, `checkStory` | Compiles `docs/story.md` and `docs/audio.md`, and catches broken shots before any voice or render time. |

</details>

<details>
<summary><b><code>blockrig/voice</code></b> modules</summary>

| Module | Exports | Does |
|---|---|---|
| text | `spellNumbers`, `normalizeWords`, `matchScore` | Did the take say the line ("$5,000" = "five thousand dollars", homophones)? |
| takes | `moodOf`, `emotionSettings`, `voiceOf`, `judgeTake`, `alignWords` | One voice per speaker in every mood (no pitch shifting); takes judged on words, then pitch, then length. |
| audio | `medianPitch`, `trimToSpeech`, `addPauses`, `encodeWav` | YIN pitch, trimmed clips, real silence at commas and stops. |
| checks | `pace`, `pitchReport`, `wordTimeProblems`, `musicSections` | Pace (~160 wpm), pitch outliers, caption times, music sections. |

</details>

React components, post-processing, the template's own look (houses, weather, textures) and running the voice models stay in each video. A fix that would help every video moves into the library with a test ([AGENTS.md](AGENTS.md#the-video-toolkit-blockrigvideo)).

```js
import { createTimeline, poseAt, groundRig, FEET, pushIn, applyCamera, buildRobloxMap, createProbe, loadRapier } from "blockrig/video";

const T = createTimeline(story, timings);                  // story.json + the voice's timings.json
const { shot, local, p } = T.shotAt(frame / T.FPS);
const map = buildRobloxMap(mapJson, { meshes, images });    // a Toolbox map, drawn the Roblox way
poseAt(rig, [{ clip: clips.idle }, { clip: clips.wave, at: 0.4, fade: 0.2 }], local);
groundRig(rig, 0, FEET);
applyCamera(camera, pushIn(heroHead, dir, 9, 4, p), frame);
const probe = createProbe(await loadRapier(() => import("@dimforge/rapier3d-compat")), world.root);
probe.check(camera, [{ name: "me", rig }]);                  // [] when the staging is clean
```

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

## Made with BlockRig

<table><tr>
<td width="300"><a href="docs/ctf.mp4"><img src="docs/ctf-preview.gif" width="300" alt="Everybody Plays CTF: in a neon city where everyone hacks, the last-ranked player finds the flag in the page source"></a></td>
<td>

**"Everybody Plays CTF"** ([`examples/ctf`](examples/ctf/README.md)): a world where everyone plays capture-the-flag. Characters dressed entirely in code (drawn Shirt/Pants, layered hair, welded laptops, IK hands on a keyboard) in a rainy neon city with custom shaders. ▶ [**Watch**](docs/ctf.mp4)

</td>
</tr><tr>
<td width="300"><a href="docs/sawit.mp4"><img src="docs/sawit-preview.gif" width="300" alt="The Sawit Spirit: forests burn and turn into oil palm overnight, and a kid finds out the kind King is behind it"></a></td>
<td>

**"The Sawit Spirit"** ([`examples/sawit`](examples/sawit/README.md)): every forest left unplanted burns and is oil palm by morning. Real Roblox catalog items and Toolbox maps, torches held the Roblox way, frame-pure fire and water, a lighting preset per shot. ▶ [**Watch**](docs/sawit.mp4)

</td>
</tr><tr>
<td width="300"></td>
<td>

**"Hack NASA Before Ten"** ([`examples/nasa`](examples/nasa/README.md)): 70 shots of dialogue with per-character voices, speaker tags, explainer notes, and Toolbox bedrooms staged with the collision check.

</td>
</tr></table>

ctf and sawit predate `blockrig/video` and keep their own copy of the kit in `src/kit`; the template and nasa use the library.

## Characters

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

Clothing is composited per region (colour, Pants, Shirt, T-shirt) and projected onto body-package meshes from their shape. A body package's joints sit where its `<Joint>RigAttachment`s meet (`BuildRigFromAttachments`). Layered clothing needs R15 and follows every shape. See [`examples/clothing.html`](examples/clothing.html).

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
| `rig.setPose` · `setJoint` · `setJointQuat` · `nudgeJoint` · `setJointOffset` · `resetPose` | Poses in character axes (radians, studs). |
| `rig.hipHeight` · `addIKControl` · `faceControls` · `applyFaceControls` · `setExpression` · `clone` · `dispose` | Humanoid, IK, faces, lifecycle. |
| `createFace({ images, expression })` · `facsExpression(name)` | Face Decal; FACS presets. |
| `new Animator(rig)` | `.play(clip, { fade, weight, speed })` · `.loadAnimation` · `.stop` · `.update(dt)` · `.onMarker` |
| `AnimationTrack` | `.play` · `.stop` · `.adjustSpeed` · `.adjustWeight` · `.timePosition` · `.looped` · `.priority` · `.getMarkerReachedSignal` · events `stopped` `ended` `didLoop` `keyframeReached` |
| `keyframeSequenceToClip` · `curveAnimationToClip` · `toR6` · `toR15` · `retargetAll` | Import and retarget clips. |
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
npm run demo         # http://127.0.0.1:8787/examples/
```

Tests cover the file readers and writer, joints and bodies, skinning, accessories, the Animator, the video toolkit (timeline, posing, maps, the staging check against real Rapier, boards, layout, story checks) and every narration rule. Golden snapshots pin the writer's bytes and the posed joints of every clip and body. CI runs on Node 20/22/24 × three.js r128/r184 and builds and smoke-tests the UMD bundle. A `v*` tag publishes to npm.

## Assets and trademarks

BlockRig contains **no Roblox assets**: screenshots and tests use `makeCoat()` and original animations. Roblox items belong to their creators and Roblox's Terms of Use apply; keep them, and any real creator images, in a video's git-ignored `assets/`. The `.mesh` reader follows the [community spec](https://devforum.roblox.com/t/roblox-mesh-format/326114), the `.rbxm` reader [Rojo's docs](https://dom.rojo.space/binary.html).

*Roblox is a trademark of Roblox Corporation. This project is not affiliated with, endorsed by or sponsored by Roblox Corporation.*

[MIT](LICENSE) © dimasma0305
