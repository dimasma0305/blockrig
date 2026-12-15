# Remotion composition and post effects

Use these optional peers only in the video. Follow `src/Video.tsx` for scene order and `src/kit/post.ts` for the shared post pass. Keep animation calculations in frame-pure helpers. Measure captions with the same font and layout used for the final overlay.

## `blockrig/remotion`

| Names | How to use them |
|---|---|
| `ZONES`, `CAPTION_TOP`, `useCaptionLayout`, `Captions` | Read screen-safe bands, wait for the font, then pass the measured layout and timeline captions to the overlay. Share the measured boxes with the staging check. |
| `Soundtrack` | Mount once with the same timeline as the picture. Verify the music and voice gains against the encoded mix. |
| `ShotTransition`, `GlitchCut`, `FlashCut` | Use incoming shot IDs for timed two-sided transitions. Use shot lists for single glitch or flash accents. Check frames on both sides of the cut. |
| `ScreenFlash`, `SpeedLines` | Set a momentary flash amount or focus the speed lines on the subject using frame fractions and a fixed seed. |
| `Vignette`, `Scanlines` | Apply edge shading or screen texture sparingly. Check existing post settings to avoid double shading. |
| `DebugOverlay` | Display timeline details and extra diagnostics in debug compositions. Exclude from delivery. |

Inside the existing React component with timeline `T`, loaded `captionFont` and direction plan, keep the layers in sync.

```tsx
const layout = useCaptionLayout(T, captionFont, { emphasis: true });
return <>
  <ShotTransition timeline={T} cues={direction.transitions} />
  <Captions captions={T.CAPTIONS} layout={layout} />
  <Soundtrack timeline={T} />
</>;
```

## `blockrig/remotion/post`

| Names | How to use them |
|---|---|
| `POST_DEFAULTS`, `usePost` | Inside ThreeCanvas, call `const fx = usePost({ ...POST_DEFAULTS, ...budget.post }, enabled)` once. Handle a null result when disabled. |
| `createPost` | For a manually managed renderer supply `gl, scene, camera, width, height` and optional settings. Call `render(seconds)` once per sample and `dispose()` on teardown. The hook manages this automatically. |

Set the current look with `fx?.film({look, pulse})` and projected accents with `fx?.impact(options)`. Clear inactive cues by passing `undefined`. Set focus after the final camera pose with `fx?.focus(target, camera, heads)`. Use `fx?.set({bloom, grade})` for mutable settings. Inspect focus changes, high highlights and dark frames in Sandbox, then check the encoded file using [QA](commands.md).
