# VRM anime actors

Use this optional BlockRig extra for a licensed skinned VRM. Install compatible versions of Three.js and @pixiv/three-vrm in the video. In the composition's loading step register `new GLTFLoader().register(parser => new VRMLoaderPlugin(parser))`. Use the project's single Three.js instance. See `examples/raincheck/src/RainCheck.tsx` and `src/stage.ts` in that project. The library imports no VRM loader.

## `blockrig/anime`

| Names | When and how |
|---|---|
| `animeMorphPlugin` | Import from `blockrig/anime` and call `loader.register(animeMorphPlugin)` alongside the VRM plugin before loading older VRoid assets. It copies unique primitive target names to a mesh only when every primitive has matching names and target counts. Existing mesh names take precedence. Check `actor.morphNames` for the brows and eyelids. |
| `loadAnimeAvatar` | Import from `blockrig/anime`. Await `loadAnimeAvatar(loader, url)` with a registered GLTFLoader. Missing VRM data throws. Keep the render pending until the first pose draws. |
| `createAnimeActor` | For a fresh three-vrm instance call `createAnimeActor(vrm)` once. Add `actor.root` to the scene. VRM 0 gets a half turn on its wrapper so both versions face +Z. Leave loader orientation unchanged. |

For a flat performance, inspect `actor.morphNames` once after loading. Pick separate brow, eye and mouth targets from the actual model. Pass `morphs` in `actor.pose` alongside `expressions`. Exact mesh target names override presets across matching meshes for that frame. Weights clamp to 0–1. Missing names are ignored. The next pose restores the initial values before applying its own presets. Leave `morphs` out to keep the model's expression controls. Compare the open and closed mouth under the same brow pose and check a backward seek.

## `blockrig/anime types`

| Names | Use |
|---|---|
| `AnimeAvatar` | Structural input with a scene, normalized humanoid and optional metadata, expression and spring managers. Leave humanoid auto-update enabled. |
| `AnimePose` | All fields default to empty. Pass normalized local XYZ radians or Three.js quaternions in `bones`. Missing optional bones are ignored. `grips` adds side-specific finger curl from 0 to 1. `reaches` accepts left and right world wrist targets in metres, elbow pole directions and optional world orientation quaternions. Unreachable targets extend the arm up to its length. `expressions` maps model names to clamped weights such as blink and aa. |
| `AnimeActor` | Owns `root` and `vrm`. `bone(name)` returns a normalized node or null. `point(name, offset)` reads the current world position even before the first render or right after moving the root. The local offset defaults to zero and stays unchanged. Missing bones throw. `pose(sample)` resets normalized pose and expressions, applies bones, grips, reaches and face, then updates world transforms. Set root motion yourself for every sample. |

Call `const replay = actor.bakeSprings(frameCount, fps, direct)` once before drawing. The callback sets the root and calls `actor.pose` for every absolute time in seconds. Each fixed tick saves local spring rotations. With no spring joints the bake returns a no-op. For every frame call `direct(t)` then `replay(t)`. Playback interpolates with slerp and clamps to the first and last samples. Rebuild when timing or motion changes. Avoid a second live spring update.

Check a neutral face, a fully curled hand and the height of the shoe soles. Compare an isolated frame with that frame after a seek. Look for wrist twisting or a prop passing through the thumb. Calibrate the local offset for the model's hand. Review both the mouth and captions against the recorded line.
