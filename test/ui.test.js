// blockrig/video ui: app screens drawn on a canvas. A recording stand-in for the 2D context (no browser): every
// app draws without throwing, shows the real UI's text (prompts, names, counts), and `reveal` brings messages in
// across the shot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { drawApp, APPS } from "../src/video/index.js";

function fakeCanvas(W = 1080, H = 1920) {
  const texts = [], state = { font: "400 10px sans-serif" };
  const px = () => +(/(\d+(?:\.\d+)?)px/.exec(state.font)?.[1] ?? 10);
  const grad = { addColorStop() {} };
  const g = new Proxy({}, {
    get(_, k) {
      if (k === "canvas") return { width: W, height: H };
      if (k === "fillText") return (s) => texts.push(String(s));
      if (k === "measureText") return (s) => ({ width: String(s).length * px() * 0.55 });
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => grad;
      if (k in state) return state[k];
      return () => {};
    },
    set(_, k, v) { state[k] = v; return true; },
  });
  return { g, texts };
}
const shows = (texts, s) => texts.some((t) => t.includes(s));

const SPECS = {
  windows: { app: "windows", windows: [{ content: { app: "terminal", lines: [{ cmd: "whoami" }, { out: "desktop\\leo" }] } }] },
  mac: { app: "mac", windows: [{ content: { app: "terminal", lines: [{ cmd: "ls" }] } }] },
  linux: { app: "linux", windows: [{ content: { app: "terminal", lines: [{ cmd: "id" }] } }] },
  terminal: { app: "terminal", os: "linux", lines: [{ cmd: "nmap -sV 10.0.0.1" }, { out: "22/tcp open ssh" }] },
  browser: { app: "browser", url: "https://example.com/login", page: { app: "x", bar: false, post: { name: "Leo", text: "hi" } } },
  iphone: { app: "iphone", screen: { app: "whatsapp", title: "Mom", messages: [{ from: "them", text: "dinner" }] } },
  android: { app: "android", screen: { app: "telegram", title: "Team", messages: [{ from: "me", text: "solved" }] } },
  whatsapp: { app: "whatsapp", title: "Mom", messages: [{ from: "them", text: "where are you" }, { from: "me", text: "behind you" }] },
  telegram: { app: "telegram", title: "CTF", messages: [{ from: "me", text: "flag{x}" }] },
  imessage: { app: "imessage", title: "Dad", messages: [{ from: "them", text: "admin admin?" }] },
  discord: { app: "discord", title: "general", messages: [{ from: "kid", text: "gg" }] },
  x: { app: "x", post: { name: "Leo", handle: "leo", verified: true, text: "new keys", likes: 2431 } },
  facebook: { app: "facebook", post: { name: "Ayu", text: "Happy birthday", likes: 1, comments: 1, shares: 0 } },
  instagram: { app: "instagram", post: { handle: "dad_official", text: "vacation", likes: 87 } },
  linkedin: { app: "linkedin", post: { name: "Leo", headline: "Hunter", text: "humbled", likes: 10 } },
  reddit: { app: "reddit", post: { subreddit: "bugbounty", title: "Check your bug first", likes: 12400 } },
  custom: { app: "custom", draw: (g) => g.fillText("mine", 0, 0) },
  chrome: { app: "chrome", url: "https://a.com/b" }, edge: { app: "edge", url: "https://a.com" }, firefox: { app: "firefox", url: "https://a.com" }, safari: { app: "safari", url: "https://a.com" },
  camera: { app: "camera", selfie: true, recording: 12 }, hackerone: { app: "hackerone", report: { title: "XSS", status: "resolved", severity: "high", score: 8.1, bounty: 1500 } }, bugcrowd: { app: "bugcrowd", report: { title: "XSS", severity: "critical" } }, payout: { app: "payout", amount: 1500 }, lockscreen: { app: "lockscreen", notifications: [{ app: "WhatsApp", title: "Mom", text: "hi" }] }, call: { app: "call", name: "Mom" },
};

test("drawApp: every app draws without throwing", () => {
  for (const app of APPS) { const { g } = fakeCanvas(); assert.doesNotThrow(() => drawApp(g, SPECS[app], 0.5), app); }
});

test("drawApp: terminals show the real prompts (PowerShell, zsh, bash)", () => {
  const ps = fakeCanvas(1600, 900); drawApp(ps.g, { app: "terminal", os: "windows", lines: [{ cmd: "whoami" }] });
  assert.ok(shows(ps.texts, "PS C:\\Users\\leo> "), "PowerShell prompt"); assert.ok(shows(ps.texts, "Windows PowerShell"), "banner");
  const zsh = fakeCanvas(1600, 900); drawApp(zsh.g, { app: "terminal", os: "mac", lines: [{ cmd: "ls" }] });
  assert.ok(shows(zsh.texts, "leo@Leos-MacBook-Pro ~ % "), "zsh prompt"); assert.ok(shows(zsh.texts, "Last login"), "macOS banner");
  const bash = fakeCanvas(1600, 900); drawApp(bash.g, { app: "terminal", os: "linux", user: "kid", host: "farm", cwd: "/tmp", lines: [{ cmd: "id" }] });
  assert.ok(shows(bash.texts, "kid@farm") && shows(bash.texts, "/tmp") && shows(bash.texts, "$ "), "bash prompt in pieces");
});

test("drawApp: posts show names, handles and app-style counts", () => {
  const x = fakeCanvas(); drawApp(x.g, SPECS.x);
  assert.ok(shows(x.texts, "Leo") && shows(x.texts, "@leo") && shows(x.texts, "2,431"));
  const r = fakeCanvas(); drawApp(r.g, SPECS.reddit); assert.ok(shows(r.texts, "r/bugbounty") && shows(r.texts, "12.4K"));
  const f = fakeCanvas(); drawApp(f.g, SPECS.facebook); assert.ok(shows(f.texts, "1 comment ") && shows(f.texts, "0 shares"), "plurals");
});

test("drawApp: with reveal, messages arrive across the shot and counts grow", () => {
  const spec = { app: "whatsapp", title: "Mom", reveal: true, messages: [{ from: "them", text: "first" }, { from: "me", text: "second" }, { from: "them", text: "third" }] };
  const early = fakeCanvas(); drawApp(early.g, spec, 0.2);
  assert.ok(shows(early.texts, "first") && !shows(early.texts, "third"));
  const late = fakeCanvas(); drawApp(late.g, spec, 1); assert.ok(shows(late.texts, "third"));
  const c0 = fakeCanvas(); drawApp(c0.g, { ...SPECS.x, reveal: true }, 0); assert.ok(!shows(c0.texts, "2,431"), "likes start lower");
});

test("drawApp: a phone draws its app inside the system bars", () => {
  const { g, texts } = fakeCanvas(); drawApp(g, { app: "iphone", time: "4:20", screen: SPECS.whatsapp });
  assert.ok(shows(texts, "4:20") && shows(texts, "Mom") && shows(texts, "behind you"));
});

test("drawApp: on a wide screen the apps draw their web / desktop version, on a tall one the phone app", () => {
  const web = fakeCanvas(1920, 1080); drawApp(web.g, { app: "x", post: { name: "Leo", text: "hi" } });
  assert.ok(shows(web.texts, "What’s happening") && shows(web.texts, "Notifications"), "X web: the sidebar and the menu");
  const phone = fakeCanvas(780, 1688); drawApp(phone.g, { app: "x", post: { name: "Leo", text: "hi" } });
  assert.ok(!shows(phone.texts, "What’s happening") && shows(phone.texts, "For you"), "X app: no sidebar");
  const wa = fakeCanvas(1920, 1080); drawApp(wa.g, { app: "whatsapp", title: "Mom", messages: [{ from: "me", text: "hi" }] });
  assert.ok(shows(wa.texts, "Chats") && shows(wa.texts, "Type a message"), "WhatsApp Web: the chat list and the input");
  assert.equal(wa.texts.filter((t) => t === "Mom").length, 2, "Mom in the list once, and in the header");
  const forced = fakeCanvas(1920, 1080); drawApp(forced.g, { app: "x", layout: "mobile", post: { name: "Leo" } }); assert.ok(!shows(forced.texts, "What’s happening"));
  for (const app of ["facebook", "instagram", "linkedin", "reddit", "telegram", "discord"]) { const c = fakeCanvas(1920, 1080); assert.doesNotThrow(() => drawApp(c.g, { app, post: {}, messages: [{ from: "me", text: "x" }] }), app); }
});

test("drawApp: browsers keep their own chrome; the camera shows its modes; calls show their buttons", () => {
  for (const b of ["chrome", "edge", "firefox", "safari"]) { const c = fakeCanvas(1920, 1080); drawApp(c.g, { app: b, url: "https://bounty.example.com/r/1", tabs: [{ title: "Report" }] }); assert.ok(shows(c.texts, "bounty.example.com"), b); }
  const cam = fakeCanvas(780, 1688); drawApp(cam.g, { app: "iphone", screen: { app: "camera", recording: 75 } }); assert.ok(shows(cam.texts, "PHOTO") && shows(cam.texts, "00:01:15"), "modes and the recording time");
  const call = fakeCanvas(780, 1688); drawApp(call.g, { app: "iphone", screen: { app: "call", name: "Mom" } }); assert.ok(shows(call.texts, "Decline") && shows(call.texts, "Accept"));
});

test("drawApp: bug bounty reports show their status, severity and bounty; payouts count up", () => {
  const rep = fakeCanvas(1920, 1080); drawApp(rep.g, { app: "hackerone", report: { id: "42", title: "Stored XSS", status: "resolved", severity: "high", score: 8.1, bounty: 1500, timeline: [{ who: "leo", action: "submitted a report to", target: "Acme" }, { who: "Acme", action: "rewarded leo with a bounty", bounty: 1500 }] } });
  assert.ok(shows(rep.texts, "#42") && shows(rep.texts, "Resolved") && shows(rep.texts, "High (8.1)") && shows(rep.texts, "$1,500") && shows(rep.texts, "bounty awarded"));
  const bc = fakeCanvas(780, 1688); drawApp(bc.g, { app: "bugcrowd", report: { title: "x", severity: "critical", status: "n/a" } }); assert.ok(shows(bc.texts, "P1") && shows(bc.texts, "Not Applicable"));
  const early = fakeCanvas(780, 1688); drawApp(early.g, { app: "payout", amount: 1500, reveal: true }, 0.2); assert.ok(!shows(early.texts, "$1,500"), "still counting");
  const done = fakeCanvas(780, 1688); drawApp(done.g, { app: "payout", amount: 1500, reveal: true }, 1); assert.ok(shows(done.texts, "$1,500") && shows(done.texts, "Bounty awarded"));
  const earn = fakeCanvas(1920, 1080); drawApp(earn.g, { app: "payout", view: "earnings", amount: 1500 }); assert.ok(shows(earn.texts, "Payout history") && shows(earn.texts, "Available balance"));
});
