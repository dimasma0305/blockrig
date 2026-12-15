---
name: blockrig-api
description: Choose which BlockRig feature to use first for a shot, animation, sound edit or render. Look up ordered workflows, public imports, rig methods, types, commands and checks when making videos or changing the library and template.
---

# BlockRig feature guide

After [viral-short](../viral-short/SKILL.md), start with one observable goal. Use the command in the active video before writing a local helper. It reads the current Markdown offline and leaves the project unchanged.

| Need | Run |
|---|---|
| Choose the first step | `npx blockrig guide "first person camera"` |
| Find shots to inspect | `npx blockrig guide --story` |
| Diagnose one shot | `npx blockrig guide --shot s01 "sliding feet"` |
| Find and time recorded effects | `npx blockrig guide sfx` then `npx blockrig sfx` |
| Smooth a high voice | `npx blockrig guide pitch` then `npx blockrig pitch take.wav` |
| Find a call or method | `npx blockrig guide povCamera` or `npx blockrig guide Rig.addAccessory` |
| Find another workflow | `npx blockrig guide --list` then use its ID as the goal |

Read the returned stage skill and the needed rows below. Check the existing code first. Reuse mounted post effects, timelines and cast objects. Treat related workflows as alternatives or follow-ups. For example, pose the viewer before choosing a POV lens. If the hand misses a key, switch to `typing` before changing the camera. Check the same frames and neighboring cut afterward.

Use `--json` for tools. Reserve `--all --json` for inventory audits. The guide matches phrases, camera notes, actions, props and weather. It cannot see rendered pixels or tell which features run. If the suggestion misses, name the problem explicitly or use a qualified lookup like `blockrig/video.frame`. Without the command, use the [ordered workflows](workflows.md) and relevant reference directly.

## References by task

| Task | Reference | Stage skills |
|---|---|---|
| Animate a VRM anime character and grip a prop | [Anime actors](references/anime.md) | [Look](../look/SKILL.md), [Camera](../camera/SKILL.md) |
| Build a body, dress it, read files, animate joints or a face | [Characters and animation](references/characters.md) | [Look](../look/SKILL.md), [Roblox items](../roblox-items/SKILL.md) |
| Resolve a pack, load a map, fetch or cache assets | [Packs and Roblox](references/assets.md) | [Assets](../assets/SKILL.md) |
| Compile a story, direct actors, shoot first-person POV, measure framing | [Direction and performance](references/direction.md) | [Story](../story/SKILL.md), [Camera](../camera/SKILL.md) |
| Automatically correct hands and feet and review sudden movement | [Limb review](references/direction.md) | [Camera](../camera/SKILL.md), [Review](../review/SKILL.md) |
| Build sets, stage people, light surfaces, draw screens, add weather or effects | [World and effects](references/world.md) | [World](../world/SKILL.md), [Materials](../materials/SKILL.md), [VFX](../vfx/SKILL.md) |
| Choose voices, direct takes, align words, arrange music and mix Foley | [Speech and sound](references/voice.md) | [Voice](../voice/SKILL.md) |
| Compose captions, audio, cuts, overlays and post effects | [Remotion](references/remotion.md) | [VFX](../vfx/SKILL.md), [Render](../render/SKILL.md) |
| Run the pipeline, inspect a composition or diagnose an export | [CLI, npm scripts and compositions](references/commands.md) | [Review](../review/SKILL.md), [Render](../render/SKILL.md) |
| Type a helper, component prop or asset loader | [TypeScript contracts](references/types.md) | Use alongside the relevant stage above. |
| Simulate moving props and character impacts | [Physics](references/physics.md) | [World](../world/SKILL.md) |

## Use the installed library

1. Read paths like `src/cast/` relative to the active video. Follow its existing integration. `src/kit/index.ts` exposes a subset. Import any other named export directly from the package path in the reference heading. Headings such as `Rig` name returned objects or classes.
2. For overloads, options, defaults and type-only exports, follow the entry's `types` path in `blockrig/package.json`. From a video run `node -p "require('blockrig/package.json').exports"`. Check the installed version if an older video lacks a feature. Keep Node-only imports out of the render bundle.
3. Use ES modules in videos. For a standalone browser demo the built `blockrig/umd` script exposes the core as `window.BlockRig` after Three.js is present. The package manifest is available at `blockrig/package.json`.
4. Sample by absolute frame or shot-local seconds. Seed randomness, reset mutable pose state and key caches by content. Inspect a representative still and boundary frames, then follow the review skill. Never edit a project mid-render.

When changing BlockRig itself, update the corresponding rows, examples and stage guidance together. In the library checkout run `npm run check:skills`. The inventory checks names. Verify changes to arguments, behavior and defaults against the declarations and tests too.
