import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {qwenBatch} from "../src/cli/voice-js/qwen.mjs";
import {compileStory,parseAudio} from "blockrig/video";
import {planVoiceTake,matchScore} from "blockrig/voice";
import {voiceSettings,voiceConfig} from "../src/cli/voice-js/settings.mjs";

test("Qwen projects keep optional Fish and Chatterbox auditions usable",()=>{
  const cfg=parseAudio("## Voice\n- expressive: 3\n## Voices\n- kai: Ryan").voice;
  for(const engine of ["fish-speech","chatterbox-js"]){
    assert.equal(voiceSettings(cfg,engine).expressive,5);
    assert.equal(voiceConfig(cfg,engine).voice,"af_bella");
    assert.equal(voiceConfig(cfg,engine).voices.kai.voice,"am_adam");
  }
  assert.equal(voiceConfig(cfg,"qwen3-tts").voices.kai.voice,"Ryan");
});

test("Rain Check and Capture the Fineshyt use the same Qwen acting controls without speaking directions",()=>{
  const l={text:"It's fine! I brought a spare!",instruct:"Nervous smile",tones:"nervous | confident",inflection:"rise"};
  const t=planVoiceTake(l);
  assert.equal(t.engine,"qwen3-tts");
  assert.equal(t.text,l.text);
  assert.equal(t.script,l.text);
  assert.match(t.options.instruct,/Nervous smile.*nervous.*confident.*rise/);
  assert.equal(t.options.seed,42);
  assert.equal(t.options.temperature,.85);
  assert.notEqual(planVoiceTake(l,{take:1}).options.seed,t.options.seed);
  assert.equal(planVoiceTake({...l,say:"Fine!" ,tones:undefined}).script,"Fine!");
  assert.throws(()=>planVoiceTake(l,{temperature:0}),/temperature/);
});
test("Qwen supports single readings and multi-take auditions at native pitch",()=>{
  const story="### test · room\n> Test\n- captions: Test";
  const cfg=parseAudio("").voice;
  assert.equal(cfg.chatterbox.voice,"Vivian");
  assert.equal(cfg.chatterbox.shift,undefined);
  assert.equal(voiceSettings(cfg,"").expressive,3);
  for(const count of [0,1,3,10,11,1.5]){
    const {errors}=compileStory(story,"## Voice\n- expressive: "+count);
    assert.equal(!errors.length,[1,3,10].includes(count));
  }
});
test("Every project with a voice setting uses Qwen by default",()=>{
  for(const folder of fs.readdirSync("examples")){
    const file="examples/"+folder+"/docs/audio.md";
    if(!fs.existsSync(file))continue;
    const voice=parseAudio(fs.readFileSync(file,"utf8")).voice;
    assert.equal(voice.engine,"qwen3-tts",folder);
    assert.equal(voice.chatterbox.shift,undefined,folder);
  }
});
test("CTF Whisper phonetics require both ara repetitions and the rest of the phrase",()=>{
  const line="Ara, ara, sweetheart!";
  assert.equal(matchScore(line,"Ah-rah! Ah-rah, sweetheart!"),1);
  for(const wrong of ["Ah-rah sweetheart","Ah-rah ah-rah ah-rah sweetheart","Ah-ra ah-ra sweet"])
    assert.ok(matchScore(line,wrong)<.95);
  assert.ok(matchScore("mommy fine shit","mommy find shit")<.95);
});

test("Qwen reuses dry readings only for identical direction, speaker and seed",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"qwen-test-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const calls=[];
  const run=file=>{
    const jobs=JSON.parse(fs.readFileSync(file,"utf8"));
    calls.push(jobs);
    for(const job of jobs)fs.writeFileSync(job.file,"fixture");
  };
  const batch=()=>qwenBatch(dir,{voice:"Vivian",voices:{kai:{voice:"Ryan"}},expressive:2},l=>l.speaker??"narrator",run,dir);
  const line={id:"me",text:"Me!",speaker:"kai",instruct:"Startled"};
  const a=batch();
  a.prepare([[line],[{...line,id:"girl",speaker:undefined}]]);
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].map(j=>j.speaker),["Ryan","Ryan","Vivian","Vivian"]);
  assert.equal(new Set(calls[0].map(j=>j.file)).size,4);
  assert.equal(a.take([line],1).text,"Me!");
  if(!process.env.VOICE_ONLY){
    batch().prepare([[line]]);
    assert.equal(calls.length,1);
  }
  batch().prepare([[{...line,instruct:"Shout"}]]);
  assert.equal(calls.length,2);
});
