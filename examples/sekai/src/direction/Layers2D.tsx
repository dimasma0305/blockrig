// 2D layers of "Project Sekai After Dark" (CSS over the 3D canvas, frame-pure): bold slanted comic bursts in red,
// black and white (our own homage to stylish heist anime, no game UI), the explainer sticker (docs/story.md `note:`),
// the flashback tint inside k34, and the cut to black at the end.
import { AbsoluteFill, useCurrentFrame, spring, interpolate, Img, staticFile } from "remotion";
import { loadFont } from "@remotion/google-fonts/Anton";
import { loadFont as loadMont } from "@remotion/google-fonts/Montserrat";
import type { Timeline } from "../kit";
import { SpeedLines } from "blockrig/remotion";

const { fontFamily: anton } = loadFont("normal", { weights: ["400"], subsets: ["latin"] });
const { fontFamily } = loadMont("normal", { weights: ["800"], subsets: ["latin"] });

// who says a line that isn't the narrator's (docs/story.md speaker:): a tag above the caption, in her pink
export const SPEAKERS: Record<string, { name: string; colour: string }> = { aiko: { name: "AIKO", colour: "#ff5f93" } };
export const speakersOf = (T: Timeline) => Object.fromEntries(T.SHOTS.filter((s: any) => s.speaker && SPEAKERS[s.speaker]).map((s: any) => [s.id, SPEAKERS[s.speaker]]));

// [text, from (s into the shot), style]: Sekai cyan on black, or white on Sekai blue; "@logo" is the team's wordmark
const BURSTS: Record<string, [string, number, "red" | "white"][]> = {
  k04: [["#1 PROJECT SEKAI", 0.3, "red"]],
  k05: [["RANK #4,812", 0.4, "white"]],
  k08: [["TRYOUT!", 0.5, "red"]],
  k09: [["0 · 0 · 0 · 0 · 0", 0.4, "white"]],
  k10: [["0 SOLVES", 1.2, "red"]],
  k10b: [["ONLY SOLVE: ME!", 0.3, "red"]],
  k12: [["@logo", 0.4, "red"]],
  k13: [["CALLING CARD", 0.9, "white"]],
  k16: [["NOPE NOPE NOPE", 0.2, "red"]],
  k17: [["ROP CHAIN?!", 0.3, "white"]],
  k20: [["ACCESS GRANTED", 1.0, "red"]],
  k20b: [["' OR 1=1 --", 0.2, "white"], ["%x %x %x", 2.2, "red"]],
  k22: [["CRIME?!", 0.15, "red"]],
  k24: [["IN SCOPE", 0.4, "red"]],
  k26: [["EASY!", 0.9, "white"]],
  k29: [["ROOT!", 1.6, "red"]],
  k30: [["FIRST BLOOD!", 0.2, "red"]],
  k34b: [["TRYOUT: PASSED", 0.9, "red"]],
  k34c: [["W-WAIT, WHAT?!", 1.2, "white"]],
};

// speech bubbles: [who, text, from (s into the shot), until (s, or the shot's end)]. Her lines are pink and on the
// left (she sits on the left in the café two-shot), mine white on the right; a thought is grey and italic.
type Bubble = ["her" | "me" | "think", string, number, number?];
const BUBBLES: Record<string, Bubble[]> = {
  // her lines are spoken now (docs/audio.md Voices), and my thought is spoken too (k07d)
};
function bubble(b: Bubble, i: number, local: number, fps: number, end: number) {
  const [who, text, from, until] = b; if (local < from || local > (until ?? end)) return null;
  const sp = spring({ frame: Math.round((local - from) * fps), fps, config: { damping: 12, stiffness: 200 } });
  const her = who === "her", think = who === "think";
  return <div key={"bb" + i} style={{ position: "absolute", top: `${her ? 14 : think ? 9 : 30}%`, [her ? "left" : "right"]: "5%", maxWidth: "70%", transform: `scale(${sp})`, transformOrigin: her ? "bottom left" : "bottom right",
    background: her ? "#ffe3ee" : think ? "rgba(240,240,240,0.92)" : "#ffffff", color: "#1a1a1a", border: `6px solid ${her ? "#ff6f9a" : think ? "#9a9a9a" : "#0069a5"}`, borderRadius: 34,
    padding: "16px 28px", fontFamily, fontWeight: 800, fontStyle: think ? "italic" : "normal", fontSize: 50, lineHeight: 1.15, boxShadow: "0 8px 0 rgba(0,0,0,0.35)" }}>{text}</div>;
}

export const Layers2D: React.FC<{ timeline: Timeline }> = ({ timeline: T }) => {
  const frame = useCurrentFrame(), t = frame / T.FPS, { shot, local, p } = T.shotAt(t), fps = T.FPS, s = shot as any;
  const out: React.ReactNode[] = [];
  // anime speed lines in the action scene (blockrig/remotion SpeedLines): strongest at a swing's bottom, a leap, a fall
  const speed: Record<string, number> = { k14: p > 0.45 ? 0.45 : 0, k15: 0.2 + 0.6 * Math.sin(Math.PI * Math.min(1, p * 1.2)), k16: p > 0.5 ? 0.85 : 0.2, k17: 0.55, k18: p < 0.22 ? 0.8 : 0, k19: 0.3 };
  if (speed[shot.id]) out.push(<SpeedLines key="speed" strength={speed[shot.id]} seed={shot.idx + 1} />);
  // the flashback inside k34: warm, grainy, a label
  if (shot.id === "k34a" || (shot.id === "k34" && p < 0.32)) out.push(<AbsoluteFill key="fb" style={{ background: "rgba(255,200,120,0.18)", mixBlendMode: "multiply", boxShadow: "inset 0 0 220px 60px rgba(40,20,0,0.65)" }} />,
    <div key="fbl" style={{ position: "absolute", top: "7%", left: "6%", fontFamily: anton, fontSize: 78, color: "#fff", WebkitTextStroke: "10px #000", paintOrder: "stroke fill", transform: "rotate(-4deg)" }}>3 WEEKS AGO...</div>);
  // the comic bursts: slam in, hold, small shake
  (BURSTS[shot.id] ?? []).forEach(([text, from, style], i) => {
    const f = Math.round((local - from) * fps); if (f < 0) return;
    const next = BURSTS[shot.id][i + 1]; if (next && local > next[1]) return;
    const sp = spring({ frame: f, fps, config: { damping: 9, stiffness: 260, mass: 0.6 } }), wob = Math.sin(f * 1.7) * Math.max(0, 1 - f / 12) * 3;
    const red = style === "red", rot = (i % 2 ? 4 : -5) + wob;
    if (text === "@logo") { out.push(<div key={"b" + i} style={{ position: "absolute", top: "6%", left: "50%", width: "62%", transform: `translateX(-50%) rotate(${rot * 0.6}deg) scale(${0.3 + 0.7 * sp})`, background: "rgba(11,11,11,0.82)", borderRadius: 28, padding: "18px 30px", boxShadow: "0 12px 0 rgba(0,0,0,0.5)" }}>
      <Img src={staticFile("brand/wordmark_dark.svg")} style={{ width: "100%", display: "block" }} /></div>); return; }
    out.push(<div key={"b" + i} style={{ position: "absolute", top: "9%", left: "50%", transform: `translateX(-50%) rotate(${rot}deg) scale(${0.3 + 0.7 * sp}) skewX(-8deg)`, whiteSpace: "nowrap" }}>
      <div style={{ background: red ? "#0b0b0b" : "#0069a5", padding: "10px 46px 4px", clipPath: "polygon(3% 0, 100% 6%, 97% 100%, 0 92%)", boxShadow: "0 12px 0 rgba(0,0,0,0.5)" }}>
        <span style={{ fontFamily: anton, fontSize: 132, letterSpacing: 4, color: red ? "#00e5ea" : "#ffffff", WebkitTextStroke: red ? "4px #fff" : "4px #0b0b0b", paintOrder: "stroke fill" }}>{text}</span>
      </div>
    </div>);
  });
  (BUBBLES[shot.id] ?? []).forEach((b, i) => { const el = bubble(b, i, local, fps, shot.dur); if (el) out.push(el); });
  // the explainer: what the jargon means (docs/story.md `note:`), a sticker
  if (s.note) {
    const sp = spring({ frame: Math.round((local - 0.25) * fps), fps, config: { damping: 13, stiffness: 160 } });
    out.push(<div key="note" style={{ position: "absolute", top: BURSTS[shot.id]?.[0]?.[0] === "@logo" ? "27%" : BURSTS[shot.id] ? "22%" : "10%", left: "50%", transform: `translateX(-50%) scale(${Math.max(0, sp)}) rotate(-2deg)`, maxWidth: "84%", textAlign: "center",
      background: "#ffffff", color: "#111", border: "8px solid #111", borderRadius: 28, padding: "14px 34px", fontFamily, fontWeight: 800, fontSize: 58, lineHeight: 1.1, boxShadow: "0 10px 0 rgba(0,0,0,0.45)" }}>{s.note}</div>);
  }
  // the cut to black at the very end
  if (shot.idx === T.SHOTS.length - 1) { const k = interpolate(local, [shot.dur - 0.9, shot.dur - 0.25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }); if (k > 0) out.push(<AbsoluteFill key="end" style={{ background: `rgba(0,0,0,${k})`, alignItems: "center", justifyContent: "center" }}>
    <Img src={staticFile("brand/wordmark_dark.svg")} style={{ width: "70%", opacity: k }} /></AbsoluteFill>); }
  return <AbsoluteFill style={{ pointerEvents: "none" }}>{out}</AbsoluteFill>;
};
