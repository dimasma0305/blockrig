import {test} from "node:test";
import assert from "node:assert/strict";
import {wordTimeProblems, addPauses, directSpeech, whisperWords, trimToSpeech} from "blockrig/voice";
import {createTimeline} from "blockrig/video";

const sr=16000;
const tone=(seconds,level=.4)=>new Float32Array(Math.round(sr*seconds)).fill(level);
const join=(...xs)=>Float32Array.from(xs.flatMap(x=>Array.from(x)));
const quiet=t=>tone(t,0);
const near=(a,b,e=.005)=>assert.ok(Math.abs(a-b)<e,a+" vs "+b);

test("CTF: the pause goes between tables and an, never in the stop consonant of actual",()=>{
  const x=join(tone(.48),tone(.09,.002),tone(.17),quiet(.02),tone(.34));
  const words=[{word:"tables.",start:0,end:.62},{word:"An",start:.63,end:.68},{word:"actual",start:.68,end:1.1}];
  const out=addPauses(x,sr,words,{stopPause:.34});
  assert.equal(out.added,1);
  near(out.x.length/sr,1.35,.02);
  assert.equal(out.x[Math.round(.61*sr)],0);
  assert.ok(out.words[0].end<=.5);
  assert.ok(out.words[1].start>.8);
  const run=join(tone(.55),quiet(.02),tone(.6));
  assert.equal(addPauses(run,sr,words).added,0);
});

test("CTF: Transformers.js Whisper timestamps follow the word, including split compounds",()=>{
  const chunks=["Zero","days","rainbow","tables"].map((text,i)=>({text,timestamp:[ [.25,.55,1.1,1.38][i], [.55,.76,1.38,1.6][i] ]}));
  const x=join(tone(.55),quiet(.21),tone(.62));
  const marks=whisperWords("Zero-days. Rainbow tables.",chunks,x,sr);
  assert.deepEqual(marks.map(w=>w.word),["Zero-days.","Rainbow","tables."]);
  near(marks[0].start,0);
  near(marks[0].end,.55);
  near(marks[1].start,.76,.012);
  near(marks[2].start,1.1);
  near(marks[2].end,1.38);
  for(const chunks of [[],[{text:"x",timestamp:[null,null]}]]){
    const ws=whisperWords("short take",chunks,x,sr);
    assert.ok(ws[0].start<ws[1].start && ws[1].end<=x.length/sr);
  }
});

test("CTF: move an inserted pause out of actual, keep sample count, retime the reaction and soften the pickup",()=>{
  const x=join(tone(.5),tone(.09,.002),tone(.16),quiet(.25),tone(.25),tone(.25,.55));
  const words=["tables.","an","actual","botnet"].map((word,i)=>({word,start:[0,.59,.67,1.25][i],end:[.5,.67,1.25,1.5][i]}));
  const cut=directSpeech(x,sr,words,{moves:[{from:.87,to:.54,duration:.24}],emphasis:{an:-4,botnet:2}});
  assert.equal(cut.x.length,x.length);
  near(cut.words[1].start,.83);
  near(cut.words[2].start,.91);
  near(cut.words[3].start,1.25);
  assert.equal(cut.x[.7*sr],0);
  assert.ok(cut.x[.87*sr]<.31);
  assert.ok(cut.x[1.4*sr]>.64);
  assert.equal(x[.87*sr],0);
  assert.equal(words[1].start,.59);
  assert.throws(()=>directSpeech(x,sr,words,{moves:[{from:.87,to:.21,duration:.2}]}),/quiet/);
  assert.throws(()=>directSpeech(x,sr,words,{moves:[{from:.4,to:.54,duration:.2}]}),/silence/);
  assert.throws(()=>directSpeech(x,sr,words,{starts:[.1,.2]}),/starts/);
});

test("CTF: scene clock stays intact while the onsets change, trimmed words never exceed audio",()=>{
  const x=tone(1,.9), words=[{word:"rank",start:.19,end:.79},{word:"ONE!",start:.79,end:1.16}];
  const take=directSpeech(x,sr,words,{starts:[.02,.42],emphasis:{one:4}});
  assert.ok(Math.max(...take.x)<=.99);
  near(take.words[1].start,.42);
  assert.equal(trimToSpeech(x,sr,words).words[1].end,1);
  const story={fps:60,shots:[{id:"s13",narration:"rank one",captions:[{text:"Rank"},{text:"One"}]}]};
  const timeline=directed=>createTimeline(story,{clips:{s13:{duration:1,words:take.words,directed}}});
  assert.equal(timeline(true).byId("s13").audio,"audio/directed/s13.wav");
  assert.equal(timeline(false).byId("s13").audio,"audio/s13.wav");
  assert.equal(timeline(true).TOTAL_FRAMES,timeline(false).TOTAL_FRAMES);
  assert.equal(timeline(true).CAPTIONS[1].start,.42);
});

test("CTF: move silence later without overlapping the following caption or shifting the final word",()=>{
  const x=join(tone(.25),quiet(.25),tone(.25),quiet(.1),tone(.15));
  const words=["I","know","now"].map((word,i)=>({word,start:[0,.5,.85][i],end:[.25,.75,1][i]}));
  const take=directSpeech(x,sr,words,{moves:[{from:.32,to:.8,duration:.2}]});
  near(take.words[1].start,.3);
  near(take.words[1].end,.55);
  near(take.words[2].start,.85);
  assert.equal(take.x[.7*sr],0);
  assert.deepEqual(wordTimeProblems("s",{duration:1,directed:true,words:take.words}),[]);
  const overlap=directSpeech(x,sr,words,{starts:[0,.24,.85]});
  assert.equal(overlap.words[0].end,.24);
  assert.ok(wordTimeProblems("s",{duration:.98,directed:true,words}).length);
});
