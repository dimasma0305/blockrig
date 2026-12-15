import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {parseAudio,compileStory} from "blockrig/video";
import * as voice from "blockrig/voice";

const root=fileURLToPath(new URL("../",import.meta.url));
const cli=path.join(root,"src/cli/index.js");
const story="### s01 · room\n> Me!\n- captions: ME!\n- emotion: excited";
const read=f=>fs.readFileSync(f,"utf8");
test("Rain Check chose Qwen for new movies while older engines remain selectable",()=>{
  assert.equal(parseAudio("").voice.engine,"qwen3-tts");
  assert.equal(voice.DEFAULT_VOICE_ENGINE,"qwen3-tts");
  const audio=read(path.join(root,"examples/template/docs/audio.md"));
  const made=compileStory(story,audio);
  assert.deepEqual(made.errors,[]);
  assert.equal(made.story.voice.engine,"qwen3-tts");
  assert.equal(made.story.voice.chatterbox.expressive,3);
  assert.deepEqual(made.story.voice.chatterbox.shift,undefined);
  const cfg=compileStory(story,"## Voice\n- expressive: 6\n## Voices\n- santa: af_bella 1");
  assert.deepEqual(cfg.errors,[]);
  assert.equal(cfg.story.voice.chatterbox.voices.santa.pitch,1);
  assert.equal(cfg.story.voice.chatterbox.shift,undefined);
  for(const name of ["fish-speech","chatterbox-js","chatterbox","kokoro","edge","sapi"]){
    assert.equal(parseAudio("## Voice\n- engine: "+name).voice.engine,name);
  }
  assert.ok(compileStory(story,"## Voice\n- engine: fish-speech\n- expressive: 3").errors.length);
});
test("Voice commands agree on implicit Qwen takes and respect an explicit engine override",async()=>{
  const {voiceSettings}=await import("../src/cli/voice-js/settings.mjs");
  assert.deepEqual(voiceSettings(undefined,""),{engine:"qwen3-tts",fish:false,expressive:3});
  const cfg={engine:"fish-speech",chatterbox:{expressive:7}};
  assert.equal(voiceSettings(cfg,"").expressive,7);
  assert.deepEqual(voiceSettings(cfg,"chatterbox-js"),{engine:"chatterbox-js",fish:false,expressive:7});
  assert.equal(voiceSettings(cfg,"sapi").expressive,false);
});

test("Fish tags guide the Santa performances without changing words or voice identity",()=>{
  const line={text:"What the fuck?!",emotion:"shocked"};
  assert.equal(voice.fishPrompt(line),"[shocked] What the fuck?!");
  assert.equal(voice.fishPrompt({text:"Ara ara...",delivery:"tender"}),"[low volume] Ara ara...");
  assert.equal(voice.fishPrompt({say:"Fine shit!",narration:"Fine shyt!",emotion:"excited"}),"[excited] Fine shit!");
  assert.equal(voice.fishPrompt({text:"Oh...",emotion:"sad"}),"[sad] Oh...");
  assert.equal(voice.fishPrompt({...line,intensity:0}),line.text);
});

test("Fish batches share actor references and seed variations, including a split pickup",async()=>{
  const {fishBatch}=await import("../src/cli/voice-js/fish.mjs");
  const groups=[[{id:"a",speaker:"santa",text:"Who put..."},{id:"b",speaker:"santa",text:"Mommy?"}],
    [{id:"c",speaker:"kai",text:"Me!"}]];
  const calls=[],cfg={expressive:5,prompt:"One sample"};
  const batch=fishBatch("work",cfg,new Map([["santa","bella.wav"],["kai","adam.wav"]]),l=>l.speaker,v=>calls.push(v));
  batch.prepare(groups);
  assert.equal(calls[0].jobs.length,10);
  assert.equal(calls[0].prompt,cfg.prompt);
  assert.equal(batch.take(groups[0],0).text,"Who put... Mommy?");
  assert.equal(batch.take(groups[1],3).ref,"adam.wav");
  assert.equal(batch.take(groups[0],2).ref,"bella.wav");
  assert.equal(new Set(calls[0].jobs.map(j=>j.seed)).size,5);
  assert.equal(new Set(calls[0].jobs.map(j=>j.file)).size,10);
  assert.equal(calls.length,1);
  assert.equal(batch.take([groups[0][1]],0).text,"Mommy?");
  assert.equal(calls[1].jobs.length,5);
});

test("Uninstalled Fish gives setup instructions without changing production audio or downloading weights",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"fish-missing-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const run=args=>spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:"utf8",
    env:{...process.env,BLOCKRIG_FISH_DIR:path.join(dir,"missing"),VOICE_ENGINE:"",VOICE_ONLY:""}});
  const dest=path.join(dir,"assets/audio/s01.wav");
  const project=compileStory(story,"## Voice\n- engine: fish-speech\n## Music\n- s01: none").story;
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.mkdirSync(path.join(dir,"src/generated"),{recursive:true});
  fs.writeFileSync(path.join(dir,"src/generated/story.json"),JSON.stringify(project));
  fs.writeFileSync(dest,"approved");
  for(const command of ["voice","audition"]){
    const r=run([command]);
    assert.notEqual(r.status,0);
    assert.match(r.stderr,/Fish Speech S2 Pro missing.*setup-voice/);
    assert.equal(read(dest),"approved");
    assert.equal(fs.existsSync(path.join(dir,"missing")),false);
  }
});
test("Rebuilding music after switching to Fish keeps the recorded engine and word timings",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"fish-music-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const data=path.join(dir,"assets/audio/timings.json");
  const original={engine:"chatterbox-js",clips:{s01:{duration:1,words:[{word:"Me!",start:0,end:1}]}}};
  fs.mkdirSync(path.dirname(data),{recursive:true});
  fs.mkdirSync(path.join(dir,"src/generated"),{recursive:true});
  const project=compileStory(story,"## Voice\n- engine: fish-speech\n## Music\n- s01: none").story;
  fs.writeFileSync(path.join(dir,"src/generated/story.json"),JSON.stringify(project));
  fs.writeFileSync(data,JSON.stringify(original));
  const r=spawnSync(process.execPath,[cli,"voice","--music-only"],{cwd:dir,encoding:"utf8",env:{...process.env,VOICE_ENGINE:"fish-speech"}});
  assert.equal(r.status,0,r.stderr);
  const result=JSON.parse(read(data));
  assert.equal(result.engine,original.engine);
  assert.deepEqual(result.clips,original.clips);
});

test("Fish Speech auditions score the finished clip and never substitute another engine",async t=>{
  if(spawnSync("ffmpeg",["-version"]).status!==0)return t.skip("ffmpeg unavailable");
  const {perform}=await import("../src/cli/voice-js/perform.mjs");
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"fish-takes-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const out=path.join(tmp,"out.wav"),file=path.join(tmp,"sample.wav");
  const line={id:"a",text:"Me!",emotion:"excited",out};
  const pcm=rate=>Float32Array.from({length:rate},(_,i)=>.3*Math.sin(i*2*Math.PI*180/rate));
  fs.writeFileSync(file,voice.encodeWav(pcm(44100),44100));
  let calls=0;
  const ctx={tmp, cfg:{expressive:5,pitch:1,shift:{targetHz:210,maxPitch:1.22}},voiceOf:()=>"narrator",takeKey:()=>"key",
    fish:{take:(group,i)=>({file,seed:i,text:voice.fishPrompt(group[0],i)})},
    ff:(src,dest,filter)=>{assert.equal(src,file);assert.doesNotMatch(filter,/atempo/);},
    readPcm:(_,rate)=>pcm(rate),asr:async()=>({text:++calls===6?"May!":"Me!"})};
  await perform([line],180,ctx);
  const meta=JSON.parse(read(out+".json"));
  assert.equal(meta.engine,"fish-speech");
  assert.equal(meta.audition.trials.length,5);
  assert.equal(meta.audition.selected,1);
  const shift=meta.audition.trials[1].final[0].shift;
  assert.ok(Math.abs(shift.after.pitch-210)<5);
  assert.ok(shift.warnings.includes("flat-delivery"));
  assert.equal(meta.words[0].word,line.text);
  const approved=fs.readFileSync(out);
  ctx.asr=async()=>({text:"wrong words"});
  await assert.rejects(perform([line],180,ctx),/no clear/);
  assert.deepEqual(fs.readFileSync(out),approved);
});
