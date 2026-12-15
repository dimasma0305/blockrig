// BlockRig extra. Audition an existing unpitched line without a speech model.
// Keep the source intact and give each invocation its own listening directory.
import fs from "node:fs";
import path from "node:path";
import {reviewVoiceShift,trimToSpeech,encodeWav} from "blockrig/voice";
import {decode,shiftSettings} from "./voice-js/finish.mjs";

const [file,...args]=process.argv.slice(2);
const shift={targetHz:180,maxPitch:1.22};
const usage="Usage: blockrig pitch FILE.wav [--target 180] [--limit 1.22]";
if(!file || file.startsWith("-") || args.length%2)throw Error(usage);
for(let i=0;i<args.length;i+=2){
  if(!["--target","--limit"].includes(args[i]))throw Error(usage);
  shift[args[i]==="--target"?"targetHz":"maxPitch"]=Number(args[i+1]);
}
const sr=48000;
const plan=shiftSettings(file,shift);
const trim=x=>trimToSpeech(x,sr,[],{quiet:.01}).x;
const before=trim(decode(file)),after=trim(decode(file,sr,plan.filter));
const review=reviewVoiceShift(before,after,sr,plan);
const dir="out/voice-pitch";
fs.mkdirSync(dir,{recursive:true});
const dest=fs.mkdtempSync(path.join(dir,"take-"));
fs.writeFileSync(path.join(dest,"report.json"),JSON.stringify({file,...shift,...plan,...review},null,2));
console.log(dest,Math.round(review.before.pitch)+" → "+Math.round(review.after.pitch)+" Hz",
  plan.limited?"(pitch limit)":"",...review.warnings);
if(!review.ok)throw Error(review.errors.join(", "));
const gap=Math.round(sr*.45);
const reel=new Float32Array(before.length+gap+after.length);
reel.set(before);
reel.set(after,before.length+gap);
fs.writeFileSync(path.join(dest,"comparison.wav"),encodeWav(reel,sr));
fs.writeFileSync(path.join(dest,"pitched.wav"),encodeWav(after,sr));
