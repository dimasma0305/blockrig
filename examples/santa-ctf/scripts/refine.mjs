// Local review only. The template's normal stills renderer loads the same
// Roblox files and camera rigs as production. No source assets are copied.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createTimeline, directStory } from "blockrig/video";

const dir = "out/refine";
// Use the dialogue cameras so the check includes the hat, laptop and scroll.
const shots = { Story: ["wtf", "list", "stats", "team", "me", "ara", "ask", "capture", "punch", "stare"] };
const results = [];
for (const mode of ["raw", "auto"]) {
  mkdirSync(dir + "/" + mode, { recursive: true });
  for (const [comp, frames] of Object.entries(shots)) {
    console.log(mode, comp, frames);
    const log = execFileSync(process.execPath, [process.env.npm_execpath, "run", "stills", "--", "--comp", comp, ...frames], {
      encoding: "utf8", maxBuffer: 16 << 20,
      env: { ...process.env, SCALE: process.env.SCALE || ".65", LOGS: "1",
        PROPS: JSON.stringify({ refine: mode === "auto", visualAudit: true }) },
    });
    writeFileSync(dir + "/" + mode + "/" + comp + ".log", log);
    const json = file => JSON.parse(readFileSync(file, "utf8"));
    const plan = directStory(createTimeline(json("src/generated/story.json"), json("assets/audio/timings.json")));
    const records = new Map();
    for (const line of log.split(/\r?\n/)) {
      const match = line.match(/VISUAL (\{.*\})/);
      if (!match) continue;
      const { name, face, frame, accessory, cheek, arm, ...report } = JSON.parse(match[1]);
      const key = frame + "-" + name;
      if (!records.has(key)) records.set(key, { name, face, frame, accessories: {}, arms: {} });
      const item = records.get(key);
      if (accessory) item.accessories[accessory.name] = accessory;
      else if (cheek) item.cheek = cheek;
      else if (arm) item.arms[arm.side] = arm;
      else Object.assign(item, report);
    }
    for (const id of frames) {
      const shot = log.split(/\r?\n/).find(line => line.includes("stills/" + id + ".jpg (frame "));
      if (!shot) throw new Error("Missing still for " + id);
      const frame = Number(shot.match(/frame (\d+)/)[1]);
      const actors = [...records.values()].filter(a => a.frame === frame);
      // Video.tsx skips the camera wearer during POV refinement.
      const shotPlan = plan.shots[id];
      const expected = ["hero", "sister"].filter(name => !shotPlan.pov || name !== shotPlan.lead);
      if (actors.length !== expected.length || expected.some(name => !actors.find(a => a.name === name)?.issues))
        throw new Error("Incomplete visual diagnostics for " + comp + " frame " + frame);
      const image = id + ".jpg";
      copyFileSync("out/stills/" + image, dir + "/" + mode + "/" + image);
      results.push({ mode, comp: id, frame, image, actors });
    }
  }
}
writeFileSync(dir + "/report.json", JSON.stringify(results, null, 2));
const html = [`<!doctype html><meta charset="utf-8"><title>BlockRig visual review</title>
<style>body{background:#151420;color:#f6f5ff;font:16px system-ui;margin:3vw}section{display:flex;gap:2vw}figure{margin:0;width:46vw}img{width:100%;max-height:78vh;object-fit:contain;background:#201f2d}p{color:#ffc998}a{color:#a6e6da}</style>
<h1>BlockRig visual review</h1><a href="report.json">Measurements in JSON</a>`];
for (const shot of results.filter(s => s.mode === "auto")) {
  html.push("<h2>" + shot.comp + " · frame " + shot.frame + "</h2><section>");
  for (const mode of ["raw", "auto"]) {
    html.push('<figure><figcaption>' + (mode === "raw" ? "Original welds" : "Automatic fit") +
      '</figcaption><img src="' + mode + "/" + shot.image + '"></figure>');
  }
  html.push("</section>");
  for (const actor of shot.actors) {
    const note = actor.issues.join(", ");
    if (note) html.push("<p>" + actor.name + " · " + note + "</p>");
  }
}
writeFileSync(dir + "/index.html", html.join("\n"));
console.log("Review out/refine/index.html and out/refine/report.json");
