// Desktops, windows, terminals and the browser, as the real systems draw them: Windows 11 (taskbar, Mica title bars,
// Windows Terminal with PowerShell or cmd), macOS (menu bar, dock, traffic lights, Terminal with zsh) and Ubuntu GNOME
// (top bar, dock, header bars, GNOME Terminal with bash). Layout sizes follow each system at 1920x1080 and scale with
// the area drawn into. BlockRig extra.
import { FONTS, rr, rect, txt, line, icon, shown, avatar } from "./common.js";

const OS_FONT = { windows: FONTS.windows, mac: FONTS.mac, linux: FONTS.linux };
const MONO = { windows: FONTS.monoWindows, mac: FONTS.monoMac, linux: FONTS.monoLinux };

// ---------------------------------------------------------------- wallpapers
function wallpaper(g, os, x, y, w, h, dark) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  if (os === "windows") { gr.addColorStop(0, dark ? "#0a1a3f" : "#a9c8f0"); gr.addColorStop(0.55, dark ? "#1e4cb6" : "#4f8be6"); gr.addColorStop(1, dark ? "#071230" : "#2156c4"); }
  else if (os === "mac") { gr.addColorStop(0, "#f4a259"); gr.addColorStop(0.45, "#c45c9e"); gr.addColorStop(1, "#3b3f9a"); }
  else { gr.addColorStop(0, "#2c001e"); gr.addColorStop(0.6, "#77216f"); gr.addColorStop(1, "#e95420"); }
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (os === "windows") { // the Bloom: soft petals at the centre
    g.save(); g.globalAlpha = dark ? 0.55 : 0.45;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + w * 0.5, y + h * 0.55, w * 0.22, h * 0.09, (i * Math.PI) / 6, 0, Math.PI * 2); g.fillStyle = i % 2 ? "#6fa8ff" : "#2f6bff"; g.fill(); }
    g.restore();
  }
}

// ---------------------------------------------------------------- system bars
function windowsTaskbar(g, x, y, w, h, u, o) {
  const th = 48 * u, ty = y + h - th, dark = o.dark;
  rect(g, x, ty, w, th, dark ? "rgba(32,32,32,0.92)" : "rgba(238,242,248,0.92)"); line(g, x, ty, x + w, ty, dark ? "#3a3a3a" : "#d6dbe3", u);
  const apps = o.apps ?? ["start", "search", "explorer", "edge", "terminal", "store"], cx = x + w / 2, iw = 40 * u;
  const total = apps.reduce((a, k) => a + (k === "search" ? 190 * u : iw) + 4 * u, 0); let ax = cx - total / 2;
  for (const k of apps) {
    const cy = ty + th / 2;
    if (k === "start") { const s = 9 * u; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rr(g, ax + iw / 2 + (dx > 0 ? 1 : -s - 1) * u * 1, cy + (dy > 0 ? 1 : -s - 1) * u * 1, s, s, 1.5 * u, "#0078d4"); }
    else if (k === "search") { rr(g, ax, cy - 16 * u, 186 * u, 32 * u, 16 * u, dark ? "#2d2d2d" : "#ffffff", dark ? "#3d3d3d" : "#e1e5ea", u); icon.search(g, ax + 18 * u, cy, 16 * u, dark ? "#fff" : "#1a1a1a"); txt(g, "Search", ax + 34 * u, cy, 13 * u, dark ? "#c9c9c9" : "#5a5a5a", FONTS.windows); ax += 190 * u + 4 * u; continue; }
    else { const col = { explorer: "#f9c23c", edge: "#1fa36b", terminal: "#2b2b2b", store: "#3a7bd5", chrome: "#ea4335", code: "#0f7dd6", discord: "#5865f2", whatsapp: "#25d366", telegram: "#2aabee" }[k] ?? "#888"; rr(g, ax + 8 * u, cy - 12 * u, 24 * u, 24 * u, 5 * u, col);
      if (k === "terminal") txt(g, ">_", ax + 20 * u, cy, 11 * u, "#ffffff", FONTS.monoWindows, { align: "center", weight: 700 });
      if (o.active === k) rr(g, ax + 14 * u, ty + th - 6 * u, 12 * u, 3 * u, 1.5 * u, "#0078d4"); }
    ax += iw + 4 * u;
  }
  const fg = dark ? "#ffffff" : "#1a1a1a", rx = x + w - 16 * u;
  txt(g, o.time ?? "9:41 AM", rx, ty + th * 0.36, 12 * u, fg, FONTS.windows, { align: "right" });
  txt(g, o.date ?? "12/2/2026", rx, ty + th * 0.68, 12 * u, fg, FONTS.windows, { align: "right" });
  icon.battery(g, rx - 96 * u, ty + th / 2, 14 * u, fg, 0.8, false); icon.wifi(g, rx - 150 * u, ty + th / 2 - 3 * u, 18 * u, fg);
  txt(g, "^", rx - 180 * u, ty + th / 2, 13 * u, fg, FONTS.windows, { align: "center" });
  return th;
}
function macMenuBar(g, x, y, w, u, o) {
  const mh = 24 * u, dark = o.dark, fg = dark ? "#ffffff" : "#000000";
  rect(g, x, y, w, mh, dark ? "rgba(30,30,30,0.6)" : "rgba(255,255,255,0.55)");
  let mx = x + 16 * u; // (the Apple logo is not drawn: a trademark) — the menus start with the app's name
  mx += txt(g, o.appName ?? "Finder", mx, y + mh / 2, 13 * u, fg, FONTS.mac, { weight: 700 }) + 18 * u;
  for (const m of o.menus ?? ["File", "Edit", "View", "Window", "Help"]) mx += txt(g, m, mx, y + mh / 2, 13 * u, fg, FONTS.mac) + 18 * u;
  const rx = x + w - 14 * u; txt(g, o.time ?? "Tue Dec 2  9:41 AM", rx, y + mh / 2, 13 * u, fg, FONTS.mac, { align: "right" });
  icon.search(g, rx - 172 * u, y + mh / 2, 14 * u, fg); icon.wifi(g, rx - 205 * u, y + mh / 2 - 2 * u, 15 * u, fg); icon.battery(g, rx - 245 * u, y + mh / 2, 16 * u, fg, 0.8, true);
  return mh;
}
function macDock(g, x, y, w, h, u, o) {
  const apps = o.apps ?? ["finder", "safari", "messages", "mail", "terminal", "code", "settings"], s = 54 * u, gap = 8 * u, dw = apps.length * (s + gap) + gap, dh = s + 14 * u;
  const dx = x + (w - dw) / 2, dy = y + h - dh - 6 * u;
  rr(g, dx, dy, dw, dh, 20 * u, o.dark ? "rgba(40,40,40,0.55)" : "rgba(255,255,255,0.4)", "rgba(255,255,255,0.35)", u);
  apps.forEach((k, i) => { const col = { finder: "#3e9bf5", safari: "#1f8ef1", messages: "#34c759", mail: "#3d8cf5", terminal: "#1e1e1e", code: "#0f7dd6", settings: "#8e8e93", chrome: "#ea4335", discord: "#5865f2", whatsapp: "#25d366", telegram: "#2aabee" }[k] ?? "#888";
    const ix = dx + gap + i * (s + gap), iy = dy + 7 * u; rr(g, ix, iy, s, s, s * 0.23, col);
    if (k === "terminal") txt(g, ">_", ix + s * 0.3, iy + s * 0.35, s * 0.3, "#ffffff", FONTS.monoMac, { weight: 700 });
    if (o.active === k) { g.fillStyle = o.dark ? "#ffffff" : "#000000"; g.beginPath(); g.arc(ix + s / 2, dy + dh - 3 * u, 2 * u, 0, 7); g.fill(); } });
}
function gnomeTopBar(g, x, y, w, u, o) {
  const bh = 32 * u; rect(g, x, y, w, bh, "#000000");
  rr(g, x + 12 * u, y + 9 * u, 34 * u, 14 * u, 7 * u, "#ffffff"); // the workspace indicator (GNOME 45+: a pill for the active workspace)
  for (const k of [0, 1]) { g.fillStyle = "#9a9a9a"; g.beginPath(); g.arc(x + 58 * u + k * 14 * u, y + bh / 2, 3.5 * u, 0, 7); g.fill(); }
  txt(g, o.time ?? "Dec 2  09:41", x + w / 2, y + bh / 2, 14 * u, "#ffffff", FONTS.linux, { align: "center", weight: 700 });
  const rx = x + w - 18 * u; icon.battery(g, rx - 8 * u, y + bh / 2, 15 * u, "#ffffff", 0.8, false); icon.wifi(g, rx - 64 * u, y + bh / 2 - 3 * u, 16 * u, "#ffffff");
  txt(g, "🔊", rx - 40 * u, y + bh / 2, 12 * u, "#ffffff", FONTS.emoji, { align: "center" });
  return bh;
}
function gnomeDock(g, x, y, h, u, o) {
  const apps = o.apps ?? ["firefox", "files", "terminal", "code", "settings"], s = 48 * u, dw = 64 * u;
  rect(g, x, y, dw, h, "rgba(25,25,25,0.82)");
  apps.forEach((k, i) => { const col = { firefox: "#ff7139", files: "#e9e2d0", terminal: "#2c2c2c", code: "#0f7dd6", settings: "#8e8e93", chrome: "#ea4335", discord: "#5865f2", telegram: "#2aabee" }[k] ?? "#888";
    const iy = y + 12 * u + i * (s + 12 * u); rr(g, x + 8 * u, iy, s, s, 10 * u, col);
    if (k === "terminal") txt(g, ">_", x + 8 * u + s * 0.25, iy + s * 0.5, s * 0.3, "#ffffff", FONTS.monoLinux, { weight: 700 });
    if (o.active === k) rr(g, x + 2 * u, iy + s / 2 - 5 * u, 4 * u, 10 * u, 2 * u, "#e95420"); });
  return dw;
}

// ---------------------------------------------------------------- one window: its frame and title bar, by system
/** Draw a window frame; returns the client area {x, y, w, h} (where the app draws). `bar: false`: the app draws its own. */
export function windowFrame(g, os, x, y, w, h, u, { title = "", dark = false, bar = true, icon: ic = null } = {}) {
  const rad = (os === "mac" ? 10 : os === "linux" ? 12 : 8) * u;
  g.save(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 28 * u; g.shadowOffsetY = 8 * u; rr(g, x, y, w, h, rad, dark ? "#202020" : "#ffffff"); g.restore();
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, rad); g.clip();
  let top = 0;
  if (bar) {
    if (os === "windows") { top = 32 * u; rect(g, x, y, w, top, dark ? "#202020" : "#f3f3f3"); if (ic) rr(g, x + 12 * u, y + 9 * u, 14 * u, 14 * u, 3 * u, ic);
      txt(g, title, x + (ic ? 34 : 14) * u, y + top / 2, 12 * u, dark ? "#ffffff" : "#1a1a1a", FONTS.windows);
      const fg = dark ? "#ffffff" : "#1a1a1a"; icon.minimise(g, x + w - 115 * u, y + top / 2, 14 * u, fg); icon.maximise(g, x + w - 69 * u, y + top / 2, 14 * u, fg); icon.close(g, x + w - 23 * u, y + top / 2, 14 * u, fg); }
    else if (os === "mac") { top = 28 * u; rect(g, x, y, w, top, dark ? "#2b2b2b" : "#ececec"); line(g, x, y + top, x + w, y + top, dark ? "#3c3c3c" : "#d4d4d4", u);
      ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 20 * u + i * 20 * u, y + top / 2, 6 * u, 0, 7); g.fill(); });
      txt(g, title, x + w / 2, y + top / 2, 13 * u, dark ? "#e6e6e6" : "#4d4d4d", FONTS.mac, { align: "center", weight: 600, maxW: w * 0.6 }); }
    else { top = 46 * u; rect(g, x, y, w, top, dark ? "#303030" : "#ebebeb"); line(g, x, y + top, x + w, y + top, dark ? "#1e1e1e" : "#d0d0d0", u);
      txt(g, title, x + w / 2, y + top / 2, 14 * u, dark ? "#ffffff" : "#2e3436", FONTS.linux, { align: "center", weight: 700, maxW: w * 0.6 });
      g.fillStyle = dark ? "#4a4a4a" : "#d8d8d8"; g.beginPath(); g.arc(x + w - 24 * u, y + top / 2, 12 * u, 0, 7); g.fill(); icon.close(g, x + w - 24 * u, y + top / 2, 10 * u, dark ? "#fff" : "#2e3436");
      for (const k of [1, 2]) { g.fillStyle = dark ? "#3a3a3a" : "#e2e2e2"; g.beginPath(); g.arc(x + w - 24 * u - k * 32 * u, y + top / 2, 12 * u, 0, 7); g.fill(); }
      icon.minimise(g, x + w - 88 * u, y + top / 2, 10 * u, dark ? "#fff" : "#2e3436"); icon.maximise(g, x + w - 56 * u, y + top / 2, 9 * u, dark ? "#fff" : "#2e3436"); }
  }
  g.restore();
  return { x, y: y + top, w, h: h - top, rad };
}

// ---------------------------------------------------------------- terminals
const TERM = {
  powershell: { bg: "#0c0c0c", fg: "#cccccc", prompt: "#cccccc", cmd: "#ffff00", arg: "#cccccc", path: null },
  cmd: { bg: "#0c0c0c", fg: "#cccccc", prompt: "#cccccc", cmd: "#cccccc", arg: "#cccccc" },
  zsh: { bg: "#ffffff", fg: "#000000", prompt: "#000000", cmd: "#000000", arg: "#000000" },
  zshDark: { bg: "#1e1e1e", fg: "#f2f2f2", prompt: "#f2f2f2", cmd: "#f2f2f2", arg: "#f2f2f2" },
  bash: { bg: "#300a24", fg: "#ffffff", user: "#8ae234", path: "#729fcf", cmd: "#ffffff", arg: "#ffffff" },
};
/** The prompt pieces for a shell: [[text, colour]...]. */
function prompt(shell, o, P) {
  const user = o.user ?? "leo", host = o.host ?? (shell === "zsh" ? "Leos-MacBook-Pro" : "ubuntu"), cwd = o.cwd;
  if (shell === "powershell") return [[`PS ${cwd ?? `C:\\Users\\${user}`}> `, P.prompt]];
  if (shell === "cmd") return [[`${cwd ?? `C:\\Users\\${user}`}>`, P.prompt]];
  if (shell === "zsh") return [[`${user}@${host} ${cwd ?? "~"} % `, P.prompt]];
  return [[`${user}@${host}`, P.user], [":", P.fg], [cwd ?? "~", P.path], ["$ ", P.fg]];
}
const DEFAULT_SHELL = { windows: "powershell", mac: "zsh", linux: "bash" };
/**
 * A terminal window with its real chrome: Windows Terminal (PowerShell or cmd), macOS Terminal (zsh) or GNOME
 * Terminal (bash). `lines`: [{ cmd }, { out, color? }...]; with `reveal`, lines appear across p and the last command
 * types itself out.
 */
export function terminal(g, x, y, w, h, spec, p = 0) {
  const os = spec.os ?? (spec.shell === "zsh" ? "mac" : spec.shell === "bash" ? "linux" : "windows"), shell = spec.shell ?? DEFAULT_SHELL[os];
  const u = spec.u ?? Math.min(w / 900, h / 560), P = TERM[shell === "zsh" && spec.dark ? "zshDark" : shell] ?? TERM.bash, mono = MONO[os];
  let area;
  if (os === "windows") { // Windows Terminal: the tab row is the title bar
    const rad = 8 * u; g.save(); g.shadowColor = "rgba(0,0,0,0.4)"; g.shadowBlur = 24 * u; rr(g, x, y, w, h, rad, P.bg); g.restore();
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, rad); g.clip(); const th = 40 * u; rect(g, x, y, w, th, "#202020");
    rr(g, x + 8 * u, y + 6 * u, 236 * u, th - 6 * u, [8 * u, 8 * u, 0, 0], P.bg);
    rr(g, x + 18 * u, y + 15 * u, 16 * u, 16 * u, 3 * u, shell === "cmd" ? "#3a3a3a" : "#012456"); txt(g, shell === "cmd" ? "C:\\" : ">_", x + 26 * u, y + 23 * u, 7 * u, "#ffffff", mono, { align: "center", weight: 700 });
    txt(g, spec.title ?? (shell === "cmd" ? "Command Prompt" : "Windows PowerShell"), x + 42 * u, y + 23 * u, 12 * u, "#ffffff", FONTS.windows, { maxW: 170 * u });
    icon.close(g, x + 228 * u, y + 23 * u, 9 * u, "#cfcfcf"); icon.plus(g, x + 264 * u, y + 22 * u, 12 * u, "#cfcfcf"); txt(g, "⌄", x + 292 * u, y + 18 * u, 13 * u, "#cfcfcf", FONTS.windows, { align: "center" });
    icon.minimise(g, x + w - 115 * u, y + th / 2, 14 * u, "#fff"); icon.maximise(g, x + w - 69 * u, y + th / 2, 14 * u, "#fff"); icon.close(g, x + w - 23 * u, y + th / 2, 14 * u, "#fff");
    g.restore(); area = { x, y: y + th, w, h: h - th };
  } else {
    const title = spec.title ?? (os === "mac" ? `${spec.user ?? "leo"} — -zsh — 80×24` : `${spec.user ?? "leo"}@${spec.host ?? "ubuntu"}: ${spec.cwd ?? "~"}`);
    area = windowFrame(g, os, x, y, w, h, u, { title, dark: os === "linux" || spec.dark });
    g.save(); g.beginPath(); g.roundRect(area.x, area.y, area.w, area.h, [0, 0, area.rad, area.rad]); g.clip(); rect(g, area.x, area.y, area.w, area.h, P.bg); g.restore();
  }
  // the text: banner, then lines; the last command types itself out
  // text sized by the window: about `cols` characters across (64 by default: readable on a screen in a video)
  const px = spec.fontSize ? spec.fontSize * u : area.w / (spec.cols ?? 64) / 0.6, lh = px * 1.32, pad = Math.max(10 * u, px * 0.6);
  const banner = spec.banner === false ? [] : (spec.banner ?? (shell === "powershell" ? ["Windows PowerShell", "Copyright (C) Microsoft Corporation. All rights reserved.", "", "Install the latest PowerShell for new features and improvements! https://aka.ms/PSWindows", ""]
    : shell === "cmd" ? ["Microsoft Windows [Version 10.0.26100.2605]", "(c) Microsoft Corporation. All rights reserved.", ""] : shell === "zsh" ? ["Last login: Tue Dec  2 09:41:07 on ttys000"] : []));
  const items = spec.lines ?? [], n = shown(items.length, p, spec.reveal), rows = [];
  for (const b of banner) rows.push([[b, P.fg]]);
  let cur = null;
  items.slice(0, n).forEach((it, i) => {
    if (it.cmd != null) {
      let c = it.cmd; if (spec.reveal && i === n - 1) { const k = (p * items.length) % 1 || 1; c = c.slice(0, Math.ceil(c.length * Math.min(1, k * 1.6))); }
      const parts = c.split(" "); cur = [...prompt(shell, { ...spec, ...it }, P), [parts[0], P.cmd], [parts.length > 1 ? " " + parts.slice(1).join(" ") : "", P.arg]]; rows.push(cur);
    } else for (const l of String(it.out ?? "").split("\n")) rows.push([[l, it.color ?? P.fg]]);
  });
  if (!items.length || (items[n - 1] && items[n - 1].cmd == null && spec.prompt !== false)) rows.push(prompt(shell, spec, P));
  const fit = Math.max(1, Math.floor((area.h - pad * 2) / lh)), vis = rows.slice(-fit);
  g.save(); g.beginPath(); g.rect(area.x, area.y, area.w, area.h); g.clip();
  vis.forEach((row, i) => { let cx = area.x + pad; for (const [t, col] of row) { if (!t) continue; cx += txt(g, t, cx, area.y + pad + i * lh + lh / 2, px, col, mono); } });
  // the cursor after the last row
  const last = vis[vis.length - 1] ?? [], lw = (() => { let s = 0; for (const [t] of last) { g.font = `400 ${px}px ${mono}`; s += g.measureText(t).width; } return s; })();
  const blink = spec.cursor !== false && Math.floor(p * 12) % 2 === 0;
  if (blink) rect(g, area.x + pad + lw, area.y + pad + (vis.length - 1) * lh + lh * 0.12, os === "windows" ? px * 0.55 : px * 0.55, os === "windows" ? lh * 0.2 + lh * 0.55 : lh * 0.78, shell === "zsh" && !spec.dark ? "#00000088" : "#ffffffcc");
  g.restore();
}

// ---------------------------------------------------------------- browsers: Chrome, Edge, Firefox, Safari
const BROWSERS = {
  chrome: { frame: ["#dfe3e7", "#202124"], tab: ["#ffffff", "#35363a"], bar: ["#ffffff", "#35363a"], field: ["#e9eef6", "#282a2d"], text: ["#1f1f1f", "#e3e3e3"], mute: ["#474747", "#c4c7c5"], tabR: 10, fieldR: 1, tabW: 240 },
  edge: { frame: ["#f7f7f7", "#1f1f1f"], tab: ["#ffffff", "#3b3b3b"], bar: ["#ffffff", "#3b3b3b"], field: ["#f7f7f7", "#2b2b2b"], text: ["#1a1a1a", "#ffffff"], mute: ["#5d5d5d", "#c8c8c8"], tabR: 8, fieldR: 0.2, tabW: 240, profileLeft: true },
  firefox: { frame: ["#f0f0f4", "#1c1b22"], tab: ["#ffffff", "#42414d"], bar: ["#f9f9fb", "#2b2a33"], field: ["#f0f0f4", "#1c1b22"], text: ["#15141a", "#fbfbfe"], mute: ["#5b5b66", "#cfcfd8"], tabR: 4, fieldR: 0.15, tabW: 225, floating: true },
  safari: { frame: ["#f6f6f6", "#2d2d2d"], tab: ["#f6f6f6", "#3b3b3b"], bar: ["#f6f6f6", "#2d2d2d"], field: ["#e3e3e3", "#454545"], text: ["#1d1d1f", "#f5f5f7"], mute: ["#6e6e73", "#a1a1a6"], tabR: 6, fieldR: 0.25 },
};
/**
 * A browser window: `{ browser: "chrome" | "edge" | "firefox" | "safari", url, tabs: [{ title, favicon (a colour) }],
 * active, page: <spec> or draw(g, x, y, w, h, p), os, dark }`. Each keeps its own tab shapes, toolbar and address bar.
 */
export function browser(g, x, y, w, h, spec, p, drawPage) {
  const kind = spec.browser ?? (spec.os === "mac" ? "safari" : "chrome"), B = BROWSERS[kind] ?? BROWSERS.chrome, d = spec.dark ? 1 : 0;
  const u = spec.u ?? Math.min(w / 1280, h / 800) * 1.2, os = kind === "safari" ? "mac" : spec.os ?? "windows", mac = os === "mac";
  const rad = (mac ? 10 : 8) * u; g.save(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 26 * u; rr(g, x, y, w, h, rad, B.bar[d]); g.restore();
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, rad); g.clip();
  const tabs = spec.tabs ?? [{ title: spec.title ?? String(spec.url ?? "New Tab").replace(/^https?:\/\//, "").split("/")[0], favicon: spec.favicon }], act = spec.active ?? 0;
  const url = String(spec.url ?? "example.com").replace(/^https?:\/\//, ""), host = url.split("/")[0], rest = url.slice(host.length), fg = B.text[d], mute = B.mute[d];
  const lights = (cy) => ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 20 * u + i * 20 * u, cy, 6 * u, 0, 7); g.fill(); });
  const winCtl = (cy) => { icon.minimise(g, x + w - 115 * u, cy, 13 * u, fg); icon.maximise(g, x + w - 69 * u, cy, 13 * u, fg); icon.close(g, x + w - 23 * u, cy, 13 * u, fg); };
  const fav = (fx, fy, t) => { g.fillStyle = t.favicon ?? "#8a8a8a"; g.beginPath(); g.arc(fx, fy, 7 * u, 0, 7); g.fill(); };
  let pageY;
  if (kind === "safari") { // one unified toolbar: lights, sidebar, back/forward, the centred address field, share / + / tabs
    const bh = 52 * u; rect(g, x, y, w, bh, B.bar[d]); lights(y + bh / 2);
    rr(g, x + 84 * u, y + bh / 2 - 9 * u, 22 * u, 18 * u, 3 * u, null, mute, 1.5 * u); line(g, x + 92 * u, y + bh / 2 - 9 * u, x + 92 * u, y + bh / 2 + 9 * u, mute, 1.5 * u);
    icon.back(g, x + 128 * u, y + bh / 2, 16 * u, mute); g.save(); g.translate(x + 156 * u, y + bh / 2); g.scale(-1, 1); icon.back(g, 0, 0, 16 * u, mute + "88"); g.restore();
    const fw = Math.min(w * 0.46, 620 * u); rr(g, x + (w - fw) / 2, y + 10 * u, fw, bh - 20 * u, 8 * u, B.field[d]);
    rr(g, x + w / 2 - (host.length * 4.2 + 14) * u, y + bh / 2 - 4 * u, 8 * u, 7 * u, 1.5 * u, mute); txt(g, host, x + w / 2 + 6 * u, y + bh / 2, 14 * u, fg, FONTS.mac, { align: "center" });
    icon.share(g, x + w - 96 * u, y + bh / 2, 17 * u, mute); icon.plus(g, x + w - 62 * u, y + bh / 2, 15 * u, mute); rr(g, x + w - 36 * u, y + bh / 2 - 7 * u, 14 * u, 14 * u, 3 * u, null, mute, 1.5 * u);
    pageY = y + bh;
    if (tabs.length > 1) { const th = 32 * u, tw = w / tabs.length; rect(g, x, pageY, w, th, d ? "#232323" : "#e3e3e3"); tabs.forEach((t, i) => { if (i === act) rect(g, x + i * tw, pageY, tw, th, B.tab[d]); else if (i) line(g, x + i * tw, pageY + 7 * u, x + i * tw, pageY + th - 7 * u, mute + "66", u); fav(x + i * tw + tw / 2 - 60 * u, pageY + th / 2, t); txt(g, t.title, x + i * tw + tw / 2 - 46 * u, pageY + th / 2, 12 * u, fg, FONTS.mac, { maxW: tw - 70 * u }); }); pageY += th; }
    line(g, x, pageY, x + w, pageY, d ? "#1a1a1a" : "#d1d1d1", u);
  } else {
    const tabH = (kind === "firefox" ? 44 : 40) * u, barH = (kind === "firefox" ? 40 : 46) * u; rect(g, x, y, w, tabH, B.frame[d]);
    let tx = x + (mac ? 84 : kind === "edge" ? 52 : 10) * u; if (mac) lights(y + tabH / 2);
    if (kind === "edge") avatar(g, x + 14 * u, y + tabH / 2 - 12 * u, 24 * u, spec.profile ?? "Leo");
    tabs.forEach((t, i) => { const tw = Math.min(B.tabW * u, (w - 240 * u) / tabs.length), on = i === act, cy = y + tabH / 2 + (kind === "firefox" ? 0 : 3 * u);
      if (on) { if (B.floating) { g.save(); g.shadowColor = "rgba(0,0,0,0.18)"; g.shadowBlur = 4 * u; rr(g, tx, y + 6 * u, tw, tabH - 12 * u, B.tabR * u, B.tab[d]); g.restore(); }
        else { rr(g, tx, y + 7 * u, tw, tabH - 7 * u, [B.tabR * u, B.tabR * u, 0, 0], B.tab[d]); } }
      else if (i !== act - 1 && i < tabs.length - 1) line(g, tx + tw, y + 14 * u, tx + tw, y + tabH - 10 * u, mute + "66", u);
      fav(tx + 18 * u, cy, t); txt(g, t.title, tx + 32 * u, cy, 12 * u, fg, kind === "edge" ? FONTS.windows : FONTS.web, { maxW: tw - 62 * u }); if (on || kind !== "firefox") icon.close(g, tx + tw - 16 * u, cy, 9 * u, mute); tx += tw + (B.floating ? 4 * u : 0); });
    icon.plus(g, tx + 18 * u, y + tabH / 2 + 2 * u, 12 * u, mute); if (!mac) winCtl(y + tabH / 2);
    const by = y + tabH; rect(g, x, by, w, barH, B.bar[d]); line(g, x, by + barH, x + w, by + barH, d ? "#00000066" : "#0000001f", u);
    icon.back(g, x + 22 * u, by + barH / 2, 16 * u, mute); g.save(); g.translate(x + 54 * u, by + barH / 2); g.scale(-1, 1); icon.back(g, 0, 0, 16 * u, mute + "77"); g.restore();
    g.strokeStyle = mute; g.lineWidth = 1.8 * u; g.beginPath(); g.arc(x + 88 * u, by + barH / 2, 7 * u, -0.3, 4.9); g.stroke();
    const fx = x + 110 * u, fw = w - 230 * u, fh = barH - (kind === "firefox" ? 8 : 12) * u; rr(g, fx, by + (barH - fh) / 2, fw, fh, fh * B.fieldR * (B.fieldR >= 1 ? 0.5 : 1), B.field[d]);
    rr(g, fx + 18 * u, by + barH / 2 - 3 * u, 10 * u, 8 * u, 1.5 * u, mute); g.strokeStyle = mute; g.lineWidth = 1.6 * u; g.beginPath(); g.arc(fx + 23 * u, by + barH / 2 - 3 * u, 3.2 * u, Math.PI, 0); g.stroke();
    const hw = txt(g, host, fx + 38 * u, by + barH / 2, 14 * u, fg, FONTS.web); txt(g, rest, fx + 38 * u + hw, by + barH / 2, 14 * u, mute, FONTS.web, { maxW: fw - 120 * u - hw });
    txt(g, "☆", fx + fw - 22 * u, by + barH / 2, 16 * u, mute, FONTS.web, { align: "center" });
    if (kind === "firefox") { txt(g, "≡", x + w - 26 * u, by + barH / 2, 20 * u, mute, FONTS.web, { align: "center" }); }
    else if (kind === "edge") { icon.dots(g, x + w - 26 * u, by + barH / 2, 16 * u, mute); icon.bookmark(g, x + w - 66 * u, by + barH / 2, 16 * u, mute); }
    else { icon.dots(g, x + w - 24 * u, by + barH / 2, 16 * u, mute, true); avatar(g, x + w - 66 * u, by + barH / 2 - 12 * u, 24 * u, spec.profile ?? "Leo"); }
    pageY = by + barH;
  }
  const page = { x, y: pageY, w, h: y + h - pageY };
  g.save(); g.beginPath(); g.rect(page.x, page.y, page.w, page.h); g.clip(); rect(g, page.x, page.y, page.w, page.h, spec.dark ? "#202124" : "#ffffff");
  if (drawPage) drawPage(page); g.restore(); g.restore();
}

// ---------------------------------------------------------------- a whole desktop
/**
 * A desktop with its system bars and windows: `{ app: "windows" | "mac" | "linux", windows: [{ x, y, w, h (0..1 of the
 * screen), title, content: <spec> }], dock/taskbar apps, time }`. Each window's content is drawn by `drawContent`.
 */
export function desktop(g, x, y, w, h, spec, p, drawContent) {
  const os = spec.app, u = spec.u ?? w / 1920;
  wallpaper(g, os, x, y, w, h, spec.dark);
  let top = 0, bottom = 0, left = 0;
  if (os === "mac") top = 24 * u; else if (os === "linux") { top = 32 * u; left = 64 * u; } else bottom = 48 * u;
  const W = w - left, H = h - top - bottom;
  for (const win of spec.windows ?? []) {
    const wx = x + left + (win.x ?? 0.1) * W, wy = y + top + (win.y ?? 0.08) * H, ww = (win.w ?? 0.8) * W, wh = (win.h ?? 0.8) * H, c = win.content ?? {};
    const own = c.app === "terminal" || c.app === "browser" || c.app === "chrome" || c.app === "edge" || c.app === "firefox" || c.app === "safari";
    if (own) drawContent({ ...c, os: c.os ?? os, u: c.u ?? u * 1.15 }, wx, wy, ww, wh);
    else { const a = windowFrame(g, os, wx, wy, ww, wh, u * 1.15, { title: win.title ?? "", dark: win.dark ?? spec.dark, icon: win.icon });
      g.save(); g.beginPath(); g.roundRect(a.x, a.y, a.w, a.h, [0, 0, a.rad, a.rad]); g.clip(); drawContent(c, a.x, a.y, a.w, a.h); g.restore(); }
  }
  if (os === "windows") windowsTaskbar(g, x, y, w, h, u, spec);
  else if (os === "mac") { macMenuBar(g, x, y, w, u, spec); if (spec.dock !== false) macDock(g, x, y, w, h, u, spec); }
  else { gnomeTopBar(g, x, y, w, u, spec); gnomeDock(g, x, y + top, h - top, u, spec); }
}
