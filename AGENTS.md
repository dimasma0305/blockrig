# AGENTS.md: how to work on BlockRig

BlockRig exists to make **Roblox-style story videos** (narrated vertical shorts) **fast to make and good to watch**. It has two parts:

- **`blockrig`, the characters.** R15/R6 rigs that build, dress, pose, animate and express a character the way **Roblox** does.
- **`blockrig/video`, the rest of the video** (`src/video/`). Roblox maps, the staging check, the layout plan, ground layers, story-doc checks, voice-timed shots and captions, frame-pure posing, camera recipes, lighting looks and drawn boards: the parts every video needs, tested once here instead of copied into each video.
- **`blockrig/voice`, the narration decisions** (`src/voice/`). Number-aware take matching, moods, per-speaker voices, take judging, pitch, pauses at punctuation, trimming, pace and music sections. The speech models stay in the video's scripts.

The rule for every change that touches something Roblox has is:

> **Do it the way Roblox does it.** Find the Roblox mechanism first (engine class, property, formula, file format) and implement *that*, with Roblox's names, units, axes and defaults. Only invent something when Roblox has no equivalent. Then make it opt-in and label it as a BlockRig extra.

A change that "looks right" but works differently from Roblox is a bug, even if it renders fine. That covers maps too: `Part.Shape`, `WedgePart`, `NormalId` faces, `Material` enum values and `MeshPart.Size` follow Roblox.

## Required video workflow

Use [examples/template](examples/template/) as the **single source of truth** for video templates, shared starter assets and production skills. These rules apply to new videos, revisions to existing videos and work on the template itself, from any working directory in this repo.

1. Before starting, read and follow [the template instructions](examples/template/AGENTS.md) and the [viral-short skill](examples/template/.agents/skills/viral-short/SKILL.md), even when the user doesn't name a skill.
2. Before each stage, including revisions, review and rendering, **read and apply every relevant skill** from [the template's skills directory](examples/template/.agents/skills/). Open each skill's `SKILL.md` there so older project copies can't override the shared workflow.
3. Create every new video from `examples/template` by running `npm run new -- ../my-video "My Video"` there, substituting the project's folder and title. Never use another example video as the starter.
4. For existing videos, also read the project's own `AGENTS.md` and `docs/feedback.md` when present. Keep story, cast, assets and output in the target project. Put reusable starter improvements and skill updates in `examples/template` so future videos inherit them.

## Keep the template skills current

Use the project npm scripts for the pinned Bun runtime on guide lookups, story compilation and physics baking. Keep the production render and tests on Node. Compare elapsed time and output hashes with `npm run benchmark:runtimes` before changing these defaults.

The optional Node-only `blockrig/render` entry is a BlockRig extra for offline frame delivery. Keep it out of the browser modules. For `--stream` changes, follow the [render skill](examples/template/.agents/skills/render/SKILL.md), test non-contiguous ranges, compare decoded frames and verify the final soundtrack.

Start with the intended result. From the root, use `npm run guide -- "sliding feet"`. In a video, use `npx blockrig guide --story` to locate a shot, then `npx blockrig guide --shot ID "goal"`. Inspect existing integrations before following the suggested steps. Preserve authored staging, shot locks and working audio unless the revision requires a change. Judge improvements by matching frames and the shot's checks. Import counts measure neither quality nor completeness.

Maintain [the ordered workflows](examples/template/.agents/skills/blockrig-api/workflows.md) when a change affects what to use first, the order of operations or how to verify a result. Add a realistic retrieval case to `test/guide.test.js` for a new task or a routing mistake. Keep the full inventory in the reference tables.

Read the [BlockRig API skill](examples/template/.agents/skills/blockrig-api/SKILL.md) after `viral-short`. Before implementing a feature, follow its task links and check what the library already supports. Use the relevant features for the shot.

- For **every** public API, method, option, default, behavior, CLI, template script or composition change, update the [feature references](examples/template/.agents/skills/blockrig-api/references/) and the affected stage skills in the same change. Include when to use the feature, its public import or command, the template integration point and how to verify it. Remove obsolete instructions on renames and removals.
- Keep declarations, README, examples, tests and CHANGELOG in sync. Add new entry points or workflows to the skill index. Use a level-two heading with the package or group name in backticks and comma-separated code names in the first table column. Keep standalone JavaScript examples runnable offline.
- Run `npm run check:skills` from the repository root before finishing. It runs in `npm test` too. Manually review options, defaults and behavior even when the exported names stay the same.

## Scope

Use Qwen3-TTS by default for new narration and dialogue. For expressive speech, keep the actor's reference fixed and route engine prompts and seeds through `planVoiceTake` in `blockrig/voice`. Store approved takes in the video project. Verify words and speaker consistency before comparing inflection. Keep model weights and inference outside the core. Follow [speech and sound](examples/template/.agents/skills/blockrig-api/references/voice.md).

Use [the anime workflow](examples/template/.agents/skills/blockrig-api/references/anime.md) for VRM requests. `blockrig/anime` is an opt-in BlockRig extra. Keep VRM loaders, model files and scene direction in the video project. Maintain the anime reference and test seek order whenever avatar behavior changes.

**In scope**
- Offline video physics lives in the optional `blockrig/physics` library entry. Pass the initialized solver from the caller. Keep simulation out of the default, video and voice imports. Bake at fixed steps and sample by absolute time in renders. Keep story-specific forces, staging and materials in the video.
- Characters: R15 and R6 rigs and bodies, body shapes and scaling, body-part meshes, Roblox head shapes; layered clothing, hair, hats, face accessories, attachment welds, held tools; KeyframeSequence / CurveAnimation import, the Animator, retargeting, IK; face Decals and Dynamic Heads (FACS); the `.mesh`, `.rbxm` and `.rbxmx` formats those need.
- Video (`blockrig/video`): drawing Roblox maps and models from their part list, collider export and the Rapier staging check, surface softness for staging, the 2D layout plan, ground layers, lamps per location, story docs and their checks, the story timeline and captions (with speaker tags), frame-pure posing, camera recipes, times of day and the lighting look, drawn screens / boards / posters / standees, real-image loading.
- Voice (`blockrig/voice`): the decisions around speech models, not the models: what a line is voiced as, take judging, pitch, pauses, trimming, word times, pace, music sections.

**Out of scope (don't add these to the library)**
- Runtime game simulation, Humanoid movement and controllers, networking, game logic, UI frameworks.
- drei light rigs, render scripts and anything look-specific stay in the video project. React / Remotion components that every video needs live in `blockrig/remotion` (and `blockrig/remotion/post`), with their runtimes as optional peer dependencies: never import them from `blockrig`, `blockrig/video`, `blockrig/voice` or `blockrig/pack`.
- Story-specific things: a video's cast, wardrobe, world, shot direction, props and the content of its boards.
- Any Roblox or creator asset itself (see Assets). Use the pack cache for public bundle details and links from the user's own signed-in browser. For decal packs and R15 body bundles, use opt-in Roblox Open Cloud Asset Delivery in `src/pack/`. Keep API keys local to the user. Never read cookies or sign in for the user.

If a request is for something out of scope, say so and suggest doing it in the video project (the template's kit) instead.

## The video toolkit (`blockrig/video`)

- **Framework-free.** `three` is the only import (`blockrig/voice` imports nothing); only `src/remotion/` may import react, remotion and the post libraries, written as plain JS (`createElement`) so the library needs no build step. Heavy or optional dependencies are passed in by the caller (Rapier: `createProbe(R, root)`, `loadRapier(() => import("@dimforge/rapier3d-compat"))`; canvases: `setCanvasFactory`; images: `loadImages(files, resolve)`).
- **Frame-pure.** A frame depends only on its time: no state carried between frames, randomness seeded (`rng`), caches keyed by what they show (`panel.set(key, p)`). Remotion renders frames out of order in parallel tabs.
- **Works on every supported three.js** (r128 → r184): no `three/examples` imports (they aren't loadable in Node on old releases), and tests that compare colours avoid colour-management round trips.
- **Promote, don't copy.** When a fix in a video helps every video, move it here with a test, export it from `src/video/index.js`, type it in `src/video/index.d.ts`, and switch `examples/template` to import it. Older example videos keep their local `src/kit` copies until someone migrates them on purpose; never edit a video that's mid-render.
- Write each module as plain ESM JavaScript with JSDoc, like the rest of `src/`.

## Fix problems in the library

When a video turns up a problem (the user's feedback, `npm run check`, `npm run collide`, a still that looks wrong), and the fix would help any other video, fix it here, not only in that video: find or add the function in `src/`, `src/video/` or `src/voice/`, write a test that fails without the fix (name the video's symptom in the test title), switch `examples/template` to it, and record it in `CHANGELOG.md` (the symptom, the fix, the function). Only fixes that need a renderer, React, Remotion or a speech model stay in the video.

## The README

`README.md` is read by people deciding whether to use BlockRig and by coding agents looking for the function to call. Both need the same thing: what exists, what it's for, and one example of using it, fast. Keep it that way:

- **Order (video first):** what BlockRig is, with the example video → make a video → examples → modules → shots and staging → screens → Roblox items → Roblox packs → characters → API → how it works → testing → assets. New material goes in the section it belongs to, not in a new section at the end.
- **Say what something does and how to call it**, in one or two sentences and one short example. Leave out how it was found, what it replaced, measurements of past bugs and other history: that goes in `CHANGELOG.md`. Reasons and Roblox parity details go in this file.
- **Name real things only.** Every export, method, script, file and image the README names must exist; `test/readme.test.js` checks the module tables and every relative link and image. Use exact export names in backticks, so an agent can search for them.
- **One home per fact.** Each module's exports are listed once (the module tables, collapsed in `<details>`); the API table groups the character methods; typings and JSDoc carry the rest. Link to them instead of repeating.
- **No numbers that go stale** (test counts, line counts). Speed numbers are fine when they say what was measured.
- **When you add or remove an export,** update its module table row (or the API table for `blockrig`), the `.d.ts` file and the CHANGELOG in the same change.
- **Keep it short:** about 300–350 lines. If a section grows past one screen, cut prose before adding more.
- Examples use only the public entry points (`blockrig`, `blockrig/video`, `blockrig/physics`, `blockrig/pack`, `blockrig/remotion`, `blockrig/voice`), never `src/` paths.

## Before you change anything

1. **Name the Roblox mechanism** the change relates to, for example `Motor6D.Transform`, `Humanoid:AddAccessory`, `Decal` on `Head`, `AnimationTrack:Play(fadeTime, weight, speed)`.
2. **Read the source of truth.** Use the Roblox Creator docs (`create.roblox.com/docs/reference/engine/...`). Then use the community format specs listed in the README. Put the URL in a code comment next to the implementation.
3. **Match Roblox's behaviour by default.** That covers defaults (fade 0.1 s, weight 1, speed 1), enum names (`EasingStyle`, `AnimationPriority`), evaluation order and edge cases. If the docs leave something unspecified, say so in a comment (`// Roblox docs do not specify …; we assume …`).
4. **Write a parity test** that pins the Roblox behaviour: a formula, a default, an order of operations. Put Roblox's name for the behaviour in the test title.
5. **Anything without a Roblox equivalent** must be opt-in (an option or a separate function), be marked "BlockRig extra" in JSDoc and the README, and never change the default behaviour of a Roblox-equivalent path.

## Mechanism map

Keep this table current. **Parity** means it behaves like Roblox. **Approximation** means the same idea with known differences, listed below. **Extra** means Roblox has no such thing.

| Roblox mechanism | BlockRig | Status |
|---|---|---|
| No Roblox equivalent for VRM normalized humanoids | `blockrig/anime` | **Extra**. Poses in metres, expression weights, two-link wrist targets and sampled VRM springs. |
| Workspace.Gravity, assemblies, PhysicalProperties, mechanical constraints | `blockrig/physics` | **Extra**. Rapier approximates rigid contacts and joints in studs. Use the [physics reference](examples/template/.agents/skills/blockrig-api/references/physics.md) for differences and update it whenever the physics API changes. |
| Workspace.GlobalWind, AirDensity, fluid forces | `windAt`, `fluidLoads`, `bakeWater`, `sampleWater` | **Extra**. One-way depth-averaged flow, displacement samples, prescribed lift and seeded gusts. |
| Cloth, deformable surfaces and brittle seams | `bakePhysics`, `applySurface` | **Extra**. Rapier soft meshes, authored breakable weld trees and estimated seam forces. |
| R15 rig: 15 parts, joint hierarchy (`LowerTorso`, `UpperTorso`, …) | `createRig()` / `buildBody({ shape: "classic" })`, bone names = part names | Parity |
| R6 rig: `Torso`, `Left Arm`, …; shoulder and hip pivots | `createRig({ rigType: "R6" })` | Parity |
| `Motor6D`: `Part1 = Part0 · C0 · Transform · C1⁻¹`; animation writes `Transform` | `motor6D()`; joints pose by a `Transform` delta on top of the bind pose | Parity (see note 1) |
| `Humanoid:BuildRigFromAttachments()`: joints from `*RigAttachment` pairs | `buildBodyFromParts()` / `createRig({ bodyParts })`: each joint where the parent's and child's `<Joint>RigAttachment` meet; built-in shapes use joint positions (`buildBody`) | Parity for body packages (note 2) |
| Body packages: MeshParts in `R15ArtistIntent` / `R15Fixed` with `OriginalSize`, `MeshId`, `TextureID`, attachments; mesh fitted to `Size` | `describeBodyParts()` + `createRig({ bodyParts })` | Parity (attachment rotations ignored, note 2) |
| `BodyColors`: `HeadColor3`, `TorsoColor3`, `Left/RightArmColor3`, `Left/RightLegColor3` (legacy `HeadColor`... BrickColor numbers) | `createRig({ bodyColors })`, `rig.setBodyColors()`, `describeBodyColors()`, `BRICK_COLORS` | Parity |
| Classic clothing: `Shirt.ShirtTemplate`, `Pants.PantsTemplate`, `ShirtGraphic.Graphic` on the 585×559 template, composited over the body colour (Pants, then Shirt, then T-shirt on the torso front) | `createRig({ clothing })`, `rig.setClothing()`, `describeClothing()`, `templateUVs()` | Approximation: projected onto body meshes and blocky parts alike (note 8) |
| `Humanoid.HipHeight` (root part's bottom above the ground; R6 counts from the top of the legs) | `rig.hipHeight` (get/set) | Parity (measured from the body; Roblox's automatic value for a given body may differ slightly) |
| `IKControl` (`Type` Position / Rotation / Transform / LookAt, `ChainRoot`, `EndEffector`, `Target`, `Pole`, `Weight`, `Offset`, `Priority`, `Enabled`), applied after animation | `rig.addIKControl()`, `rig.solveIK()` (run by the Animator) | Approximation (note 11) |
| `Weld` (`Part1 = Part0 · C0 · C1⁻¹`), `RigidConstraint` (attachment to attachment), `Humanoid:EquipTool` (RightGrip weld: Part0 RightHand / Right Arm, C0 = RightGripAttachment, C1 = `Tool.Grip`), `Part.CFrame` | `rig.weld()`, `rig.attachTo()`, `rig.equipTool()` / `unequipTool()`, `describeTool()`, `rig.partCFrame()` | Parity (grip attachments use the standard -90° X orientation unless a body package gives its own; parts' CFrames are their bind-pose centres) |
| `Humanoid:AddAccessory()`: weld so `Handle = Part · BodyAtt · HandleAtt⁻¹` | `rig.addAccessory()` / `accessoryWeld()`, head and body attachments (`rig.bodyAttachments`) | Parity (blocky bodies place body attachments on part faces, note 8) |
| Head assets: `SpecialMesh` (FileMesh, `MeshId`, `Scale`, `Offset`) plus the head's own attachment Vector3Values; the head is placed by its `NeckRigAttachment` | `describeHead()` + `rig.setHead()`; later accessories weld to the new head's attachments | Parity (classic heads without the values fall back to a 0.6-stud centre) |
| Layered clothing: `WrapLayer` (inner `ReferenceMeshId` + outer `CageMeshId`, origins, `Order`) fitted to `WrapTarget` cages, then skinning | `rig.addLayeredClothing(mesh, { wrap })` with `bodyParts[*].cage`, `fitLayer()`, `cageMap()` | Approximation (note 3) |
| `.mesh` v1–v7 (v1 text with v1.00 half scale; LODs, bones, subsets, skinning, FACS) | `parseMesh()` / `writeMesh()` | Parity (v7 Draco via hook) |
| Binary `.rbxm` (chunks, LZ4/ZSTD, interleaved encodings) and XML `.rbxmx` | `parseRbxm()` (auto-detects XML), `parseRbxmx()`, `describeAccessory()` | Parity for the supported property types |
| `KeyframeSequence` → `Keyframe(Time, Name)` → `Pose(CFrame, EasingStyle, EasingDirection, Weight)`, `KeyframeMarker` | `keyframeSequenceToClip(parseRbxm(bytes))` → clip with per-joint quaternion + translation, Pose.Weight, `KeyframeReached` / marker events | Parity for binary `.rbxm` (note 4) |
| `CurveAnimation` (Folder per joint; `Vector3Curve` Position, `EulerRotationCurve` / `RotationCurve` Rotation, `MarkerCurve`, FaceControls `FloatCurve`s; keys in `ValuesAndTimes`) | `curveAnimationToClip()`, also via `keyframeSequenceToClip()`; `decodeFloatCurve` / `decodeRotationCurve` / `decodeMarkerCurve`, `evalFloatCurve` | Parity, checked against Studio (note 10) |
| `EasingStyle` Linear / Constant / Cubic / Elastic / Bounce + `EasingDirection` | `ease(style, dir, t)` | Parity (curves follow TweenService; note 5) |
| `Animator:LoadAnimation`, `AnimationTrack` (`Play/Stop(fadeTime)`, `AdjustSpeed`, `AdjustWeight(w, fadeTime)`, `TimePosition`, `Looped`, `Priority`, `Length`, `IsPlaying`, `WeightCurrent/Target`, `GetTimeOfKeyframe`, `GetMarkerReachedSignal`, `KeyframeReached`, `Stopped`, `Ended`, `DidLoop`), `GetPlayingAnimationTracks` | `animator.loadAnimation()` / `play()` -> `AnimationTrack` (camelCase), `Signal.connect()` | Parity (note 6) |
| Body scaling `BodyHeightScale` / `BodyWidthScale` / `BodyDepthScale` / `HeadScale` | `createRig({ scale })` | Approximation (note 7) |
| `BodyTypeScale` / `BodyProportionScale` (Rthro blending) | `shape: "slender" | "buff" | "tall" | "child"` | **Extra**: not Roblox's tables (note 7) |
| Classic face: a `Decal` named `face` on `Head`, `Face = Front`; changing the face = replacing its `Texture` (instant) | `createFace({ images })` + `rig.addFaceDecal()` / head wrap; `set(name)` swaps instantly | Parity |
| Dynamic heads: FACS (`FaceControls` properties driving head bones; 2- and 3-pose correctives) | `parseFacs()`, `rig.faceControls` + `applyFaceControls()`, face NumberPoses in `keyframeSequenceToClip()`, Animator blending | Parity for translation FACS (note 9) |
| R15 ⇄ R6 clip retargeting | `toR6` / `toR15` | **Extra**: Roblox plays nothing across rig types |
| Procedural coat `makeCoat()`, outline shader | | **Extra** (test fixture / style) |
| `BasePart` (`Part.Shape` Ball / Block / Cylinder along X, `WedgePart`, `CornerWedgePart`, `Size`, `CFrame`, `Color`, `Transparency`), `SpecialMesh` / `BlockMesh` / `CylinderMesh` modifiers, `MeshPart` fitted to `Size`, `Decal` / `Texture` on `NormalId` faces, `PointLight` / `SpotLight` | `buildRobloxMap()` (`blockrig/video`) | Approximation (note 12) |
| `Material` enum (Plastic, Wood, Concrete, Grass, Glass, Neon, ...) | `materialLook()`: roughness, metalness, neon, glass, an optional PBR set | Approximation (note 12) |
| WorldRoot:GetPartBoundsInBox, BasePart.Size | `guardBodies` | **Extra**. Posed part bounds against solid boxes and other characters. Correct free limbs and roots within a budget, preserve authored targets and report unresolved intersections. |
| R15 foot placement and airborne steps for videos | `walkCycle` with optional `plant` for per-foot IK targets and optional `shinClearance` for level jogs, `poseAt` layer `timePosition`, `groundRig` with `preserveLift` | **Extra**. Original cycles seek AnimationTrack.TimePosition by distance. Opt into `ankleRoll` to raise the trailing heel during swing. |
| Seat and BasePart.Size | `fitSeat` and `createProbe` with `seatLegs` | **Extra**. For upright sitting, move the rig toward a specified straight edge while keeping the hip supported. Check the posed shin and boot boxes against the supporting collider. |
| Adult-relative scene scale and an original R15 celebration | `humanScale`, `auraDance`, `eclipseAura` | **Extra** |
| R15 hand contact and Bone movement | `reachHand`, `createKeyTrack` | **Extra**. Solve for a GripAttachment with world orientation or opt into `followForearm` for a neutral wrist. Optional finger bends use supplied bones. |
| Camera.FieldOfView and highlighted words | `shotAccent`, `captionLayout` emphasis | **Extra**. A timed lens push and text compression sampled from measured word starts. |
| FaceControls, gaze and accessory motion | `actingBeat`, `followThrough` | **Extra**. Timed acting on top of animated joints and optional dynamic heads. Loose accessories pivot around a local attachment. |
| Weather effects inspired by `ParticleEmitter.LockedToPart = false` | `createPrecipitation` | **Extra**. World-space rain, snow and flat ground rings, or an explicit local cloud. |
| Camera.FieldOfView (vertical degrees) | `cameraPath` uses vertical angles or fits a span in studs. `reviewFaces` projects featured heads for cinematic checks. `matchCut`, `cameraKick`, `whipPan` and `guardCamera` with `protectLens` are opt-in shot direction. | Extra |
| CameraMode.LockFirstPerson, Camera.FieldOfView, CFrame.LookVector | `eyePosition`, `povCamera` and `hideForPOV` use the posed FaceCenterAttachment, optionally track another rig and scope visibility to the view. | **Extra**. Roblox FOV default and limits. Eye calibration, level horizon, target framing and optional visible body are video controls. |
| Lighting.GlobalShadows and DepthOfFieldEffect | `renderQuality` adjusts shadow maps, occlusion sampling and depth-of-field resolution for a render. | Extra |
| BasePart.CastShadow, Lighting.EnvironmentDiffuseScale / EnvironmentSpecularScale, Atmosphere, SpotLight | `contactShadows`, `createLighting().update({bounce})`, `localReflection` and `lightShaft` approximate additional light transport. | Extra |
| `Sky` | `createSkyCache()` | **Extra**. Prepare the six sides of a sky from a panorama before drawing the scene. |
| `Lighting.ExposureCompensation` | `exposureMultiplier()` converts stops to linear light | Parity for multiplier and range |
| `Humanoid:AddAccessory`, `Head.face` Decal and camera projection | `createVisualRefiner`, `faceDecalFit` | **Extra**. Post-weld fitting in head space and bounded R15 pose correction after animation. Measured face bands and simplified arm volumes approximate visibility. |
| `Model:GetBoundingBox()`, `BasePart.CastShadow` | `auditAssets()` checks static models in their local axes, using art direction ranges in metres | **Extra**. Bounds use visible geometry and include instances |
| `Beam`, `ParticleEmitter`, `Trail`, `PointLight` | `lightningAt()`, `strikeTrack()`, `shockAt()`, `particleBurst()`, `forkedBolt()`, `shardFall()` | **Extra**. Seekable path fractions, projected waves, GPU streaks, forked flashes and animated debris |
| Stylized impact and pose history | `poseEcho()`, `post.impact()` | **Extra**. Re-sample rigid poses for depth-tested echoes and add a time-driven lens accent |
| Two-sided film transitions | `transitionAt`, `ShotTransition` | **Extra**. Shot-relative overlays leave narration and the frame count unchanged. |
| Musical foot plants | `footfallTrack()`, `accentTrack()` | **Extra**. Move by half a gait cycle between successive contact times |
| `AudioFader.Volume` and offline voice editing | `directSpeech()`, `whisperWords()` | **Extra**. Timed level envelopes, fixed-duration pause edits and word boundaries for the JS voice model |
| `AudioAnalyzer.PeakLevel` and offline metering | `blockrig qa` | **Extra**. Opt-in mix levels, peak risk and music cue drift in an encoded video. |
| `AudioAnalyzer.RmsLevel` | `detectBeats()` | **Extra**. Offline analysis of a mono recording at a steady tempo, using attacks in three bands |
| Precipitation impacts and wet surfaces | `rainCover()`, `wetGlass()`, `localReflection` puddles and shaped mirrors | **Extra**. Height queries against horizontal faces, local glass beads, world-space pools and planar reflection passes with optional instanced scenery |
| `Workspace.GlobalWind` | `treeWind()`, `windMotion()`, `leafSpray()`, `grassPatch()`, `driftCloud()`, `dustMotes()` | **Extra**. Horizontal wind in world space, supplied as a Vector3. Motion approximates grass and cloud response and extends it to model foliage |
| Motor6D.Transform, IKControl.EndEffector, Camera.CFrame and ParticleEmitter.LockedToPart | `refineLimbs`, `motionSample`, `reviewMotion` and `auditWeather` | **Extra**. Correct extreme wrist and ankle rotations while preserving contacts. Review joint motion, contacts, camera motion and precipitation with artistic tolerances. |
| Street detail and motion | `streetTrim()`, `vehiclePass()`, `laneStart()` | **Extra**. Visual geometry and absolute-time staging in studs |
| Set dressing and devices | `beveledBox()`, `keyBank()`, `windowBlinds()`, detailed laptop and `fabricFinish()` | **Extra**. No changes to Part geometry, default devices or Roblox clothing |
| Surface detail and grading | `tileRelief()`, `wetSurface()`, cascade `transmission` and post `splitTone` | **Extra**. Procedural normal and roughness maps, direct sun wrap and a two-colour grade |
| Video direction, music analysis and dressing | `directStory`, `editAt`, `musicStructure`, `chooseDressing` | **Extra**. Measured shot timing, offline RMS and local bounds inform the template. Automatic preview corrections live in the CLI. |
| Story video helpers: timeline, staging check, surfaces, cameras, lighting looks, boards | `blockrig/video` | **Extra** |
| Offline sound selection and caching | `blockrig sfx`, `blockrig assets --only sfx`, `blockrig foley` | **Extra**. Use verified recordings for story cues and spatial effects. Keep downloads outside Git. Update the template assets and voice skills, the guide and source credits when changing the bank or its workflow. |
| `DepthOfFieldEffect.FocusDistance` | `subjectFocus`, `rackFocus` and `post.focus` select camera distance in studs | **Extra**. The post renderer uses a smooth falloff in place of a hard `InFocusRadius`. |
| `TextLabel.TextBounds` and `TextService:GetTextBoundsAsync()` | `captionLayout`, `useCaptionLayout`, `createProbe` | **Extra**. Measure with the video font, balance two caption lines and compare their screen rectangles to projected faces. |
| `KeyframeMarker`, `Material`, `AudioEmitter:SetDistanceAttenuation`, `AudioReverb` and `AudioFader.Volume` | `stepTimes`, `spatialGain`, `backgroundGain`, `blockrig foley` | **Extra**. Infer contacts from continuous gait clocks. Render authored stereo movement and distance in studs, room tails and quiet intervals offline. |
| `AudioTextToSpeech` voice, speed and pitch | `planPerformance`, `scorePerformance`, `dialogueGroups`, `splitDialogue`, `cueBreath` | **Extra**. Offline expressive auditions, connected speech and shifted word cues. |
| `AudioTextToSpeech` | `DEFAULT_VOICE_ENGINE`, `fishPrompt` | **Extra**. Qwen3-TTS CustomVoice is the offline default. Keep acting instructions separate from dialogue. Reserve inline tags for explicit Fish Speech runs. |
| Offline narrator pitch and speed | `planVoiceShift`, `reviewVoiceShift`, `blockrig pitch` | **Extra**. Use one bounded rate change from a dry take. Verify inflection, timing and clarity against the original and listen before approving. |
| `AudioCompressor` sidechain ducking | `speechGain` lowers the background using measured line timings | **Extra**. Fixed reduction with lookahead by default. Expressive shots can offset the reduction by mood. |
| `Lighting.GlobalShadows`, `BasePart.CastShadow` | `createCascades`, `treeCanopy` | **Extra**. Camera-following shadow maps supplied by the video, seeded instanced foliage. |
| `SunRaysEffect`, `ColorCorrectionEffect` | `post.film`, `directStory` with `film` | **Extra**. Artistic depth lighting, world-space light bands and palettes. |
| `Beam.LightEmission`, `ParticleEmitter` | `heroAura`, `victoryCrown` | **Extra**. A seekable additive effect using world-space geometry and a shader. |

### Known differences (fix these toward parity when you touch them)

1. **Joint axes.** In Roblox, `Pose.CFrame` / `Motor6D.Transform` act in the joint frame given by `C0`. On the standard R15 rig the RigAttachments are axis-aligned, so that frame equals the character's axes. BlockRig always expresses rotations in character axes, converting through each bone's bind rotation. A rig whose C0 frames are rotated would differ. If you add `.rbxm` rig import, carry C0/C1 through and apply `Transform` in the C0 frame.
2. **BuildRigFromAttachments.** Body packages (`bodyParts`) build joints from the `*RigAttachment` positions, as Roblox does. Attachment *rotations* are ignored (avatar rig attachments are axis-aligned), and the built-in `shape` presets still take joint positions directly.
3. **Layered clothing.** Cages correspond through their template UVs (checked on real items: a UV names one spot, never shared between body parts, and the garment/body offsets mirror left and right). BlockRig moves each inner-cage vertex onto the target vertex with the same UV and carries the garment by inverse-distance weighting (1/d^4) of its 6 nearest inner-cage vertices; Roblox's own solver is not published and may differ in detail. Each layer is pushed out 0.015 studs per layer along its normals so layers and body don't poke through; `ShrinkFactor`, `Puffiness` and `AutoSkin` are not applied. Fitted garments are skinned on the rig's bind pose with their own weights. Without body cages (BlockRig's blocky bodies), garments are skinned as they come, which suits bodies close to the reference proportions. A body without a head cage leaves hood and collar vertices to follow their neighbours.
4. **Poses.** Imported clips carry each Pose's full CFrame (quaternion `q` plus translation `p`, applied as the Motor6D `Transform`) and `Weight`. R15 poses are taken as character-axis rotations because the standard R15 RigAttachments are axis-aligned. R6 poses are converted out of the classic rotated C0 frames (`R6_C0_ROTATIONS`, community-documented values). Legacy `EasingStyle.Cubic` plays with its direction reversed, as the Roblox runtime does (`CubicV2` doesn't); pass `cubicLegacy: "named"` to turn that off. How `Pose.Weight` mixes is not documented, so BlockRig multiplies it into the track weight. Hand-written clips may still use Euler `r`. Prefer importing over hand-authoring.
5. **Easing curves.** Roblox doesn't document the exact Elastic and Bounce formulas or the Cubic direction quirk (`CubicV2`). BlockRig uses the TweenService-style curves. Verify against Studio when possible.
6. **Blending.** Per-joint priority override and slerp weight averaging follow the commonly documented behaviour. Roblox doesn't publish the exact blend maths.
7. **Scaling.** BlockRig scales joint positions about the feet. Roblox scales each part's `OriginalSize` and attachment `OriginalPosition`, then rebuilds joints, and uses `R15_TO_RTHRO_NORMAL` / `SLENDER` tables for body type and proportion. The `shape` presets are BlockRig's own proportions, not Roblox data.
8. **Clothing on R15 bodies.** Roblox composites classic clothing into per-limb textures that R15 body meshes are UV-mapped to (each limb's parts share one UV square: upper part on top, lower part below, hand or foot at the bottom). That composite layout isn't published, so BlockRig projects the template onto every body part instead: each triangle takes the template face its normal points to, and its height down the limb (or torso) picks the row, split between the parts by their heights. Checked against the official ROBLOX Boy and Woman packages with Roblox-made clothing; seams can differ from Roblox's on rounded meshes. If the composite layout becomes known, map mesh UVs to it instead. Default body attachments on blocky bodies sit on the part faces (front/back of the torso, bottom of the hands and feet); a body package's own attachments replace them. A body part's `TextureID` is drawn under the clothing, over the body colour.
9. **Dynamic heads.** BlockRig poses a FACS head by moving each vertex by its skinned bones' summed offsets (all control columns times their values, correctives as the product of their controls), which equals skinning when the face bones only translate, as on the official heads checked (*Woman Face*, *Man Face*: 59 `trans_only_joint`s). The rx/ry/rz matrices are parsed but not applied; heads whose FACS rotates bones need real skinning about each bone's pivot. Controls clamp to 0..1. Download dynamic heads with the `Roblox-AssetFormat: avatar_meshpart_head` header to get the MeshPart (with FACS) rather than the static SpecialMesh fallback.
10. **CurveAnimation.** Checked against Roblox Studio 0.748: a CurveAnimation built in Studio (test/fixtures/studio-curves.lua) and saved to file decodes key for key (values then times at 2400 ticks/s; Float keys `u8 mode, u8 tangent mode, f32 value, f32 left, f32 right`; Rotation keys `u8 12+mode, f32 quaternion xyzw, f32 left, f32 right`; markers as NUL-terminated strings; unset tangents are stored already derived), and BlockRig's evaluation matches Studio's `GetValueAtTime` / `GetRotationAtTime` to within 1e-6 and 0.0003° (`test/fixtures/studio-curves.json`). Cubic rotation segments were checked with zero tangents only. In Luau, `EulerRotationCurve.X` and `Vector3Curve.X` are methods, so reach the child curves with `FindFirstChild`. The official animations tried so far (emotes, the 2024 Bold pack, dynamic-head moods) download as KeyframeSequences.
11. **IKControl.** Roblox's IK solver isn't published. BlockRig uses cyclic coordinate descent in world space for Position (12 iterations), a swing about the root-to-effector line for Pole, a direct orientation for Rotation, and a turn shared evenly along the chain for LookAt. `SmoothTime`, `Offset` rotation, and joint constraints (Hinge/BallSocket limits on the chain) are not applied, so chains can bend past natural limits; use a pole to keep elbows and knees the right way.
12. **Roblox maps.** `buildRobloxMap` draws what the part list carries. Unions (`UnionOperation`) have no geometry in the file and are drawn (and collide) as their bounding box. A flat union that furniture pokes up through (a desk or table top) is trimmed to the largest rectangle clear of it (`unions: "trim"`); other unions (walls, roofs, dormers) stay boxes, and `skip` leaves out any part by hand. Materials get Roblox-like roughness and metalness and an optional CC0 surface tinted by the part colour, not Roblox's own textures. Lights are capped to the brightest few (`maxLights`), and their brightness is scaled to look right in three.js rather than converted by a known formula.

## Conventions (all Roblox's)

- Units are **studs**. **Y up.** Characters **face −Z**. Right-handed. BlockRig turns the whole rig 180° (the `stage` group) so it faces a three.js camera; everything inside is Roblox space.
- CFrame rotation matrices are **row-major** `R00..R22`; their columns are `RightVector`, `UpVector` and `ZVector` (`LookVector = −ZVector`). Use `cframeToMatrix` / `matrixToCFrame`; never hand-roll the transpose.
- Use Roblox's names everywhere they exist: part and joint names, `HairAttachment`, `HatAttachment`, `Priority` values, `EasingStyle` and `EasingDirection` names, `Looped`.
- Default values must match Roblox's: `Play(fadeTime = 0.1, weight = 1, speed = 1)` and `Stop(fadeTime = 0.1)`.

## Assets

- **Never commit Roblox assets** to this repo or the npm package (the pack cache lives in the user's home folder, and a video's copies under its git-ignored `assets/roblox/`). That covers catalog meshes, textures, face decals, animations, Roblox's own body parts, and Toolbox maps. Real creator images used in a video (avatars, thumbnails, logos in `assets/brands`) are git-ignored the same way. Tests and screenshots use generated content (`makeCoat`, `writeMesh`, canvas-drawn clothing).
- APIs take assets from the caller (`parseMesh(bytes)`, `createFace({ images })`). Documentation may explain how to fetch assets for personal use, with a note about Roblox's Terms of Use and creators' rights.

## Tests and releases

- `npm test` must pass on Node 20/22/24 × three r128/r184 (CI does this). The video tests need `@dimforge/rapier3d-compat` (a dev dependency).
- After changing `src/video/`, also run `npx tsc --noEmit` and `npm run stills -- s01` in `examples/template`.
- Behaviour changes need a unit test. Intentional output changes need `npm run test:update`, and the snapshot diff has to be reviewed in the PR.
- Re-render README images with `npm run screenshots` when visuals change. README changes follow [The README](#the-readme).
- Bump the version in `package.json` and `src/index.js`, add a `CHANGELOG.md` entry, then tag `vX.Y.Z` to publish (see `.github/workflows/release.yml`).
