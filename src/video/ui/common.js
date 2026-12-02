// Shared pieces for the app screens (blockrig/video ui): platform fonts, rounded boxes, text wrapping, avatars and
// the small vector icons real apps use (hearts, ticks, verified badges, wifi, battery...). All drawn on a canvas 2D
// context; nothing here loads a file. Real apps' logos are not reproduced: brand names are drawn as text.

/** Font stacks per platform: the real UI font first, then what a Windows/Linux render machine has. */
export const FONTS = {
  windows: '"Segoe UI Variable Text", "Segoe UI", Tahoma, Arial, sans-serif',
  mac: '-apple-system, "SF Pro Text", "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif',
  linux: 'Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", Arial, sans-serif',
  android: 'Roboto, "Google Sans", "Noto Sans", "Segoe UI", Arial, sans-serif',
  ios: '-apple-system, "SF Pro Text", "Helvetica Neue", "Segoe UI", Arial, sans-serif',
  web: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  x: '"TwitterChirp", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  facebook: '"Segoe UI Historic", "Segoe UI", Helvetica, Arial, sans-serif',
  discord: '"gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif',
  reddit: '"IBM Plex Sans", "Noto Sans", Arial, sans-serif',
  monoWindows: '"Cascadia Mono", "Cascadia Code", Consolas, "Courier New", monospace',
  monoMac: 'Menlo, "SF Mono", Monaco, Consolas, "Courier New", monospace',
  monoLinux: '"Ubuntu Mono", "DejaVu Sans Mono", "Liberation Mono", Consolas, monospace',
  emoji: '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif',
};

export const font = (g, px, family, weight = 400) => { g.font = `${weight} ${Math.max(1, px)}px ${family}`; };
/** Fill a rounded rectangle (r: one radius or [tl, tr, br, bl]). */
export function rr(g, x, y, w, h, r, fill = null, stroke = null, lw = 1) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export const rect = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
export const line = (g, x1, y1, x2, y2, colour, lw = 1) => { g.strokeStyle = colour; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
/** Draw text at (x, y) (baseline middle by default); returns its width. */
export function txt(g, s, x, y, px, colour, family, { weight = 400, align = "left", base = "middle", maxW } = {}) {
  font(g, px, family, weight); g.fillStyle = colour; g.textAlign = align; g.textBaseline = base;
  if (maxW && g.measureText(s).width > maxW) { let t = s; while (t.length > 1 && g.measureText(t + "…").width > maxW) t = t.slice(0, -1); s = t + "…"; }
  g.fillText(s, x, y); return g.measureText(s).width;
}
/** Word-wrap `s` to `maxW` in the current font: the lines (an explicit "\n" breaks too). */
export function wrap(g, s, maxW) {
  const out = [];
  for (const para of String(s).split("\n")) {
    let cur = "";
    for (const w of para.split(" ")) {
      const t = cur ? cur + " " + w : w;
      if (g.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = w; }
    }
    out.push(cur);
  }
  return out;
}
/** Wrapped text block; returns its height. Words starting with @ or # (and URLs) take `link` colour. */
export function para(g, s, x, y, maxW, px, colour, family, { weight = 400, lh = 1.3, link = null, max = Infinity } = {}) {
  font(g, px, family, weight); g.textAlign = "left"; g.textBaseline = "top";
  const lines = wrap(g, s, maxW).slice(0, max);
  lines.forEach((l, i) => {
    let cx = x;
    for (const [j, w] of l.split(" ").entries()) {
      const word = (j ? " " : "") + w;
      g.fillStyle = link && /^[@#]|^https?:|\.(com|io|dev|org)\b/.test(w) ? link : colour;
      g.fillText(word, cx, y + i * px * lh); cx += g.measureText(word).width;
    }
  });
  return lines.length * px * lh;
}
const PALETTE = ["#f4511e", "#8e24aa", "#3949ab", "#00897b", "#c0ca33", "#fb8c00", "#d81b60", "#5e35b1", "#039be5", "#43a047"];
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
/** A round avatar: the picture if given (an image), else initials on a colour picked from the name. */
export function avatar(g, x, y, d, who = {}, { square = false, ring = null } = {}) {
  const name = typeof who === "string" ? who : who.name ?? "?", img = typeof who === "object" ? who.avatar : null;
  g.save(); g.beginPath(); if (square) g.roundRect(x, y, d, d, d * 0.18); else g.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); g.clip();
  if (img && img.width) { const k = Math.max(d / img.width, d / img.height); g.drawImage(img, x + (d - img.width * k) / 2, y + (d - img.height * k) / 2, img.width * k, img.height * k); }
  else { g.fillStyle = (typeof who === "object" && who.color) || PALETTE[hash(name) % PALETTE.length]; g.fillRect(x, y, d, d);
    const ini = name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
    txt(g, ini, x + d / 2, y + d / 2 + d * 0.02, d * 0.4, "#ffffff", FONTS.web, { weight: 600, align: "center" }); }
  g.restore();
  if (ring) { g.strokeStyle = ring; g.lineWidth = d * 0.06; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 + d * 0.06, 0, Math.PI * 2); g.stroke(); }
}
/** A picture inside a box: an image (cover-fitted), a draw function `(g, x, y, w, h)`, or a flat colour. */
export function media(g, m, x, y, w, h, r = 0) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  if (typeof m === "function") m(g, x, y, w, h);
  else if (m && m.width) { const k = Math.max(w / m.width, h / m.height); g.drawImage(m, x + (w - m.width * k) / 2, y + (h - m.height * k) / 2, m.width * k, m.height * k); }
  else { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, typeof m === "string" ? m : "#6a85b6"); gr.addColorStop(1, "#bac8e0"); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  g.restore();
}
/** 1234 -> "1,234"; 12300 -> "12.3K"; 4100000 -> "4.1M" (as social apps show counts). */
export const count = (n) => (typeof n === "string" ? n : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n.toLocaleString("en-US"));
/** How much of a list shows at p (0..1) when `reveal` is on: messages and terminal lines appear across a shot. */
export const shown = (n, p, reveal) => (reveal ? Math.max(1, Math.min(n, Math.ceil(p * n + 1e-6))) : n);

// ---------------------------------------------------------------- icons (stroke drawings, sized by s)
const stroke = (g, colour, lw) => { g.strokeStyle = colour; g.lineWidth = lw; g.lineCap = "round"; g.lineJoin = "round"; };
export const icon = {
  heart(g, x, y, s, colour, filled = false) {
    g.beginPath(); g.moveTo(x, y + s * 0.3);
    g.bezierCurveTo(x - s * 0.5, y - s * 0.15, x - s * 0.25, y - s * 0.5, x, y - s * 0.2);
    g.bezierCurveTo(x + s * 0.25, y - s * 0.5, x + s * 0.5, y - s * 0.15, x, y + s * 0.3);
    if (filled) { g.fillStyle = colour; g.fill(); } else { stroke(g, colour, s * 0.09); g.stroke(); }
  },
  bubble(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.ellipse(x, y - s * 0.02, s * 0.42, s * 0.34, 0, 0.75 * Math.PI, 2.6 * Math.PI); g.lineTo(x - s * 0.38, y + s * 0.36); g.closePath(); g.stroke(); },
  repost(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.3, y + s * 0.12); g.lineTo(x - s * 0.3, y - s * 0.2); g.lineTo(x + s * 0.2, y - s * 0.2); g.moveTo(x - s * 0.44, y - 0.0); g.lineTo(x - s * 0.3, y + s * 0.14); g.lineTo(x - s * 0.16, y);
    g.moveTo(x + s * 0.3, y - s * 0.12); g.lineTo(x + s * 0.3, y + s * 0.2); g.lineTo(x - s * 0.2, y + s * 0.2); g.moveTo(x + s * 0.44, y); g.lineTo(x + s * 0.3, y - s * 0.14); g.lineTo(x + s * 0.16, y); g.stroke(); },
  share(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x, y + s * 0.05); g.lineTo(x, y - s * 0.4); g.moveTo(x - s * 0.18, y - s * 0.22); g.lineTo(x, y - s * 0.4); g.lineTo(x + s * 0.18, y - s * 0.22); g.moveTo(x - s * 0.32, y - s * 0.05); g.lineTo(x - s * 0.32, y + s * 0.35); g.lineTo(x + s * 0.32, y + s * 0.35); g.lineTo(x + s * 0.32, y - s * 0.05); g.stroke(); },
  send(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.4, y - s * 0.32); g.lineTo(x + s * 0.42, y - s * 0.32); g.lineTo(x - s * 0.05, y + s * 0.4); g.lineTo(x - s * 0.12, y - s * 0.08); g.closePath(); g.moveTo(x - s * 0.12, y - s * 0.08); g.lineTo(x + s * 0.42, y - s * 0.32); g.stroke(); },
  bookmark(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.26, y + s * 0.4); g.lineTo(x - s * 0.26, y - s * 0.38); g.lineTo(x + s * 0.26, y - s * 0.38); g.lineTo(x + s * 0.26, y + s * 0.4); g.lineTo(x, y + s * 0.16); g.closePath(); g.stroke(); },
  views(g, x, y, s, colour) { g.fillStyle = colour; for (const [i, h] of [0.3, 0.55, 0.42, 0.8].entries()) g.fillRect(x - s * 0.36 + i * s * 0.22, y + s * 0.38 - s * h, s * 0.1, s * h); },
  thumb(g, x, y, s, colour, filled = false) { stroke(g, colour, s * 0.08); g.beginPath(); g.rect(x - s * 0.42, y - s * 0.05, s * 0.18, s * 0.42); g.moveTo(x - s * 0.2, y - s * 0.05); g.lineTo(x - s * 0.02, y - s * 0.42); g.quadraticCurveTo(x + s * 0.12, y - s * 0.44, x + s * 0.06, y - s * 0.12); g.lineTo(x + s * 0.36, y - s * 0.12); g.quadraticCurveTo(x + s * 0.46, y - s * 0.1, x + s * 0.4, y + s * 0.02); g.lineTo(x + s * 0.3, y + s * 0.37); g.lineTo(x - s * 0.2, y + s * 0.37); g.closePath(); if (filled) { g.fillStyle = colour; g.fill(); } else g.stroke(); },
  search(g, x, y, s, colour) { stroke(g, colour, s * 0.1); g.beginPath(); g.arc(x - s * 0.08, y - s * 0.08, s * 0.28, 0, Math.PI * 2); g.moveTo(x + s * 0.13, y + s * 0.13); g.lineTo(x + s * 0.38, y + s * 0.38); g.stroke(); },
  back(g, x, y, s, colour) { stroke(g, colour, s * 0.11); g.beginPath(); g.moveTo(x + s * 0.12, y - s * 0.32); g.lineTo(x - s * 0.2, y); g.lineTo(x + s * 0.12, y + s * 0.32); g.stroke(); },
  dots(g, x, y, s, colour, vertical = false) { g.fillStyle = colour; for (const k of [-1, 0, 1]) { g.beginPath(); g.arc(x + (vertical ? 0 : k * s * 0.28), y + (vertical ? k * s * 0.28 : 0), s * 0.08, 0, Math.PI * 2); g.fill(); } },
  phone(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.32, y - s * 0.3); g.quadraticCurveTo(x - s * 0.36, y + s * 0.1, x + s * 0.1, y + s * 0.36); g.lineTo(x + s * 0.32, y + s * 0.22); g.lineTo(x + s * 0.12, y + s * 0.02); g.lineTo(x, y + s * 0.12); g.quadraticCurveTo(x - s * 0.12, y + s * 0.02, x - s * 0.14, y - s * 0.08); g.lineTo(x - s * 0.04, y - s * 0.18); g.lineTo(x - s * 0.18, y - s * 0.4); g.closePath(); g.stroke(); },
  video(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.roundRect(x - s * 0.42, y - s * 0.24, s * 0.56, s * 0.48, s * 0.08); g.moveTo(x + s * 0.14, y - s * 0.06); g.lineTo(x + s * 0.42, y - s * 0.22); g.lineTo(x + s * 0.42, y + s * 0.22); g.lineTo(x + s * 0.14, y + s * 0.06); g.stroke(); },
  mic(g, x, y, s, colour) { g.fillStyle = colour; g.beginPath(); g.roundRect(x - s * 0.13, y - s * 0.4, s * 0.26, s * 0.5, s * 0.13); g.fill(); stroke(g, colour, s * 0.08); g.beginPath(); g.arc(x, y - s * 0.05, s * 0.26, 0, Math.PI); g.moveTo(x, y + s * 0.21); g.lineTo(x, y + s * 0.38); g.stroke(); },
  smile(g, x, y, s, colour) { stroke(g, colour, s * 0.08); g.beginPath(); g.arc(x, y, s * 0.38, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y + s * 0.02, s * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); g.fillStyle = colour; g.beginPath(); g.arc(x - s * 0.13, y - s * 0.1, s * 0.05, 0, 7); g.arc(x + s * 0.13, y - s * 0.1, s * 0.05, 0, 7); g.fill(); },
  clip(g, x, y, s, colour) { stroke(g, colour, s * 0.08); g.beginPath(); g.moveTo(x + s * 0.2, y - s * 0.1); g.lineTo(x - s * 0.12, y + s * 0.22); g.arc(x - s * 0.04, y + s * 0.3, s * 0.11, 0.75 * Math.PI, -0.25 * Math.PI, true); g.lineTo(x + s * 0.3, y - s * 0.06); g.arc(x + s * 0.18, y - s * 0.18, s * 0.17, 0.25 * Math.PI, 1.25 * Math.PI, true); g.lineTo(x - s * 0.3, y + s * 0.18); g.stroke(); },
  camera(g, x, y, s, colour) { stroke(g, colour, s * 0.08); g.beginPath(); g.roundRect(x - s * 0.4, y - s * 0.24, s * 0.8, s * 0.56, s * 0.1); g.moveTo(x - s * 0.15, y - s * 0.24); g.lineTo(x - s * 0.08, y - s * 0.36); g.lineTo(x + s * 0.08, y - s * 0.36); g.lineTo(x + s * 0.15, y - s * 0.24); g.stroke(); g.beginPath(); g.arc(x, y + s * 0.04, s * 0.15, 0, 7); g.stroke(); },
  plus(g, x, y, s, colour) { stroke(g, colour, s * 0.1); g.beginPath(); g.moveTo(x - s * 0.3, y); g.lineTo(x + s * 0.3, y); g.moveTo(x, y - s * 0.3); g.lineTo(x, y + s * 0.3); g.stroke(); },
  /** WhatsApp/Telegram ticks: 1 (sent), 2 (delivered), "read" (two, blue). */
  ticks(g, x, y, s, n, colour) { stroke(g, colour, s * 0.1); g.beginPath(); for (let i = 0; i < n; i++) { const o = i * s * 0.3; g.moveTo(x - s * 0.42 + o, y); g.lineTo(x - s * 0.24 + o, y + s * 0.2); g.lineTo(x + s * 0.12 + o, y - s * 0.22); } g.stroke(); },
  /** A verified badge: X's scalloped blue check (or gold / grey), Meta's round blue check. */
  verified(g, x, y, s, colour = "#1d9bf0", scalloped = true) {
    g.fillStyle = colour; g.beginPath();
    if (scalloped) for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, r = s * (i % 2 ? 0.42 : 0.5); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    else g.arc(x, y, s * 0.5, 0, Math.PI * 2);
    g.fill(); stroke(g, "#ffffff", s * 0.12); g.beginPath(); g.moveTo(x - s * 0.2, y + s * 0.01); g.lineTo(x - s * 0.05, y + s * 0.15); g.lineTo(x + s * 0.22, y - s * 0.14); g.stroke();
  },
  wifi(g, x, y, s, colour) { stroke(g, colour, s * 0.12); for (const r of [0.24, 0.42, 0.6]) { g.beginPath(); g.arc(x, y + s * 0.32, s * r, -Math.PI * 0.76, -Math.PI * 0.24); g.stroke(); } g.fillStyle = colour; g.beginPath(); g.arc(x, y + s * 0.3, s * 0.08, 0, Math.PI * 2); g.fill(); },
  signal(g, x, y, s, colour) { g.fillStyle = colour; for (let i = 0; i < 4; i++) rr(g, x - s * 0.45 + i * s * 0.26, y + s * 0.3 - s * (0.25 + i * 0.17), s * 0.18, s * (0.25 + i * 0.17), s * 0.05, colour); },
  battery(g, x, y, s, colour, level = 0.8, ios = true) {
    rr(g, x - s * 0.62, y - s * 0.28, s * 1.15, s * 0.56, s * (ios ? 0.16 : 0.06), null, colour + (ios ? "88" : ""), s * 0.07);
    rr(g, x - s * 0.55, y - s * 0.21, s * 1.01 * level, s * 0.42, s * 0.1, colour); rr(g, x + s * 0.57, y - s * 0.1, s * 0.07, s * 0.2, s * 0.03, colour + (ios ? "88" : ""));
  },
  close(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.3); g.lineTo(x + s * 0.3, y + s * 0.3); g.moveTo(x + s * 0.3, y - s * 0.3); g.lineTo(x - s * 0.3, y + s * 0.3); g.stroke(); },
  minimise(g, x, y, s, colour) { line(g, x - s * 0.3, y, x + s * 0.3, y, colour, s * 0.08); },
  maximise(g, x, y, s, colour) { stroke(g, colour, s * 0.08); g.beginPath(); g.roundRect(x - s * 0.28, y - s * 0.28, s * 0.56, s * 0.56, s * 0.08); g.stroke(); },
  home(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.02); g.lineTo(x, y - s * 0.38); g.lineTo(x + s * 0.36, y - s * 0.02); g.moveTo(x - s * 0.26, y - s * 0.1); g.lineTo(x - s * 0.26, y + s * 0.36); g.lineTo(x + s * 0.26, y + s * 0.36); g.lineTo(x + s * 0.26, y - s * 0.1); g.stroke(); },
  bell(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.moveTo(x - s * 0.3, y + s * 0.22); g.quadraticCurveTo(x - s * 0.24, y + s * 0.08, x - s * 0.24, y - s * 0.08); g.arc(x, y - s * 0.08, s * 0.24, Math.PI, 0); g.quadraticCurveTo(x + s * 0.24, y + s * 0.08, x + s * 0.3, y + s * 0.22); g.closePath(); g.moveTo(x - s * 0.08, y + s * 0.34); g.lineTo(x + s * 0.08, y + s * 0.34); g.stroke(); },
  user(g, x, y, s, colour) { stroke(g, colour, s * 0.09); g.beginPath(); g.arc(x, y - s * 0.14, s * 0.18, 0, 7); g.moveTo(x - s * 0.32, y + s * 0.38); g.quadraticCurveTo(x - s * 0.3, y + s * 0.08, x, y + s * 0.08); g.quadraticCurveTo(x + s * 0.3, y + s * 0.08, x + s * 0.32, y + s * 0.38); g.stroke(); },
};
