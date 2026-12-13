import {test} from "node:test";
import assert from "node:assert/strict";
import {impactSettings} from "../src/remotion/impact.js";

test("Street Walk: an edge accent clears on the next cut even when the renderer seeks",()=>{
  const opts={time:.15,center:[.45,.6],lines:.7,fringe:.6,contrast:.2};
  const first=impactSettings(opts);
  assert.equal(first.enabled,true);
  assert.equal(first.lines,.7);
  assert.equal(first.fringe,.6);
  assert.equal(first.contrast,.2);
  assert.equal(first.heat,0);
  assert.equal(first.ring,0);
  assert.deepEqual(impactSettings({time:.58}),impactSettings({time:.58,lines:0}));
  assert.equal(impactSettings().enabled,false);
  assert.equal(impactSettings({time:1,radius:.4}).enabled,false);
  assert.deepEqual(impactSettings(opts),first);
});

test("Rain Knows: bound local shock and heat strength and reject nonfinite coordinates",()=>{
  const values=impactSettings({time:0,ring:1.2,radius:.32,heat:-1});
  assert.equal(values.enabled,true);
  assert.equal(values.ring,1);
  assert.equal(values.radius,.32);
  assert.equal(values.heat,0);
  assert.deepEqual(values.center,[.5,.5]);
  assert.throws(()=>impactSettings({time:NaN}),RangeError);
  assert.throws(()=>impactSettings({center:[Infinity,.5]}),RangeError);
});
