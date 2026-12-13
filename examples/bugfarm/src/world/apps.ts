// The screens in "The Bug Farm" that show a real app, drawn by blockrig/video drawApp: the slop report on the Bounty
// Office board (a bug bounty report page, closed as Not Applicable) and the kid's payout on his phone (bounty awarded).
// boards.ts screen() asks here first; the board's counter, the AI triage, the manual and the rest keep their drawings.
import type { AppSpec } from "blockrig/video";
import { drawApp } from "blockrig/video";

const SLOP_REPORT = {
  id: "2840117", title: "CRITICAL: the website has a website", status: "n/a", severity: "critical", score: 10, program: "Bounty Office",
  reporter: "tractor_ai_420", asset: "www.bounty.example.com", weakness: "Information Disclosure",
  timeline: [
    { who: "tractor_ai_420", action: "submitted a report to", target: "Bounty Office", time: "0.4 seconds ago", text: "Impact: anyone can visit the website. Proof of concept: a screenshot of the website. flag{example} Regards, AI" },
    { who: "triager", action: "closed the report and changed the status to", time: "just now", status: "n/a", text: "Please read page one." },
  ],
};

const GUIDE = { name: "Coin Rain Club", handle: "coinrain_club", verified: true, time: "2h",
  text: "HOW TO FARM BUGS THE RIGHT WAY 🐛💰\n• read the field rules\n• check nobody found it first\n• use your own crops\n• let the AI tractor write the report\nthis month's meta. let's go 🚀", comments: 28, reposts: 144, likes: 1500, views: 20000 };

/** The app screen for a screen key, or null (boards.ts draws it then). */
export function appSpec(key: string): AppSpec | null {
  switch (key.toUpperCase()) {
    // the office board is wide, but a vertical video sees only its middle: the report sits there in a portrait browser
    // window (so the report draws its single-column, phone-width layout), on the office's dark wallpaper
    case "SLOP": return { app: "custom", draw: (g, x, y, w, h, p) => {
      g.fillStyle = "#14110d"; g.fillRect(x, y, w, h);
      drawApp(g, { app: "chrome", url: "https://bounty.example.com/reports/2840117", tabs: [{ title: "Report #2840117 · Bounty Office", favicon: "#e95420" }], page: { app: "hackerone", layout: "mobile", zoom: 1.15, report: SLOP_REPORT } } as AppSpec, p, { x: x + w * 0.31, y: y + h * 0.03, w: w * 0.38, h: h * 0.94 });
    } };
    // the coin boss's guide (b15) and the old farmer's quote of it (b16): made-up accounts, no real names or handles
    case "GUIDE": return { app: "iphone", screen: { app: "x", dark: true, zoom: 1.05, reveal: true, posts: [GUIDE] } };
    case "QUOTE": return { app: "iphone", screen: { app: "x", dark: true, zoom: 1.05, reveal: true, posts: [
      { name: "Old Hoe", handle: "old_hoe_farmer", time: "1d", text: "this guide is going to grow ten thousand fake bugs 😂 press start, paste the report, never look at the bug", comments: 74, reposts: 110, likes: 2900, views: 28000 },
      { ...GUIDE, time: "2d" }] } };
    // the kid's phone: one real bug, paid
    case "PAYOUT": return { app: "iphone", screen: { app: "payout", reveal: true, zoom: 1.2, amount: 1500, program: "Bounty Office", report: "2841937", title: "Stored XSS in the support ticket subject" } };
  }
  return null;
}
