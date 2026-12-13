// BlockRig extra. Decode only the music bed, before narration and effects are mixed.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { detectBeats, musicStructure } from "blockrig/voice";
import { createTimeline } from "blockrig/video";

const load=file=>JSON.parse(fs.readFileSync(file,"utf8"));
const timeline=createTimeline(load("src/generated/story.json"),load("assets/audio/timings.json"));
const id=process.argv[2];
const shot=id && timeline.SHOTS.find(s=>s.id===id);
if (id && !shot) throw new Error("Unknown shot "+id);
const rate=24000, sections=[];
for (const cue of timeline.MUSIC) {
  const start=Math.max(cue.from,shot?.start??0);
  const end=Math.min(cue.to,shot?.end??timeline.TOTAL);
  if (!cue.file || end<=start) continue;
  const skip=start-cue.from;
  // Decode loops from their beginning. Seeking past the original end on an
  // infinitely looping input can land in the wrong repeat.
  const args=["-v","error","-nostdin",...(cue.loop?["-stream_loop","-1"]:[]),
    "-i",path.join("assets",cue.file),"-ss",String(skip),"-t",String(end-start),
    "-ac","1","-ar",String(rate),"-f","f32le","pipe:1"];
  const pcm=execFileSync("ffmpeg",args,{maxBuffer:Math.ceil((1+end-start)*rate*4),timeout:120000});
  const samples=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4);
  const grid=detectBeats(samples,rate);
  const section={file:cue.file,start,end,grid,structure:musicStructure(samples,rate,grid)};
  sections.push(section);
  console.log(cue.theme+" @ "+start.toFixed(3)+"s — "+(grid?
    grid.bpm.toFixed(2)+" BPM, grid offset "+grid.offset.toFixed(3)+"s, "+
    Math.round(grid.coverage*100)+"% of beats matched":"no clear pulse"));
}
const out="out/beats.json";
fs.mkdirSync("out",{recursive:true});
fs.writeFileSync(out,JSON.stringify({shot:id??null,sections},null,2)+"\n");
if(!sections.length) console.log("No music in this range");
console.log(out+" (grid times relative to section start)");
