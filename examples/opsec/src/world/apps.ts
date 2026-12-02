// The screens in "OPSEC Level" that show a real app, drawn by blockrig/video drawApp (screens that look like the real
// thing): the neighbor's Instagram post, Dad's and Mom's Facebook posts on their phones, my Ubuntu desktop with the
// OPSEC checklist in GNOME Terminal. boards.ts screen() asks here first; anything else keeps its own drawing.
// The pictures in the posts (the keys, the boarding pass, the baby photo) are drawn here: no asset carries them.
import type { AppSpec } from "blockrig/video";
import { rng } from "blockrig/video";

type G = CanvasRenderingContext2D;
const text = (g: G, s: string, x: number, y: number, px: number, colour: string, weight = 700, align: CanvasTextAlign = "left") => {
  g.font = `${weight} ${px}px "Segoe UI", Arial, sans-serif`; g.fillStyle = colour; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y);
};

/** The neighbor's new keys on a wooden table, every notch in focus. */
function keysPhoto(g: G, x: number, y: number, w: number, h: number) {
  const wood = g.createLinearGradient(x, y, x + w, y + h); wood.addColorStop(0, "#c89f6d"); wood.addColorStop(1, "#9c7346"); g.fillStyle = wood; g.fillRect(x, y, w, h);
  g.strokeStyle = "#00000018"; g.lineWidth = h * 0.006; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(x, y + h * (0.08 + i * 0.11)); g.bezierCurveTo(x + w * 0.3, y + h * (0.1 + i * 0.11), x + w * 0.7, y + h * (0.05 + i * 0.11), x + w, y + h * (0.09 + i * 0.11)); g.stroke(); }
  for (let i = 0; i < 3; i++) {
    const ky = y + h * (0.28 + i * 0.22), kx = x + w * 0.1, col = i === 1 ? "#d4a017" : "#c3c7cf", r = h * 0.075;
    g.fillStyle = "#00000033"; g.beginPath(); g.ellipse(kx + w * 0.4, ky + h * 0.04, w * 0.36, h * 0.05, 0, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(kx + r, ky, r, 0, 7); g.fill(); g.fillStyle = "#9c7346"; g.beginPath(); g.arc(kx + r * 0.6, ky, r * 0.32, 0, 7); g.fill();
    g.fillStyle = col; g.fillRect(kx + r * 1.8, ky - h * 0.022, w * 0.56, h * 0.044);
    const r2 = rng(5 + i); for (let t = 0; t < 8; t++) g.fillRect(kx + r * 1.8 + w * (0.18 + t * 0.045), ky + h * 0.02, w * 0.03, h * (0.02 + r2() * 0.035));
  }
  text(g, "4K HDR", x + w * 0.95, y + h * 0.08, h * 0.06, "#ffffffdd", 800, "right");
}
/** Dad's boarding pass, booking code and barcode readable. */
function boardingPass(g: G, x: number, y: number, w: number, h: number) {
  g.fillStyle = "#cfd8e3"; g.fillRect(x, y, w, h);
  const px = x + w * 0.08, py = y + h * 0.1, pw = w * 0.84, ph = h * 0.8; g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(px, py, pw, ph, h * 0.03); g.fill();
  g.fillStyle = "#1d4ed8"; g.beginPath(); g.roundRect(px, py, pw, ph * 0.2, [h * 0.03, h * 0.03, 0, 0]); g.fill(); text(g, "BOARDING PASS", px + pw / 2, py + ph * 0.1, ph * 0.08, "#ffffff", 800, "center");
  text(g, "CGK  ✈  NRT", px + pw * 0.06, py + ph * 0.32, ph * 0.1, "#0b2545", 800);
  text(g, "SEAT 14A · GATE 7", px + pw * 0.06, py + ph * 0.46, ph * 0.065, "#333333", 600); text(g, "BOOKING: XK7Q2P", px + pw * 0.06, py + ph * 0.58, ph * 0.065, "#d61f2c", 800);
  g.fillStyle = "#111111"; const r = rng(42); for (let bx = px + pw * 0.06, i = 0; bx < px + pw * 0.94; i++) { const bw = pw * (0.006 + r() * 0.012); if (i % 2 === 0) g.fillRect(bx, py + ph * 0.68, bw, ph * 0.24); bx += bw; }
}
/** My baby photo: a round face, big eyes, one curl, a party hat. */
function babyPhoto(g: G, x: number, y: number, w: number, h: number) {
  const bg = g.createLinearGradient(x, y, x, y + h); bg.addColorStop(0, "#ffe3ec"); bg.addColorStop(1, "#ffc2d4"); g.fillStyle = bg; g.fillRect(x, y, w, h);
  const cx = x + w / 2, cy = y + h * 0.56, r = Math.min(w, h) * 0.3;
  g.fillStyle = "#f4cfae"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.fillStyle = "#222222"; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * r * 0.35, cy - r * 0.05, r * 0.1, 0, 7); g.fill(); }
  g.strokeStyle = "#c0392b"; g.lineWidth = r * 0.08; g.beginPath(); g.arc(cx, cy + r * 0.2, r * 0.25, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  g.fillStyle = "#3d7bff"; g.beginPath(); g.moveTo(cx - r * 0.35, cy - r * 0.85); g.lineTo(cx + r * 0.35, cy - r * 0.85); g.lineTo(cx, cy - r * 1.6); g.fill();
  text(g, "🎂 1", x + w * 0.08, y + h * 0.1, h * 0.08, "#e0245e", 800);
}

const PHONE = { app: "iphone" as const, time: "9:41" };
/** The app screen for a screen key, or null (boards.ts draws it then). */
export function appSpec(key: string): AppSpec | null {
  switch (key.toUpperCase()) {
    case "KEYS": return { ...PHONE, screen: { app: "instagram", zoom: 1.45, reveal: true, post: { handle: "neighbor_tom", location: "Our new home 🏡", image: keysPhoto, imageRatio: 0.9, text: "new house, new keys!! 🔑 #homeowner #blessed", likes: 2431, comments: 87, time: "2 minutes ago" } } };
    case "BOARDING": return { ...PHONE, screen: { app: "facebook", zoom: 1.45, reveal: true, post: { name: "Dad", time: "Just now", text: "vacation mode ✈️ see u in a week! house empty till sunday lol", image: boardingPass, imageRatio: 0.8, likes: 87, comments: 12, shares: 3 } } };
    case "MOM POST": return { ...PHONE, screen: { app: "facebook", zoom: 1.45, reveal: true, post: { name: "Ayu Hartono", time: "Just now", text: "Happy birthday LEO HARTONO! 🎂 14.03.2011 Maple Elementary's smartest boy!! his first pet: MR. WHISKERS 🐶", image: babyPhoto, imageRatio: 0.75, likes: 1, comments: 1, shares: 0 } } };
    case "OPSEC": return { app: "linux", active: "terminal", apps: ["firefox", "files", "terminal", "code", "settings"], windows: [{ x: 0.03, y: 0.03, w: 0.94, h: 0.92, content: { app: "terminal", user: "ghost", host: "????", cols: 42, reveal: true, lines: [
      { cmd: "./opsec --check" }, { out: "[✓] VPN          connected · 7 hops", color: "#8ae234" }, { out: "[✓] burner phone active", color: "#8ae234" }, { out: "[✓] webcam       taped", color: "#8ae234" },
      { out: "[✓] real name    nowhere", color: "#8ae234" }, { out: "[✓] face         never posted", color: "#8ae234" }, { out: "OPSEC LEVEL: 99", color: "#fce94f" }] } }] };
  }
  return null;
}
