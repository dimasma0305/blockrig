// Every screen in "Project Sekai After Dark": billboards, laptops, phones and the calling card. Drawn in code (no
// asset carries these words) as blockrig/video "custom" apps, so they sit in real devices (appDevice) or on billboard
// panels (appScreen). Each is a function of (key, p): frame-pure. Everything named here is invented except the team's
// name; no real members, handles, logos or game UI.
import type { AppSpec } from "blockrig/video";
import { drawApp, rng } from "blockrig/video";
import { SEKAI, ME, drawPfp, drawEmblem, drawWordmark, ready, BRAND } from "./brand";

const FONT = "Arial Black, Arial, sans-serif", MONO = "Consolas, 'Courier New', monospace";
type G = CanvasRenderingContext2D;
const txt = (g: G, s: string, x: number, y: number, size: number, col: string, o: { align?: CanvasTextAlign; font?: string; maxW?: number; weight?: number } = {}) => {
  g.font = `${o.weight ?? 900} ${size}px ${o.font ?? FONT}`; g.fillStyle = col; g.textAlign = o.align ?? "center"; g.textBaseline = "middle";
  if (o.maxW) { const w = g.measureText(s).width; if (w > o.maxW) g.font = `${o.weight ?? 900} ${Math.floor(size * o.maxW / w)}px ${o.font ?? FONT}`; }
  g.fillText(s, x, y);
};
const stroke = (g: G, s: string, x: number, y: number, size: number, fill: string, line: string, lw: number, o: { maxW?: number; rot?: number } = {}) => {
  g.save(); g.translate(x, y); g.rotate(o.rot ?? 0); g.font = `900 ${size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
  if (o.maxW) { const w = g.measureText(s).width; if (w > o.maxW) g.font = `900 ${Math.floor(size * o.maxW / w)}px ${FONT}`; }
  g.lineJoin = "round"; g.lineWidth = lw; g.strokeStyle = line; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
};
const rect = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/** The team's calling card: Sekai's blues, black shards, the team's own emblem, bold white letters. */
export function callingCard(g: G, x: number, y: number, w: number, h: number, p = 0, line2 = "WE TAKE EVERY FLAG") {
  const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h); gr.addColorStop(0, SEKAI.cyan); gr.addColorStop(0.45, SEKAI.blue); gr.addColorStop(1, SEKAI.navy);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  const r = rng(17); g.fillStyle = "#0b0b0b";
  for (let i = 0; i < 9; i++) { // black shards from the edges
    const cx = x + r() * w, cy = y + (r() < 0.5 ? 0 : h), s = (0.25 + r() * 0.35) * Math.min(w, h);
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + s * (r() - 0.5) * 2, cy + (cy > y ? -s : s)); g.lineTo(cx + s * (r() - 0.2), cy); g.fill();
  }
  // halftone dots
  g.fillStyle = "rgba(0,0,0,0.16)"; const d = Math.max(6, w / 40);
  for (let yy = y; yy < y + h; yy += d) for (let xx = x + ((yy / d) % 2) * d / 2; xx < x + w; xx += d) { g.beginPath(); g.arc(xx, yy, d * 0.22, 0, 7); g.fill(); }
  // the team's emblem on a white disc
  const es = Math.min(w, h) * 0.3, ex = x + w * 0.5, ey = y + h * 0.25;
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ex, ey, es * 0.62, 0, 7); g.fill(); drawEmblem(g, ex, ey, es);
  const wob = Math.sin(p * 20) * 0.01;
  stroke(g, "PROJECT SEKAI", x + w / 2, y + h * 0.52, h * 0.11, "#ffffff", "#0b0b0b", h * 0.03, { maxW: w * 0.86, rot: -0.04 + wob });
  stroke(g, line2, x + w / 2, y + h * 0.69, h * 0.09, "#0b0b0b", "#ffffff", h * 0.025, { maxW: w * 0.9, rot: 0.03 });
  txt(g, "SEKAI{WE_TAKE_EVERY_FLAG}", x + w / 2, y + h * 0.86, h * 0.05, "#ffffff", { font: MONO, weight: 700, maxW: w * 0.9 });
}

/** The world scoreboard: Project Sekai miles ahead; `me` highlights my row far below. */
function scoreboard(g: G, x: number, y: number, w: number, h: number, p: number, me: boolean, joined = false) {
  rect(g, x, y, w, h, "#0b1020");
  rect(g, x, y, w, h * 0.13, "#141c33");
  txt(g, "CTF WORLD RANKING · LIVE", x + w / 2, y + h * 0.065, h * 0.06, "#3dff8b", { maxW: w * 0.92 });
  const rows: [string, string, string][] = [["#1", "PROJECT SEKAI", "99,999"], ["#2", "null_ptr_club", "41,337"], ["#3", "c0ffee_overflow", "40,102"], ["#4", "segfault_saints", "38,880"]];
  const rh = h * 0.12;
  rows.forEach(([n, name, pts], i) => {
    const ry = y + h * 0.16 + i * rh; rect(g, x + w * 0.03, ry, w * 0.94, rh * 0.86, i === 0 ? SEKAI.blue : "#121a30");
    if (i === 0) drawEmblem(g, x + w * 0.85 - rh * 1.1, ry + rh * 0.43, rh * 0.8);
    txt(g, n, x + w * 0.1, ry + rh * 0.43, rh * 0.46, i === 0 ? "#ffd60a" : "#8fa0c8");
    txt(g, joined && i === 0 ? "PROJECT SEKAI +1" : name, x + w * 0.2, ry + rh * 0.43, rh * 0.42, "#ffffff", { align: "left", maxW: w * 0.48 });
    txt(g, pts, x + w * 0.92, ry + rh * 0.43, rh * 0.42, i === 0 ? "#ffffff" : "#8fa0c8", { align: "right" });
  });
  txt(g, "⋮", x + w / 2, y + h * 0.69, h * 0.08, "#8fa0c8");
  const my = y + h * 0.77; rect(g, x + w * 0.03, my, w * 0.94, rh * 0.86, me ? (joined ? SEKAI.blue : "#1fa392") : "#121a30");
  txt(g, joined ? "NEW MEMBER" : "#4,812", x + w * 0.16, my + rh * 0.43, rh * 0.4, "#ffffff", { maxW: w * 0.22 });
  drawPfp(g, x + w * 0.33, my + rh * 0.43, rh * 0.36);
  txt(g, joined ? `${ME} → SEKAI` : `${ME} (me)`, x + w * 0.39, my + rh * 0.43, rh * 0.42, "#ffffff", { align: "left", maxW: w * 0.42 });
  txt(g, joined ? "✓" : "120", x + w * 0.92, my + rh * 0.43, rh * 0.42, "#ffffff", { align: "right" });
}

function term(g: G, x: number, y: number, w: number, h: number, lines: [string, string][], size = 0.06) {
  rect(g, x, y, w, h, "#05070d"); const fs = h * size;
  lines.forEach(([s, c], i) => txt(g, s, x + w * 0.04, y + h * 0.08 + i * fs * 1.45, fs, c, { align: "left", font: MONO, weight: 700, maxW: w * 0.92 }));
}
const typed = (s: string, k: number) => s.slice(0, Math.max(0, Math.floor(s.length * Math.min(1, k))));

/** A selfie at night: skyline, a red moon, a masked girl's peace sign (drawn). */
function selfie(g: G, x: number, y: number, w: number, h: number) {
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "#1b0c2e"); gr.addColorStop(1, "#4a0f1f"); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = "#ff3b3b"; g.beginPath(); g.arc(x + w * 0.72, y + h * 0.22, Math.min(w, h) * 0.12, 0, 7); g.fill();
  const r = rng(5); for (let i = 0; i < 12; i++) { const bw = w * (0.06 + r() * 0.08), bh = h * (0.25 + r() * 0.4), bx = x + (i / 12) * w; g.fillStyle = "#0b0712"; g.fillRect(bx, y + h - bh, bw, bh);
    g.fillStyle = "#ffcf6b"; for (let k = 0; k < 6; k++) if (r() < 0.5) g.fillRect(bx + bw * (0.2 + r() * 0.6), y + h - bh * r(), bw * 0.12, bh * 0.04); }
  // the girl: dark hair, a black domino mask, a peace sign
  const cx = x + w * 0.38, cy = y + h * 0.62, s = Math.min(w, h) * 0.22;
  g.fillStyle = "#111"; g.beginPath(); g.arc(cx, cy - s * 0.2, s * 0.75, 0, 7); g.fill(); g.fillRect(cx - s * 0.75, cy - s * 0.2, s * 1.5, s * 1.2);
  g.fillStyle = "#fcefe9"; g.beginPath(); g.arc(cx, cy, s * 0.5, 0, 7); g.fill();
  g.fillStyle = "#111"; g.fillRect(cx - s * 0.75, cy - s * 0.62, s * 1.5, s * 0.35);
  g.fillStyle = "#0b0b0b"; g.beginPath(); g.ellipse(cx, cy - s * 0.08, s * 0.5, s * 0.16, 0, 0, 7); g.fill();
  g.fillStyle = "#fcefe9"; g.fillRect(cx + s * 0.7, cy - s * 0.1, s * 0.12, s * 0.6); g.fillRect(cx + s * 0.86, cy - s * 0.15, s * 0.12, s * 0.65); g.fillRect(cx + s * 0.66, cy + s * 0.4, s * 0.38, s * 0.3);
  txt(g, "IMG_0000.JPG", x + w * 0.05, y + h * 0.06, h * 0.045, "#ffffff", { align: "left", font: MONO, weight: 700 });
}

/** The EXIF panel over the photo: GPS, a rooftop, midnight (`k` reveals the lines; `pin` zooms the map). */
function exif(g: G, x: number, y: number, w: number, h: number, k: number, mine = false) {
  selfie(g, x, y, w, h);
  const px = x + w * 0.06, py = y + h * 0.1, pw = w * 0.88, ph = h * 0.82;
  g.fillStyle = "rgba(8,10,18,0.9)"; g.fillRect(px, py, pw, ph); g.strokeStyle = "#3dff8b"; g.lineWidth = h * 0.006; g.strokeRect(px, py, pw, ph);
  txt(g, "$ exiftool " + (mine ? "my_selfie.jpg" : "IMG_0000.JPG"), px + pw * 0.04, py + ph * 0.07, ph * 0.05, "#3dff8b", { align: "left", font: MONO, weight: 700, maxW: pw * 0.92 });
  const L: [string, string][] = [["Camera", "Phone"], ["Date/Time", "00:00:00"], ["GPS Latitude", "35° 41' 22.1\" N"], ["GPS Longitude", "139° 41' 30.2\" E"], ["Place", "ROOFTOP, TOWER 7"]];
  L.forEach(([a, b], i) => { if (k * (L.length + 1) < i + 1) return; const yy = py + ph * (0.17 + i * 0.075);
    txt(g, a, px + pw * 0.04, yy, ph * 0.042, "#8fa0c8", { align: "left", font: MONO, weight: 700 }); txt(g, b, px + pw * 0.96, yy, ph * 0.045, i >= 1 ? "#ffd60a" : "#ffffff", { align: "right", font: MONO, weight: 700, maxW: pw * 0.55 }); });
  // the map: a street grid and a red pin on a tower
  const my = py + ph * 0.56, mh = ph * 0.4; rect(g, px + pw * 0.04, my, pw * 0.92, mh, "#1c2436");
  g.strokeStyle = "#2f3b57"; g.lineWidth = mh * 0.05; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(px + pw * (0.04 + 0.184 * i), my); g.lineTo(px + pw * (0.04 + 0.184 * i), my + mh); g.stroke(); g.beginPath(); g.moveTo(px + pw * 0.04, my + mh * 0.25 * i); g.lineTo(px + pw * 0.96, my + mh * 0.25 * i); g.stroke(); }
  if (k > 0.75) { const bx = px + pw * 0.62, by = my + mh * 0.45, s = mh * (0.18 + 0.08 * Math.sin(k * 30));
    g.fillStyle = "#ff2d3b"; g.beginPath(); g.arc(bx, by - s, s * 0.6, 0, 7); g.fill(); g.beginPath(); g.moveTo(bx - s * 0.5, by - s * 0.8); g.lineTo(bx, by); g.lineTo(bx + s * 0.5, by - s * 0.8); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(bx, by - s, s * 0.22, 0, 7); g.fill(); }
}

/** The tryout board. stage 0: public (solves per category, the two insane ones at 0); 1: my page, five zeros;
 *  2: the insane pwn and web glow, 0 solves worldwide; 3: they flip to "1 solve: zafir", first blood twice. */
const CATS: [string, string][] = [["crypto", "1,204"], ["rev", "988"], ["forensics", "1,131"], ["OSINT", "1,560"], ["misc", "2,017"], ["pwn / insane", "0"], ["web / insane", "0"]];
function tryout(g: G, x: number, y: number, w: number, h: number, stage: number, p: number) {
  rect(g, x, y, w, h, "#0b0b0b"); { const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, SEKAI.navy); gr.addColorStop(1, SEKAI.teal); g.fillStyle = gr; g.fillRect(x, y, w, h * 0.14); }
  drawEmblem(g, x + h * 0.075, y + h * 0.07, h * 0.12);
  if (stage) drawPfp(g, x + w - h * 0.075, y + h * 0.07, h * 0.055);
  stroke(g, stage ? `SEKAI TRYOUT · ${ME}` : "PROJECT SEKAI TRYOUT", x + w / 2, y + h * 0.07, h * 0.075, "#ffffff", "#0b0b0b", h * 0.02, { maxW: w * 0.7, rot: -0.02 });
  const rh = h * 0.12, flip = stage === 3 && p > 0.12, glow = 0.5 + 0.5 * Math.sin(p * 40);
  CATS.forEach(([name, solves], i) => {
    const ry = y + h * 0.16 + i * rh, hard = i >= 5;
    const bg = hard ? (flip ? SEKAI.blue : stage >= 2 ? `rgba(212,16,31,${0.55 + 0.45 * glow})` : "#3a0b10") : "#161616";
    rect(g, x + w * 0.03, ry, w * 0.94, rh * 0.86, bg);
    txt(g, name, x + w * 0.07, ry + rh * 0.43, rh * 0.42, hard ? "#ffffff" : "#d8d8d8", { align: "left", maxW: w * 0.45 });
    let right = solves + " solves", col = hard ? "#ffd60a" : "#8f8f8f";
    if (stage >= 1 && !hard) { right = "me: 0  ✗"; col = "#ff4d5a"; }
    if (hard && stage >= 2) { right = "0 solves worldwide"; col = "#ffffff"; }
    if (hard && flip) { right = `1 solve: ${ME}`; col = "#ffffff"; }
    txt(g, right, x + w * 0.93, ry + rh * 0.43, rh * 0.36, col, { align: "right", maxW: w * 0.46 });
  });
  if (flip) stroke(g, "FIRST BLOOD ×2", x + w / 2, y + h * 0.93, h * 0.08, "#ffffff", SEKAI.blue, h * 0.025, { maxW: w * 0.9, rot: -0.05 + Math.sin(p * 30) * 0.01 });
}
/** The flag that is an address: the flag, a map, a red pin on tower A. */
function address(g: G, x: number, y: number, w: number, h: number, p: number) {
  term(g, x, y, w, h, [["$ cat flag.txt", "#3dff8b"], [typed("SEKAI{r00ft0p_t0w3r_A_00:00}", p * 2.5), "#ffd60a"]], 0.075);
  const my = y + h * 0.36, mh = h * 0.58, mx = x + w * 0.05, mw = w * 0.9; rect(g, mx, my, mw, mh, "#1c2436");
  g.strokeStyle = "#2f3b57"; g.lineWidth = mh * 0.04; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(mx + mw * 0.2 * i, my); g.lineTo(mx + mw * 0.2 * i, my + mh); g.stroke(); g.beginPath(); g.moveTo(mx, my + mh * 0.25 * i); g.lineTo(mx + mw, my + mh * 0.25 * i); g.stroke(); }
  if (p > 0.45) { const bx = mx + mw * 0.62, by = my + mh * 0.55, s = mh * (0.2 + 0.06 * Math.sin(p * 30));
    g.fillStyle = "#ff2d3b"; g.beginPath(); g.arc(bx, by - s, s * 0.6, 0, 7); g.fill(); g.beginPath(); g.moveTo(bx - s * 0.5, by - s * 0.8); g.lineTo(bx, by); g.lineTo(bx + s * 0.5, by - s * 0.8); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(bx, by - s, s * 0.22, 0, 7); g.fill();
    txt(g, "TOWER A · ROOF · 00:00", mx + mw / 2, my + mh * 0.88, mh * 0.09, "#ffffff", { maxW: mw * 0.9 }); }
}
/** My profile: a bar per category, almost all empty; two bars hidden behind "???". */
function stats(g: G, x: number, y: number, w: number, h: number) {
  rect(g, x, y, w, h, "#0b1020"); drawPfp(g, x + w * 0.09, y + h * 0.08, h * 0.05); txt(g, `${ME} · solves by category`, x + w * 0.55, y + h * 0.08, h * 0.06, "#8fa0c8", { maxW: w * 0.8 });
  const L: [string, number][] = [["crypto", 0.02], ["rev", 0.0], ["forensics", 0.03], ["OSINT", 0.0], ["misc", 0.04], ["???", 1], ["???", 1]];
  L.forEach(([n, v], i) => { const ry = y + h * (0.18 + i * 0.115); txt(g, n, x + w * 0.05, ry, h * 0.055, n === "???" ? "#ffd60a" : "#ffffff", { align: "left", maxW: w * 0.26 });
    rect(g, x + w * 0.34, ry - h * 0.03, w * 0.6, h * 0.06, "#1b2440"); rect(g, x + w * 0.34, ry - h * 0.03, w * 0.6 * Math.max(0.015, v), h * 0.06, n === "???" ? "#ffd60a" : "#ff4d5a"); });
}
/** A challenge card on a phone: who wrote the insane ones. */
function author(g: G, x: number, y: number, w: number, h: number, lines: string[], who: string) {
  rect(g, x, y, w, h, "#0b0b0b"); rect(g, x, y, w, h * 0.12, SEKAI.blue); drawEmblem(g, x + w * 0.12, y + h * 0.06, h * 0.09); txt(g, "CHALLENGE INFO", x + w / 2, y + h * 0.06, h * 0.05, "#ffffff", { maxW: w * 0.9 });
  lines.forEach((s, i) => txt(g, s, x + w / 2, y + h * (0.24 + i * 0.1), h * 0.06, "#ffffff", { maxW: w * 0.9 }));
  txt(g, "author:", x + w / 2, y + h * 0.6, h * 0.05, "#8f8f8f"); stroke(g, who, x + w / 2, y + h * 0.71, h * 0.1, "#ffd60a", "#0b0b0b", h * 0.02, { maxW: w * 0.9 });
  txt(g, "0 solves", x + w / 2, y + h * 0.86, h * 0.06, "#ff4d5a");
}

/** The final lock: scrambled hex, decoded line by line as `k` goes 0..1. */
function cipher(g: G, x: number, y: number, w: number, h: number, k: number, p: number) {
  const plain = ["[*] heap overflow -> tcache poison", "[*] ' UNION SELECT key FROM vault --", "[+] shell", "# whoami", "root", "SEKAI{n0b0dy_1s_4_n0b0dy}"];
  const r = rng(9 + Math.floor(p * 12)), hex = () => Array.from({ length: 14 }, () => Math.floor(r() * 256).toString(16).padStart(2, "0")).join(" ");
  const lines: [string, string][] = [["FINAL LOCK · pwn + web · 0 solves", "#ff5a5a"], ["", "#fff"]];
  for (let i = 0; i < 7; i++) lines.push(k > (i + 1) / 8 && i < plain.length ? [plain[i], i === plain.length - 1 ? "#3dff8b" : i === 4 ? "#ffd60a" : "#ffffff"] : [hex(), "#7f8bb0"]);
  if (k > 0) lines.push(["", "#fff"], ["$ python3 exploit.py", "#ffd60a"]);
  term(g, x, y, w, h, lines, 0.07);
}

/** The legal part: a signed, scoped engagement on her phone. */
function contract(g: G, x: number, y: number, w: number, h: number) {
  rect(g, x, y, w, h, "#f6f3ea"); rect(g, x, y, w, h * 0.1, "#1d3557");
  txt(g, "CITY HALL · OFFICIAL", x + w / 2, y + h * 0.05, h * 0.04, "#ffffff", { maxW: w * 0.9 });
  txt(g, "AUTHORIZED", x + w / 2, y + h * 0.17, h * 0.06, "#d4101f", { maxW: w * 0.9 });
  txt(g, "RED TEAM ENGAGEMENT", x + w / 2, y + h * 0.235, h * 0.045, "#111111", { maxW: w * 0.9 });
  const L = ["Client: the Mayor", "Team: Project Sekai", "Window: 00:00 – 06:00", "Scope: everything with", "a screen in the city", "Rules: no harm, report all", "Prize: the flag on City Hall"];
  L.forEach((s, i) => txt(g, s, x + w * 0.08, y + h * (0.33 + i * 0.06), h * 0.032, "#222222", { align: "left", weight: 700, maxW: w * 0.84 }));
  g.strokeStyle = "#1d3557"; g.lineWidth = h * 0.006; g.beginPath(); g.moveTo(x + w * 0.15, y + h * 0.86);
  for (let i = 0; i <= 20; i++) g.lineTo(x + w * (0.15 + i * 0.03), y + h * (0.86 - Math.sin(i * 1.3) * 0.02 - i * 0.002)); g.stroke();
  txt(g, "THE MAYOR ✓", x + w / 2, y + h * 0.92, h * 0.035, "#1d3557", { maxW: w * 0.8 });
  g.save(); g.translate(x + w * 0.72, y + h * 0.78); g.rotate(-0.3); g.strokeStyle = "#d4101f"; g.lineWidth = h * 0.008; g.strokeRect(-w * 0.2, -h * 0.035, w * 0.4, h * 0.07);
  txt(g, "IN SCOPE", 0, 0, h * 0.04, "#d4101f", { maxW: w * 0.36 }); g.restore();
}

/** The billboard control box: admin / admin → ACCESS GRANTED. */
function login(g: G, x: number, y: number, w: number, h: number, p: number) {
  rect(g, x, y, w, h, "#10151f"); txt(g, "BILLBOARD CONTROL v1.0", x + w / 2, y + h * 0.12, h * 0.07, "#8fa0c8", { maxW: w * 0.9 });
  const k = Math.min(1, p * 1.6), u = typed("admin", k * 2), pw = typed("•••••", k * 2 - 0.8);
  for (const [i, lab, val] of [[0, "USER", u], [1, "PASS", pw]] as const) { const yy = y + h * (0.33 + i * 0.18); txt(g, lab, x + w * 0.1, yy, h * 0.06, "#ffffff", { align: "left" }); rect(g, x + w * 0.34, yy - h * 0.06, w * 0.56, h * 0.12, "#e9edf3"); txt(g, val, x + w * 0.37, yy, h * 0.07, "#111", { align: "left", font: MONO }); }
  if (p > 0.62) { rect(g, x + w * 0.1, y + h * 0.72, w * 0.8, h * 0.18, "#1fd15a"); txt(g, "ACCESS GRANTED", x + w / 2, y + h * 0.81, h * 0.09, "#ffffff", { maxW: w * 0.75 }); }
}

/** Vending machine screen: an SQL injection, free sodas. */
function sqli(g: G, x: number, y: number, w: number, h: number, p: number) {
  rect(g, x, y, w, h, "#05070d"); txt(g, "SELECT DRINK:", x + w / 2, y + h * 0.15, h * 0.1, "#8fa0c8", { maxW: w * 0.9 });
  txt(g, typed("' OR 1=1 --", p * 3), x + w / 2, y + h * 0.42, h * 0.13, "#ffd60a", { font: MONO, maxW: w * 0.92 });
  if (p > 0.4) txt(g, "FREE × ∞", x + w / 2, y + h * 0.75, h * 0.16, "#3dff8b", { maxW: w * 0.9 });
}

/** The big street screen in the day: a terminal scrolling. */
function cityTerminal(g: G, x: number, y: number, w: number, h: number, p: number) {
  const L: [string, string][] = [["$ nmap -sV city.local", "#3dff8b"], ["22/tcp  open  ssh", "#ffffff"], ["80/tcp  open  http", "#ffffff"], ["$ ./exploit --target bakery", "#3dff8b"], ["[+] shell popped", "#ffd60a"], ["$ cat flag.txt", "#3dff8b"], ["flag{everyone_hacks_here}", "#ff7ad9"], ["$ _", "#3dff8b"]];
  const n = Math.floor(3 + p * 5); term(g, x, y, w, h, L.slice(Math.max(0, n - 6), n), 0.1);
}

/** What a screen shows, by key. `p` is the shot progress (0..1). */
export function sekaiApp(key: string): AppSpec | null {
  const K = key.toUpperCase();
  const custom = (draw: (g: G, x: number, y: number, w: number, h: number, p: number) => void): AppSpec => ({ app: "custom", draw });
  switch (K) {
    case "CITY TERMINAL": return custom((g, x, y, w, h, p) => cityTerminal(g, x, y, w, h, p));
    case "NMAP": return { app: "terminal", os: "linux", user: "grandma", host: "knitting", lines: [{ cmd: "nmap -p- 10.0.0.0/24" }, { out: "PORT     STATE SERVICE" }, { out: "22/tcp   open  ssh" }, { out: "8080/tcp open  http-proxy", color: "#3dff8b" }, { out: "Nmap done: 256 IP addresses" }], fontSize: 30 };
    case "WHOAMI": return { app: "terminal", os: "linux", user: "baby", host: "crib", lines: [{ cmd: "./pop_shell" }, { out: "[+] got shell", color: "#3dff8b" }, { cmd: "whoami" }, { out: "root", color: "#ffd60a" }], fontSize: 34 };
    case "OSINT": return { app: "custom", draw: (g, x, y, w, h) => { rect(g, x, y, w, h, "#e9edf3"); txt(g, "📍", x + w / 2, y + h * 0.4, h * 0.25, "#d4101f"); txt(g, "the mailman's house", x + w / 2, y + h * 0.7, h * 0.05, "#111", { maxW: w * 0.9 }); txt(g, "found via OSINT", x + w / 2, y + h * 0.78, h * 0.04, "#666", { maxW: w * 0.9 }); } };
    case "SCOREBOARD": return custom((g, x, y, w, h, p) => scoreboard(g, x, y, w, h, p, false));
    case "MY RANK": return custom((g, x, y, w, h, p) => scoreboard(g, x, y, w, h, p, true));
    case "JOINED": return custom((g, x, y, w, h, p) => scoreboard(g, x, y, w, h, p, true, true));
    case "STRINGS": return { app: "terminal", os: "linux", user: ME, host: "cafe", lines: [{ cmd: "strings chall | grep flag" }, { out: "flag{w4rmup_d0ne}", color: "#3dff8b" }, { out: "✓ SOLVED  +50 pts", color: "#ffd60a" }], fontSize: 30 };
    case "HINT": return { app: "terminal", os: "linux", user: ME, host: "cafe", lines: [{ cmd: "file chall" }, { out: "chall: ELF 64-bit" }, { cmd: "checksec chall" }, { out: "Canary: none  NX: off", color: "#ffd60a" }], fontSize: 30 };
    case "TRYOUT": return custom((g, x, y, w, h, p) => tryout(g, x, y, w, h, 0, p));
    case "TRY1": return custom((g, x, y, w, h, p) => tryout(g, x, y, w, h, 1, p));
    case "TRY2": return custom((g, x, y, w, h, p) => tryout(g, x, y, w, h, 2, p));
    case "TRY3": return custom((g, x, y, w, h, p) => tryout(g, x, y, w, h, 3, p));
    case "ADDRESS": return custom((g, x, y, w, h, p) => address(g, x, y, w, h, p));
    case "MY STATS": return custom((g, x, y, w, h) => stats(g, x, y, w, h));
    case "AUTHOR": return custom((g, x, y, w, h) => author(g, x, y, w, h, ["pwn / insane", "web / insane"], "aiko"));
    case "MY CHALL": return custom((g, x, y, w, h) => author(g, x, y, w, h, ["NEXT YEAR'S TRYOUT", "pwn / insane"], ME));
    case "SELFIE": return custom((g, x, y, w, h) => selfie(g, x, y, w, h));
    case "EXIF": return custom((g, x, y, w, h, p) => exif(g, x, y, w, h, p * 1.4));
    case "MY EXIF": return custom((g, x, y, w, h, p) => exif(g, x, y, w, h, Math.max(0, p - 0.25) * 2, true));
    case "CARD": return custom((g, x, y, w, h, p) => callingCard(g, x, y, w, h, p));
    case "PASSED": return custom((g, x, y, w, h, p) => callingCard(g, x, y, w, h, p, "TRYOUT: PASSED"));
    case "LOGIN": return custom((g, x, y, w, h, p) => login(g, x, y, w, h, p));
    case "SQLI": return custom((g, x, y, w, h, p) => sqli(g, x, y, w, h, p));
    case "CONTRACT": return custom((g, x, y, w, h) => contract(g, x, y, w, h));
    case "CIPHER": return custom((g, x, y, w, h, p) => cipher(g, x, y, w, h, 0, p));
    case "DECODE": return custom((g, x, y, w, h, p) => cipher(g, x, y, w, h, p * 1.15, p));
    case "FLAG": return custom((g, x, y, w, h, p) => { term(g, x, y, w, h, [["$ submit", "#3dff8b"], ["SEKAI{n0b0dy_1s_4_n0b0dy}", "#3dff8b"], ["", "#fff"]], 0.07); stroke(g, "FIRST BLOOD", x + w / 2, y + h * 0.62, h * 0.2, "#ffffff", SEKAI.blue, h * 0.05, { maxW: w * 0.9, rot: -0.06 + Math.sin(p * 30) * 0.01 }); });
    case "NEON": return null;
  }
  return null;
}
/** Draw a key into a canvas region (used by billboards and props that are not devices). */
export function drawKey(g: G, key: string, p: number, r: { x: number; y: number; w: number; h: number }) {
  const spec = sekaiApp(key); if (spec) drawApp(g, spec, p, r);
}
