import {test} from "node:test";
import assert from "node:assert/strict";
import { exposureSample, exposureReport } from "../src/cli/exposure.mjs";

const frame=(n,white=0)=>exposureSample(new Uint8Array(100).fill(n).fill(255,0,white));
const sequence=(n,f)=>Array.from({length:n},(_,i)=>f(i));

test("CTF lightning, white captions and the cut into the storm are distinct from sustained clipping",()=>{
  const frames=sequence(150,i=>frame(i===21?245:i<65?145:60,4));
  const report=exposureReport(frames,{fps:60,starts:[0,65]});
  assert.deepEqual(report.warnings,[]);
  assert.equal(report.shots.length,2);
  assert.equal(report.shots[1].median,60);
  assert.equal(report.shots[0].peakWhite,.04);
});

test("CTF washed-out vault, crushed street and an exposure step inside a take get frame numbers",()=>{
  const frames=sequence(210,i=>i<40?frame(110,16):i<90?frame(100):i<145?frame(174):frame(11));
  const {warnings}=exposureReport(frames,{fps:60,starts:[0,145]});
  assert.deepEqual(warnings.map(w=>[w.kind,w.frame]),[["highlights",0],["exposure-step",90],["underexposed",145]]);
  assert.equal(warnings[0].frames,40);
});

test("CTF permitted snap cut does not mask exposure steps in other shots",()=>{
  const frames=sequence(150,i=>frame(i<40||i>=110?84:190));
  const report=exposureReport(frames,{fps:60,starts:[0,75],cutOk:f=>f<75});
  assert.deepEqual(report.warnings.map(w=>w.frame),[110]);
  assert.throws(()=>exposureSample([]),RangeError);
});
