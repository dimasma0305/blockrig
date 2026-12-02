// The desktop (web) versions of the social and chat apps, laid out as each site is at 1440 CSS pixels wide (scaled to
// the area): X's three columns, Facebook's top bar / shortcuts / feed / contacts, Instagram's left nav / feed /
// suggestions, LinkedIn's profile card / feed / news, Reddit's left nav / feed / community card; WhatsApp Web and
// Telegram Desktop (chat list + conversation) and Discord (server rail, channels, messages, members). Post cards are
// the same drawings as the mobile apps (apps.js POST), at web sizes. Measured on x.com (2026) where marked; brand names
// as text, no logos. BlockRig extra.
import { FONTS, rr, rect, txt, line, para, font, avatar, media, icon, count, wrap } from "./common.js";
import { POST, chat, discord } from "./apps.js";

const X15 = (dark) => (dark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)");
/** Scale: the area shows a `viewport`-pixel-wide page (1440 by default; `zoom` > 1 makes everything bigger). */
const scaleOf = (w, spec) => w / ((spec.viewport ?? 1440) / (spec.zoom ?? 1));
const posts = (spec) => spec.posts ?? (spec.post ? [spec.post] : []);
const grower = (spec, p) => (n) => (spec.reveal && typeof n === "number" ? Math.round(n * Math.min(1, p * 1.2)) : n);
function navRow(g, x, y, s, ic, label, { active = false, colour, size = 20, gap = 20, weight } = {}) {
  ic(g, x + 13 * s, y, 26 * s, colour, active); return txt(g, label, x + 13 * s + 13 * s + gap * s, y, size * s, colour, FONTS.x, { weight: weight ?? (active ? 700 : 400) });
}

// ---------------------------------------------------------------- X
function xWeb(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), dark = spec.dark, fg = dark ? "#ffffff" : "#000000", mute = dark ? "#999999" : "#666666", F = FONTS.x, bd = X15(dark);
  rect(g, x, y, w, h, dark ? "#000000" : "#ffffff");
  const total = 1255 * s, ox = x + Math.max(0, (w - total) / 2), nav = ox, main = ox + 275 * s, side = main + 630 * s;
  // the left navigation (logged in)
  txt(g, "𝕏", nav + 24 * s, y + 32 * s, 30 * s, fg, F, { weight: 700 });
  const items = [[icon.home, "Home"], [icon.search, "Explore"], [icon.bell, "Notifications"], [icon.send, "Messages"], [icon.bookmark, "Bookmarks"], [icon.user, "Communities"], [icon.views, "Premium"], [icon.user, "Profile"], [icon.dots, "More"]];
  // the menu fits the window: rows of 58px, closer on a short screen, so the Post button never meets the account row
  const H = h / s, step = Math.max(40, Math.min(58, (H - 86 - 52 - 96) / (items.length + 0.6)));
  items.forEach(([ic, l], i) => navRow(g, nav, y + (86 + i * step) * s, s, ic, l, { active: (spec.active ?? "Home") === l, colour: fg }));
  // the Post button: black in light mode, white in dark (X's monochrome accents)
  const py = y + (86 + items.length * step - 4) * s;
  rr(g, nav, py, 233 * s, 52 * s, 26 * s, dark ? "#eff3f4" : "#0f1419"); txt(g, "Post", nav + 116 * s, py + 26 * s, 17 * s, dark ? "#0f1419" : "#ffffff", F, { align: "center", weight: 700 });
  avatar(g, nav + 12 * s, y + h - 64 * s, 40 * s, spec.me ?? "Leo"); txt(g, (spec.me?.name ?? spec.me ?? "Leo"), nav + 62 * s, y + h - 52 * s, 15 * s, fg, F, { weight: 700 }); txt(g, "@" + (spec.me?.handle ?? "leo"), nav + 62 * s, y + h - 32 * s, 15 * s, mute, F);
  // the timeline: tabs, the composer, posts
  line(g, main, y, main, y + h, bd, s); line(g, main + 600 * s, y, main + 600 * s, y + h, bd, s);
  g.save(); g.beginPath(); g.rect(main, y, 600 * s, h); g.clip();
  let cy = y;
  if (spec.view !== "post") {
    txt(g, "For you", main + 150 * s, y + 27 * s, 15 * s, fg, F, { align: "center", weight: 700 }); txt(g, "Following", main + 450 * s, y + 27 * s, 15 * s, mute, F, { align: "center", weight: 500 });
    rr(g, main + 122 * s, y + 49 * s, 56 * s, 4 * s, 2 * s, "#1d9bf0"); line(g, main, y + 53 * s, main + 600 * s, y + 53 * s, bd, s);
    avatar(g, main + 16 * s, y + 66 * s, 40 * s, spec.me ?? "Leo"); txt(g, "What is happening?!", main + 68 * s, y + 86 * s, 20 * s, mute, F);
    for (let i = 0; i < 5; i++) { g.strokeStyle = "#1d9bf0"; g.lineWidth = 1.6 * s; g.beginPath(); g.roundRect(main + 68 * s + i * 36 * s, y + 116 * s, 18 * s, 18 * s, 3 * s); g.stroke(); }
    rr(g, main + 512 * s, y + 108 * s, 72 * s, 36 * s, 18 * s, dark ? "#787a7a" : "#87898c"); txt(g, "Post", main + 548 * s, y + 126 * s, 15 * s, dark ? "#0f1419" : "#ffffff", F, { align: "center", weight: 700 });
    cy = y + 160 * s; line(g, main, cy, main + 600 * s, cy, bd, s);
  } else { icon.back(g, main + 24 * s, y + 27 * s, 20 * s, fg); txt(g, "Post", main + 64 * s, y + 27 * s, 20 * s, fg, F, { weight: 700 }); cy = y + 53 * s; }
  const grow = grower(spec, p);
  for (const P of posts(spec)) { if (cy > y + h) break; cy += POST.x(g, main, cy, 600 * s, s, P, dark, grow); }
  g.restore();
  // the right column: search, Premium, what's happening
  rr(g, side, y + 6 * s, 350 * s, 42 * s, 21 * s, dark ? "#202327" : "#eff3f4"); icon.search(g, side + 24 * s, y + 27 * s, 16 * s, mute); txt(g, "Search", side + 44 * s, y + 27 * s, 15 * s, mute, F);
  rr(g, side, y + 64 * s, 350 * s, 140 * s, 16 * s, null, bd, s); txt(g, "Subscribe to Premium", side + 16 * s, y + 88 * s, 20 * s, fg, F, { weight: 800 });
  para(g, "Subscribe to unlock new features and if eligible, receive a share of revenue.", side + 16 * s, y + 104 * s, 318 * s, 15 * s, fg, F, { lh: 1.3 });
  rr(g, side + 16 * s, y + 154 * s, 100 * s, 36 * s, 18 * s, dark ? "#1d9bf0" : "#1d9bf0"); txt(g, "Subscribe", side + 66 * s, y + 172 * s, 15 * s, "#ffffff", F, { align: "center", weight: 700 });
  rr(g, side, y + 220 * s, 350 * s, 420 * s, 16 * s, null, bd, s); txt(g, "What’s happening", side + 16 * s, y + 246 * s, 20 * s, fg, F, { weight: 800 });
  (spec.trends ?? [["Technology · Trending", "#bugbounty", "12.4K posts"], ["Trending in Indonesia", "AI slop", "8,213 posts"], ["Cybersecurity · Trending", "OPSEC", "52.1K posts"], ["Trending", "admin admin", "3,402 posts"]]).forEach(([c, t, n], i) => {
    const ty = y + 284 * s + i * 82 * s; txt(g, c, side + 16 * s, ty, 13 * s, mute, F); txt(g, t, side + 16 * s, ty + 22 * s, 15 * s, fg, F, { weight: 700 }); txt(g, n, side + 16 * s, ty + 44 * s, 13 * s, mute, F); icon.dots(g, side + 326 * s, ty, 14 * s, mute); });
}

// ---------------------------------------------------------------- Facebook
function facebookWeb(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), dark = spec.dark, fg = dark ? "#e4e6eb" : "#050505", mute = dark ? "#b0b3b8" : "#65676b", F = FONTS.facebook, card = dark ? "#242526" : "#ffffff", chip = dark ? "#3a3b3c" : "#e4e6eb";
  rect(g, x, y, w, h, dark ? "#18191a" : "#f0f2f5");
  // the top bar: wordmark (as text), search, the five tabs, account circles
  const top = 56 * s; rect(g, x, y, w, top, card); line(g, x, y + top, x + w, y + top, dark ? "#3e4042" : "#dddfe2", s);
  txt(g, "facebook", x + 16 * s, y + top / 2, 26 * s, "#0866ff", F, { weight: 700 }); rr(g, x + 136 * s, y + 8 * s, 240 * s, 40 * s, 20 * s, dark ? "#3a3b3c" : "#f0f2f5");
  icon.search(g, x + 158 * s, y + top / 2, 16 * s, mute); txt(g, "Search Facebook", x + 176 * s, y + top / 2, 15 * s, mute, F);
  const tabs = [icon.home, icon.video, icon.share, icon.user, icon.bell], tw = 112 * s, tx0 = x + w / 2 - (tabs.length * tw) / 2;
  tabs.forEach((ic, i) => { const cx = tx0 + i * tw + tw / 2, act = i === 0; ic(g, cx, y + top / 2, 26 * s, act ? "#0866ff" : mute, act); if (act) rect(g, tx0 + i * tw + 8 * s, y + top - 3 * s, tw - 16 * s, 3 * s, "#0866ff"); });
  [icon.dots, icon.bubble, icon.bell].forEach((ic, i) => { const cx = x + w - 150 * s + i * 48 * s; g.fillStyle = chip; g.beginPath(); g.arc(cx, y + top / 2, 20 * s, 0, 7); g.fill(); ic(g, cx, y + top / 2, 20 * s, fg); });
  avatar(g, x + w - 56 * s, y + 8 * s, 40 * s, spec.me ?? "Leo");
  // the left shortcuts
  const left = [["Leo Hartono", null], ["Friends", "#1877f2"], ["Memories", "#1877f2"], ["Saved", "#a033ff"], ["Groups", "#1877f2"], ["Video", "#1877f2"], ["Marketplace", "#1877f2"], ["Feeds", "#ff7a1a"]];
  left.forEach(([l, c], i) => { const ly = y + top + 16 * s + i * 52 * s; if (c) { g.fillStyle = c; g.beginPath(); g.arc(x + 34 * s, ly + 18 * s, 18 * s, 0, 7); g.fill(); } else avatar(g, x + 16 * s, ly, 36 * s, spec.me ?? l);
    txt(g, i === 0 ? spec.me?.name ?? l : l, x + 64 * s, ly + 18 * s, 15 * s, fg, F, { weight: 500 }); });
  // the feed: composer, stories, posts
  const fw = 590 * s, fx = x + (w - fw) / 2; let cy = y + top + 24 * s;
  rr(g, fx, cy, fw, 124 * s, 8 * s, card); avatar(g, fx + 16 * s, cy + 12 * s, 40 * s, spec.me ?? "Leo"); rr(g, fx + 64 * s, cy + 12 * s, fw - 80 * s, 40 * s, 20 * s, dark ? "#3a3b3c" : "#f0f2f5");
  txt(g, `What's on your mind, ${(spec.me?.name ?? spec.me ?? "Leo").split(" ")[0]}?`, fx + 78 * s, cy + 32 * s, 17 * s, mute, F); line(g, fx + 16 * s, cy + 66 * s, fx + fw - 16 * s, cy + 66 * s, dark ? "#3e4042" : "#ced0d4", s);
  [["Live video", "#f02849"], ["Photo/video", "#45bd62"], ["Feeling/activity", "#f7b928"]].forEach(([l, c], i) => { const bx = fx + (fw / 3) * i + 40 * s; rr(g, bx, cy + 84 * s, 24 * s, 20 * s, 4 * s, c); txt(g, l, bx + 32 * s, cy + 95 * s, 15 * s, mute, F, { weight: 600 }); });
  cy += 140 * s;
  for (let i = 0; i < 5; i++) { const sx = fx + i * 118 * s; media(g, (spec.stories ?? [])[i] ?? `hsl(${i * 60 + 200},50%,55%)`, sx, cy, 112 * s, 200 * s, 12 * s); g.strokeStyle = "#0866ff"; g.lineWidth = 3 * s; g.beginPath(); g.arc(sx + 28 * s, cy + 28 * s, 18 * s, 0, 7); g.stroke(); avatar(g, sx + 12 * s, cy + 12 * s, 32 * s, ["Ayu", "Tom", "Rina", "Budi", "Sari"][i]); txt(g, ["Ayu", "Tom", "Rina", "Budi", "Sari"][i], sx + 10 * s, cy + 184 * s, 13 * s, "#ffffff", F, { weight: 600 }); }
  cy += 216 * s;
  const grow = grower(spec, p);
  g.save(); g.beginPath(); g.rect(fx, cy, fw, h); g.clip(); for (const P of posts(spec)) { if (cy > y + h) break; g.save(); g.beginPath(); g.roundRect(fx, cy, fw, 2000 * s, 8 * s); g.clip(); const used = POST.facebook(g, fx, cy, fw, s, P, dark, grow); g.restore(); rect(g, fx, cy + used, fw, 16 * s, dark ? "#18191a" : "#f0f2f5"); cy += used + 16 * s; } g.restore();
  // the contacts
  const rx = x + w - 340 * s; txt(g, "Contacts", rx, y + top + 34 * s, 17 * s, mute, F, { weight: 600 });
  (spec.contacts ?? ["Ayu Hartono", "Tom Wibowo", "Rina Putri", "Budi Santoso", "Sari Dewi", "Dimas"]).forEach((n, i) => { const cy2 = y + top + 60 * s + i * 52 * s; avatar(g, rx, cy2, 36 * s, n); g.fillStyle = "#31a24c"; g.beginPath(); g.arc(rx + 31 * s, cy2 + 31 * s, 6 * s, 0, 7); g.fill(); g.strokeStyle = dark ? "#18191a" : "#f0f2f5"; g.lineWidth = 2 * s; g.stroke(); txt(g, n, rx + 48 * s, cy2 + 18 * s, 15 * s, fg, F, { weight: 500 }); });
}

// ---------------------------------------------------------------- Instagram
function instagramWeb(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), dark = spec.dark, fg = dark ? "#f5f5f5" : "#000000", mute = dark ? "#a8a8a8" : "#737373", F = FONTS.web, bd = dark ? "#262626" : "#dbdbdb";
  rect(g, x, y, w, h, dark ? "#000000" : "#ffffff");
  const nw = 244 * s; line(g, x + nw, y, x + nw, y + h, bd, s);
  txt(g, "Instagram", x + 24 * s, y + 52 * s, 28 * s, fg, '"Billabong", "Brush Script MT", "Segoe Script", cursive');
  [[icon.home, "Home"], [icon.search, "Search"], [icon.share, "Explore"], [icon.video, "Reels"], [icon.send, "Messages"], [icon.heart, "Notifications"], [icon.plus, "Create"], [icon.user, "Profile"]].forEach(([ic, l], i) => {
    const ly = y + (112 + i * 56) * s, act = (spec.active ?? "Home") === l; ic(g, x + 36 * s, ly, 26 * s, fg, act && l === "Home"); txt(g, l, x + 64 * s, ly, 16 * s, fg, F, { weight: act ? 700 : 400 }); });
  txt(g, "≡   More", x + 24 * s, y + h - 40 * s, 16 * s, fg, F);
  // the feed: stories, then posts (470 wide), suggestions at the right
  const fw = 470 * s, gap = 64 * s, rw = 319 * s, fx = x + nw + Math.max(24 * s, (w - nw - fw - gap - rw) / 2); let cy = y + 24 * s;
  const ring = (cx, cyy, r) => { const gr = g.createLinearGradient(cx - r, cyy + r, cx + r, cyy - r); gr.addColorStop(0, "#feda75"); gr.addColorStop(0.35, "#fa7e1e"); gr.addColorStop(0.65, "#d62976"); gr.addColorStop(1, "#962fbf"); g.fillStyle = gr; g.beginPath(); g.arc(cx, cyy, r, 0, 7); g.fill(); g.fillStyle = dark ? "#000" : "#fff"; g.beginPath(); g.arc(cx, cyy, r - 3 * s, 0, 7); g.fill(); };
  ["ayu.h", "tom_w", "rina.p", "budi", "sari.d", "kid_hunter"].forEach((n, i) => { const cx = fx + 33 * s + i * 80 * s; ring(cx, cy + 33 * s, 33 * s); avatar(g, cx - 28 * s, cy + 5 * s, 56 * s, n); txt(g, n, cx, cy + 82 * s, 12 * s, fg, F, { align: "center", maxW: 72 * s }); });
  cy += 112 * s; const grow = grower(spec, p);
  g.save(); g.beginPath(); g.rect(fx, cy, fw, h); g.clip(); for (const P of posts(spec)) { if (cy > y + h) break; cy += POST.instagram(g, fx, cy, fw, s, P, dark, grow); line(g, fx, cy, fx + fw, cy, bd, s); cy += 12 * s; } g.restore();
  const rx = fx + fw + gap; avatar(g, rx, y + 36 * s, 44 * s, spec.me ?? "Leo"); txt(g, spec.me?.handle ?? "leo.hartono", rx + 56 * s, y + 50 * s, 14 * s, fg, F, { weight: 600 }); txt(g, spec.me?.name ?? "Leo Hartono", rx + 56 * s, y + 68 * s, 14 * s, mute, F);
  txt(g, "Switch", rx + rw, y + 58 * s, 12 * s, "#0095f6", F, { align: "right", weight: 600 });
  txt(g, "Suggested for you", rx, y + 112 * s, 14 * s, mute, F, { weight: 600 }); txt(g, "See All", rx + rw, y + 112 * s, 12 * s, fg, F, { align: "right", weight: 600 });
  ["bounty_office", "tractor_ai", "page.one", "mr.whiskers", "triage_team"].forEach((n, i) => { const ry = y + 132 * s + i * 60 * s; avatar(g, rx, ry, 44 * s, n); txt(g, n, rx + 56 * s, ry + 14 * s, 14 * s, fg, F, { weight: 600 }); txt(g, "Suggested for you", rx + 56 * s, ry + 32 * s, 12 * s, mute, F); txt(g, "Follow", rx + rw, ry + 22 * s, 12 * s, "#0095f6", F, { align: "right", weight: 600 }); });
}

// ---------------------------------------------------------------- LinkedIn
function linkedinWeb(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), dark = spec.dark, fg = dark ? "#ffffffe6" : "#000000e6", mute = dark ? "#ffffff99" : "#00000099", F = FONTS.web, card = dark ? "#1b1f23" : "#ffffff", bd = dark ? "#38434f" : "#e8e8e8";
  rect(g, x, y, w, h, dark ? "#000000" : "#f4f2ee");
  const top = 52 * s, cw = 1128 * s, ox = x + (w - cw) / 2; rect(g, x, y, w, top, card); line(g, x, y + top, x + w, y + top, bd, s);
  rr(g, ox, y + 10 * s, 280 * s, 34 * s, 4 * s, dark ? "#38434f" : "#edf3f8"); icon.search(g, ox + 18 * s, y + 27 * s, 16 * s, mute); txt(g, "Search", ox + 36 * s, y + 27 * s, 14 * s, mute, F);
  const nav = [[icon.home, "Home"], [icon.user, "My Network"], [icon.bookmark, "Jobs"], [icon.bubble, "Messaging"], [icon.bell, "Notifications"]];
  nav.forEach(([ic, l], i) => { const nx = ox + cw - 520 * s + i * 82 * s, act = i === 0; ic(g, nx, y + 20 * s, 22 * s, act ? fg : mute, act); txt(g, l, nx, y + 42 * s, 12 * s, act ? fg : mute, F, { align: "center" }); if (act) rect(g, nx - 38 * s, y + top - 2 * s, 76 * s, 2 * s, fg); });
  avatar(g, ox + cw - 100 * s, y + 8 * s, 24 * s, spec.me ?? "Leo"); txt(g, "Me ▾", ox + cw - 88 * s, y + 42 * s, 12 * s, mute, F, { align: "center" });
  // the profile card
  const lx = ox, lw = 225 * s; let ly = y + top + 24 * s; rr(g, lx, ly, lw, 250 * s, 8 * s, card); g.save(); g.beginPath(); g.roundRect(lx, ly, lw, 250 * s, 8 * s); g.clip(); media(g, "#a0b4b7", lx, ly, lw, 56 * s); g.restore();
  avatar(g, lx + 16 * s, ly + 22 * s, 72 * s, spec.me ?? "Leo", { ring: card }); txt(g, spec.me?.name ?? "Leo Hartono", lx + 16 * s, ly + 116 * s, 18 * s, fg, F, { weight: 600 });
  para(g, spec.me?.headline ?? "Bug Bounty Hunter | Reads page one", lx + 16 * s, ly + 132 * s, lw - 32 * s, 14 * s, fg, F); line(g, lx, ly + 190 * s, lx + lw, ly + 190 * s, bd, s);
  txt(g, "Profile viewers", lx + 16 * s, ly + 212 * s, 12 * s, mute, F, { weight: 600 }); txt(g, "42", lx + lw - 16 * s, ly + 212 * s, 12 * s, "#0a66c2", F, { align: "right", weight: 600 });
  // the feed: start a post, then posts (555 wide)
  const mx = lx + lw + 24 * s, mw = 555 * s; let cy = y + top + 24 * s;
  rr(g, mx, cy, mw, 110 * s, 8 * s, card); avatar(g, mx + 16 * s, cy + 12 * s, 48 * s, spec.me ?? "Leo"); rr(g, mx + 76 * s, cy + 16 * s, mw - 92 * s, 44 * s, 22 * s, null, dark ? "#ffffff66" : "#00000066", s); txt(g, "Start a post", mx + 92 * s, cy + 38 * s, 14 * s, mute, F, { weight: 600 });
  [["Video", "#5f9b41"], ["Photo", "#378fe9"], ["Write article", "#e06847"]].forEach(([l, c], i) => { const bx = mx + 40 * s + i * (mw / 3); rr(g, bx, cy + 76 * s, 22 * s, 20 * s, 3 * s, c); txt(g, l, bx + 30 * s, cy + 86 * s, 14 * s, mute, F, { weight: 600 }); });
  cy += 126 * s; const grow = grower(spec, p);
  g.save(); g.beginPath(); g.rect(mx, cy, mw, h); g.clip(); for (const P of posts(spec)) { if (cy > y + h) break; g.save(); g.beginPath(); g.roundRect(mx, cy, mw, 3000 * s, 8 * s); g.clip(); const used = POST.linkedin(g, mx, cy, mw, s, P, dark, grow); g.restore(); rect(g, mx, cy + used, mw, 10 * s, dark ? "#000000" : "#f4f2ee"); cy += used + 10 * s; } g.restore();
  // LinkedIn News
  const rx = mx + mw + 24 * s, rw = 300 * s; rr(g, rx, y + top + 24 * s, rw, 330 * s, 8 * s, card); txt(g, "LinkedIn News", rx + 16 * s, y + top + 50 * s, 18 * s, fg, F, { weight: 600 }); txt(g, "Top stories", rx + 16 * s, y + top + 76 * s, 14 * s, mute, F, { weight: 600 });
  (spec.news ?? [["AI reports flood bug bounties", "2h ago • 12,431 readers"], ["Security teams try AI triage", "4h ago • 8,213 readers"], ["OPSEC habits that matter", "6h ago • 5,102 readers"], ["Read the manual, say hiring leads", "1d ago • 3,980 readers"]]).forEach(([t, n], i) => { const ny = y + top + 104 * s + i * 56 * s; txt(g, "• " + t, rx + 16 * s, ny, 14 * s, fg, F, { weight: 600, maxW: rw - 32 * s }); txt(g, n, rx + 28 * s, ny + 20 * s, 12 * s, mute, F); });
}

// ---------------------------------------------------------------- Reddit
function redditWeb(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), dark = spec.dark, fg = dark ? "#d7dadc" : "#1a1a1b", mute = dark ? "#818384" : "#576f76", F = FONTS.reddit, bd = dark ? "#343536" : "#0000001a";
  rect(g, x, y, w, h, dark ? "#0e1113" : "#ffffff");
  const top = 56 * s; line(g, x, y + top, x + w, y + top, bd, s);
  g.fillStyle = "#ff4500"; g.beginPath(); g.arc(x + 36 * s, y + top / 2, 16 * s, 0, 7); g.fill(); txt(g, "reddit", x + 60 * s, y + top / 2, 22 * s, dark ? "#ffffff" : "#ff4500", F, { weight: 800 });
  rr(g, x + w / 2 - 280 * s, y + 8 * s, 560 * s, 40 * s, 20 * s, dark ? "#2a3236" : "#e5ebee"); icon.search(g, x + w / 2 - 256 * s, y + top / 2, 16 * s, mute); txt(g, `Search in r/${posts(spec)[0]?.subreddit ?? "bugbounty"}`, x + w / 2 - 236 * s, y + top / 2, 14 * s, mute, F);
  icon.plus(g, x + w - 170 * s, y + top / 2, 16 * s, fg); txt(g, "Create", x + w - 158 * s, y + top / 2, 14 * s, fg, F, { weight: 600 }); icon.bell(g, x + w - 84 * s, y + top / 2, 20 * s, fg); avatar(g, x + w - 56 * s, y + 12 * s, 32 * s, spec.me ?? "Leo");
  // left navigation
  const nw = 272 * s; line(g, x + nw, y + top, x + nw, y + h, bd, s);
  [[icon.home, "Home"], [icon.views, "Popular"], [icon.search, "Explore"], [icon.share, "All"]].forEach(([ic, l], i) => { const ly = y + top + 28 * s + i * 40 * s; if (i === 0) rr(g, x + 12 * s, ly - 18 * s, nw - 24 * s, 36 * s, 8 * s, dark ? "#2a3236" : "#e5ebee"); ic(g, x + 34 * s, ly, 20 * s, fg); txt(g, l, x + 56 * s, ly, 14 * s, fg, F); });
  txt(g, "COMMUNITIES", x + 24 * s, y + top + 210 * s, 12 * s, mute, F, { weight: 600 });
  ["bugbounty", "netsec", "cybersecurity", "AskNetsec"].forEach((c, i) => { const ly = y + top + 244 * s + i * 40 * s; g.fillStyle = ["#ff4500", "#0079d3", "#46d160", "#ffb000"][i]; g.beginPath(); g.arc(x + 36 * s, ly, 12 * s, 0, 7); g.fill(); txt(g, "r/" + c, x + 56 * s, ly, 14 * s, fg, F); });
  // the community header and the feed
  const fx = x + nw + 24 * s, fw = Math.min(740 * s, w - nw - 380 * s); let cy = y + top + 16 * s; const sub = posts(spec)[0]?.subreddit ?? "bugbounty";
  media(g, "#33a8ff", fx, cy, fw + 340 * s, 86 * s, 8 * s); g.fillStyle = "#ff4500"; g.beginPath(); g.arc(fx + 60 * s, cy + 92 * s, 44 * s, 0, 7); g.fill(); g.strokeStyle = dark ? "#0e1113" : "#ffffff"; g.lineWidth = 4 * s; g.stroke();
  txt(g, "r/" + sub, fx + 116 * s, cy + 112 * s, 30 * s, fg, F, { weight: 800 }); rr(g, fx + fw + 240 * s, cy + 96 * s, 80 * s, 36 * s, 18 * s, "#0045ac"); txt(g, "Join", fx + fw + 280 * s, cy + 114 * s, 14 * s, "#ffffff", F, { align: "center", weight: 700 });
  cy += 150 * s; const grow = grower(spec, p);
  g.save(); g.beginPath(); g.rect(fx, cy, fw, h); g.clip(); for (const P of posts(spec)) { if (cy > y + h) break; cy += POST.reddit(g, fx, cy, fw, s, { ...P, join: false }, dark, grow); } g.restore();
  const rx = fx + fw + 24 * s, rw = 316 * s; rr(g, rx, y + top + 166 * s, rw, 220 * s, 16 * s, dark ? "#1a1f22" : "#f6f8f9"); txt(g, "r/" + sub, rx + 16 * s, y + top + 192 * s, 16 * s, fg, F, { weight: 700 });
  para(g, spec.about ?? "A place to talk about bug bounty: write-ups, tools and triage. Read the rules before you post.", rx + 16 * s, y + top + 210 * s, rw - 32 * s, 14 * s, mute, F);
  [["48K", "Members"], ["312", "Online"]].forEach(([n, l], i) => { txt(g, n, rx + 16 * s + i * 120 * s, y + top + 330 * s, 16 * s, fg, F, { weight: 700 }); txt(g, l, rx + 16 * s + i * 120 * s, y + top + 352 * s, 12 * s, mute, F); });
}

// ---------------------------------------------------------------- chat apps on the desktop
function chatList(g, x, y, w, h, s, spec, T) {
  const dark = spec.dark, wa = spec.app === "whatsapp", F = wa ? FONTS.web : FONTS.web, fg = dark ? "#e9edef" : "#111b21", mute = dark ? "#8696a0" : "#667781";
  rect(g, x, y, w, h, dark ? (wa ? "#111b21" : "#17212b") : "#ffffff");
  let cy = y;
  if (wa) { txt(g, "Chats", x + 16 * s, y + 32 * s, 22 * s, dark ? "#e9edef" : "#111b21", F, { weight: 700 }); icon.plus(g, x + w - 64 * s, y + 32 * s, 18 * s, mute); icon.dots(g, x + w - 24 * s, y + 32 * s, 18 * s, mute, true);
    rr(g, x + 12 * s, y + 60 * s, w - 24 * s, 36 * s, 18 * s, dark ? "#202c33" : "#f0f2f5"); icon.search(g, x + 34 * s, y + 78 * s, 14 * s, mute); txt(g, "Search", x + 52 * s, y + 78 * s, 15 * s, mute, F);
    let fx = x + 12 * s; for (const [i, l] of ["All", "Unread", "Favourites", "Groups"].entries()) { font(g, 15 * s, F, 500); const tw = g.measureText(l).width + 24 * s; rr(g, fx, y + 108 * s, tw, 32 * s, 16 * s, i === 0 ? (dark ? "#0a332c" : "#d9fdd3") : dark ? "#202c33" : "#f0f2f5"); txt(g, l, fx + 12 * s, y + 124 * s, 15 * s, i === 0 ? (dark ? "#00a884" : "#008069") : mute, F, { weight: 500 }); fx += tw + 8 * s; }
    cy = y + 150 * s; }
  else { txt(g, "≡", x + 24 * s, y + 28 * s, 24 * s, mute, F); rr(g, x + 56 * s, y + 10 * s, w - 72 * s, 36 * s, 18 * s, dark ? "#242f3d" : "#f1f1f1"); icon.search(g, x + 76 * s, y + 28 * s, 14 * s, mute); txt(g, "Search", x + 94 * s, y + 28 * s, 15 * s, mute, F); cy = y + 56 * s; }
  const rowH = (wa ? 72 : 62) * s, others = [{ name: "Mom", last: "Did you eat?", time: "9:30", unread: 2 }, { name: "Dad", last: "Did you try admin admin?", time: "9:12" }, { name: "CTF Team", last: "xorQueen: solved.", time: "Yesterday" }, { name: "Bounty Office", last: "Report #8417: N/A", time: "Yesterday" }];
  // the chat list: the open conversation first, then a few others (never the open one twice)
  const chats = spec.chats ?? [{ name: spec.title, last: spec.messages?.[spec.messages.length - 1]?.text, time: spec.messages?.[spec.messages.length - 1]?.time ?? "9:41", active: true }, ...others.filter((c) => c.name !== spec.title)].slice(0, 8);
  chats.forEach((c, i) => { const ry = cy + i * rowH; if (ry > y + h) return;
    if (c.active) rect(g, x, ry, w, rowH, wa ? (dark ? "#2a3942" : "#f0f2f5") : "#3390ec");
    const sel = c.active && !wa, nf = sel ? "#ffffff" : fg, mf = sel ? "#ffffffcc" : mute, ad = (wa ? 49 : 54) * s; avatar(g, x + 12 * s, ry + (rowH - ad) / 2, ad, { name: c.name, avatar: c.avatar });
    const tx = x + 12 * s + ad + 14 * s; txt(g, c.name ?? "", tx, ry + rowH * 0.36, (wa ? 17 : 15) * s, nf, F, { weight: wa ? 400 : 600, maxW: w - (tx - x) - 80 * s });
    txt(g, c.last ?? "", tx, ry + rowH * 0.66, 14 * s, mf, F, { maxW: w - (tx - x) - 50 * s }); txt(g, c.time ?? "", x + w - 14 * s, ry + rowH * 0.36, 12 * s, c.unread && wa ? "#1fa855" : mf, F, { align: "right" });
    if (c.unread) { const bc = wa ? "#25d366" : sel ? "#ffffff" : "#3390ec"; g.fillStyle = bc; g.beginPath(); g.arc(x + w - 24 * s, ry + rowH * 0.66, 10 * s, 0, 7); g.fill(); txt(g, String(c.unread), x + w - 24 * s, ry + rowH * 0.66, 12 * s, wa ? "#ffffff" : sel ? "#3390ec" : "#ffffff", F, { align: "center", weight: 600 }); }
    if (wa && !c.active) line(g, tx, ry + rowH, x + w, ry + rowH, dark ? "#222d34" : "#e9edef", s); });
}
function chatDesktop(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), dark = spec.dark, wa = spec.app === "whatsapp";
  let lx = x;
  if (wa) { const rw = 64 * s; rect(g, x, y, rw, h, dark ? "#202c33" : "#f0f2f5"); line(g, x + rw, y, x + rw, y + h, dark ? "#313d45" : "#d1d7db", s); // WhatsApp Web's left rail
    [icon.bubble, icon.views, icon.share, icon.user].forEach((ic, i) => { const iy = y + (28 + i * 52) * s; if (i === 0) { g.fillStyle = dark ? "#374248" : "#d9dbdf"; g.beginPath(); g.arc(x + rw / 2, iy, 20 * s, 0, 7); g.fill(); } ic(g, x + rw / 2, iy, 22 * s, dark ? "#aebac1" : "#54656f"); });
    avatar(g, x + 16 * s, y + h - 52 * s, 32 * s, spec.me ?? "Leo"); lx += rw; }
  const lw = Math.max(340 * s, (w - (lx - x)) * 0.3); chatList(g, lx, y, lw, h, s, spec);
  line(g, lx + lw, y, lx + lw, y + h, dark ? "#313d45" : "#d1d7db", s);
  chat(g, lx + lw, y, x + w - lx - lw, h, { ...spec, pane: true, u: s }, p);
}
function discordDesktop(g, x, y, w, h, spec, p) {
  const s = scaleOf(w, spec), F = FONTS.discord, rail = 72 * s, side = 240 * s, members = spec.members === false ? 0 : 240 * s;
  rect(g, x, y, rail, h, "#1e1f22");
  g.fillStyle = "#5865f2"; g.beginPath(); g.roundRect(x + 12 * s, y + 12 * s, 48 * s, 48 * s, 16 * s); g.fill(); icon.bubble(g, x + 36 * s, y + 36 * s, 24 * s, "#ffffff");
  rect(g, x + 24 * s, y + 70 * s, 24 * s, 2 * s, "#35363c");
  (spec.servers ?? ["Bug Bounty ID", "CTF Team", "OPSEC Club", "Farmers"]).forEach((n, i) => { const sy = y + (82 + i * 56) * s; avatar(g, x + 12 * s, sy, 48 * s, n, { square: i === 0 }); if (i === 0) rr(g, x, sy + 10 * s, 4 * s, 28 * s, 2 * s, "#ffffff"); });
  const sx = x + rail; rect(g, sx, y, side, h, "#2b2d31"); txt(g, spec.server ?? "Bug Bounty ID", sx + 16 * s, y + 24 * s, 16 * s, "#f2f3f5", F, { weight: 600 }); line(g, sx, y + 48 * s, sx + side, y + 48 * s, "#1f2023", 1.5 * s);
  txt(g, "TEXT CHANNELS", sx + 16 * s, y + 72 * s, 12 * s, "#949ba4", F, { weight: 600 });
  (spec.channels ?? ["general", "bug-bounty", "write-ups", "ai-tools", "memes"]).forEach((c, i) => { const cy = y + (96 + i * 34) * s, act = c === (spec.title ?? "general"); if (act) rr(g, sx + 8 * s, cy - 14 * s, side - 16 * s, 30 * s, 4 * s, "#404249");
    txt(g, "#", sx + 18 * s, cy, 20 * s, "#80848e", F); txt(g, c, sx + 40 * s, cy, 16 * s, act ? "#ffffff" : "#949ba4", F, { weight: act ? 600 : 500 }); });
  rect(g, sx, y + h - 52 * s, side, 52 * s, "#232428"); avatar(g, sx + 8 * s, y + h - 42 * s, 32 * s, spec.me ?? "kid"); txt(g, spec.me ?? "kid", sx + 48 * s, y + h - 32 * s, 14 * s, "#f2f3f5", F, { weight: 600 }); txt(g, "Online", sx + 48 * s, y + h - 16 * s, 12 * s, "#b5bac1", F);
  icon.mic(g, sx + side - 84 * s, y + h - 26 * s, 16 * s, "#b5bac1"); icon.user(g, sx + side - 52 * s, y + h - 26 * s, 18 * s, "#b5bac1"); icon.dots(g, sx + side - 20 * s, y + h - 26 * s, 16 * s, "#b5bac1");
  const mx = sx + side, mw = w - rail - side - members; discord(g, mx, y, mw, h, { ...spec, u: s }, p);
  if (members) { const rx = mx + mw; rect(g, rx, y, members, h, "#2b2d31"); txt(g, `ONLINE — ${(spec.online ?? ["triager", "kid", "old_farmer"]).length}`, rx + 16 * s, y + 72 * s, 12 * s, "#949ba4", F, { weight: 600 });
    (spec.online ?? ["triager", "kid", "old_farmer"]).forEach((n, i) => { const my = y + (92 + i * 44) * s; avatar(g, rx + 16 * s, my, 32 * s, n); g.fillStyle = "#23a55a"; g.beginPath(); g.arc(rx + 44 * s, my + 28 * s, 6 * s, 0, 7); g.fill(); g.strokeStyle = "#2b2d31"; g.lineWidth = 3 * s; g.stroke(); txt(g, n, rx + 58 * s, my + 16 * s, 16 * s, "#949ba4", F, { weight: 500 }); }); }
}

/** The web / desktop version of an app (`layout: "web"`, or any app drawn into a wide area). */
export function webApp(g, x, y, w, h, spec, p = 0) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  switch (spec.app) {
    case "x": xWeb(g, x, y, w, h, spec, p); break;
    case "facebook": facebookWeb(g, x, y, w, h, spec, p); break;
    case "instagram": instagramWeb(g, x, y, w, h, spec, p); break;
    case "linkedin": linkedinWeb(g, x, y, w, h, spec, p); break;
    case "reddit": redditWeb(g, x, y, w, h, spec, p); break;
    case "whatsapp": case "telegram": chatDesktop(g, x, y, w, h, spec, p); break;
    case "discord": discordDesktop(g, x, y, w, h, spec, p); break;
  }
  g.restore();
}
export const WEB_APPS = new Set(["x", "facebook", "instagram", "linkedin", "reddit", "whatsapp", "telegram", "discord"]);
