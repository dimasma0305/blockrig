// Project Sekai's own logo (the emblem and the wordmark, from sekai.team, used at the team's request) and the MC's
// profile picture, loaded once before the first frame (assets/brand/, git-ignored). The team's colours are the
// site's: cyan to navy. A missing picture draws a placeholder (the MC's initial on navy).
import { staticFile, delayRender, continueRender } from "remotion";

const load = (path: string) => {
  if (typeof Image === "undefined") return null;
  const i = new Image(), h = delayRender("brand: " + path), done = () => continueRender(h);
  i.onload = done; i.onerror = done; i.src = staticFile(path); return i;
};
export const BRAND = { emblem: load("brand/emblem.svg"), word: load("brand/wordmark_dark.svg"), pfp: load("brand/zafir.png") };
export const ready = (i: HTMLImageElement | null): i is HTMLImageElement => !!i && i.complete && i.naturalWidth > 0;
/** sekai.team's gradient, light to dark */
export const SEKAI = { cyan: "#00e5ea", teal: "#00b5cc", blue: "#0069a5", navy: "#003d6b" };
/** The MC's handle (the user's teammate, by the user's choice) */
export const ME = "zafir";

/** The MC's profile picture in a circle (centre x, y; radius r). */
export function drawPfp(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath(); g.clip();
  if (ready(BRAND.pfp)) g.drawImage(BRAND.pfp, x - r, y - r, 2 * r, 2 * r);
  else { g.fillStyle = SEKAI.navy; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.fillStyle = "#ffffff"; g.font = `900 ${r * 1.1}px Arial Black, Arial`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Z", x, y + r * 0.05); }
  g.restore(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.lineWidth = Math.max(2, r * 0.12); g.strokeStyle = SEKAI.cyan; g.stroke();
}
/** The emblem, fitted in a square (centre x, y; size s). */
export function drawEmblem(g: CanvasRenderingContext2D, x: number, y: number, s: number) { if (ready(BRAND.emblem)) g.drawImage(BRAND.emblem, x - s / 2, y - s / 2, s, s); }
/** The wordmark, fitted to a width (centre x, y). */
export function drawWordmark(g: CanvasRenderingContext2D, x: number, y: number, w: number) { if (ready(BRAND.word)) { const h = w * 644 / 1400; g.drawImage(BRAND.word, x - w / 2, y - h / 2, w, h); } }
