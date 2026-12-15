# TypeScript contracts

Use type-only imports when defining a helper or component prop. Remove the word “types” from the heading to get the package path. Classes such as `Animator` and `Plan` also serve as types and appear with the runtime exports. The installed declarations describe individual fields and optional arguments.

```ts
import type { Rig } from "blockrig";
import type { Timeline, Layer } from "blockrig/video";
import { poseAt } from "blockrig/video";

function poseFrame(rig: Rig, layers: Layer[], timeline: Timeline, frame: number) {
  const { local } = timeline.shotAt(frame / timeline.FPS);
  poseAt(rig, layers, local);
}
```

## `blockrig types`

| Names | How to use them |
|---|---|
| `CFrame`, `MeshInput`, `MeshBone`, `ParsedMesh`, `DracoResult`, `RbxInstance` | Describe transforms, input and decoded meshes, decoder results and model trees. |
| `CsgMesh`, `MeshBounds`, `UnionSourcePart` | Carry decoded union geometry, extents and original parts into map preparation. |
| `Rig`, `RigType`, `BindBone`, `JointName`, `Pose` | Type the character instance, skeleton, named joints and pose data. |
| `ShapeName`, `ShapeSpec`, `BodyScale`, `BodyPart`, `Body`, `BodyPartSpec` | Configure proportions, part overrides and assembled body geometry. |
| `BodyColors`, `ClothingImage`, `Clothing`, `BodyRegion` | Type wardrobe inputs and select body regions for compositing. |
| `AttachmentPos`, `BodyAttachment`, `CageMesh`, `WrapLayerSpec` | Specify anchors and inner and outer cage data for fitted layers. |
| `EasingStyle`, `EasingDirection`, `Priority`, `Clip`, `Track`, `GestureName`, `Connection` | Choose interpolation and blending, hold a playback track or gesture name and retain a connection for cleanup. |
| `KeyInterpolation`, `FloatCurveKey`, `RotationCurveKey` | Represent scalar and rotational curve data before sampling. |
| `ExpressionName`, `Face`, `FaceControlName`, `Facs`, `Viseme` | Distinguish image-based faces, dynamic control data and spoken mouth shapes. |
| `IKTarget`, `IKControlSpec`, `IKControl` | Describe target objects and control settings, then keep the control handle for removal. |

## `blockrig/video types`

| Names | How to use them |
|---|---|
| `StoryShot`, `StoryFile`, `StoryCheckOpts`, `CastRow`, `CharacterPreset`, `BodyScale`, `PresetPart`, `PresetAccessory` | Describe script inputs, validation, cast rows and wardrobe presets. |
| `Word`, `Timings`, `Foley`, `Timeline`, `Shot`, `SpeakerTag` | Keep measured voice data, sound cues, resolved shots and speaker labels in sync. |
| `CaptionBox`, `CaptionLayout`, `CaptionOptions`, `Caption` | Pass text, layout options and measured rectangles between the overlay and staging check. |
| `CutDirection`, `MusicAnalysis`, `TransitionCue` | Connect the music grid and section changes to direction and cut cues. |
| `Cam`, `ScreenRect`, `Swing`, `FrameOpts`, `FramingSubject`, `ShotIntent`, `ShotScene`, `SolvedCam` | Describe camera recipes, targets, scene samples and framing results. |
| `Layer`, `Contacts`, `SurfaceHit`, `Surfaces`, `Surface`, `SolidBox`, `BodyClip` | Describe pose layers, body support, material softness and clearance. |
| `VisualFitOptions`, `VisualPoseOptions`, `ArmScore`, `VisualReport` | Configure character fitting and inspect pose corrections. |
| `WeatherReview`, `HandCheck`, `MotionSample`, `Issue`, `Probed`, `Probe` | Inspect weather coverage, contacts and camera motion. Use `probe.check` for staging issues and `probe.free` at teardown. |
| `Daylight`, `RenderQuality`, `Lighting`, `CascadeOptions`, `WindUpdate`, `PaintedFaceState` | Share daylight and quality choices, shadow options, wind and facial state. |
| `MapPart`, `MapLight`, `MapData`, `MapAssets`, `MapOpts`, `MapCollider`, `MaterialLook`, `RobloxMap` | Separate map records, resolved files, render options and the resulting map with colliders. |
| `AssetRule`, `Shape`, `PlanItem` | Check asset dimensions and track ground footprints. |
| `Panel`, `ScreenSurface`, `UiMedia`, `UiPerson`, `UiMessage`, `UiPost`, `UiReport`, `AppSpec` | Describe drawn screens, content and app state. Use `panel.set` when content changes. |

## `blockrig/voice types`

| Names | How to use them |
|---|---|
| `Word`, `Line`, `Emotion`, `PauseOpts` | Pass timed words, script lines, performance parameters and punctuation settings into the audio pipeline. |

## `blockrig/pack types`

| Names | How to use them |
|---|---|
| `PackRef`, `PackRole`, `PackFile`, `PackMissing`, `PackStore` | Type the requested item, its role, file keys and missing dependencies. Supply `bundle`, `asset` and optional `details` readers. |
| `PackBodyColors`, `PackScale`, `Pack`, `LoadedPack` | Store avatar settings and distinguish resolved metadata from loaded meshes, images and clips. Use `loaded.clip("walk")` to select the heaviest walk clip when available. |

## `blockrig/pack/cache types`

| Names | How to use them |
|---|---|
| `PackCache` | Extend the pack store with local paths, writes, delivery links and metadata. Use `putAsset` and `putBundle` for supplied data, `addLinks` for user-provided links and `dropLink` for expired entries. |

## `blockrig/roblox types`

| Names | How to use them |
|---|---|
| `RobloxBodyPart`, `RobloxBody`, `RobloxAccessory`, `RobloxHead`, `RobloxMapItem`, `RobloxCast`, `RobloxAnimationEntry` | Type local character parts, loaded maps, the cast and animation slot mappings. |

## `blockrig/roblox/fetch types`

| Names | How to use them |
|---|---|
| `RobloxNeed` | Describe missing items for the local delivery workflow. |

## `blockrig/remotion/post types`

| Names | How to use them |
|---|---|
| `ImpactOpts`, `FilmOpts`, `PostOpts`, `Post` | Type projected accents, look, quality settings and the live post pass. Use optional chaining when the hook is disabled. |
