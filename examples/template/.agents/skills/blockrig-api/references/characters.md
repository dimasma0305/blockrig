# Characters and animation

Start in `src/cast/` for construction, `src/direction/performance.ts` for movement. Default to the starter’s blocky R15. Use [packs](assets.md) for downloaded parts and [direction](direction.md) to stage actors. Check Lineup, BodyBoard, FaceBoard and PoseLab before rendering a crowd.

```js
import { createRig, clips, gestures } from "blockrig";
import { poseAt, groundRig, FEET } from "blockrig/video";

const rig = createRig({ rigType: "R15", shape: "classic" });
const layers = [{ clip: clips.idle }, { clip: gestures.point, at: 0.25 }];
poseAt(rig, layers, 0.6);
groundRig(rig, 0, FEET);
console.log(rig.jointPosition("Head").toArray());
rig.dispose();
```

Keep the rig and clips alive across samples in production. Place `rig.object` in the scene. Roblox space inside `stage` faces −Z, with Y up and distances in studs. The stage already turns the character toward the camera.

## `blockrig`

| Names | How to use them |
|---|---|
| `VERSION` | Check the core library version when diagnosing older projects. |
| `createRig`, `buildBody`, `R15_SHAPES`, `jointsOf` | Construct a rig or inspect body dimensions and joint names first. Body proportions are opt-in artistic controls. |
| `R15_BIND`, `R15_JOINTS`, `R15_FLOOR`, `R15_NECK_Y`, `HEAD_ATTACHMENTS` | Inspect standard bind poses, floor, neck and head anchors. Read actual attachments on a customized rig. |
| `parseMesh`, `lodIndices`, `writeMesh`, `meshFromGeometry` | Decode mesh bytes, choose a detail level, serialize meshes or convert Three.js buffer geometry. Supply a Draco decoder for compressed input. |
| `parseRbxm`, `parseRbxmx`, `lz4Block`, `findInstance`, `assetId` | Parse model bytes or XML, locate an instance and extract asset IDs. Use the block decoder only for raw LZ4 data. |
| `describeAccessory`, `describeHead`, `describeTool` | Resolve mesh, attachment and grip metadata from parsed instances before loading referenced files. |
| `decodeCsgMesh`, `describeUnion`, `meshBounds`, `csgObfuscate`, `CSG_KEY` | Inspect union models and bounds. Use the byte transform and key only for the CSG file format. Pass decoded geometry to the map builder. |
| `cframeToMatrix`, `matrixToCFrame`, `motor6D`, `accessoryWeld` | Convert row-major CFrames and solve joint or attachment transforms. Preserve the bind offsets. |
| `defaultR15Parts`, `describeBodyParts`, `buildBodyFromParts`, `defaultBodyAttachments`, `ATTACHMENT_ROT`, `R15_JOINT_OF` | Resolve package parts, assemble attachment pairs and inspect default orientations and joints. |
| `describeBodyColors`, `BODY_COLOR_KEYS`, `BODY_REGION`, `BRICK_COLORS`, `brickColorHex` | Map body part names and BrickColor numbers to region colors. |
| `describeClothing`, `TEMPLATE`, `TEMPLATE_SIZE`, `T_SHIRT_RECT`, `templateUVs`, `regionSlices`, `clothingLayers` | Read shirt, pants and graphic IDs. Use template face rectangles, region slices and draw order when designing classic clothing. |
| `paintRegion`, `compositeRegion`, `drawThroughMesh`, `COMPOSITE_SIZE`, `COMPOSITE_MESH` | Paint region canvases or project the templates through supplied composite meshes at their native sizes. |
| `loadRobloxTexture`, `setSRGB` | Load a texture or set the color space on color maps. Leave data maps linear. |
| `makeCoat`, `cageMap`, `cageKey`, `fitLayer` | Try a generated garment or match supplied inner and outer cages to a body before skinning. |
| `occluder`, `mergeOccluders`, `triangleCoverage`, `coveredTriangles` | Build and combine occlusion data, measure triangle coverage and select hidden faces under clothing. |
| `headGeometry`, `HEAD_CORNER`, `FACE_LIFT`, `faceTexture`, `createFaceDecal`, `createFace` | Build the classic head and curved decal. Supply named images to `createFace` and switch with `face.set(name)`. |
| `parseFacs`, `facsWeights`, `facsBoneOffsets`, `FACS_CODES`, `FACE_CONTROLS` | Decode dynamic-head data, inspect controls and calculate corrective weights and bone translations. |
| `FACS_EXPRESSIONS`, `facsExpression`, `facsLive`, `blinkAt`, `gazeAt`, `mouthAt` | Sample a preset or combine expression, blinks, gaze and timed speech at a fixed time. |
| `VISEMES`, `visemesOf`, `visemeAt`, `visemeFacs`, `restMouth` | Map a timed word to mouth shapes and face-control values. Choose a rest pose for pauses. |
| `clips`, `gestures` | Layer a gesture on idle or locomotion. See the built-in clip names below. |
| `animationsIn`, `animationRigType`, `robloxClip`, `keyframeSequenceToClip`, `curveAnimationToClip` | Inspect parsed animation roots and source rig. Import a clip automatically or use the matching sequence or curve reader. |
| `POSE_EASING_STYLE`, `POSE_EASING_DIRECTION`, `ANIMATION_PRIORITY`, `R6_C0_ROTATIONS` | Interpret serialized pose easing, priority and classic R6 joint frames. |
| `decodeFloatCurve`, `decodeRotationCurve`, `decodeMarkerCurve`, `evalFloatCurve`, `evalRotationCurve`, `KEY_INTERPOLATION`, `ROTATION_ORDER`, `TICKS_PER_SECOND` | Decode curve buffers, inspect interpolation and rotation order, convert tick units and evaluate keyed values. |
| `toR6`, `toR15`, `retargetAll`, `maskClip`, `UPPER_BODY` | Retarget individual clips or a collection, then limit a gesture to the desired joints. |
| `Animator`, `AnimationTrack`, `Signal`, `ease`, `PRIORITY` | Use playback and events for sequential animation. For out-of-order video frames use `poseAt`. Inspect easing and priority when layers disagree. |
| `solvePosition`, `applyPole`, `solveRotation`, `solveLookAt` | Solve custom IK chains after posing. Prefer rig controls when target and pole can be described directly. |

## `Rig`

| Names | How to use them |
|---|---|
| `object`, `stage`, `bones`, `neck`, `head`, `parts`, `rigType`, `body`, `joints` | Place the outer group and inspect the skeleton, bind data and visible parts. |
| `setPose`, `resetPose`, `setJoint`, `setJointQuat`, `nudgeJoint`, `setJointOffset`, `setRootOffset`, `rootOffset` | Start from a clean pose, set rotations or translation deltas, then add acting offsets once per sample. |
| `jointPosition`, `partCFrame`, `hipHeight` | Measure world joints, part transforms and root clearance for staging. |
| `setBodyPart`, `setBodyColors`, `setClothing`, `avatar`, `refreshAvatar` | Replace parts, apply classic layers and colors, refresh after editing the avatar data. |
| `setHead`, `headBounds`, `headAttachments`, `bodyAttachments`, `addAccessory`, `accessories` | Fit the head before welding hair, glasses and hats. Verify clearance from both sides. |
| `bodyCage`, `addLayeredClothing`, `garments` | Fit a garment to the body cage and inspect the skinned result. |
| `weld`, `unweld`, `welds`, `attachTo`, `equipTool`, `unequipTool`, `tool` | Choose a fixed weld, attachment pair or right-hand grip. Release props before handing them off. |
| `setFace`, `addFaceDecal`, `face`, `setExpression`, `updateFace` | Apply a static image or attach a face with named expressions and refresh changes. |
| `dynamicHead`, `faceControls`, `applyFaceControls` | Check dynamic support before applying sampled facial values. Fall back to a decal when absent. |
| `addIKControl`, `removeIKControl`, `ikControls`, `solveIK` | Configure chain, target and optional pole. Solve after manual pose changes. The Animator already runs IK on update. |
| `setShadows`, `update`, `clone`, `dispose` | Configure shadow participation, update transforms, create independent cast instances and release owned resources at teardown. |

## `Animator`

| Names | How to use them |
|---|---|
| `loadAnimation`, `play`, `stop` | Load a clip for later or start it directly. Stop by clip or name. |
| `isPlaying`, `getPlayingAnimationTracks`, `onMarker`, `update` | Query playback, subscribe to markers and advance by elapsed seconds only during sequential playback. |

## `AnimationTrack`

| Names | How to use them |
|---|---|
| `play`, `stop`, `adjustSpeed`, `adjustWeight` | For immediate playback use `track.play(0, 1, 1)`. The default fade is 0.1 seconds. Adjust speed and weight independently. |
| `getTimeOfKeyframe`, `getMarkerReachedSignal` | Look up a named key or subscribe to marker values. Seeking `timePosition` skips intervening markers. Distinguish `stopped` from `ended` after fade-out. |

## `Signal`

| Names | How to use them |
|---|---|
| `connect`, `once`, `fire` | Subscribe continuously or once, dispatch events and call `disconnect()` on a returned connection at teardown. |

## `clips`

| Names | How to use them |
|---|---|
| `idle`, `wave`, `showtime`, `run`, `card`, `victory`, `toolHold` | Choose a base motion or held-tool pose. The gesture names below also exist on `clips`. |

## `gestures`

| Names | How to use them |
|---|---|
| `chinThink`, `handsToFace`, `armsOut`, `crossArms`, `shy`, `slump`, `point`, `leanIn`, `lookUp` | Pick a readable upper-body response and check the hands against the face, props and captions. |
