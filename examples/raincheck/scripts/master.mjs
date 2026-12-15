import {execFileSync,spawnSync} from "node:child_process";
const mix="out/raincheck-cc0-mix.wav";
const scan=spawnSync("ffmpeg",["-hide_banner","-nostats","-i",mix,"-af","loudnorm=print_format=json","-f","null","-"],{encoding:"utf8"});
if(scan.status!==0)throw Error(scan.stderr);
const report=JSON.parse(scan.stderr.slice(scan.stderr.lastIndexOf("{"),scan.stderr.lastIndexOf("}")+1));
// Keep the original dynamics and allow headroom for AAC.
const gain=Math.min(-17-Number(report.input_i),-1.9-Number(report.input_tp));
if(!Number.isFinite(gain))throw Error("Missing audio level");
console.log("Master gain",gain.toFixed(2),"dB");
execFileSync("ffmpeg",["-v","error","-y","-i","out/raincheck-cc0-stream.mp4","-i",mix,
  "-map","0:v:0","-map","1:a:0","-c:v","copy","-af","volume="+gain+"dB","-c:a","aac",
  "-b:a","192k","-movflags","+faststart","out/Rain-Check.mp4"]);
