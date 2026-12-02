---
name: vfx
description: Visual effects and shaders - glitch and flash cuts, lightning, particles (sparks, confetti, shards), beams, holograms, force fields, glows, vignette and grade, all frame-pure and without post-processing. Use when a beat needs punch, a scene looks flat, or the user asks for effects or shaders.
---

# Effects

## Rules

- **Frame-pure.** Effects are functions of time: events are *times* (`uHit = (x, y, z, startTime)`), and the shader computes age. Re-rendering any frame gives the same picture.
- **No EffectComposer** (it blanks Remotion's frames). Glow = additive sprites/meshes with `depthWrite: false` and `toneMapped: false`; grade = AgX tone mapping + exposure; vignette, scanlines, flashes and glitches are CSS layers (`src/kit/Overlays.tsx`).
- **Effects carry beats.** Tie each to a word or cut: flash on the storm (`FlashCut`), glitch on a twist (`GlitchCut`), lightning on "!" lines, confetti on the win.

## Post effects (src/kit/post.ts, on in every render)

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

## Patterns to copy (from the old CTF example, `examples/ctf/src/vfx.ts` in git history)

Shader particle bursts (`burst(count)` with per-point velocity and `userData.at(age)`), aimed beams, hologram
material (scanlines, RGB split, glitch band), hex force-field dome (fresnel, impact ripples, shatter by hash),
procedural tower windows, glyph rain. Move a pattern into `src/kit` when a second video needs it.
