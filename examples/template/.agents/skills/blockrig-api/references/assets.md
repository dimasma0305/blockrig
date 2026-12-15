# Packs and Roblox assets

Start with `assets/manifest.json` and the [assets skill](../../assets/SKILL.md). Run `npm run assets` for missing models, skies, textures and music. For a private track, use the manifest’s `sourceEnv` with a local file or authorized direct HTTPS download and `cache: true` for offline restoration. Keep private URLs and recordings out of version control. Roblox packs and individual items have separate delivery paths.

```js
import { parsePackRef, fileKey } from "blockrig/pack";

const ref = parsePackRef("bundle:356");
if (ref.type !== "bundle") throw Error("Expected a bundle");
console.log(ref.key, fileKey(123));
```

## `blockrig/pack`

| Names | How to use them |
|---|---|
| `parsePackRef`, `ASSET_TYPES`, `roleOf`, `fileKey` | Distinguish a bundle, user, outfit or individual asset. Resolve numeric asset types to roles and key each file by ID and format. |
| `resolvePack`, `loadPack` | Resolve dependencies against a caller-supplied store. Load the completed pack through byte and image callbacks in `src/cast/packs.ts`. |
| `avatarBodyColors`, `avatarScale` | Convert avatar details to color and scale settings. Preserve the project’s chosen body unless asked to adopt the avatar’s proportions. |
| `rigFromPack`, `wearPack` | Create a rig from a loaded body or dress an existing rig. Check fit in Lineup before adding movement. |
| `describeMap` | Convert parsed model roots into parts, lights and external references. Resolve the references before calling `buildRobloxMap` from `blockrig/video`. |

## `blockrig/pack/cache`

| Names | How to use them |
|---|---|
| `defaultCacheDir`, `packCache` | Node only. Open a shared store at the default location or a supplied directory. Cache objects expose file paths, asset data, bundle details and links. |
| `parsePackRef`, `fillPack`, `exportPack` | Resolve a reference with `await fillPack(ref, cache)`. Inspect `missing` and `partial`. Export a completed `pack` into the video’s ignored assets directory. |
| `locateScript`, `linkServer`, `browserLoop` | Prepare the manual link lookup or local receiver workflow for missing items. Let the user operate their signed-in browser. Stop the receiver when done. |

## `blockrig/roblox`

| Names | How to use them |
|---|---|
| `loadRobloxCast` | Supply byte and image readers for local files, then pass the cast to `src/cast/roblox.ts` and character construction. |
| `facePlate`, `clearPlate` | Detect and remove a solid face-image background. Verify transparency against different skin tones in FaceBoard. |
| `defaultAvatar`, `avatarRig` | Select the default loaded avatar when requested or assemble a specified body, head and wardrobe. |
| `ROBLOX_ANIMATIONS`, `robloxAnimationFor`, `robloxLayer` | Inspect available motion mappings, resolve a replacement clip and apply it to an animation layer before `poseAt`. |

## `blockrig/roblox/fetch`

| Names | How to use them |
|---|---|
| `robloxContentDir`, `fetchRoblox`, `robloxCli` | Node only. Locate installed content, fetch manifest items programmatically or run the command handler with arguments. |
| `expandLinks`, `browserScript`, `receiveLinks` | Parse supplied delivery links or prepare a browser handoff and local receiver. Keep credentials local. Never inspect cookies or sign in for the user. |

Prefer `npm run pack -- bundle:356 rthro` for a complete pack and `npm run roblox` for the item manifest. Use opt-in Open Cloud only for configured face packs and bodies. Review [commands](commands.md) and [character fitting](characters.md) before integrating downloads. Keep catalog files out of the library and published package.
