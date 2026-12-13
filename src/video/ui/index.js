// App screens that look like the real thing, for the screens in a video (a laptop, a phone, a TV, a billboard):
// Windows / macOS / Ubuntu desktops and windows, terminals (Windows Terminal with PowerShell or cmd, macOS Terminal with
// zsh, GNOME Terminal with bash), a browser, phones (iPhone, Android), chats (WhatsApp, Telegram, iMessage, Discord)
// and social media (X, Facebook, Instagram, LinkedIn, Reddit). One call draws a spec on a canvas; specs nest (a
// terminal in a desktop window, an app inside a phone, a page in the browser). Frame-pure: what shows is a function
// of the spec and p (0..1 through the shot: with `reveal`, messages and terminal lines appear and counts grow).
// Brand names are drawn as text; no logos are reproduced. BlockRig extra.
//
//   drawApp(g, { app: "whatsapp", title: "Mom", messages: [{ from: "them", text: "dinner!" }, { from: "me", text: "5 min" }] }, p)
//   drawApp(g, { app: "iphone", screen: { app: "x", post: { name: "Leo", handle: "leo", verified: true, text: "gm" } } })
//   drawApp(g, { app: "windows", windows: [{ content: { app: "terminal", lines: [{ cmd: "whoami" }, { out: "desktop\\leo" }] } }] })
//   const tv = appScreen(3.2, 1.8, spec); tv.show(spec, p)   // a glowing screen panel for the 3D scene
import { panel } from "../boards.js";
import { rect } from "./common.js";
import { desktop, terminal, browser } from "./desktop.js";
import { phoneBars, chat, social } from "./apps.js";
import { webApp, WEB_APPS } from "./web.js";
import { camera, lockscreen, call } from "./phone.js";
import { report, payout } from "./bounty.js";
export { REPORT_STATUS } from "./bounty.js";

export { FONTS, icon, avatar } from "./common.js";
export { windowFrame } from "./desktop.js";
export { appDevice, holdDevice, useDevice, appScreenOn, DEVICES } from "./devices.js";

/** Every app `drawApp` knows, by the name its spec uses. */
export const APPS = ["windows", "mac", "linux", "terminal", "browser", "chrome", "edge", "firefox", "safari", "iphone", "android", "camera", "lockscreen", "call", "whatsapp", "telegram", "imessage", "discord", "x", "facebook", "instagram", "linkedin", "reddit", "hackerone", "bugcrowd", "payout", "custom"];
/** Phone screens drawn edge to edge (the system bars over them in white). */
const FULL = new Set(["camera", "lockscreen", "call"]);
const BROWSER_NAMES = new Set(["chrome", "edge", "firefox", "safari"]);
const STATUS_BG = { whatsapp: ["#ffffff", "#1f2c34"], telegram: ["#517da2", "#212d3b"], imessage: ["#f6f6f6", "#1c1c1e"], x: ["#ffffff", "#000000"], facebook: ["#ffffff", "#242526"], instagram: ["#ffffff", "#000000"], linkedin: ["#ffffff", "#1b1f23"], reddit: ["#ffffff", "#030303"], discord: ["#313338", "#313338"] };
const LIGHT_TEXT_BAR = new Set(["telegram", "discord"]);

/**
 * Draw an app screen `spec` into `r` ({ x, y, w, h }; the whole canvas by default) at p (0..1 through the shot).
 * `spec.app` is one of APPS; see the module comment and the typings for each spec's fields.
 */
export function drawApp(g, spec, p = 0, r = null) {
  const { x, y, w, h } = r ?? { x: 0, y: 0, w: g.canvas.width, h: g.canvas.height };
  const app = spec?.app;
  const nested = (c, cx, cy, cw, ch) => drawApp(g, c, p, { x: cx, y: cy, w: cw, h: ch });
  g.save();
  switch (app) {
    case "windows": case "mac": case "linux": desktop(g, x, y, w, h, spec, p, nested); break;
    case "terminal": terminal(g, x, y, w, h, spec, p); break;
    case "browser": case "chrome": case "edge": case "firefox": case "safari": browser(g, x, y, w, h, BROWSER_NAMES.has(app) ? { browser: app, ...spec } : spec, p, (a) => { if (spec.page) nested(spec.page, a.x, a.y, a.w, a.h); else if (spec.draw) spec.draw(g, a.x, a.y, a.w, a.h, p); }); break;
    case "iphone": case "android": {
      const ios = app === "iphone", u = w / 390, inner = spec.screen ?? {}, dark = spec.dark ?? inner.dark;
      let sx = x, sy = y, sw = w, sh = h;
      if (spec.frame) { // a phone body around the screen (for a flat picture of a phone)
        const b = 12 * u; rect(g, x, y, w, h, "rgba(0,0,0,0)"); g.fillStyle = "#1c1c1e"; g.beginPath(); g.roundRect(x, y, w, h, 56 * u); g.fill();
        sx = x + b; sy = y + b; sw = w - b * 2; sh = h - b * 2; g.beginPath(); g.roundRect(sx, sy, sw, sh, 46 * u); g.clip();
      }
      const top = (ios ? 54 : 32) * (sw / 390), bottom = (ios ? 34 : 24) * (sw / 390), bar = STATUS_BG[inner.app]?.[dark ? 1 : 0] ?? (dark ? "#000000" : "#ffffff");
      if (FULL.has(inner.app)) { nested({ os: ios ? "ios" : "android", ...inner, dark }, sx, sy, sw, sh); phoneBars(g, sx, sy, sw, sh, { ...spec, dark: true, barColor: spec.barColor ?? "#ffffff", homeIndicator: inner.app !== "camera", statusBar: inner.app !== "camera" || !ios, carrier: inner.app === "lockscreen" && ios ? spec.carrier ?? "" : spec.carrier }); break; }
      rect(g, sx, sy, sw, sh, bar);
      if (inner.app) nested({ ...inner, dark, layout: "mobile" }, sx, sy + top, sw, sh - top - bottom);
      rect(g, sx, sy + sh - bottom, sw, bottom, inner.app === "whatsapp" || inner.app === "telegram" ? (dark ? "#0b141a" : "#ffffff") : bar);
      phoneBars(g, sx, sy, sw, sh, { ...spec, dark, barColor: spec.barColor ?? (LIGHT_TEXT_BAR.has(inner.app) ? "#ffffff" : undefined) });
      break;
    }
    case "camera": camera(g, x, y, w, h, spec, p); break;
    case "lockscreen": lockscreen(g, x, y, w, h, spec, p); break;
    case "call": call(g, x, y, w, h, spec, p); break;
    case "hackerone": case "bugcrowd": report(g, x, y, w, h, spec, p); break;
    case "payout": payout(g, x, y, w, h, spec, p); break;
    case "whatsapp": case "telegram": case "imessage": case "discord": case "x": case "facebook": case "instagram": case "linkedin": case "reddit": {
      // the web / desktop version on a wide screen (a laptop, a monitor), the app on a tall one (a phone); layout: "web" | "mobile" to choose
      const web = WEB_APPS.has(app) && (spec.layout === "web" || (spec.layout !== "mobile" && w > h * 1.1));
      if (web) webApp(g, x, y, w, h, spec, p); else if (["whatsapp", "telegram", "imessage", "discord"].includes(app)) chat(g, x, y, w, h, spec, p); else social(g, x, y, w, h, spec, p);
      break; }
    case "custom": spec.draw?.(g, x, y, w, h, p); break;
    default: rect(g, x, y, w, h, "#000000");
  }
  g.restore();
}

/**
 * A glowing 3D screen `w` by `h` studs showing an app spec (blockrig/video panel underneath). `show(spec, p)` redraws
 * when the spec or p changes (pass `spec.key` to skip comparing a big spec). `px`: the canvas width in pixels.
 */
export function appScreen(w, h, spec = null, { px = 1024, emissive = true } = {}) {
  let cur = spec;
  const mesh = panel(w, h, px, (g, W, H, _key, p) => drawApp(g, cur ?? {}, p, { x: 0, y: 0, w: W, h: H }), { emissive });
  const keyOf = (s) => s?.key ?? JSON.stringify(s, (k, v) => (typeof v === "function" ? "fn" : v && typeof v === "object" && "width" in v && "height" in v && !Array.isArray(v) && !("app" in v) ? `img${v.width}x${v.height}` : v));
  mesh.show = (s, p = 0) => { cur = s; mesh.set(keyOf(s), p); };
  if (spec) mesh.show(spec, 0);
  return mesh;
}
