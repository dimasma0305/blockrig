import {test} from "node:test";
import assert from "node:assert/strict";
import {detectBeats} from "blockrig/voice";

// Generated kick train with a weak offbeat and an optional much louder intro hit.
function rhythm(rate,bpm,phase,missing=[],intro=false) {
  const samples=new Float32Array(rate*8);
  function strike(t,gain,hz) {
    for(let i=0;i<rate*.18;i++){
      const n=Math.round(t*rate)+i;
      if(n>=samples.length) break;
      const age=i/rate;
      samples[n]+=gain*Math.sin(2*Math.PI*hz*age)*Math.exp(-age*32);
    }
  }
  if(intro) strike(0,.95,100);
  for(let i=0;i*60/bpm+phase<8;i++) {
    if (missing.includes(i)) continue;
    const t=i*60/bpm+phase;
    strike(t,.18,72);
    strike(t+30/bpm,.038,1800);
  }
  return samples;
}

test("CTF victory mix separates a loud opening impact from the recurring bass and bridges a missing kick",()=>{
  const pcm=rhythm(24000,110.5,.155,[7],true);
  const grid=detectBeats(pcm,24000);
  assert.ok(Math.abs(grid.bpm-110.5)<.25);
  assert.ok(Math.abs(grid.offset-.155)<.01);
  assert.equal(grid.beats[7].attack,null);
  assert.equal(grid.beats[7].strength,0);
  assert.ok(grid.coverage>.85 && grid.coverage<1);
  for(const [i,b] of grid.beats.entries()){
    assert.ok(Math.abs(b.time-(.155+i*60/110.5))<.01);
    assert.ok(b.strength>=0 && b.strength<=1);
  }
  assert.deepEqual(detectBeats(pcm,24000),grid);
});

test("CTF beat grid works across PCM rates and ignores gain",()=>{
  for(const [rate,bpm] of [[8000,94],[44100,127.5],[48000,150]]){
    const a=rhythm(rate,bpm,0);
    const grid=detectBeats(a.map(x=>x*.014),rate);
    assert.ok(Math.abs(grid.bpm-bpm)<.25);
    assert.ok(grid.offset<.01);
    assert.equal(grid.coverage,1);
  }
});

test("Detect no beats for silence, an isolated sound or sustained tone",()=>{
  const pcm=new Float32Array(64000);
  assert.equal(detectBeats(pcm,8000),null);
  pcm[3000]=1;
  assert.equal(detectBeats(pcm,8000),null);
  assert.equal(detectBeats(pcm.map((_,i)=>.4*Math.sin(i*Math.PI*2*82/8000)),8000),null);
  assert.throws(()=>detectBeats(pcm,0),RangeError);
  assert.throws(()=>detectBeats(pcm,8000,{minBpm:150,maxBpm:120}),RangeError);
  assert.throws(()=>detectBeats([NaN],8000),RangeError);
});
