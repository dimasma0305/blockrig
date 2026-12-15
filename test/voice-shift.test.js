import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {planVoiceShift,reviewVoiceShift,encodeWav} from "blockrig/voice";
import {voiceSettings} from "../src/cli/voice-js/settings.mjs";
import {shiftSettings,scaleWords} from "../src/cli/voice-js/finish.mjs";

const sr=16000;
function tone(hz,rate=1,vibrato=0){
  let phase=0;
  return Float32Array.from({length:Math.round(sr/rate)},(_,i)=>{
    phase+=2*Math.PI*hz*rate/sr*(1+vibrato*Math.sin(4*Math.PI*i*rate/sr));
    return .3*Math.sin(phase);
  });
}

test("Santa CTF: raise Kai's low ending once and leave already high dialogue alone",()=>{
  const plan=planVoiceShift(130);
  assert.equal(plan.pitch,1.22);
  assert.equal(plan.tempo,plan.pitch);
  assert.ok(plan.limited);
  assert.equal(planVoiceShift(150).pitch,1.2);
  for(const pitch of [0,180,270]) assert.equal(planVoiceShift(pitch).tempo,1);
  for(const input of [{targetHz:0},{maxPitch:NaN},{maxPitch:.5}])
    assert.throws(()=>planVoiceShift(120,input),RangeError);
  const cfg=shift=>({engine:"fish-speech",chatterbox:{shift}});
  assert.throws(()=>voiceSettings(cfg({targetHz:190,tempo:1.23}),""),/replaces/);
  assert.throws(()=>voiceSettings(cfg({targetHz:NaN}),""),RangeError);
  assert.equal(voiceSettings(cfg({targetHz:180}),"kokoro").engine,"kokoro");
  assert.deepEqual(scaleWords([{word:"dream",start:.6,end:1.2}],1.2),[{word:"dream",start:.5,end:1}]);
});

test("Santa CTF: separate pitch and tempo edits get a listening flag even when the words pass",()=>{
  const x=tone(150,1,.18), plan=planVoiceShift(150);
  const good=reviewVoiceShift(x,tone(150,1.2,.18),sr,plan);
  assert.ok(good.ok);
  assert.deepEqual(good.warnings,[]);
  assert.ok(Math.abs(good.after.pitch-180)<6);
  const old=reviewVoiceShift(x,tone(150,1.344),sr,{pitch:1.344,tempo:1.232});
  for(const flag of ["large-shift","extra-stretch","flat-delivery","lost-inflection"])
    assert.ok(old.warnings.includes(flag),flag);
  const silent=new Float32Array(sr);
  assert.equal(reviewVoiceShift(x,silent,sr).ok,false);
  assert.ok(reviewVoiceShift(x,x.slice(0,6000),sr).warnings.includes("timing-change"));
  assert.ok(reviewVoiceShift(x,tone(230),sr).warnings.includes("pitch-drift"));
  assert.ok(reviewVoiceShift(x,x.slice(0,100),sr).warnings.includes("insufficient-voicing"));
  const clipped=x.slice();clipped.fill(1,60,88);
  assert.ok(reviewVoiceShift(x,clipped,sr).errors.includes("clipping"));
  assert.throws(()=>reviewVoiceShift(x,[NaN],sr),RangeError);
  assert.throws(()=>reviewVoiceShift(x,x,0),RangeError);
});

test("blockrig pitch compares a dry non-48 kHz take without touching the original",t=>{
  if(spawnSync("ffmpeg",["-version"]).status!==0)return t.skip("FFmpeg missing");
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),"voice-shift-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const file=path.join(cwd,"raw.wav"),bytes=Buffer.from(encodeWav(tone(150,1,.1),sr));
  fs.writeFileSync(file,bytes);
  const plan=shiftSettings(file,{targetHz:180});
  assert.doesNotMatch(plan.filter,/atempo/);
  assert.match(shiftSettings(file,{pitch:1.344,tempo:1.232}).filter,/atempo/);
  const cli=fileURLToPath(new URL("../src/cli/index.js",import.meta.url));
  const r=spawnSync(process.execPath,[cli,"pitch",file,"--target","180"],{cwd,encoding:"utf8"});
  assert.equal(r.status,0,r.stderr);
  const dir=path.join(cwd,"out/voice-pitch");
  const result=path.join(dir,fs.readdirSync(dir)[0]);
  const report=JSON.parse(fs.readFileSync(path.join(result,"report.json")));
  assert.ok(Math.abs(report.after.pitch-180)<7);
  assert.ok(report.ok);
  assert.equal(report.pitch,report.tempo);
  assert.ok(fs.statSync(path.join(result,"comparison.wav")).size>fs.statSync(path.join(result,"pitched.wav")).size);
  assert.deepEqual(fs.readFileSync(file),bytes);
});
