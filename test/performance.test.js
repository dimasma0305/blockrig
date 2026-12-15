import test from "node:test";
import assert from "node:assert/strict";
import {planPerformance, planVoiceTake, fishPrompt, scorePerformance, dialogueGroups, splitDialogue, cueBreath, directSpeech, backgroundGain} from "blockrig/voice";
import {compileStory, createTimeline, directStory, shotAccent} from "blockrig/video";
const sr=16000;
function voice(span=0,fall=false){
  let phase=0;
  return Float32Array.from({length:sr},(_,i)=>{
    const u=i/sr, frequency=200*2**(span*(u-.5)*(fall?-1:1)/12);
    return .22*Math.sin(phase+=frequency*2*Math.PI/sr);
  });
}
const line={id:"wtf",text:"What the fuck?!",emotion:"shocked",speaker:"santa"};

test("Rain Check: a rising hand?! beats a falling take with the same span, but never rescues the wrong words",()=>{
  const score=(x,inflection,heard="For my hand?")=>scorePerformance(x,sr,{
    line:{text:"For my hand?",emotion:"shocked",inflection},heard,refPitch:200,
    words:[{word:"For",start:0,end:.23},{word:"my",start:.23,end:.42},{word:"hand?",start:.42,end:1}]
  });
  const up=voice(9),down=voice(9,true);
  assert.ok(score(up,"rise").score>score(down,"rise").score);
  assert.ok(score(down,"fall").score>score(up,"fall").score);
  assert.ok(score(voice(),"level").score>score(up,"level").score);
  assert.equal(score(up,"rise","For my hat").ok,false);
  assert.equal(score(up.subarray(0,1200),"rise").terminal,null);
  assert.throws(()=>score(up,"higher"),/inflection/);
});

test("Rain Check: Fish changes tone mid-line without putting tags in captions",()=>{
  const l={text:"It's fine! I brought a spare!",tones:"nervous | confident"};
  assert.equal(fishPrompt(l),"[nervous] It's fine! [confident] I brought a spare!");
  assert.equal(fishPrompt(l,4),l.text);
  assert.equal(planVoiceTake(l).text,l.text);
  assert.equal(planVoiceTake(l,{engine:"fish-speech"}).script,fishPrompt(l));
  assert.equal(planVoiceTake(l,{engine:"chatterbox-js"}).script,l.text);
  assert.equal(planVoiceTake(l,{engine:"kokoro"}).script,l.text);
  assert.throws(()=>fishPrompt({...l,tones:"sad"}),/tones/);
  assert.throws(()=>fishPrompt({...l,tones:"sad] hello | excited"}),/tones/);
  assert.equal(fishPrompt({...l,tones:"nervous | confident",intensity:0}),l.text);
  assert.throws(()=>planVoiceTake(l,{engine:"missing"}),/engine/);
  assert.throws(()=>planVoiceTake(l,{take:-1}),/take/);
});

test("Rain Check: story and audio settings validate acting even with the default Fish audition count",()=>{
  const md="### recovery · street\n> It's fine! I brought a spare!\n- captions: IT'S FINE! | I BROUGHT A SPARE!\n- tones: nervous | confident\n- inflection: rise";
  const parsed=compileStory(md,"## Voice\n- engine: fish-speech");
  assert.deepEqual(parsed.errors,[]);
  assert.equal(parsed.story.shots[0].inflection,"rise");
  assert.equal(fishPrompt(parsed.story.shots[0]),"[nervous] It's fine! [confident] I brought a spare!");
  assert.ok(compileStory(md.replace("rise","up"),"").errors.some(e=>e.includes("inflection")));
  assert.ok(compileStory(md.replace(" | confident",""),"").errors.some(e=>e.includes("tones")));
  assert.ok(compileStory(md,"## Voice\n- engine: chatterbox-js").warnings.some(e=>e.includes("Fish Speech only")));
});

test("Rain Check: a reviewed Chatterbox reading can be replayed without a line-specific renderer",()=>{
  const options={seed:938,exaggeration:.9,cfg:.48,temperature:.8,maxTokens:86};
  const take=planVoiceTake({text:"For... my hand?!",emphasis:"hand"},{engine:"chatterbox-js",take:1,...options});
  assert.equal(take.script,"For... my HAND?!");
  assert.deepEqual(take.options,options);
  assert.equal(planVoiceTake(line,{engine:"chatterbox-js",take:1}).options.seed,1000+7919+line.text.length);
  assert.throws(()=>planVoiceTake(line,{engine:"chatterbox-js",cfg:NaN}),/cfg/);
});
test("Santa's first correct take sounded flat. Select an expressive reading within her register",()=>{
  const assess=(pcm,heard=line.text,refPitch=200)=>scorePerformance(pcm,sr,{line,heard,refPitch});
  const a=assess(voice()), b=assess(voice(11));
  assert.ok(a.ok && b.ok && b.score>a.score);
  assert.ok(b.span>7 && b.span<11);
  assert.equal(assess(voice(11),"what the").ok,false);
  assert.equal(assess(voice(11),line.text,125).ok,false);
  assert.equal(assess(new Float32Array(sr)).ok,false);
  const sad={...line,text:"Just a dream.",emotion:"sad"};
  const end=x=>scorePerformance(x,sr,{line:sad,heard:sad.text,refPitch:200});
  assert.ok(end(voice(6,true)).score>end(voice(6)).score);
  assert.ok(end(voice(6,true)).score>end(voice(18,true)).score);
});
test("Alternates keep the speaker and do not add stage directions to the TTS text",()=>{
  const strong=planPerformance({...line,intensity:.98,emphasis:"what"},1);
  assert.equal(strong.text,"WHAT the fuck?!");
  assert.ok(strong.ex>planPerformance({...line,intensity:0},1).ex);
  assert.ok(!("pitch" in strong));
  assert.equal(strong.stress,0);
  assert.equal(planPerformance({text:"I said no!",captions:[{highlight:"SAID"}]}).stress,1);
});
test("Santa CTF: repeated pitch overshoots soften the prompt without raising the allowed register",()=>{
  const ordinary=planPerformance(line,3);
  const backedOff=planPerformance(line,3,undefined,2);
  assert.ok(backedOff.ex<ordinary.ex && backedOff.cfg>ordinary.cfg);
  assert.equal(backedOff.text,line.text);
  assert.equal(backedOff.span,ordinary.span);
  assert.equal(planPerformance(line,3,undefined,1).ex,ordinary.ex);
});
test("Connect a wish over two shots but never over a silent reaction, a speaker change or a lock",()=>{
  const a={...line,text:"Who put..."}, b={...line,text:"Mommy?!"};
  const count=(...seq)=>dialogueGroups(seq).length;
  assert.equal(count(a,b),1);
  for(const change of [{speaker:"kai"},{location:"rink"},{emotion:"sad"},{locked:true},{breath:"gasp"},{continuity:"reset"}])
    assert.equal(count(a,{...b,...change}),2);
  assert.equal(count(a,{text:""},b),2);
  assert.equal(count({...a,connect:false},b),2);
  assert.equal(count({...a,idx:1},{...b,idx:3}),2);
  assert.equal(count({...b,connect:true},b),1);
});
test("Only split connected dialogue inside a real breath, preserving the measured onset",()=>{
  const words=[{word:"Who",start:.04,end:.45},{word:"Me",start:.56,end:.93}];
  const x=voice(5);
  assert.equal(splitDialogue(x,sr,words,[1,1]),null);
  x.fill(0,.44*sr,.56*sr);
  const [a,b]=splitDialogue(x,sr,words,[1,1]);
  assert.equal(a.x.length+b.x.length,x.length);
  assert.ok(Math.abs(a.x.length/sr+b.words[0].start-.56)<.0001);
  assert.equal(splitDialogue(x,sr,words,[2,1]),null);
});
test("A gasp or held breath moves the first caption and gesture without changing the dialogue",()=>{
  const x=voice(), words=[{word:"What",start:0,end:.4}];
  for(const kind of ["gasp","sigh","hesitate"]){
    const y=cueBreath(x,sr,words,kind);
    const n=y.x.length-x.length;
    assert.equal(y.words[0].start,n/sr);
    assert.deepEqual(y.x.subarray(n),x);
    assert.equal(y.x.subarray(0,n).some(Boolean),kind!=="hesitate");
    assert.deepEqual(y.x,cueBreath(x,sr,words,kind).x);
  }
  const sample=Float32Array.of(.01,.03,.05);
  assert.deepEqual(cueBreath(x,sr,words,"sigh",sample).x.slice(0,3),sample);
  assert.equal(words[0].start,0);
});
test("The template denial lost a valid take when the hesitation shifted a shared word boundary",()=>{
  const a=cueBreath(voice(),sr,[{word:"I",start:0,end:.145},{word:"said",start:.145,end:.5}],"hesitate");
  assert.equal(directSpeech(a.x,sr,a.words).words[1].start,.325);
});
const md="### a · room\n> What the fuck?!\n- captions: WHAT THE | FUCK?!\n- emotion: shocked\n- intensity: 0.95\n- emphasis: fuck\n- delivery: explosive\n- breath: gasp\n- connect: false";
const audio="## Voice\n- engine: chatterbox-js\n- expressive: 5\n- duckDb: 4";
test("Automatic acting, camera and captions hit the actual stressed syllable after voicing",()=>{
  const {story,errors}=compileStory(md,audio);
  assert.deepEqual(errors,[]);
  assert.equal(story.shots[0].connect,false);
  const clips={a:{duration:1.1,words:[{start:.18},{start:.32},{start:.73}]}};
  const T=createTimeline(story,{clips});
  const shot=T.SHOTS[0];
  assert.equal(T.CAPTIONS[1].start,.73);
  assert.equal(shotAccent(shot,T.CAPTIONS,.5).cue,.73);
  assert.equal(directStory(T).shots.a.cue,.73);
  assert.ok(shot.duckOffset<0);
  assert.equal(createTimeline(compileStory(md).story,{clips}).SHOTS[0].voiceCue,undefined);
  for(const bad of ["intensity: -1","intensity: loud","delivery: unknown","breath: xxx","connect: maybe","emphasis: nowhere"])
    assert.ok(compileStory(md+"\n- "+bad,audio).errors.length);
  for(const n of ["4","11","6.2","five"])assert.ok(compileStory(md,audio.replace("5",n)).errors.length);
});
test("The music leaves space for Kai's quiet ending, without pumping between lines",()=>{
  const shots=[{start:1,audioDuration:1,duckOffset:-1},{start:2.1,audioDuration:2,duckOffset:3}];
  const at=backgroundGain(shots,4);
  assert.ok(at(2.2)<at(1.3));
  assert.ok(at(2.04)<=at(1.3));
  assert.equal(at(0),1);assert.equal(at(5),1);
  assert.equal(backgroundGain(shots,0)(2.4),1);
  assert.equal(backgroundGain(shots,4,[{from:2,to:3}])(2.3),0);
});

test("Santa CTF: a clear raw reading can lose words after processing, so try the next ranked take",async t=>{
  const {spawnSync}=await import("node:child_process");
  if(spawnSync("ffmpeg",["-version"]).status!==0)return t.skip("ffmpeg unavailable");
  const fs=await import("node:fs"),os=await import("node:os"),path=await import("node:path");
  const {perform}=await import("../src/cli/voice-js/perform.mjs");
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-acting-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const out=path.join(tmp,"wtf.wav");
  let calls=0,verified=0;
  const ctx={tmp, cfg:{expressive:5,voices:{santa:{pitch:1}}},voiceOf:()=>"santa",
    takeKey:()=>"key",cb:{speak:async()=>{calls++;return voice();}},
    readPcm:(_,rate)=>rate===sr?voice(11):new Float32Array(48000).fill(.15),
    ff:()=>{},asr:async()=>({text:calls===5&&++verified===2?"our our":line.text})};
  await perform([{...line,out}],200,ctx);
  assert.equal(calls,5);
  const {audition}=JSON.parse(fs.readFileSync(out+".json","utf8"));
  assert.equal(audition.selected,1);
  assert.equal(audition.trials[0].ok,false);
  assert.equal(audition.trials[1].final[0].match,1);
  const approved=fs.readFileSync(out);
  ctx.asr=async()=>({text:"wrong script"});
  ctx.cfg.voices.santa.pitch=1.1;
  await assert.rejects(perform([{...line,out}],200,ctx),/no clear/);
  assert.deepEqual(fs.readFileSync(out),approved);
  let fallback=false;
  ctx.cfg.voices.santa.pitch=1;
  ctx.kokoro={generate:async()=>{fallback=true;return {toWav:()=>approved};}};
  ctx.asr=async()=>({text:fallback?line.text:"wrong script"});
  await perform([{...line,out}],200,ctx);
  assert.equal(JSON.parse(fs.readFileSync(out+".json","utf8")).engine,"kokoro");
});
