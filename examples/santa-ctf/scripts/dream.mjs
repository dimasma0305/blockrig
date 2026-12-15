// The Shorts master is clean by default. Optionally mix a supplied recording
// into a separate export without changing Studio or the published master.
import {createTimeline} from "blockrig/video";
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";

const json=path=>JSON.parse(fs.readFileSync(path,"utf8"));
const recorded=process.argv[2]==="--recorded";
const timing=json(recorded?"out/voice-films/fish-speech/assets/audio/timings.json":"assets/audio/timings.json");
const T=createTimeline(json("src/generated/story.json"),timing);
const start=T.byId("spark").start,stop=T.byId("gone").start;
const qwen=process.argv[2]==="--qwen";
const fish=qwen||recorded||process.argv[2]==="--fish";
const picture=["out/capture-the-fineshyt-revised.mp4","out/santa-ctf-reflections.mp4","out/santa-ctf-physics.mp4","out/santa-ctf-body-fix.mp4","out/santa-ctf-seat-fix.mp4","out/santa-ctf-auto-limbs.mp4","out/santa-ctf-motion-fix.mp4","out/santa-ctf-wrist-fix.mp4"]
  .find(file=>fs.existsSync(file)) ?? "out/santa-ctf-pov-preview-v2.mp4";
const master=qwen?"out/santa-ctf-stream.mp4":recorded?picture:fish?"out/santa-ctf-fish-speech-1080p.mp4":"out/santa-ctf-cinematic-hq-film.mp4";
const seconds=stop-start;
const beats=[["spark",0],["lap",2],["flex",8],["dash",10],["laugh",14],["chase",18],
  ["lookback",24],["waltz",26],["duet",34],["pose",40],["sway",42],["rail",46],
  ["reach",50],["gone",58],["wake",60]];
const sheet=beats.map(([id,beat])=>{
  const {start:at,startFrame}=T.byId(id);
  assert.ok(Math.abs((at-start)*T.FPS-beat*60*T.FPS/133)<.51,"Off the 133 BPM grid at "+id);
  return {shot:id,beat,frame:startFrame,video:at,relative:at-start};
});
assert.ok(!timing.music.some(m=>m.file&&m.to>start+.001),"Remove the old backing track before exporting");
// The reference edit has a pickup. Its 13.15 s kick lines up with spark.
// The lag between the two clocks must not accumulate across the 58 beats.
const beat=60/133;
const preview={from:start-2*beat,offset:12.25,fadeOut:3*beat};
assert.ok(preview.from>=T.byId("stare").start);
const cue={preview,song:"Lost Kitten",artist:"Metric",reference:"https://www.youtube.com/shorts/WVKFdpq5w28",
  bpm:133,start,stop,seconds,shots:sheet};
fs.mkdirSync("out",{recursive:true});
fs.writeFileSync("out/shorts-music.json",JSON.stringify(cue,null,2));
console.log("Metric — Lost Kitten  "+start.toFixed(3)+" to "+stop.toFixed(3)+" s. Stop before the alarm.");
// The supplied lyric video MP3 is 55.646 seconds ahead of the reference Short.
const [source,offset="0"]=fish?["assets/audio/music/lost-kitten.mp3",55.646+preview.offset]:process.argv.slice(2);
if(source){
  const from=fish?preview.from:start, length=stop-from;
  const fadeIn=fish?start-from:.04, fadeOut=fish?preview.fadeOut:.085;
  const output=qwen?"out/Capture-the-Fineshyt-Qwen.mp4":recorded && process.argv.includes("--smooth")?"out/santa-ctf-smooth-voice.mp4":
    recorded?"out/santa-ctf-recorded-sfx.mp4":fish?"out/santa-ctf-fish-speech-lost-kitten-1080p.mp4":"out/santa-ctf-lost-kitten.mp4";
  const probe=f=>Number(execFileSync("ffprobe",["-v","error","-show_entries","format=duration","-of","csv=p=0",f]));
  assert.ok(Number.isFinite(+offset)&&+offset>=0&&probe(source)>=length+(+offset),"Check source and song offset");
  assert.ok(Math.abs(probe(master)-T.TOTAL)<1/T.FPS,"Render the clean film first");
  const curve=fish?"hsin":"tri";
  const filters="[1:a]aresample=48000,atrim=start="+offset+":duration="+length+",asetpts=PTS-STARTPTS,"+
    "afade=t=in:d="+fadeIn+":curve="+curve+",afade=t=out:st="+(length-fadeOut)+":d="+fadeOut+":curve="+curve+
    ",volume="+(fish?"-8dB":"0.59")+",adelay="+Math.round(from*48000)+"S:all=1[song];"+
    (recorded||qwen?"[2:a]":"[0:a]")+"[song]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.91:level=false:latency=true,atrim=duration="+T.TOTAL+"[mix]";
  execFileSync("ffmpeg",["-nostdin","-hide_banner","-v","error","-y","-i",master,"-i",source,
    ...(qwen?["-i","out/santa-ctf-mix.wav"]:recorded?["-i",process.argv[3]]:[]),
    "-filter_complex",filters,"-map","0:v:0","-map","[mix]","-c:v","copy","-c:a","aac","-b:a","224k",
    "-movflags","+faststart",output],{timeout:600000,stdio:"inherit"});
  console.log(output);
}
