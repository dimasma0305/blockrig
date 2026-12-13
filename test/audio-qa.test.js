import {test} from "node:test";
import assert from "node:assert/strict";
import {measureSync, mixLevels, qaAudio} from "../src/cli/audio-qa.mjs";

test("Street Walk: recognise a delayed beat under another sound, do not invent a lag for silence",()=>{
  let seed=19;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
  const a=Float32Array.from({length:16000},noise);
  for(const delay of [-355,0,435]){
    const b=Float32Array.from(a,(_,i)=>(a[i-delay]??0)*.54+noise()*.25);
    const result=measureSync(a,b,1,60);
    assert.equal(result.offsetMs,Math.round(delay/8*10)/10);
    assert.equal(result.state,delay===0?"ok":"drift");
  }
  assert.equal(measureSync(a,a.map(()=>0),1,60).state,"uncertain");
  assert.equal(measureSync(a,a.map(noise),1,60).state,"uncertain");
});

test("mix QA distinguishes headroom, overload, quiet narration and silence",()=>{
  const result=(i,p)=>mixLevels({input_i:i,input_tp:p,input_lra:4,sample:"-2"});
  assert.deepEqual(result("-16.68","-3.22").warnings,[]);
  assert.deepEqual(result("-16","-.5").warnings,["headroom"]);
  assert.deepEqual(result("-9","0.3").warnings,["loud","overload"]);
  assert.deepEqual(result("-35","-9").warnings,["quiet"]);
  assert.deepEqual(result("-inf","-inf").warnings,["silent"]);
  assert.ok(mixLevels({input_i:-14,input_tp:.2,input_lra:3,sample:.1}).warnings.includes("clipping-risk"));
  assert.throws(()=>result("bad","-4"),/meter/);
  assert.throws(()=>qaAudio("video",{SHOTS:[]},{beats:{missing:[1]}}),/Unknown shot/);
});

test("blockrig qa: checks the encoded track, fails a late cue and reports a stale timeline",async t=>{
  const {spawnSync}=await import("node:child_process");
  if(["ffmpeg","ffprobe"].some(cmd=>spawnSync(cmd,["-version"]).status!==0)) return t.skip("ffmpeg unavailable");
  const fs=await import("node:fs"), path=await import("node:path"), os=await import("node:os");
  const {fileURLToPath}=await import("node:url");
  const {encodeWav}=await import("blockrig/voice");
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-mix-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  for(const name of ["docs","assets","src/generated","assets/audio","out"]) fs.mkdirSync(path.join(cwd,name),{recursive:true});
  const write=(f,data)=>fs.writeFileSync(path.join(cwd,f),JSON.stringify(data));
  const script=fileURLToPath(new URL("../src/cli/qa.mjs",import.meta.url));
  const send=(cmd,args)=>spawnSync(cmd,args,{cwd,encoding:"utf8"});
  const story={fps:30,shots:[{id:"s",minSeconds:2}]};
  write("src/generated/story.json",story);
  write("assets/audio/timings.json",{music:[{file:"music.wav",from:0,to:2}]});
  write("docs/mix-check.json",{beats:{s:[.5,1.5]}});
  let n=42;
  const pcm=Float32Array.from({length:96000},()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296-.5)*.4);
  fs.writeFileSync(path.join(cwd,"assets/music.wav"),encodeWav(pcm,48000));
  const make=send("ffmpeg",["-v","error","-f","lavfi","-i","color=gray:s=72x128:r=30:d=2","-i","assets/music.wav",
    "-af","adelay=47:all=1","-c:v","mpeg4","-c:a","aac","-t","2","test.mp4"]);
  assert.equal(make.status,0,make.stderr);
  const check=()=>send(process.execPath,[script,"test.mp4"]);
  const report=()=>JSON.parse(fs.readFileSync(path.join(cwd,"out/qa.json")));
  assert.equal(check().status,1);
  assert.deepEqual(report().audio.sync.map(s=>s.offsetMs),[47,47]);
  write("docs/mix-check.json",{});
  const levels=check();
  assert.equal(levels.status,0,levels.stderr);
  assert.ok(report().audio.peakDbTP<0);
  story.shots[0].minSeconds=3;
  write("src/generated/story.json",story);
  assert.equal(check().status,1);
  assert.equal(report().timelineMismatch.expectedFrames,90);
});
