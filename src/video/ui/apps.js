// Phones, chat apps and social media, laid out as the real apps are (mobile, 390-point-wide layouts that scale with
// the area): iPhone and Android system bars; WhatsApp, Telegram, iMessage and Discord chats; X, Facebook, Instagram,
// LinkedIn and Reddit posts. Colours, spacing and UI details follow each app (MiniMock's themes, MIT, were the
// starting point for the chat colours). Brand names are text: no logos are reproduced. BlockRig extra.
import { FONTS, rr, rect, txt, line, para, wrap, font, avatar, media, icon, count, shown } from "./common.js";
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- phones
/** The system bars of a phone screen; returns the content area between them. */
export function phoneBars(g, x, y, w, h, spec) {
  const ios = spec.app !== "android", u = w / 390, dark = spec.dark ?? spec.screen?.dark, fg = spec.barColor ?? (dark ? "#ffffff" : "#000000");
  if (ios) {
    const top = 54 * u; // the Dynamic Island, the time at left, signal, wifi and battery at right
    rr(g, x + w / 2 - 63 * u, y + 11 * u, 126 * u, 37 * u, 18.5 * u, "#000000");
    // (the Camera app hides the status bar; the lock screen shows the carrier where the time would be)
    if (spec.statusBar !== false) { txt(g, spec.carrier ?? spec.time ?? "9:41", x + 52 * u, y + 30 * u, (spec.carrier ? 15 : 17) * u, fg, FONTS.ios, { weight: 600, align: "center" });
      icon.signal(g, x + w - 82 * u, y + 30 * u, 17 * u, fg); icon.wifi(g, x + w - 58 * u, y + 26 * u, 17 * u, fg); icon.battery(g, x + w - 30 * u, y + 30 * u, 22 * u, fg, spec.battery ?? 0.8, true); }
    if (spec.homeIndicator !== false) rr(g, x + w / 2 - 67 * u, y + h - 13 * u, 134 * u, 5 * u, 2.5 * u, fg);
    return { x, y: y + top, w, h: h - top - 34 * u };
  }
  const top = 32 * u; // Android: time at left, icons at right; gesture navigation pill at the bottom
  txt(g, spec.time ?? "9:41", x + 20 * u, y + top / 2 + 2 * u, 14 * u, fg, FONTS.android, { weight: 500 });
  icon.battery(g, x + w - 24 * u, y + top / 2 + 2 * u, 14 * u, fg, spec.battery ?? 0.8, false); icon.signal(g, x + w - 52 * u, y + top / 2 + 2 * u, 13 * u, fg); icon.wifi(g, x + w - 74 * u, y + top / 2 - 1 * u, 14 * u, fg);
  rr(g, x + w / 2 - 54 * u, y + h - 12 * u, 108 * u, 4 * u, 2 * u, fg);
  return { x, y: y + top, w, h: h - top - 24 * u };
}

// ---------------------------------------------------------------- chats
export const CHAT = {
  whatsapp: { bar: "#ffffff", barDark: "#1f2c34", barFg: "#000000", bg: "#efeae2", bgDark: "#0b141a", sent: "#d9fdd3", sentDark: "#005c4b", recv: "#ffffff", recvDark: "#202c33", time: "#667781", read: "#53bdeb", accent: "#25d366", r: 7.5, tail: true, font: FONTS.android },
  telegram: { bar: "#517da2", barDark: "#212d3b", barFg: "#ffffff", bg: "#99ba92", bgDark: "#0e1621", sent: "#effdde", sentDark: "#2b5278", recv: "#ffffff", recvDark: "#182533", time: "#6ba478", read: "#4fae4e", accent: "#3390ec", r: 15, tail: true, font: FONTS.android },
  imessage: { bar: "#f6f6f6", barDark: "#1c1c1e", barFg: "#000000", bg: "#ffffff", bgDark: "#000000", sent: "#007aff", sentDark: "#0a84ff", recv: "#e9e9eb", recvDark: "#262628", time: "#8e8e93", read: "#8e8e93", accent: "#007aff", r: 18, tail: true, font: FONTS.ios },
};
export function doodles(g, x, y, w, h, colour, seed = 3) { // WhatsApp's and Telegram's patterned wallpapers (a light scatter of shapes)
  // sized by the shorter side and as dense on a wide desktop pane as on a phone; faint, as in the apps
  const m = Math.min(w, h), n = Math.min(500, Math.round((w * h) / (m * 0.11) ** 2));
  g.save(); g.globalAlpha = 0.06; g.strokeStyle = colour; g.lineWidth = Math.max(1, m / 320);
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { const cx = x + rnd() * w, cy = y + rnd() * h, r = m * (0.01 + rnd() * 0.016); g.beginPath();
    if (i % 3 === 0) g.arc(cx, cy, r, 0, 7); else if (i % 3 === 1) g.rect(cx - r, cy - r, r * 2, r * 2); else { g.moveTo(cx - r, cy + r); g.lineTo(cx, cy - r); g.lineTo(cx + r, cy + r); g.closePath(); } g.stroke(); }
  g.restore();
}
/**
 * A chat app: `{ app: "whatsapp" | "telegram" | "imessage" | "discord", title, status, avatar, messages: [{ from:
 * "me" | name, text, time, read, image }], typing, dark, reveal }`. Messages appear across p with `reveal`.
 */
export function chat(g, x, y, w, h, spec, p = 0) {
  if (spec.app === "discord") return discord(g, x, y, w, h, spec, p);
  const T = CHAT[spec.app] ?? CHAT.whatsapp, dark = spec.dark, u = spec.u ?? (w / 390) * (spec.zoom ?? 1), F = spec.pane ? FONTS.web : T.font, ios = spec.app === "imessage", pane = !!spec.pane; // pane: the conversation of WhatsApp Web / Telegram Desktop
  rect(g, x, y, w, h, dark ? T.bgDark : T.bg);
  if (spec.app === "telegram" && !dark) { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, "#d4e9a7"); gr.addColorStop(0.5, "#8fc1a6"); gr.addColorStop(1, "#c8db92"); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  if (spec.app !== "imessage") doodles(g, x, y, w, h, dark ? "#ffffff" : "#000000");
  // the header
  const barH = (ios ? 96 : pane ? 59 : 56) * u, fg = pane ? (dark ? "#e9edef" : "#111b21") : dark ? "#e9edef" : T.barFg;
  rect(g, x, y, w, barH, pane ? (dark ? (spec.app === "whatsapp" ? "#202c33" : "#17212b") : spec.app === "whatsapp" ? "#f0f2f5" : "#ffffff") : dark ? T.barDark : T.bar);
  if (pane) { avatar(g, x + 16 * u, y + barH / 2 - 20 * u, 40 * u, { name: spec.title, avatar: spec.avatar }); txt(g, spec.title ?? "", x + 68 * u, y + barH / 2 - 9 * u, 16 * u, fg, F, { weight: spec.app === "telegram" ? 600 : 400 });
    txt(g, spec.typing ? "typing…" : spec.status ?? (spec.app === "telegram" ? "last seen recently" : "click here for contact info"), x + 68 * u, y + barH / 2 + 11 * u, 13 * u, dark ? "#8696a0" : "#667781", F);
    icon.video(g, x + w - 110 * u, y + barH / 2, 22 * u, dark ? "#aebac1" : "#54656f"); icon.search(g, x + w - 66 * u, y + barH / 2, 18 * u, dark ? "#aebac1" : "#54656f"); icon.dots(g, x + w - 26 * u, y + barH / 2, 18 * u, dark ? "#aebac1" : "#54656f", true); }
  else { if (!ios && spec.app === "whatsapp") line(g, x, y + barH, x + w, y + barH, dark ? "#222d34" : "#e9edef", u);
  if (ios) { icon.back(g, x + 18 * u, y + 34 * u, 20 * u, T.accent); avatar(g, x + w / 2 - 25 * u, y + 8 * u, 50 * u, { name: spec.title, avatar: spec.avatar });
    txt(g, (spec.title ?? "") + "  ›", x + w / 2, y + 76 * u, 12 * u, dark ? "#ffffff" : "#000000", F, { align: "center" }); icon.video(g, x + w - 30 * u, y + 34 * u, 22 * u, T.accent); line(g, x, y + barH, x + w, y + barH, dark ? "#2c2c2e" : "#d6d6d6", u); }
  else { icon.back(g, x + 18 * u, y + barH / 2, 20 * u, fg); avatar(g, x + 36 * u, y + barH / 2 - 19 * u, 38 * u, { name: spec.title, avatar: spec.avatar });
    txt(g, spec.title ?? "", x + 84 * u, y + barH / 2 - 8 * u, 17 * u, fg, F, { weight: 500, maxW: w * 0.45 });
    txt(g, spec.typing ? "typing…" : spec.status ?? (spec.app === "telegram" ? "last seen recently" : "online"), x + 84 * u, y + barH / 2 + 12 * u, 13 * u, spec.app === "telegram" ? (dark ? "#7f91a4" : "#d4e3f1") : dark ? "#8696a0" : "#667781", F, { maxW: w * 0.45 });
    if (spec.app === "whatsapp") { icon.video(g, x + w - 110 * u, y + barH / 2, 22 * u, fg); icon.phone(g, x + w - 66 * u, y + barH / 2, 20 * u, fg); }
    else icon.phone(g, x + w - 62 * u, y + barH / 2, 20 * u, fg);
    icon.dots(g, x + w - 20 * u, y + barH / 2, 18 * u, fg, true); }
  }
  // the input bar
  const inH = (ios ? 52 : pane ? 62 : 60) * u, iy = y + h - inH;
  if (pane) { const ic = dark ? "#8696a0" : "#54656f"; rect(g, x, iy, w, inH, dark ? (spec.app === "whatsapp" ? "#202c33" : "#17212b") : spec.app === "whatsapp" ? "#f0f2f5" : "#ffffff");
    if (spec.app === "whatsapp") { icon.smile(g, x + 28 * u, iy + inH / 2, 22 * u, ic); icon.plus(g, x + 64 * u, iy + inH / 2, 20 * u, ic); rr(g, x + 88 * u, iy + 11 * u, w - 150 * u, 40 * u, 8 * u, dark ? "#2a3942" : "#ffffff"); txt(g, "Type a message", x + 104 * u, iy + inH / 2, 15 * u, dark ? "#8696a0" : "#667781", F); icon.mic(g, x + w - 32 * u, iy + inH / 2, 20 * u, ic); }
    else { icon.clip(g, x + 28 * u, iy + inH / 2, 22 * u, ic); txt(g, "Write a message...", x + 56 * u, iy + inH / 2, 15 * u, "#8696a0", F); icon.smile(g, x + w - 68 * u, iy + inH / 2, 22 * u, ic); icon.mic(g, x + w - 30 * u, iy + inH / 2, 20 * u, ic); line(g, x, iy, x + w, iy, dark ? "#0e1621" : "#e7e7e7", u); } }
  else if (ios) { rect(g, x, iy, w, inH, dark ? "#000000" : "#ffffff"); icon.plus(g, x + 24 * u, iy + inH / 2, 20 * u, "#8e8e93"); rr(g, x + 46 * u, iy + 10 * u, w - 60 * u, inH - 20 * u, (inH - 20 * u) / 2, null, dark ? "#3a3a3c" : "#c6c6c8", 1.2 * u);
    txt(g, "iMessage", x + 60 * u, iy + inH / 2, 16 * u, "#8e8e93", F); icon.mic(g, x + w - 32 * u, iy + inH / 2, 18 * u, "#8e8e93"); }
  else { rr(g, x + 6 * u, iy + 8 * u, w - 64 * u, 46 * u, 23 * u, dark ? "#1f2c34" : "#ffffff"); icon.smile(g, x + 28 * u, iy + 31 * u, 22 * u, dark ? "#8696a0" : "#54656f");
    txt(g, spec.app === "telegram" ? "Message" : "Message", x + 50 * u, iy + 31 * u, 17 * u, dark ? "#8696a0" : "#8696a0", F);
    icon.clip(g, x + w - 120 * u, iy + 31 * u, 22 * u, dark ? "#8696a0" : "#54656f"); icon.camera(g, x + w - 86 * u, iy + 31 * u, 20 * u, dark ? "#8696a0" : "#54656f");
    g.fillStyle = spec.app === "telegram" ? T.accent : "#00a884"; g.beginPath(); g.arc(x + w - 29 * u, iy + 31 * u, 23 * u, 0, 7); g.fill(); icon.mic(g, x + w - 29 * u, iy + 31 * u, 18 * u, "#ffffff"); }
  // the messages, newest at the bottom
  const msgs = spec.messages ?? [], n = shown(msgs.length, p, spec.reveal), px = (ios ? 17 : pane ? 14.2 : 16) * u, maxW = pane ? Math.min(w * 0.65, 520 * u) : w * 0.74;
  const laid = msgs.slice(0, n).map((m) => {
    font(g, px, F, 400); const lines = m.image ? [] : wrap(g, m.text ?? "", maxW - 24 * u - (ios ? 0 : 50 * u));
    const tw = Math.max(...lines.map((l) => g.measureText(l).width), 0), group = spec.app === "telegram" || spec.app === "whatsapp";
    const bw = m.image ? maxW * 0.86 : Math.min(maxW, tw + 24 * u + (ios ? 0 : 52 * u)), bh = m.image ? maxW * 0.66 : lines.length * px * 1.28 + (ios ? 16 : 22) * u + (group && m.from !== "me" && spec.group ? 18 * u : 0);
    return { m, lines, bw, bh };
  });
  let cy = iy - 10 * u;
  g.save(); g.beginPath(); g.rect(x, y + barH, w, iy - y - barH); g.clip();
  for (let i = laid.length - 1; i >= 0 && cy > y + barH; i--) {
    const { m, lines, bw, bh } = laid[i], me = m.from === "me", bx = me ? x + w - bw - 10 * u : x + 10 * u, by = cy - bh;
    const col = me ? (dark ? T.sentDark : T.sent) : dark ? T.recvDark : T.recv, text = ios && me ? "#ffffff" : dark ? "#e9edef" : "#111b21";
    g.save(); g.shadowColor = ios ? "transparent" : "rgba(0,0,0,0.13)"; g.shadowBlur = 1.5 * u; g.shadowOffsetY = 1 * u; rr(g, bx, by, bw, bh, T.r * u, col); g.restore();
    if (T.tail && (i === laid.length - 1 || laid[i + 1]?.m.from !== m.from)) { g.fillStyle = col; g.beginPath(); // the tail on the last bubble of a run
      if (me) { g.moveTo(bx + bw - 10 * u, by + bh - (ios ? 16 : bh) * (ios ? 1 : 0) - (ios ? 0 : 0)); g.lineTo(bx + bw + 7 * u, ios ? by + bh + 1 * u : by); g.lineTo(bx + bw - 6 * u, ios ? by + bh - 10 * u : by + 12 * u); }
      else { g.moveTo(bx + 10 * u, ios ? by + bh - 16 * u : by); g.lineTo(bx - 7 * u, ios ? by + bh + 1 * u : by); g.lineTo(bx + 6 * u, ios ? by + bh - 10 * u : by + 12 * u); } g.fill(); }
    let ty = by + (ios ? 8 : 6) * u;
    if (spec.group && !me && !ios) { txt(g, m.from, bx + 12 * u, ty + 8 * u, 13 * u, ["#e542a3", "#1f7aec", "#d96c00", "#35a853"][m.from.length % 4], F, { weight: 500 }); ty += 18 * u; }
    if (m.image) media(g, m.image, bx + 4 * u, by + 4 * u, bw - 8 * u, bh - 8 * u, (T.r - 3) * u);
    else lines.forEach((l, k) => txt(g, l, bx + 12 * u, ty + k * px * 1.28 + px * 0.62, px, text, F));
    if (!ios) { // the time inside the bubble, and ticks on mine
      const tcol = me && spec.app === "telegram" ? T.time : dark ? "#8696a0" : "#667781", tx = bx + bw - (me ? 30 : 10) * u;
      txt(g, m.time ?? "9:41", tx, by + bh - 10 * u, 11 * u, m.image ? "#ffffff" : tcol, F, { align: "right" });
      if (me) icon.ticks(g, bx + bw - 16 * u, by + bh - 11 * u, 13 * u, m.read === false ? 1 : 2, m.read === false ? tcol : spec.app === "telegram" ? T.read : T.read);
    }
    cy = by - (laid[i - 1]?.m.from === m.from ? 3 : 10) * u;
    if (ios && i === laid.length - 1 && me && m.read !== false) txt(g, m.read ?? "Delivered", bx + bw, by + bh + 12 * u, 11 * u, "#8e8e93", F, { align: "right" });
  }
  g.restore();
}
/** Discord, desktop-style message list: avatar, coloured name, "Today at" timestamp, messages grouped by author. */
export function discord(g, x, y, w, h, spec, p) {
  const u = spec.u ?? (h > w ? w / 470 : w / 900) * (spec.zoom ?? 1), F = FONTS.discord, light = spec.theme === "light", bg = light ? "#ffffff" : "#313338", fg = light ? "#313338" : "#dbdee1"; // Discord is dark unless theme: "light"
  rect(g, x, y, w, h, bg); const head = 48 * u; rect(g, x, y, w, head, bg); line(g, x, y + head, x + w, y + head, "#1f2023", 1.5 * u);
  txt(g, "#", x + 18 * u, y + head / 2, 24 * u, "#80848e", F, { weight: 500 }); txt(g, spec.title ?? "general", x + 40 * u, y + head / 2, 16 * u, "#f2f3f5", F, { weight: 600 });
  const inH = 68 * u; rr(g, x + 16 * u, y + h - inH + 8 * u, w - 32 * u, 44 * u, 8 * u, "#383a40"); icon.plus(g, x + 40 * u, y + h - inH + 30 * u, 16 * u, "#b5bac1");
  txt(g, `Message #${spec.title ?? "general"}`, x + 64 * u, y + h - inH + 30 * u, 15 * u, "#6d6f78", F);
  const msgs = spec.messages ?? [], n = shown(msgs.length, p, spec.reveal), px = 16 * u, col = (name) => ["#f47b67", "#e9a645", "#5bc0eb", "#a17ef0", "#57f287", "#eb459e"][name.length % 6];
  const blocks = []; for (const m of msgs.slice(0, n)) { const last = blocks[blocks.length - 1]; if (last && last.from === m.from) last.items.push(m); else blocks.push({ from: m.from, time: m.time, avatar: m.avatar, color: m.color, items: [m] }); }
  font(g, px, F); const H = blocks.map((b) => 26 * u + b.items.reduce((a, m) => a + wrap(g, m.text ?? "", w - 110 * u).length * px * 1.35, 0) + 14 * u);
  let cy = y + h - inH - 8 * u;
  g.save(); g.beginPath(); g.rect(x, y + head, w, h - head - inH); g.clip();
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i], by = cy - H[i]; avatar(g, x + 16 * u, by + 4 * u, 40 * u, { name: b.from, avatar: b.avatar });
    const nw = txt(g, b.from === "me" ? spec.me ?? "you" : b.from, x + 72 * u, by + 14 * u, px, b.color ?? col(b.from), F, { weight: 600 });
    txt(g, b.time ?? "Today at 9:41 AM", x + 80 * u + nw, by + 15 * u, 12 * u, "#949ba4", F);
    let ty = by + 28 * u; for (const m of b.items) { ty += para(g, m.text ?? "", x + 72 * u, ty, w - 110 * u, px, fg, F, { link: "#00a8fc" }); }
    cy = by;
  }
  g.restore();
}

// ---------------------------------------------------------------- social media
const SOCIAL_BAR = {
  x: (g, x, y, w, u, dark) => { const fg = dark ? "#ffffff" : "#000000"; avatar(g, x + 16 * u, y + 12 * u, 32 * u, "Me"); txt(g, "𝕏", x + w / 2, y + 28 * u, 26 * u, fg, FONTS.x, { align: "center", weight: 700 });
    txt(g, "For you", x + w * 0.25, y + 76 * u, 15 * u, fg, FONTS.x, { align: "center", weight: 700 }); txt(g, "Following", x + w * 0.75, y + 76 * u, 15 * u, dark ? "#999999" : "#666666", FONTS.x, { align: "center", weight: 500 });
    rr(g, x + w * 0.25 - 28 * u, y + 94 * u, 56 * u, 4 * u, 2 * u, "#1d9bf0"); line(g, x, y + 98 * u, x + w, y + 98 * u, dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)", u); return 98 * u; },
  facebook: (g, x, y, w, u, dark) => { txt(g, "facebook", x + 14 * u, y + 26 * u, 28 * u, dark ? "#e4e6eb" : "#0866ff", FONTS.facebook, { weight: 700 }); // the wordmark as plain text
    for (const [i, f] of [icon.plus, icon.search, icon.bubble].entries()) { g.fillStyle = dark ? "#3a3b3c" : "#e4e6eb"; g.beginPath(); g.arc(x + w - 30 * u - i * 46 * u, y + 26 * u, 18 * u, 0, 7); g.fill(); f(g, x + w - 30 * u - i * 46 * u, y + 26 * u, 18 * u, dark ? "#e4e6eb" : "#050505"); }
    line(g, x, y + 54 * u, x + w, y + 54 * u, dark ? "#3e4042" : "#ced0d4", u); return 54 * u; },
  instagram: (g, x, y, w, u, dark) => { txt(g, "Instagram", x + 16 * u, y + 26 * u, 26 * u, dark ? "#f5f5f5" : "#000000", '"Billabong", "Brush Script MT", "Segoe Script", cursive', { weight: 400 });
    icon.heart(g, x + w - 66 * u, y + 26 * u, 24 * u, dark ? "#f5f5f5" : "#000"); icon.send(g, x + w - 24 * u, y + 26 * u, 22 * u, dark ? "#f5f5f5" : "#000"); return 52 * u; },
  linkedin: (g, x, y, w, u, dark) => { avatar(g, x + 12 * u, y + 10 * u, 32 * u, "Me"); rr(g, x + 54 * u, y + 10 * u, w - 110 * u, 32 * u, 4 * u, dark ? "#38434f" : "#edf3f8");
    icon.search(g, x + 72 * u, y + 26 * u, 16 * u, dark ? "#ffffffaa" : "#000000aa"); txt(g, "Search", x + 88 * u, y + 26 * u, 15 * u, dark ? "#ffffffaa" : "#00000099", FONTS.web); icon.bubble(g, x + w - 26 * u, y + 26 * u, 22 * u, dark ? "#ffffffcc" : "#000000bb");
    line(g, x, y + 52 * u, x + w, y + 52 * u, dark ? "#38434f" : "#e8e8e8", u); return 52 * u; },
  reddit: (g, x, y, w, u, dark) => { g.fillStyle = "#ff4500"; g.beginPath(); g.arc(x + 30 * u, y + 26 * u, 15 * u, 0, 7); g.fill(); txt(g, "reddit", x + 52 * u, y + 26 * u, 21 * u, dark ? "#d7dadc" : "#1a1a1b", FONTS.reddit, { weight: 700 });
    icon.search(g, x + w - 66 * u, y + 26 * u, 20 * u, dark ? "#d7dadc" : "#1a1a1b"); avatar(g, x + w - 44 * u, y + 12 * u, 28 * u, "Me"); line(g, x, y + 52 * u, x + w, y + 52 * u, dark ? "#343536" : "#edeff1", u); return 52 * u; },
};
/**
 * A social media feed with one or more posts, as the app shows them: `{ app: "x" | "facebook" | "instagram" |
 * "linkedin" | "reddit", post: {...} or posts: [...], dark, bar: false (no app bar) }`. A post: `{ name, handle,
 * avatar, verified, time, text, image (an image or a draw function), likes, comments, shares/reposts, views,
 * headline (LinkedIn), subreddit, title (Reddit), liked }`. With `reveal`, the counts grow across p.
 */
export function social(g, x, y, w, h, spec, p = 0) {
  const app = spec.app, u = (w / 390) * (spec.zoom ?? 1), dark = spec.dark, bg = { x: dark ? "#000000" : "#ffffff", facebook: dark ? "#18191a" : "#c9ccd1", instagram: dark ? "#000000" : "#ffffff", linkedin: dark ? "#000000" : "#f4f2ee", reddit: dark ? "#030303" : "#ffffff" }[app] ?? "#fff";
  rect(g, x, y, w, h, bg); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  let cy = y; if (spec.bar !== false && SOCIAL_BAR[app]) { rect(g, x, y, w, 56 * u, app === "facebook" ? (dark ? "#242526" : "#ffffff") : bg); cy += SOCIAL_BAR[app](g, x, y, w, u, dark); }
  const grow = (n) => (spec.reveal && typeof n === "number" ? Math.round(n * Math.min(1, p * 1.2)) : n);
  for (const post of spec.posts ?? [spec.post ?? {}]) { if (cy > y + h) break; cy += POST[app](g, x, cy, w, u, post, dark, grow) + (app === "facebook" || app === "linkedin" ? 8 * u : 0); }
  g.restore();
}
export const POST = {
  x(g, x, y, w, u, P, dark, grow) {
    const fg = dark ? "#ffffff" : "#000000", mute = dark ? "#999999" : "#666666", F = FONTS.x, tx = x + 68 * u, tw = w - 84 * u; // measured on x.com, 2026
    avatar(g, x + 16 * u, y + 12 * u, 40 * u, P);
    let nx = tx + txt(g, P.name ?? "Name", tx, y + 22 * u, 15 * u, fg, F, { weight: 700, maxW: tw * 0.5 });
    if (P.verified) { icon.verified(g, nx + 10 * u, y + 22 * u, 17 * u, P.verified === "gold" ? "#e2b719" : P.verified === "grey" ? "#829aab" : "#1d9bf0"); nx += 20 * u; }
    txt(g, `@${P.handle ?? "handle"} · ${P.time ?? "2h"}`, nx + 4 * u, y + 22 * u, 15 * u, mute, F, { maxW: tx + tw - nx - 30 * u }); icon.dots(g, x + w - 22 * u, y + 22 * u, 16 * u, mute);
    let cy = y + 36 * u; cy += para(g, P.text ?? "", tx, cy, tw, 15 * u, fg, F, { link: "#1d9bf0", lh: 1.33 });
    if (P.image) { cy += 10 * u; const ih = tw * (P.imageRatio ?? 0.56); media(g, P.image, tx, cy, tw, ih, 16 * u); rr(g, tx, cy, tw, ih, 16 * u, null, dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)", u); cy += ih; }
    cy += 22 * u; const acts = [[icon.bubble, P.comments ?? 12], [icon.repost, P.reposts ?? P.shares ?? 34], [icon.heart, P.likes ?? 256], [icon.views, P.views ?? 12300]];
    acts.forEach(([f, n], i) => { const ax = tx + i * (tw / 4.6), liked = i === 2 && P.liked; f(g, ax + 8 * u, cy, 17 * u, liked ? "#f91880" : mute, liked); txt(g, count(grow(n)), ax + 22 * u, cy, 13 * u, liked ? "#f91880" : mute, F); });
    icon.bookmark(g, x + w - 52 * u, cy, 17 * u, mute); icon.share(g, x + w - 24 * u, cy, 17 * u, mute);
    cy += 20 * u; line(g, x, cy, x + w, cy, dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)", u); return cy - y;
  },
  facebook(g, x, y, w, u, P, dark, grow) {
    const fg = dark ? "#e4e6eb" : "#050505", mute = dark ? "#b0b3b8" : "#65676b", F = FONTS.facebook, card = dark ? "#242526" : "#ffffff";
    let cy = y + 12 * u; const start = y; rect(g, x, y, w, 2000 * u, card);
    avatar(g, x + 12 * u, cy, 40 * u, P); let nx = x + 60 * u + txt(g, P.name ?? "Name", x + 60 * u, cy + 12 * u, 15 * u, fg, F, { weight: 600, maxW: w * 0.6 });
    if (P.verified) icon.verified(g, nx + 10 * u, cy + 12 * u, 14 * u, "#0866ff", false);
    txt(g, `${P.time ?? "2h"} · 🌐`, x + 60 * u, cy + 31 * u, 13 * u, mute, F); icon.dots(g, x + w - 52 * u, cy + 16 * u, 16 * u, mute); icon.close(g, x + w - 20 * u, cy + 16 * u, 14 * u, mute);
    cy += 52 * u; cy += para(g, P.text ?? "", x + 12 * u, cy, w - 24 * u, 15 * u, fg, F, { link: "#0866ff" }) + 8 * u;
    if (P.image) { const ih = w * (P.imageRatio ?? 0.75); media(g, P.image, x, cy, w, ih, 0); cy += ih; }
    cy += 10 * u; // reactions: like, love, haha bubbles and the count; comments and shares at right
    [["#0866ff", "👍"], ["#f33e58", "❤️"], ["#f7b125", "😆"]].forEach(([c, e], i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 22 * u + i * 14 * u, cy + 10 * u, 9 * u, 0, 7); g.fill(); g.strokeStyle = card; g.lineWidth = 2 * u; g.stroke(); txt(g, e, x + 22 * u + i * 14 * u, cy + 10.5 * u, 10 * u, "#fff", FONTS.emoji, { align: "center" }); });
    txt(g, count(grow(P.likes ?? 1200)), x + 62 * u, cy + 10 * u, 15 * u, mute, F);
    txt(g, `${plural(grow(P.comments ?? 34), "comment")}  ${plural(grow(P.shares ?? 5), "share")}`, x + w - 12 * u, cy + 10 * u, 15 * u, mute, F, { align: "right" });
    cy += 26 * u; line(g, x + 12 * u, cy, x + w - 12 * u, cy, dark ? "#3e4042" : "#ced0d4", u);
    [[icon.thumb, "Like"], [icon.bubble, "Comment"], [icon.share, "Share"]].forEach(([f, l], i) => { const bx = x + (w / 3) * (i + 0.5); f(g, bx - 30 * u, cy + 22 * u, 18 * u, P.liked && i === 0 ? "#0866ff" : mute, P.liked && i === 0); txt(g, l, bx - 16 * u, cy + 22 * u, 15 * u, P.liked && i === 0 ? "#0866ff" : mute, F, { weight: 600 }); });
    cy += 44 * u; rect(g, x, cy, w, 2000 * u, dark ? "#18191a" : "#c9ccd1"); return cy - start;
  },
  instagram(g, x, y, w, u, P, dark, grow) {
    const fg = dark ? "#f5f5f5" : "#000000", mute = dark ? "#a8a8a8" : "#737373", F = FONTS.web; let cy = y + 8 * u;
    const ring = g.createLinearGradient(x + 12 * u, cy + 34 * u, x + 46 * u, cy); ring.addColorStop(0, "#feda75"); ring.addColorStop(0.35, "#fa7e1e"); ring.addColorStop(0.65, "#d62976"); ring.addColorStop(1, "#962fbf");
    g.fillStyle = ring; g.beginPath(); g.arc(x + 29 * u, cy + 17 * u, 17 * u, 0, 7); g.fill(); g.fillStyle = dark ? "#000" : "#fff"; g.beginPath(); g.arc(x + 29 * u, cy + 17 * u, 15 * u, 0, 7); g.fill(); avatar(g, x + 15.5 * u, cy + 3.5 * u, 27 * u, P);
    let nx = x + 54 * u + txt(g, P.handle ?? P.name ?? "username", x + 54 * u, cy + (P.location ? 10 : 17) * u, 14 * u, fg, F, { weight: 600 }); if (P.verified) icon.verified(g, nx + 9 * u, cy + (P.location ? 10 : 17) * u, 13 * u, "#0095f6", true);
    if (P.location) txt(g, P.location, x + 54 * u, cy + 26 * u, 12 * u, fg, F); icon.dots(g, x + w - 20 * u, cy + 17 * u, 15 * u, fg);
    cy += 42 * u; const ih = w * (P.imageRatio ?? 1.25); media(g, P.image ?? "#c13584", x, cy, w, ih, 0); cy += ih + 22 * u;
    icon.heart(g, x + 22 * u, cy, 24 * u, P.liked ? "#ff3040" : fg, P.liked); icon.bubble(g, x + 60 * u, cy, 23 * u, fg); icon.send(g, x + 98 * u, cy, 22 * u, fg); icon.bookmark(g, x + w - 22 * u, cy, 23 * u, fg);
    cy += 26 * u; txt(g, `${count(grow(P.likes ?? 1234))} likes`, x + 14 * u, cy, 14 * u, fg, F, { weight: 600 }); cy += 12 * u;
    { // the caption: the handle in bold, the text flowing on after it (first line shorter), at most three lines
      const hw = txt(g, (P.handle ?? "username") + " ", x + 14 * u, cy + 8 * u, 14 * u, fg, F, { weight: 600 }), cw = w - 28 * u, link = dark ? "#e0f1ff" : "#00376b";
      font(g, 14 * u, F, 400); const words = String(P.text ?? "").split(" "), lines = [[]]; let lw = hw;
      for (const wd of words) { const ww = g.measureText(wd + " ").width; if (lw + ww > cw && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(wd); lw += ww; }
      lines.slice(0, 3).forEach((l, i) => { let lx = x + 14 * u + (i ? 0 : hw); for (const wd of l) lx += txt(g, wd + " ", lx, cy + 8 * u + i * 18 * u, 14 * u, /^[@#]/.test(wd) ? link : fg, F); });
      cy += Math.min(3, lines.length) * 18 * u; }
    txt(g, `View all ${plural(grow(P.comments ?? 56), "comment")}`, x + 14 * u, cy + 10 * u, 14 * u, mute, F); txt(g, P.time ?? "2 hours ago", x + 14 * u, cy + 30 * u, 12 * u, mute, F);
    return cy + 46 * u - y;
  },
  linkedin(g, x, y, w, u, P, dark, grow) {
    const fg = dark ? "#ffffffe6" : "#000000e6", mute = dark ? "#ffffff99" : "#00000099", F = FONTS.web, card = dark ? "#1b1f23" : "#ffffff"; const start = y; rect(g, x, y, w, 2000 * u, card);
    let cy = y + 12 * u; avatar(g, x + 12 * u, cy, 48 * u, P);
    const nx = x + 70 * u + txt(g, P.name ?? "Name", x + 70 * u, cy + 9 * u, 14 * u, fg, F, { weight: 600, maxW: w * 0.5 }); txt(g, ` • ${P.degree ?? "1st"}`, nx, cy + 9 * u, 14 * u, mute, F);
    txt(g, P.headline ?? "Security Researcher", x + 70 * u, cy + 27 * u, 12 * u, mute, F, { maxW: w - 130 * u }); txt(g, `${P.time ?? "2h"} • 🌐`, x + 70 * u, cy + 43 * u, 12 * u, mute, F);
    txt(g, "+ Follow", x + w - 14 * u, cy + 10 * u, 15 * u, dark ? "#71b7fb" : "#0a66c2", F, { weight: 600, align: "right" });
    cy += 64 * u; cy += para(g, P.text ?? "", x + 14 * u, cy, w - 28 * u, 14 * u, fg, F, { link: dark ? "#71b7fb" : "#0a66c2", max: P.more === false ? Infinity : 4 }) + 8 * u;
    if (P.image) { const ih = w * (P.imageRatio ?? 0.6); media(g, P.image, x, cy, w, ih, 0); cy += ih; }
    cy += 12 * u; [["#378fe9", "👍"], ["#df704d", "❤️"], ["#6dae4f", "👏"]].forEach(([c, e], i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 22 * u + i * 12 * u, cy + 8 * u, 8 * u, 0, 7); g.fill(); g.strokeStyle = card; g.lineWidth = 1.5 * u; g.stroke(); txt(g, e, x + 22 * u + i * 12 * u, cy + 8.5 * u, 9 * u, "#fff", FONTS.emoji, { align: "center" }); });
    txt(g, count(grow(P.likes ?? 234)), x + 56 * u, cy + 8 * u, 12 * u, mute, F); txt(g, `${plural(grow(P.comments ?? 12), "comment")} • ${plural(grow(P.shares ?? 3), "repost")}`, x + w - 14 * u, cy + 8 * u, 12 * u, mute, F, { align: "right" });
    cy += 22 * u; line(g, x + 14 * u, cy, x + w - 14 * u, cy, dark ? "#38434f" : "#e8e8e8", u);
    [[icon.thumb, "Like"], [icon.bubble, "Comment"], [icon.repost, "Repost"], [icon.send, "Send"]].forEach(([f, l], i) => { const bx = x + (w / 4) * (i + 0.5); f(g, bx, cy + 18 * u, 18 * u, mute, false); txt(g, l, bx, cy + 38 * u, 11 * u, mute, F, { align: "center", weight: 600 }); });
    cy += 52 * u; rect(g, x, cy, w, 2000 * u, dark ? "#000000" : "#f4f2ee"); return cy - start;
  },
  reddit(g, x, y, w, u, P, dark, grow) {
    const fg = dark ? "#d7dadc" : "#1a1a1b", mute = dark ? "#818384" : "#576f76", F = FONTS.reddit; let cy = y + 12 * u;
    g.fillStyle = P.subColor ?? "#ff4500"; g.beginPath(); g.arc(x + 26 * u, cy + 12 * u, 12 * u, 0, 7); g.fill();
    const sw = txt(g, `r/${P.subreddit ?? "netsec"}`, x + 46 * u, cy + 12 * u, 12 * u, fg, F, { weight: 600 }); txt(g, ` • ${P.time ?? "5h"}`, x + 46 * u + sw, cy + 12 * u, 12 * u, mute, F);
    if (P.join !== false) { rr(g, x + w - 76 * u, cy + 1 * u, 58 * u, 22 * u, 11 * u, "#0045ac"); txt(g, "Join", x + w - 47 * u, cy + 12 * u, 12 * u, "#ffffff", F, { align: "center", weight: 700 }); }
    cy += 32 * u; cy += para(g, P.title ?? "Title", x + 14 * u, cy, w - 28 * u, 18 * u, fg, F, { weight: 600, lh: 1.25 }) + 6 * u;
    if (P.text) cy += para(g, P.text, x + 14 * u, cy, w - 28 * u, 14 * u, dark ? "#d7dadcdd" : "#2a3c42", F, { max: 6, link: "#0079d3" }) + 6 * u;
    if (P.image) { const ih = (w - 28 * u) * (P.imageRatio ?? 0.62); media(g, P.image, x + 14 * u, cy, w - 28 * u, ih, 12 * u); cy += ih + 8 * u; }
    // the action pills: votes, comments, share (each pill drawn, then its label on top)
    const pill = (px, wdt) => rr(g, px, cy, wdt, 32 * u, 16 * u, dark ? "#272729" : "#eaedef");
    const votes = count(grow(P.likes ?? 1200)), cs = count(grow(P.comments ?? 89)); font(g, 13 * u, F, 700);
    const vw = g.measureText(votes).width + 64 * u, cw = g.measureText(cs).width + 46 * u, vx = x + 14 * u, cx = vx + vw + 8 * u, sx = cx + cw + 8 * u;
    pill(vx, vw); pill(cx, cw); pill(sx, 84 * u);
    txt(g, "⇧", vx + 16 * u, cy + 16 * u, 16 * u, P.liked ? "#ff4500" : fg, F, { align: "center", weight: 700 }); txt(g, votes, vx + vw / 2, cy + 16 * u, 13 * u, fg, F, { align: "center", weight: 700 }); txt(g, "⇩", vx + vw - 16 * u, cy + 16 * u, 16 * u, fg, F, { align: "center", weight: 700 });
    icon.bubble(g, cx + 18 * u, cy + 16 * u, 15 * u, fg); txt(g, cs, cx + 32 * u, cy + 16 * u, 13 * u, fg, F, { weight: 700 });
    icon.share(g, sx + 20 * u, cy + 16 * u, 15 * u, fg); txt(g, "Share", sx + 34 * u, cy + 16 * u, 13 * u, fg, F, { weight: 700 });
    cy += 44 * u; line(g, x, cy, x + w, cy, dark ? "#343536" : "#edeff1", u); return cy - y;
  },
};
