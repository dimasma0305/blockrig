import {test} from "node:test";
import assert from "node:assert/strict";
import {footfallTrack, accentTrack} from "blockrig/video";

test("CTF Street Walk: every foot plant lands on its chosen beat and the final stance holds",()=>{
  const times=[0,.66,1.48,2.17,2.86,3.68,4.34,5.02,5.85,6.65,7.19];
  const cycles=footfallTrack(times,{movingStart:true});
  times.forEach((t,i)=>assert.equal(cycles(t),i/2));
  times.forEach((t,i)=>assert.ok(Math.abs(cycles.timeAt(i/2)-t)<1e-7));
  for(const t of [.1,.53,2.5,4.56,7.01]) assert.ok(Math.abs(cycles.timeAt(cycles(t))-t)<1e-7);
  times.fill(0);
  assert.equal(cycles.timeAt(6),7.19);
  assert.equal(cycles(-1),0);
  assert.equal(cycles(8),5);
  assert.ok(cycles(.001)>.0007);
  assert.ok(5-cycles(7.189)<.00001);
  const before=cycles(1.456);
  cycles(9);
  assert.equal(cycles(1.456),before);
});

test("Uneven footfall intervals never reverse travel or break speed continuity",()=>{
  const mark=[.5,2,2.05,5,6.1,6.3,6.6], cycles=footfallTrack(mark);
  const eps=1e-6;
  for(const t of mark) {
    const l=(cycles(t)-cycles(t-eps))/eps;
    const r=(cycles(t+eps)-cycles(t))/eps;
    assert.ok(Math.abs(l-r)<.001);
  }
  for(let i=1;i<7201;i++) assert.ok(cycles(i/1000)>=cycles((i-1)/1000));
  assert.throws(()=>footfallTrack([0,.1,.1]),RangeError);
  assert.throws(()=>footfallTrack([0]),RangeError);
});

test("Template walk: a running start on eighth notes maps to half a cycle for each contact",()=>{
  const interval=30/94;
  const track=footfallTrack(Array.from({length:17},(_,i)=>i*interval),{movingStart:true});
  for(let i=0;i<100;i++){
    const t=i/30;
    assert.ok(Math.abs(track(t)-t/(2*interval))<1e-8);
  }
});

test("CTF return: musical light and gust accents rise to their hit and never stack or leak across seeks",()=>{
  const cues=[{time:2,strength:.4},{time:2.05},{time:6,strength:0}];
  const light=accentTrack(cues,{attack:.1,release:.2});
  cues[1].time=0;
  assert.equal(light(0),0);
  assert.ok(Math.abs(light(1.95)-.2)<.00001);
  assert.equal(light(2.05),1);
  assert.equal(light(6),0);
  assert.ok(Math.abs(light(2.15)-.5)<.00001);
  assert.equal(light(2.05),1);
  const instant=accentTrack([{time:1}],{attack:0,release:0});
  assert.equal(instant(1),1);
  assert.equal(instant(1.001),0);
  assert.throws(()=>accentTrack([{time:NaN}]),RangeError);
  assert.throws(()=>accentTrack([],{attack:-1}),RangeError);
  assert.throws(()=>accentTrack([{time:0,strength:1.1}]),RangeError);
});
