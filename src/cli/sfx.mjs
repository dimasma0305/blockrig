// Named recordings for story cues, ambience beds and the spatial Foley mixer.
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {SFX,ensureSfx} from "./sound-bank.mjs";
export {SFX,ensureSfx};
export const SFX_NAMES=Object.keys(SFX);
export const sfxVersion=()=>createHash("sha256").update(fs.readFileSync(new URL(import.meta.url))).digest("hex");

/**
 * A shot's "sfx:" line -> cues: "whoosh@0.2, impact@0.55 x0.8, keys@1.2s" = name, when (a fraction of the shot, or
 * seconds with "s"), and an optional volume scale. Unknown names are reported by the story check.
 * @returns {{ name: string, at: number, seconds: boolean, gain: number }[]}
 */
export function parseSfx(line) {
  return String(line ?? "").split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = /^([\w-]+)(?:@([\d.]+)(s?))?(?:\s*x\s*([\d.]+))?$/.exec(p);
    return m ? { name: m[1], at: m[2] ? Number(m[2]) : 0, seconds: m[3] === "s", gain: m[4] ? Number(m[4]) : 1 } : { name: p, at: 0, seconds: false, gain: 1, bad: true };
  });
}

/** Every cue in the video: { name, at (seconds from the start), gain }. `shots`: { id, start, end } in frames. */
export function sfxCues(story, shots, fps) {
  const out = [];
  for (const s of shots) {
    const entry = story.shots.find((x) => x.id === s.id); if (!entry?.sfx) continue;
    const t0 = s.start / fps, dur = (s.end - s.start) / fps;
    for (const c of parseSfx(entry.sfx)) if (SFX[c.name]) out.push({ name: c.name, at: t0 + (c.seconds ? c.at : c.at * dur), gain: c.gain });
  }
  return out;
}

/** The ambience beds as { name, from, to, volume? } in seconds: each from its shot's start to the next bed ("none" ends one). */
export function ambienceSections(story, shots, fps, total) {
  const at = (id) => { const s = shots.find((x) => x.id === id); return s ? s.start / fps : null; };
  const list = (story.ambience ?? []).map((a) => ({ ...a, from: at(a.fromShot) })).filter((a) => a.from != null).sort((a, b) => a.from - b.from);
  return list.map((a, i) => ({ ...a, to: list[i + 1]?.from ?? total })).filter((a) => a.name !== "none" && SFX[a.name] && a.to > a.from);
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const name=process.argv[2];
  if(!name) for(const [key,s] of Object.entries(SFX))
    console.log(key.padEnd(12)+(s.loop?"loop  ":"      ")+(s.title??key)+" · "+s.author+" · "+s.licence);
  else if(name==="--all"){
    await ensureSfx(SFX_NAMES);
    console.log("Prepared "+SFX_NAMES.length+" effects. See assets/credits.json.");
  }else{
    const {files}=await ensureSfx([name]);
    fs.mkdirSync("out",{recursive:true});
    fs.copyFileSync(files[name],"out/sfx-"+name+".wav");
    console.log("out/sfx-"+name+".wav · "+SFX[name].author+" · "+SFX[name].licence);
  }
}
