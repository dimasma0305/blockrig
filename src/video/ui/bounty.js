// Bug bounty platforms, as researchers see them: a report page (HackerOne's layout, or Bugcrowd's with P1-P5
// priorities) with its status, severity, activity timeline and sidebar; and payouts: the "bounty awarded" card and the
// earnings page. Web layout on a wide screen, a single column on a phone. Brand names are text, no logos. BlockRig extra.
import { FONTS, rr, rect, txt, line, para, font, avatar, icon, count } from "./common.js";

const F = FONTS.web;
/** Report states and their pill colours (as the platforms show them). */
export const REPORT_STATUS = {
  new: ["New", "#1d6ad6"], triaged: ["Triaged", "#d97706"], "needs-more-info": ["Needs more info", "#7c3aed"], resolved: ["Resolved", "#15803d"],
  informative: ["Informative", "#6b7280"], duplicate: ["Duplicate", "#6b7280"], "n/a": ["Not Applicable", "#6b7280"], spam: ["Spam", "#b91c1c"],
};
/** CVSS severities: name, colour, and the score range they cover. */
const SEVERITY = { critical: ["Critical", "#b3001b"], high: ["High", "#e2542c"], medium: ["Medium", "#f0a202"], low: ["Low", "#2f9e44"], none: ["None", "#6b7280"] };
const sevOf = (s) => SEVERITY[String(s ?? "none").toLowerCase()] ?? SEVERITY.none;
const money = (n, cur = "$") => (typeof n === "string" ? n : `${cur}${Number(n).toLocaleString("en-US")}`);

function pill(g, x, y, label, colour, s, filled = false) {
  font(g, 12 * s, F, 600); const w = g.measureText(label).width + 18 * s;
  rr(g, x, y - 11 * s, w, 22 * s, 11 * s, filled ? colour : colour + "1f", filled ? null : colour + "66", s); txt(g, label, x + 9 * s, y, 12 * s, filled ? "#ffffff" : colour, F, { weight: 600 });
  return w;
}

/**
 * A report page: `{ app: "hackerone" | "bugcrowd", report: { id, title, status, severity, score, program, reporter,
 * asset, weakness, bounty, submitted, timeline: [{ who, action, text, time, bounty }] }, dark, reveal }`. With
 * `reveal`, the timeline fills in across p (the triage arriving, the bounty last).
 */
export function report(g, x, y, w, h, spec, p = 0) {
  const R = spec.report ?? {}, bc = spec.app === "bugcrowd", dark = spec.dark, wide = spec.layout === "web" || (spec.layout !== "mobile" && w > h * 1.05);
  const s = spec.u ?? (wide ? w / ((spec.viewport ?? 1440) / (spec.zoom ?? 1)) : (w / 390) * (spec.zoom ?? 1));
  const bg = dark ? "#16171b" : bc ? "#f4f5f7" : "#f7f7f8", card = dark ? "#202227" : "#ffffff", fg = dark ? "#f1f1f3" : "#1b1b1f", mute = dark ? "#9a9ca5" : "#6b6e76", bd = dark ? "#33353c" : "#e4e5e9", accent = bc ? "#f26822" : dark ? "#ffffff" : "#1b1b1f";
  rect(g, x, y, w, h, bg); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  // the top bar: platform name, search, inbox, avatar
  const top = 56 * s; rect(g, x, y, w, top, bc ? "#ffffff" : dark ? "#0f1013" : "#ffffff"); line(g, x, y + top, x + w, y + top, bd, s);
  txt(g, bc ? "bugcrowd" : "hackerone", x + 20 * s, y + top / 2, 20 * s, bc ? "#f26822" : fg, F, { weight: 800 });
  if (wide) { rr(g, x + 200 * s, y + 12 * s, 360 * s, 32 * s, 6 * s, dark ? "#26282e" : "#f1f2f4"); icon.search(g, x + 220 * s, y + top / 2, 14 * s, mute); txt(g, "Search reports, programs…", x + 236 * s, y + top / 2, 13 * s, mute, F);
    txt(g, "Inbox", x + w - 220 * s, y + top / 2, 14 * s, fg, F, { weight: 600 }); txt(g, "Opportunities", x + w - 150 * s, y + top / 2, 14 * s, mute, F); }
  avatar(g, x + w - 48 * s, y + 12 * s, 32 * s, R.reporter ?? "Leo");
  // the report header: number, title, status and severity
  const colW = wide ? Math.min(w - 380 * s, 860 * s) : w - 32 * s, cx = x + (wide ? Math.max(24 * s, (w - colW - 340 * s) / 2) : 16 * s);
  let cy = y + top + 24 * s;
  txt(g, `#${R.id ?? "2841937"}`, cx, cy, 13 * s, mute, F, { weight: 600 }); cy += 14 * s;
  cy += para(g, R.title ?? "Untitled report", cx, cy, colW, (wide ? 24 : 20) * s, fg, F, { weight: 700, lh: 1.25 }) + 10 * s;
  const [stLabel, stCol] = REPORT_STATUS[String(R.status ?? "new").toLowerCase()] ?? REPORT_STATUS.new, [svLabel, svCol] = sevOf(R.severity);
  let px = cx + pill(g, cx, cy, stLabel, stCol, s, true) + 8 * s;
  if (bc) px += pill(g, px, cy, `P${R.priority ?? { critical: 1, high: 2, medium: 3, low: 4 }[String(R.severity).toLowerCase()] ?? 5}`, svCol, s, true) + 8 * s;
  else px += pill(g, px, cy, `${svLabel}${R.score != null ? ` (${Number(R.score).toFixed(1)})` : ""}`, svCol, s) + 8 * s;
  if (R.bounty != null) pill(g, px, cy, `${money(R.bounty, R.currency)} bounty`, "#15803d", s);
  cy += 24 * s; line(g, cx, cy, cx + colW, cy, bd, s); cy += 16 * s;
  // the timeline: who did what, newest at the bottom
  const items = R.timeline ?? [{ who: R.reporter ?? "Leo", action: "submitted a report to", target: R.program ?? "Bounty Office", time: R.submitted ?? "2 hours ago", text: R.summary }];
  const n = spec.reveal ? Math.max(1, Math.min(items.length, Math.ceil(p * items.length + 1e-6))) : items.length;
  for (const it of items.slice(0, n)) {
    if (cy > y + h - 40 * s) break;
    // who and when on the first line, what they did on the second (fits a phone as well as the web)
    avatar(g, cx, cy, 32 * s, it.who ?? "?"); const hx = cx + 44 * s, room = colW - 44 * s;
    const tw = txt(g, it.time ?? "", cx + colW, cy + 8 * s, 12 * s, mute, F, { align: "right" }); txt(g, it.who ?? "", hx, cy + 8 * s, 14 * s, fg, F, { weight: 700, maxW: room - tw - 12 * s });
    const aw = txt(g, it.action ?? "posted a comment", hx, cy + 27 * s, 13 * s, mute, F, { maxW: room }); if (it.target && aw < room - 40 * s) txt(g, " " + it.target, hx + aw, cy + 27 * s, 13 * s, fg, F, { weight: 600, maxW: room - aw });
    cy += 46 * s;
    if (it.status) { const [l, c] = REPORT_STATUS[String(it.status).toLowerCase()] ?? REPORT_STATUS.new; pill(g, cx + 44 * s, cy, l, c, s, true); cy += 22 * s; }
    if (it.bounty != null) { rr(g, cx + 44 * s, cy - 6 * s, colW - 44 * s, 52 * s, 8 * s, dark ? "#123524" : "#e8f6ec", "#15803d55", s); const aw = txt(g, money(it.bounty, R.currency), cx + 60 * s, cy + 20 * s, 22 * s, "#15803d", F, { weight: 800 }); txt(g, "bounty awarded", cx + 72 * s + aw, cy + 21 * s, 14 * s, dark ? "#a7e3b9" : "#166534", F, { weight: 600 }); cy += 58 * s; }
    if (it.text) { const th = para(g, it.text, cx + 56 * s, cy + 8 * s, colW - 70 * s, 14 * s, fg, F, { lh: 1.45, max: 8 }); rr(g, cx + 44 * s, cy - 4 * s, colW - 44 * s, th + 24 * s, 8 * s, null, bd, s); cy += th + 30 * s; }
    cy += 10 * s;
  }
  // the sidebar (web): reported to, asset, weakness, severity, bounty, participants
  if (wide) {
    const sx = cx + colW + 32 * s, sw = 300 * s; let sy = y + top + 24 * s; rr(g, sx, sy, sw, 360 * s, 10 * s, card, bd, s);
    const row = (label, value, colour = fg) => { txt(g, label, sx + 18 * s, sy + 26 * s, 12 * s, mute, F, { weight: 600 }); txt(g, value, sx + 18 * s, sy + 46 * s, 14 * s, colour, F, { weight: 600, maxW: sw - 36 * s }); sy += 56 * s; };
    row("Reported to", R.program ?? "Bounty Office"); row("Asset", R.asset ?? "*.bounty.example.com"); row("Weakness", R.weakness ?? "Cross-site Scripting (XSS)");
    row("Severity", `${svLabel}${R.score != null ? ` (${Number(R.score).toFixed(1)})` : ""}`, svCol); row("Bounty", R.bounty != null ? money(R.bounty, R.currency) : "—", R.bounty != null ? "#15803d" : mute); row("Disclosure", R.disclosed ? "Disclosed" : "Private");
  }
  g.restore();
}

/**
 * Payouts: `{ app: "payout", platform: "hackerone" | "bugcrowd", view: "awarded" | "earnings", amount, program, report,
 * reporter, balance, history: [{ program, amount, date, status }], reveal }`. "awarded": the bounty card (the amount
 * counts up across p with reveal); "earnings": the balance and the payout history.
 */
export function payout(g, x, y, w, h, spec, p = 0) {
  const bc = spec.platform === "bugcrowd", dark = spec.dark, wide = spec.layout === "web" || (spec.layout !== "mobile" && w > h * 1.05), s = spec.u ?? (wide ? w / ((spec.viewport ?? 1440) / (spec.zoom ?? 1)) : (w / 390) * (spec.zoom ?? 1));
  const bg = dark ? "#16171b" : "#f7f7f8", card = dark ? "#202227" : "#ffffff", fg = dark ? "#f1f1f3" : "#1b1b1f", mute = dark ? "#9a9ca5" : "#6b6e76", bd = dark ? "#33353c" : "#e4e5e9", green = "#15803d";
  rect(g, x, y, w, h, bg); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const top = 56 * s; rect(g, x, y, w, top, dark ? "#0f1013" : "#ffffff"); line(g, x, y + top, x + w, y + top, bd, s);
  txt(g, bc ? "bugcrowd" : "hackerone", x + 20 * s, y + top / 2, 20 * s, bc ? "#f26822" : fg, F, { weight: 800 }); avatar(g, x + w - 48 * s, y + 12 * s, 32 * s, spec.reporter ?? "Leo");
  const amount = Number(spec.amount ?? 1500), shownAmt = spec.reveal ? Math.round(amount * Math.min(1, p * 1.5)) : amount, cur = spec.currency ?? "$";
  if ((spec.view ?? "awarded") === "awarded") {
    const cw = Math.min(w - 32 * s, 560 * s), cx = x + (w - cw) / 2, cy = y + top + Math.max(24 * s, (h - top - 420 * s) / 2);
    rr(g, cx, cy, cw, 400 * s, 16 * s, card, bd, s);
    g.fillStyle = green; g.beginPath(); g.arc(cx + cw / 2, cy + 70 * s, 34 * s, 0, 7); g.fill(); txt(g, "$", cx + cw / 2, cy + 71 * s, 34 * s, "#ffffff", F, { align: "center", weight: 800 });
    txt(g, "Bounty awarded", cx + cw / 2, cy + 136 * s, 16 * s, mute, F, { align: "center", weight: 600 });
    txt(g, money(shownAmt, cur), cx + cw / 2, cy + 190 * s, 56 * s, green, F, { align: "center", weight: 800 });
    para(g, `${spec.program ?? "Bounty Office"} awarded you a bounty for report #${spec.report ?? "2841937"}${spec.title ? `: ${spec.title}` : ""}.`, cx + 32 * s, cy + 236 * s, cw - 64 * s, 15 * s, fg, F, { lh: 1.4, max: 3 });
    rr(g, cx + 32 * s, cy + 318 * s, cw - 64 * s, 48 * s, 10 * s, bc ? "#f26822" : dark ? "#ffffff" : "#1b1b1f"); txt(g, "View payout", cx + cw / 2, cy + 342 * s, 15 * s, bc ? "#ffffff" : dark ? "#1b1b1f" : "#ffffff", F, { align: "center", weight: 700 });
  } else {
    const cw = Math.min(w - 32 * s, 900 * s), cx = x + (w - cw) / 2; let cy = y + top + 24 * s;
    txt(g, "Earnings", cx, cy + 10 * s, 24 * s, fg, F, { weight: 800 }); cy += 36 * s;
    const tiles = [["Available balance", money(spec.balance ?? shownAmt, cur), green], ["Total earned", money(spec.total ?? (spec.balance ?? amount) * 3.2, cur), fg], ["Reports resolved", String(spec.resolved ?? 7), fg]];
    const tw = (cw - 16 * s * (tiles.length - 1)) / tiles.length;
    tiles.forEach(([l, v, c], i) => { const tx = cx + i * (tw + 16 * s); rr(g, tx, cy, tw, 92 * s, 12 * s, card, bd, s); txt(g, l, tx + 16 * s, cy + 26 * s, 13 * s, mute, F, { weight: 600 }); txt(g, v, tx + 16 * s, cy + 62 * s, (wide ? 28 : 20) * s, c, F, { weight: 800, maxW: tw - 32 * s }); });
    cy += 116 * s; txt(g, "Payout history", cx, cy, 16 * s, fg, F, { weight: 700 }); cy += 20 * s;
    const hist = spec.history ?? [{ program: spec.program ?? "Bounty Office", amount, date: "Today", status: "Paid" }, { program: "Example Corp", amount: 500, date: "Nov 18", status: "Paid" }, { program: "Acme Cloud", amount: 250, date: "Oct 2", status: "Paid" }];
    rr(g, cx, cy, cw, 48 * s * hist.length + 8 * s, 12 * s, card, bd, s);
    hist.forEach((r, i) => { const ry = cy + 4 * s + i * 48 * s; if (i) line(g, cx + 16 * s, ry, cx + cw - 16 * s, ry, bd, s); avatar(g, cx + 16 * s, ry + 10 * s, 28 * s, r.program, { square: true });
      txt(g, r.program, cx + 56 * s, ry + 24 * s, 14 * s, fg, F, { weight: 600, maxW: cw * 0.4 }); txt(g, r.date, cx + cw * 0.55, ry + 24 * s, 13 * s, mute, F);
      txt(g, money(r.amount, cur), cx + cw - 110 * s, ry + 24 * s, 15 * s, green, F, { align: "right", weight: 700 }); pill(g, cx + cw - 96 * s, ry + 24 * s, r.status ?? "Paid", green, s); });
  }
  g.restore();
}
