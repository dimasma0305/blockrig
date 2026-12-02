// Phone screens beyond the apps: the camera (back camera or the selfie view, photo or recording), the lock screen with
// notifications, an incoming call and a video call. iPhone layouts by default (`os: "android"` for Android's).
// `image`: what the camera sees, an image / canvas (a render of the scene) or a draw function `(g, x, y, w, h)`.
// BlockRig extra.
import { FONTS, rr, rect, txt, line, para, avatar, media, icon } from "./common.js";

const F = FONTS.ios;
/** Draw what the camera sees; the selfie view is mirrored, as the phone shows it. */
function view(g, img, x, y, w, h, mirror) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (mirror) { g.translate(x * 2 + w, 0); g.scale(-1, 1); }
  media(g, img ?? "#3a4a5e", x, y, w, h, 0); g.restore();
}

/**
 * The camera app: `{ app: "camera", selfie, mode: "PHOTO" | "VIDEO" | "PORTRAIT", recording (seconds), image, zoom,
 * os }`. The iPhone's: top controls, the 4:3 viewfinder (16:9 in video), zoom pills, the modes, shutter and flip.
 */
export function camera(g, x, y, w, h, spec, p = 0) {
  const u = w / 390, android = spec.os === "android", mode = (spec.mode ?? (spec.recording != null ? "VIDEO" : "PHOTO")).toUpperCase(), rec = spec.recording != null, video = mode === "VIDEO";
  rect(g, x, y, w, h, "#000000");
  if (android) { // Pixel Camera: the viewfinder fills the top, modes as chips, a white shutter
    const vh = w * (video ? 16 / 9 : 4 / 3); view(g, spec.image, x, y + 40 * u, w, Math.min(vh, h - 220 * u), spec.selfie);
    const by = y + h - 150 * u; ["Portrait", "Photo", "Video", "Panorama"].forEach((m, i) => { const mx = x + w / 2 + (i - (video ? 2 : 1)) * 86 * u, act = m.toUpperCase() === mode; if (act) rr(g, mx - 38 * u, by - 46 * u, 76 * u, 30 * u, 15 * u, "#ffffff2e"); txt(g, m, mx, by - 31 * u, 14 * u, "#ffffff", FONTS.android, { align: "center", weight: act ? 600 : 400 }); });
    g.fillStyle = rec ? "#ea4335" : "#ffffff"; g.beginPath(); g.arc(x + w / 2, by + 42 * u, 36 * u, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 4 * u; g.beginPath(); g.arc(x + w / 2, by + 42 * u, 42 * u, 0, 7); g.stroke();
    rr(g, x + 36 * u, by + 20 * u, 46 * u, 46 * u, 23 * u, "#5a5a5a"); g.fillStyle = "#3c3c3c"; g.beginPath(); g.arc(x + w - 60 * u, by + 42 * u, 24 * u, 0, 7); g.fill(); txt(g, "⟲", x + w - 60 * u, by + 43 * u, 22 * u, "#ffffff", FONTS.android, { align: "center" });
    if (rec) { rr(g, x + w / 2 - 44 * u, y + 56 * u, 88 * u, 28 * u, 14 * u, "#ea4335"); txt(g, clock(spec.recording), x + w / 2, y + 70 * u, 15 * u, "#ffffff", FONTS.android, { align: "center", weight: 600 }); }
    return;
  }
  // iPhone: the top controls (flash, the chevron, Live Photos), the viewfinder, zoom, modes, shutter row
  const top = 100 * u, vh = video ? w * 16 / 9 : w * 4 / 3, vy = video ? y + (h - vh) / 2 - 40 * u : y + top;
  view(g, spec.image, x, vy, w, Math.min(vh, h - (vy - y) - 230 * u), spec.selfie);
  rect(g, x, y, w, video ? 0 : top - 4 * u, "#000000");
  txt(g, "⚡︎", x + 36 * u, y + 68 * u, 20 * u, "#ffffff", F, { align: "center" }); txt(g, "⌃", x + w / 2, y + 66 * u, 22 * u, "#ffffff", F, { align: "center" });
  g.strokeStyle = "#ffffff"; g.lineWidth = 1.6 * u; for (const r of [11, 6]) { g.beginPath(); g.arc(x + w - 36 * u, y + 68 * u, r * u, 0, 7); g.stroke(); }
  if (rec) { rr(g, x + w / 2 - 46 * u, y + 52 * u, 92 * u, 30 * u, 7 * u, "#ff3b30"); txt(g, clock(spec.recording, true), x + w / 2, y + 67 * u, 16 * u, "#ffffff", F, { align: "center", weight: 500 }); }
  const bottomY = y + h - 230 * u;
  rect(g, x, bottomY + 40 * u, w, 230 * u, "#000000");
  if (spec.selfie) { g.fillStyle = "#00000080"; g.beginPath(); g.arc(x + w - 44 * u, bottomY + 6 * u, 18 * u, 0, 7); g.fill(); txt(g, "⤢", x + w - 44 * u, bottomY + 7 * u, 16 * u, "#ffffff", F, { align: "center" }); }
  else { const zs = [".5", "1×", "2"], cur = spec.zoom ?? "1×"; zs.forEach((z, i) => { const zx = x + w / 2 + (i - 1) * 42 * u, act = z === cur; g.fillStyle = "#00000080"; g.beginPath(); g.arc(zx, bottomY + 6 * u, act ? 19 * u : 15 * u, 0, 7); g.fill(); txt(g, act ? z : z.replace("×", ""), zx, bottomY + 7 * u, (act ? 13 : 11) * u, act ? "#ffd60a" : "#ffffff", F, { align: "center", weight: 600 }); }); }
  const modes = ["TIME-LAPSE", "SLO-MO", "VIDEO", "PHOTO", "PORTRAIT", "PANO"], ai = Math.max(0, modes.indexOf(mode)), gap = 82 * u;
  modes.forEach((m, i) => txt(g, m, x + w / 2 + (i - ai) * gap, bottomY + 62 * u, 13.5 * u, i === ai ? "#ffd60a" : "#ffffff", F, { align: "center", weight: 500 }));
  const sy = bottomY + 132 * u; g.strokeStyle = "#ffffff"; g.lineWidth = 5 * u; g.beginPath(); g.arc(x + w / 2, sy, 37 * u, 0, 7); g.stroke();
  if (video) { if (rec) rr(g, x + w / 2 - 15 * u, sy - 15 * u, 30 * u, 30 * u, 6 * u, "#ff3b30"); else { g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(x + w / 2, sy, 30 * u, 0, 7); g.fill(); } }
  else { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + w / 2, sy, 31 * u, 0, 7); g.fill(); }
  media(g, spec.last ?? "#6a7f9a", x + 30 * u, sy - 25 * u, 50 * u, 50 * u, 8 * u);
  g.fillStyle = "#2c2c2e"; g.beginPath(); g.arc(x + w - 55 * u, sy, 25 * u, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 2.4 * u; g.beginPath(); g.arc(x + w - 55 * u, sy, 11 * u, -2.6, 0.2); g.stroke(); g.beginPath(); g.arc(x + w - 55 * u, sy, 11 * u, 0.55, 3.3); g.stroke();
}
const clock = (sec, hours = false) => { const t = Math.max(0, Math.floor(sec)), m = Math.floor(t / 60), s = t % 60; return (hours ? "00:" : "") + `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`; };

/**
 * The lock screen: `{ app: "lockscreen", time: "9:41", date: "Tuesday, December 2", wallpaper, notifications: [{ app,
 * color, title, text, time }], os }`. With `reveal`, notifications arrive across p (newest on top).
 */
export function lockscreen(g, x, y, w, h, spec, p = 0) {
  const u = w / 390, android = spec.os === "android", wf = android ? FONTS.android : F;
  if (spec.wallpaper) media(g, spec.wallpaper, x, y, w, h, 0); else { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, "#1b3a6b"); gr.addColorStop(0.55, "#6b5ca5"); gr.addColorStop(1, "#e88a74"); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  if (android) { txt(g, spec.time ?? "9:41", x + w / 2, y + 170 * u, 96 * u, "#ffffff", wf, { align: "center", weight: 300 }); txt(g, spec.date ?? "Tue, Dec 2", x + w / 2, y + 240 * u, 18 * u, "#ffffff", wf, { align: "center" }); }
  else { txt(g, spec.date ?? "Tuesday, December 2", x + w / 2, y + 108 * u, 21 * u, "#ffffffe0", wf, { align: "center", weight: 600 }); txt(g, spec.time ?? "9:41", x + w / 2, y + 180 * u, 96 * u, "#ffffffe8", '"SF Pro Rounded", -apple-system, "Segoe UI", Arial, sans-serif', { align: "center", weight: 700 }); }
  const list = spec.notifications ?? [], n = spec.reveal ? Math.max(0, Math.min(list.length, Math.ceil(p * list.length + 1e-6))) : list.length;
  let cy = y + (android ? 290 : 330) * u;
  for (const nt of list.slice(0, n).reverse()) {
    g.font = `400 ${15 * u}px ${wf}`; // the body: up to three lines
    const bodyH = Math.min(3, Math.ceil((g.measureText(nt.text ?? "").width) / (w - 110 * u)) || 1) * 19 * u, ch = 46 * u + bodyH;
    rr(g, x + 10 * u, cy, w - 20 * u, ch, (android ? 24 : 22) * u, android ? "#f4f2f7f2" : "#f5f5f5d9");
    rr(g, x + 24 * u, cy + 14 * u, 38 * u, 38 * u, 9 * u, nt.color ?? "#34c759"); txt(g, (nt.app ?? "M")[0].toUpperCase(), x + 43 * u, cy + 34 * u, 18 * u, "#ffffff", wf, { align: "center", weight: 700 });
    txt(g, nt.title ?? nt.app ?? "", x + 74 * u, cy + 24 * u, 15 * u, "#000000", wf, { weight: 600, maxW: w - 160 * u }); txt(g, nt.time ?? "now", x + w - 26 * u, cy + 24 * u, 13 * u, "#00000080", wf, { align: "right" });
    para(g, nt.text ?? "", x + 74 * u, cy + 34 * u, w - 110 * u, 15 * u, "#000000", wf, { max: 3, lh: 1.25 });
    cy += ch + 8 * u;
  }
  if (!android) for (const [i, ic] of [icon.camera, icon.camera].entries()) { const bx = i ? x + w - 62 * u : x + 62 * u; g.fillStyle = "#00000047"; g.beginPath(); g.arc(bx, y + h - 92 * u, 25 * u, 0, 7); g.fill(); if (i) ic(g, bx, y + h - 92 * u, 22 * u, "#ffffff"); else txt(g, "🔦", bx, y + h - 92 * u, 18 * u, "#ffffff", FONTS.emoji, { align: "center" }); }
}

/**
 * A call: `{ app: "call", name, caller (an avatar picture), state: "incoming" | "active", seconds, video, image (the
 * other person, full screen in a video call), self (my picture, in the corner) }`.
 */
export function call(g, x, y, w, h, spec, p = 0) {
  const u = w / 390, android = spec.os === "android", wf = android ? FONTS.android : F, incoming = (spec.state ?? "incoming") === "incoming";
  if (spec.video && !incoming) { // a video call: the other person full screen, me in the corner, the controls at the bottom
    media(g, spec.image ?? "#4a5a70", x, y, w, h, 0);
    g.save(); g.shadowColor = "#00000066"; g.shadowBlur = 10 * u; g.beginPath(); g.roundRect(x + w - 132 * u, y + 64 * u, 116 * u, 172 * u, 14 * u); g.clip(); view(g, spec.self, x + w - 132 * u, y + 64 * u, 116 * u, 172 * u, true); g.restore();
    txt(g, spec.name ?? "", x + 20 * u, y + 80 * u, 22 * u, "#ffffff", wf, { weight: 600 }); txt(g, clock(spec.seconds ?? 12 + p * 20), x + 20 * u, y + 106 * u, 15 * u, "#ffffffcc", wf);
    rr(g, x + 16 * u, y + h - 120 * u, w - 32 * u, 76 * u, 38 * u, "#2c2c2ecc");
    const ctl = [[icon.mic, "#ffffff33"], [icon.video, "#ffffff33"], [icon.share, "#ffffff33"], [icon.phone, "#ff3b30"]];
    ctl.forEach(([ic, bg], i) => { const cx = x + 16 * u + (w - 32 * u) * ((i + 0.5) / ctl.length); g.fillStyle = bg; g.beginPath(); g.arc(cx, y + h - 82 * u, 25 * u, 0, 7); g.fill(); ic(g, cx, y + h - 82 * u, 22 * u, "#ffffff"); });
    return;
  }
  // a voice call / an incoming call: a blurred, dark background, the name, the buttons
  const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, "#3d4a5c"); gr.addColorStop(1, "#1c222b"); g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (spec.caller || android) avatar(g, x + w / 2 - 50 * u, y + 120 * u, 100 * u, { name: spec.name, avatar: spec.caller });
  txt(g, spec.name ?? "Unknown", x + w / 2, y + (spec.caller || android ? 270 : 170) * u, 34 * u, "#ffffff", wf, { align: "center", weight: 500 });
  txt(g, incoming ? spec.label ?? "mobile" : clock(spec.seconds ?? 12 + p * 20), x + w / 2, y + (spec.caller || android ? 306 : 210) * u, 17 * u, "#ffffffb3", wf, { align: "center" });
  if (incoming) {
    [["Decline", "#ff3b30", x + 88 * u], ["Accept", "#34c759", x + w - 88 * u]].forEach(([l, c, bx], i) => { g.fillStyle = c; g.beginPath(); g.arc(bx, y + h - 150 * u, 38 * u, 0, 7); g.fill();
      g.save(); g.translate(bx, y + h - 150 * u); if (!i) g.rotate(2.36); icon.phone(g, 0, 0, 32 * u, "#ffffff"); g.restore(); txt(g, l, bx, y + h - 92 * u, 15 * u, "#ffffff", wf, { align: "center" }); });
    txt(g, "Remind Me          Message", x + w / 2, y + h - 250 * u, 14 * u, "#ffffffb3", wf, { align: "center" });
  } else {
    [["mute", icon.mic], ["keypad", icon.dots], ["audio", icon.views], ["add call", icon.plus], ["FaceTime", icon.video], ["contacts", icon.user]].forEach(([l, ic], i) => { const cx = x + w / 2 + ((i % 3) - 1) * 104 * u, cy = y + h - 380 * u + Math.floor(i / 3) * 112 * u;
      g.fillStyle = "#ffffff2e"; g.beginPath(); g.arc(cx, cy, 36 * u, 0, 7); g.fill(); ic(g, cx, cy, 28 * u, "#ffffff"); txt(g, l, cx, cy + 54 * u, 13 * u, "#ffffff", wf, { align: "center" }); });
    g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(x + w / 2, y + h - 110 * u, 38 * u, 0, 7); g.fill(); g.save(); g.translate(x + w / 2, y + h - 110 * u); g.rotate(2.36); icon.phone(g, 0, 0, 32 * u, "#ffffff"); g.restore();
  }
}
