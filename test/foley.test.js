import {test} from "node:test";
import assert from "node:assert/strict";
import {backgroundGain, spatialGain} from "blockrig/voice";
import {createTimeline,stepTimes} from "blockrig/video";
import {buildFoley as mix} from "../src/cli/foley.mjs";
import {sampleCue} from "../src/cli/foley-sounds.mjs";
import {fixtureBank} from "./fixtures/sound-bank.js";
const bank=fixtureBank();
const buildFoley=(T,plan)=>mix(T,plan,bank);

const rate=48000;
const timeline=createTimeline({fps:60,shots:[{id:"street",minSeconds:1},{id:"room",minSeconds:1}]},{clips:{}});
const energy=x=>x.reduce((s,v)=>s+v*v,0);
test("recorded transients play once, beds loop, and legacy cues appear once in the shared stem",()=>{
  const tail=sound=>sampleCue(bank,{sound,duration:.5}).subarray(12000);
  assert.equal(energy(tail("key")),0);
  assert.ok(energy(tail("rain"))>0);
  const T=createTimeline({fps:60,shots:[{id:"intro",minSeconds:1,sfx:"key@0.25s"}],
    ambience:[{fromShot:"intro",name:"city"}]},{clips:{}});
  const {report}=buildFoley(T);
  assert.deepEqual(report.map(e=>[e.kind,e.sound,e.sample]),[["story","key",12000],["ambience","city",0]]);
});
test("AudioEmitter: a step falls off in studs, equal power across the screen",()=>{
  const [l,r]=spatialGain(-1,3), [a,b]=spatialGain(0,3);
  assert.ok(l>0 && Math.abs(r)<1e-6 && Math.abs(a-b)<1e-8);
  assert.ok(Math.abs(l*l-a*a-b*b)<1e-6);
  assert.ok(spatialGain(0,16)[0]<a*.6);
  assert.throws(()=>spatialGain(0,-1));
});

test("CTF silent reveal: ride under the line then remove the bed in a gap without muting the next beat",()=>{
  const gain=backgroundGain([{start:0,audioDuration:.7}],6,[{from:1.3,to:1.6,fade:.08}]);
  assert.equal(gain(1.6),0);
  assert.equal(gain(1.7),1);
  assert.ok(Math.abs(gain(1.26)-.5)<.0001);
  assert.equal(gain(1.4),0);
  assert.ok(Math.abs(gain(.2)-.501)<.001);
  assert.throws(()=>backgroundGain([],0,[{from:3,to:2,fade:0}]));
});

test("Material footsteps differ by surface, shoe and water, deterministic across seeks",()=>{
  const cue={sound:"step",material:"Concrete",seed:9};
  const step=sampleCue(bank,cue);
  for(const edit of [{seed:7},{material:"Asphalt"},{material:"Grass"},{material:"WoodPlanks"},{wet:1}]){
    const other=sampleCue(bank,{...cue,...edit});
    assert.ok(energy(other)>0);
    assert.notDeepEqual(step,other);
  }
  assert.deepEqual(sampleCue(bank,cue),step);
  assert.throws(()=>sampleCue(bank,{...cue,material:"unknown"}),/material/);
});

test("CTF keys click at the measured press, travel across stereo and leave a room tail",()=>{
  const cue={shot:"room",at:.25,sound:"key",pan:.8,gain:.2,seed:5};
  const dry=buildFoley(timeline,{events:[cue]});
  const wet=buildFoley(timeline,{events:[{...cue,space:"room"}]});
  const [l,r]=dry.channels;
  assert.equal(l.length,rate*2);
  assert.equal(energy(r.subarray(0,60000)),0);
  assert.ok(energy(r.subarray(60000,60100))>0);
  assert.ok(energy(r)>energy(l)*10);
  assert.equal(energy(l.subarray(80000)),0);
  assert.ok(energy(wet.channels[0].subarray(80000))>0);
  for(const change of [{shot:"lost"},{at:-1},{at:1},{gain:NaN},{space:"unknown"},{sound:"typo"}])
    assert.throws(()=>buildFoley(timeline,{events:[{...cue,...change}]}));
});

test("Template rain changes direction smoothly, fades before the confession, no clipping",()=>{
  const plan={events:[{sound:"rain",shot:"street",at:0,pan:[-.95,.95],duration:1.3,fade:.15,gain:4}]};
  const {channels:[l,r],peak}=buildFoley(timeline,plan);
  assert.ok(peak<=.981 && peak>.5);
  assert.ok(energy(l.subarray(0,12000))>energy(r.subarray(0,12000)));
  assert.ok(energy(l.subarray(50000))<energy(r.subarray(50000)));
  assert.equal(energy(r.subarray(62400)),0);
  assert.equal(r[0],0);
});

test("CTF: find the first foot plant after a speed ramp without rounding up to a video frame",()=>{
  assert.deepEqual(stepTimes(2,t=>.125),[]);
  const hits=stepTimes(2,t=>.25+t*t*.5);
  assert.equal(hits.length,4);
  hits.forEach((t,i)=>assert.ok(Math.abs(.25+t*t*.5-(i+1)*.5)<1e-8));
  assert.deepEqual(stepTimes(1,t=>t),[0,.5]);
  assert.throws(()=>stepTimes(1,t=>-t));
});
