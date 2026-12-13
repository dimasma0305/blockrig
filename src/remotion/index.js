// blockrig/remotion: the 2D layers every story short draws over its 3D canvas, as Remotion components: word-synced
// captions with speaker tags, the soundtrack (voice clips on their shots, music sections), vignette, scanlines,
// glitch and flash cuts, a screen flash (lightning), and the debug overlay with the app zones. Plain JavaScript
// (React.createElement), frame-pure. Peer dependencies: react, remotion, @remotion/media (the video already has them).
// Fonts are the video's choice: load one (e.g. @remotion/google-fonts/Montserrat) and pass its fontFamily.
// BlockRig extra.
import { createElement as h, Fragment, useState, useEffect } from "react";
import { AbsoluteFill, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender } from "remotion";
import { Audio } from "@remotion/media";
import { transitionStyle } from "./transition.js";
import { transitionAt } from "../video/transitions.js";
import { rng } from "../video/motion.js";
import { captionLayout } from "../video/caption-layout.js";
import { ZONES } from "../video/zones.js";
import { backgroundGain } from "../voice/mix.js";

export { ZONES };
/** Where captions sit, as a fraction of the frame height. */
export const CAPTION_TOP = ZONES.captions[0];

/** BlockRig extra. Wait for the video font before measuring lines. Use
 * the same plan in Captions and the staging probe. Supply the stable font
 * returned by loadFont, outside the video component. */
export function useCaptionLayout(timeline,font,options={}){
  const t=useCurrentFrame()/timeline.FPS;
  const [ready,setReady]=useState(null);
  useEffect(()=>{
    const handle=delayRender("Measuring captions");
    let active=true;
    font.waitUntilDone().then(()=>{
      if(!active) return;
      const g=document.createElement("canvas").getContext("2d");
      g.font="800 100px "+font.fontFamily;
      setReady({font,measure:s=>g.measureText(s).width});
      active=false;
      continueRender(handle);
    }).catch(error=>{if(active) cancelRender(error);});
    return ()=>{if(active) continueRender(handle);active=false;};
  },[font]);
  if(ready?.font!==font) return undefined;
  const cap=timeline.captionAt(t);
  return cap ? captionLayout(cap,ready.measure,{
    width:timeline.WIDTH,height:timeline.HEIGHT,...options,time:t,
    speaker:options.speakers?.[cap.shot]?.name,
  }) : null;
}

/**
 * Word-synced captions: white with a thick black outline, one highlighted word, popping in on the caption's first
 * word. `speakers`: shot id -> `{ name, colour }`, shown as a small tag above dialogue lines (speakersOf).
 */
export function Captions({ captions, layout, top = CAPTION_TOP, highlight = "#ffd60a", size = 104, speakers, fontFamily = "Montserrat, 'Arial Black', sans-serif" }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), t = frame / fps;
  const cap = captions.find((c) => t >= c.start && t < c.end);
  if (!cap) return null;
  const s = spring({ frame: frame - Math.round(cap.start * fps), fps, config: { damping: 12, stiffness: 220, mass: 0.6 } });
  const words = cap.text.split(" "), who = speakers?.[cap.shot];
  if(layout){
    const px=layout.size;
    let index=0;
    const line=(str,i)=>h("div",{key:i,style:{whiteSpace:"nowrap",lineHeight:1.05}},
      ...str.split(" ").map((w,j)=>{
        const idx=index++;
        const start=cap.wordStarts?.[idx] ?? cap.start;
        const hot=layout.highlightRange ? idx>=layout.highlightRange[0] && idx<=layout.highlightRange[1] : cap.highlight && w.replace(/[^A-Z0-9']/gi,"").toUpperCase()===cap.highlight.toUpperCase();
        return h("span",{key:j,style:{color:hot && t>=start ? highlight : "#fff"}},(j?" ":"")+w);
      }));
    return h(AbsoluteFill,{style:{pointerEvents:"none"}},
      h("div",{style:{
        position:"absolute",top:layout.top*100+"%",left:layout.center*100+"%",textAlign:"center",
        transform:"translateX(-50%) scale("+((layout.scale ?? 1)*(.93+.07*Math.min(1,s)))+")",transformOrigin:"top",
        fontFamily,fontWeight:800,fontSize:px,color:"#fff",paintOrder:"stroke fill",
        WebkitTextStroke:Math.round(px*.127)+"px #08090e",textShadow:"0 "+px*.065+"px 0 rgba(0,0,0,.58)",
      }},
      who && h("div",{style:{height:px*.82,whiteSpace:"nowrap"}},
        h("span",{style:{display:"inline-block",fontSize:px*.42,lineHeight:1.32,borderRadius:px*.11,
          background:who.colour,padding:"0 .32em",WebkitTextStroke:0,textShadow:"none",verticalAlign:"top"}},who.name)),
      ...layout.lines.map(line)));
  }
  return h(AbsoluteFill, { style: { alignItems: "center", pointerEvents: "none" } },
    h("div", { style: {
      position: "absolute", top: `${top * 100}%`, width: "88%", textAlign: "center",
      transform: `scale(${0.6 + 0.4 * s}) rotate(${(1 - s) * -4}deg)`, opacity: Math.min(1, s * 2),
      fontFamily, fontWeight: 800, fontSize: size, lineHeight: 1.05, letterSpacing: "0.01em",
      color: "#ffffff", WebkitTextStroke: `${Math.round(size * 0.135)}px #000000`, paintOrder: "stroke fill", textShadow: "0 8px 0 rgba(0,0,0,0.55)",
    } },
    who ? h("div", { style: { display: "inline-block", fontSize: size * 0.42, WebkitTextStroke: "0px", background: who.colour, color: "#fff", padding: `${size * 0.06}px ${size * 0.22}px`, borderRadius: size * 0.14, marginBottom: size * 0.12, border: `${Math.round(size * 0.05)}px solid #000`, textShadow: "none" } }, who.name) : null,
    who ? h("br") : null,
    ...words.map((w, i) => {
      const clean = w.replace(/[^A-Z0-9']/gi, ""), hot = cap.highlight && clean.toUpperCase() === cap.highlight.toUpperCase();
      return h("span", { key: i, style: { color: hot ? highlight : "#ffffff" } }, w + (i < words.length - 1 ? " " : ""));
    })));
}

/** Voice clips on their shots and the music sections under them, served from the public folder (npm run voice). A music
 * section marked `loop` (the scored themes) repeats its short loop for the section, fading in 0.05 s and out 0.6 s. */
// musicVolume 0.13: the music about 14 dB under the narration (12-18 dB is the guideline; 0.2 measured about 10 dB)
export function Soundtrack({ timeline, musicVolume = 0.13, voiceVolume = 1 }) {
  const { SHOTS, MUSIC, FPS } = timeline;
  const gain = backgroundGain(SHOTS, timeline.story?.voice?.duckDb, timeline.FOLEY?.quiet);
  return h(Fragment, null,
    timeline.FOLEY && h(Audio, { src: staticFile(timeline.FOLEY.file), volume: f=>gain(f/FPS) }),
    ...SHOTS.filter((s) => s.audio).map((s) => h(Sequence, { key: s.id, from: s.startFrame, durationInFrames: s.endFrame - s.startFrame + 30, name: `voice ${s.id}` }, h(Audio, { src: staticFile(s.audio), volume: voiceVolume }))),
    ...MUSIC.filter((m) => m.file).map((m, i) => {
      const from = Math.round(m.from * FPS), frames = Math.max(1, Math.round((m.to - m.from) * FPS));
      const fade = m.loop ? loopFade(frames, FPS, musicVolume) : () => musicVolume;
      return h(Sequence, { key: `m${i}`, from, durationInFrames: frames, name: `music ${m.theme}` },
        h(Audio, { src: staticFile(m.file), loop: !!m.loop, loopVolumeCurveBehavior: "extend",
          volume: (f) => fade(f) * (m.gain ?? 1) * gain((from + f) / FPS) }));
    }));
}
const loopFade = (frames, fps, volume) => (f) => volume * Math.max(0, Math.min(1, f / (0.05 * fps), (frames - f) / (0.6 * fps)));

export const Vignette = ({ strength = 0.5 }) => h(AbsoluteFill, { style: { background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,12,${strength}) 100%)`, pointerEvents: "none" } });
export const Scanlines = ({ alpha = 0.1 }) => h(AbsoluteFill, { style: { background: `repeating-linear-gradient(0deg, rgba(0,0,0,${alpha}) 0px, rgba(0,0,0,${alpha}) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 5px)`, pointerEvents: "none" } });

/** RGB-split bars and a flash for the first 9 frames of the listed shots (the cuts that land a beat). Seeded. */
export function GlitchCut({ timeline, shots, colours = ["255,46,136", "25,227,196"] }) {
  const frame = useCurrentFrame();
  const hit = timeline.SHOTS.find((s) => shots.includes(s.id) && frame >= s.startFrame && frame < s.startFrame + 9);
  if (!hit) return null;
  const k = frame - hit.startFrame, r = rng((hit.seed ?? hit.startFrame) * 31 + k), fade = 1 - k / 9; // seeded by the shot, not its position
  return h(AbsoluteFill, { style: { pointerEvents: "none", mixBlendMode: "screen" } },
    ...Array.from({ length: 7 }, (_, i) => h("div", { key: i, style: { position: "absolute", left: 0, right: 0, top: `${r() * 100}%`, height: `${2 + r() * 7}%`, transform: `translateX(${(r() - 0.5) * 30}%)`, background: `rgba(${colours[i % 2]},${0.55 * fade})` } })),
    h(AbsoluteFill, { style: { background: `rgba(255,255,255,${0.35 * fade * (k < 2 ? 1 : 0)})` } }));
}

/** BlockRig extra. One deterministic two-sided overlay, drawn beneath captions. */
export function ShotTransition({ timeline, cues }) {
  const sample = transitionAt(timeline, useCurrentFrame(), cues);
  if (!sample) return null;
  return h(AbsoluteFill, { style: transitionStyle(sample) });
}

/** A short white flash at the start of the listed shots (a punchy cut). */
export function FlashCut({ timeline, shots }) {
  const frame = useCurrentFrame();
  const hit = timeline.SHOTS.find((s) => shots.includes(s.id) && frame >= s.startFrame && frame < s.startFrame + 6);
  if (!hit) return null;
  return h(AbsoluteFill, { style: { background: `rgba(255,255,255,${0.6 * (1 - (frame - hit.startFrame) / 6)})`, pointerEvents: "none" } });
}

/** A screen-wide flash of `amount` 0..1 (lightning: pass the strike's brightness this frame). */
export function ScreenFlash({ amount, colour = "225,232,255" }) {
  if (!(amount >= 0.01)) return null;
  return h(AbsoluteFill, { style: { background: `rgba(${colour},${0.55 * amount})`, mixBlendMode: "screen", pointerEvents: "none" } });
}

/**
 * Anime speed lines: thin white streaks from the frame's edges towards a focus point (fractions of the frame), for a
 * swing, a leap, a fall. `strength` 0..1 (0 draws nothing); new streaks every 2 frames (they flicker like drawn ones),
 * the same every render. Added 2026-12-04 for action scenes.
 */
export function SpeedLines({ strength = 1, focus = [0.5, 0.42], count = 46, colour = "255,255,255", seed = 1 }) {
  const frame = useCurrentFrame(), { width: W, height: H } = useVideoConfig();
  if (!(strength > 0.01)) return null;
  const r = rng(seed * 1000 + Math.floor(frame / 2) + 1), fx = focus[0] * W, fy = focus[1] * H, R = Math.hypot(W, H) * 0.75;
  const lines = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, inner = R * (0.42 + r() * 0.25), w = (2 + r() * 7) * strength, al = (0.25 + r() * 0.5) * strength;
    const ca = Math.cos(a), sa = Math.sin(a), wa = 0.006 + r() * 0.012;
    // a thin wedge: wide at the edge, a point inside
    const p = [[fx + ca * inner, fy + sa * inner], [fx + Math.cos(a - wa) * R, fy + Math.sin(a - wa) * R], [fx + Math.cos(a + wa) * R, fy + Math.sin(a + wa) * R]];
    lines.push(h("polygon", { key: i, points: p.map((q) => q.join(",")).join(" "), fill: `rgba(${colour},${al})`, stroke: "none", strokeWidth: w * 0 }));
  }
  return h(AbsoluteFill, { style: { pointerEvents: "none" } }, h("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, lines));
}

const zone = (style, label, colour) => h("div", { key: label, style: { position: "absolute", border: `3px dashed ${colour}`, background: `${colour}22`, color: colour, font: "600 26px monospace", padding: 6, ...style } }, label);
/** Shot id, frame, time, the shot's notes, and the zones that matter on a vertical short (captions, app buttons). */
export function DebugOverlay({ timeline, extra = [] }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), t = frame / fps;
  const { shot, local, p } = timeline.shotAt(t), Z = ZONES;
  const lines = [
    `${shot.id}  ${shot.location ?? ""}  frame ${frame}  t ${t.toFixed(2)}s  local ${local.toFixed(2)}s  ${(p * 100).toFixed(0)}%`,
    shot.narration ? `“${shot.narration}”` : "(silent)", `camera: ${shot.camera ?? "-"}`, `action: ${shot.action ?? "-"}`,
    `weather: ${shot.weather ?? "clear"}   time: ${shot.time ?? "day"}   mood: ${shot.mood ?? "-"}`, ...extra,
  ];
  return h(AbsoluteFill, { style: { pointerEvents: "none" } },
    zone({ left: "6%", right: "6%", top: `${Z.captions[0] * 100}%`, height: `${(Z.captions[1] - Z.captions[0]) * 100}%` }, "captions", "#ffd60a"),
    zone({ right: 0, width: `${(1 - Z.buttons.x[0]) * 100}%`, top: `${Z.buttons.y[0] * 100}%`, height: `${(Z.buttons.y[1] - Z.buttons.y[0]) * 100}%` }, "app buttons", "#ff4d5e"),
    zone({ left: 0, right: 0, bottom: 0, height: `${(1 - Z.bottom) * 100}%` }, "app caption / username", "#ff4d5e"),
    zone({ left: 0, right: 0, top: 0, height: `${Z.top * 100}%` }, "app top bar", "#ff4d5e"),
    h("div", { key: "c", style: { position: "absolute", left: "50%", top: "50%", width: 40, height: 40, marginLeft: -20, marginTop: -20, border: "2px solid #19e3c4", borderRadius: 20 } }),
    h("div", { key: "n", style: { position: "absolute", left: 24, top: "8%", right: 24, background: "rgba(0,0,0,0.72)", color: "#fff", font: "500 24px/1.35 monospace", padding: 16, borderRadius: 10, whiteSpace: "pre-wrap" } }, lines.join("\n")));
}
