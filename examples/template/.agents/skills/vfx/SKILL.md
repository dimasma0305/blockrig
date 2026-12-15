---
name: vfx
description: Use for visual effects and shaders, including lightning, bursts, auras, glows, transitions and the shared frame-pure post-processing pass. Read when a beat needs emphasis or a scene looks flat.
---

# Effects

Check [world effects](../blockrig-api/references/world.md) for lightning, bursts, pose echoes and victory effects. Use [Remotion](../blockrig-api/references/remotion.md) for two-sided transitions, overlays and the post pass.

## Rules

Use [physics](../blockrig-api/references/physics.md) for surface height, displacement forces and wind. Drive spray, mist or sparkles from those samples. Keep pressure, drag and fracture in the library.

- **Frame-pure.** Effects are functions of time: events are *times* (`uHit = (x, y, z, startTime)`), and the shader computes age. Re-rendering any frame gives the same picture.
- **Use the shared post pass once.** Reuse `usePost` inside ThreeCanvas. Keep overlay flashes and glitches in `src/kit/Overlays.tsx`. Check the output with effects enabled and disabled.
- **Effects carry beats.** Tie each to a word or cut: flash on the storm (`FlashCut`), glitch on a twist (`GlitchCut`), lightning on "!" lines, confetti on the win.

## Post effects in `src/kit/post.ts`

The final frame goes through `usePost()` (pmndrs postprocessing, rendered from a priority-1 useFrame so Remotion's
frame-by-frame rendering uses it): **N8AO ambient occlusion** (soft contact shadows where blocks meet the ground,
under hair, in corners), **bloom on HDR-bright pixels only** (threshold 1.35: fire, lamps, neon glow; sunlit white
does not), **SMAA**, and **ACES** tone mapping with the renderer's exposure. Fire and glow materials should be
`toneMapped: false` and brighter than 1 so they bloom. Everything is a function of the frame (no temporal
accumulation), so parallel tabs match. Tune per video in `POST_DEFAULTS`; try changes in the Sandbox first.
Lessons: bloom uses the **Kawase** blur, not the mipmap blur (on some daylight frames the mipmap blur turned whole
frames black, NaN, even with clean input); a sanitize pass keeps every pixel finite and within 0..64 after the scene
render and after AO; buffers are sized from the video, not the canvas (it can be 0 on a tab's first frames). After a
full render, scan it for black frames (render skill) before sending it.
The sun's shadows are soft PCF (`shadow.radius`), 4096 px, fitted around the camera's focus.

## Fire and torch shadows

A fire that lights people must make them throw shadows away from it, or the scene looks fake (the user noticed).
Point lights cast shadows by rendering the scene six times, so give a shadow only to the fires that matter in a
shot, with a small map and a short range: `fire({ ..., shadows: 512, shadowRange: 60 })` for a bonfire or a burning
tree, `shadows: 256, shadowRange: 35` for a torch in a hand (src/kit/fire.ts; also smokeColumn and spray for water). Keep flame meshes from
casting shadows themselves.

## In the kit

| Effect | Where |
|---|---|
| rain, splashes, snow, fog, wet ground, lightning | `kit/weather.ts` (see the world skill) |
| sky dome with sun glow and stars, flash light | `createLighting` (blockrig/video) |
| vignette, scanlines, glitch cut, flash cut, lightning flash | `kit/Overlays.tsx` |
| lit windows and lamps at night | `Materials.setNight` |

## Shared effects

Import `particleBurst`, `shardFall`, `forkedBolt` and `poseEcho` from `blockrig/video` for timed impacts.
Use `heroAura` or `victoryCrown` for a musical payoff. Keep the beat clock shared with the camera and Foley.
