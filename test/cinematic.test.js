import {test} from "node:test";
import assert from "node:assert/strict";
import {transitionAt,shotAccent, actingBeat, captionLayout, V} from "blockrig/video";
import {sampleCue} from "../src/cli/foley-sounds.mjs";
import {fixtureBank} from "./fixtures/sound-bank.js";
const bank=fixtureBank();
const shot={id:"s04",start:8,dur:2};
const caps=[{shot:"s03",start:7,highlight:"NO",text:"NO"},
  {shot:"s04",start:8.2,highlight:"LAST",text:"RANK... LAST.",wordStarts:[8.2,9.2]}];
test("CTF last place: Camera.FieldOfView settles on the spoken reveal without moving the camera",()=>{
  const cam={pos:V(1,2,3),target:V(0,0,0),fov:50,shake:0};
  const take=t=>shotAccent(shot,caps,t);
  const peak=take(1.2);
  assert.ok(Math.abs(peak.cue-1.2)<1e-6);
  assert.ok(peak.frame(cam).fov<50);
  assert.equal(cam.fov,50);
  assert.equal(take(0).frame(cam).fov,50);
  assert.equal(take(1.99).frame(cam).fov,50);
  assert.equal(shotAccent(shot,[],1).frame(cam).fov,50);
  assert.deepEqual(take(1.2).frame(cam),peak.frame(cam));
  assert.ok(Math.abs(shotAccent(shot,[{...caps[1],wordStarts:undefined}],.2).cue-.2)<1e-6);
});
test("CTF bystanders: Motor6D acting has a delayed wrist and can lock arms at the keyboard",()=>{
  const sample=(arms,seed=3)=>{const rows=[];
    actingBeat({nudgeJoint:(...a)=>rows.push(a)},1.12,{seed,cue:1,reaction:1,stance:.8,arms});
    return rows;
  };
  assert.ok(sample(true).some(([k,x])=>k==="RightHand"&&Math.abs(x)>0));
  assert.deepEqual(sample(false).map(r=>r[0]),["UpperTorso","Neck"]);
  assert.notDeepEqual(sample(true),sample(true,12));
  assert.deepEqual(sample(true),sample(true));
});
test("CTF caption emphasis stays inside measured TextBounds when LAST appears",()=>{
  const at=time=>captionLayout(caps[1],s=>s.length*60,{time,emphasis:true,holdHighlight:true});
  assert.equal(at(9).scale,1);
  assert.ok(at(9.2).scale<1);
  assert.equal(at(9.52).scale,1);
  assert.deepEqual(at(9.2).boxes,at(9.52).boxes);
});
test("CTF jump and alarm: clothing, shutter and audience calls seek by seed",()=>{
  for(const sound of ["cloth","shutter","whoop","chime"]){
    const x=sampleCue(bank,{sound,seed:22});
    assert.ok(x.every(Number.isFinite)&&x.some(v=>v>.01));
    assert.deepEqual(x,sampleCue(bank,{sound,seed:22}));
    assert.notDeepEqual(x,sampleCue(bank,{sound,seed:2}));
  }
});

test("CTF final callback: SIGNED UP lights both words and pushes on UP, not SIGNED",()=>{
  const cap={...caps[1],text:"SO I SIGNED UP.",highlight:"SIGNEDUP",wordStarts:[8,8.2,8.6,9]};
  assert.deepEqual(captionLayout(cap,s=>s.length*62,{emphasis:true}).highlightRange,[2,3]);
  assert.equal(shotAccent(shot,[cap],1).cue,1);
  assert.equal(shotAccent(shot,[{...cap,highlight:"SIGN"}],1).cue,undefined);
});

test("CTF replay: the opening flare starts in the last shot only when opted in",()=>{
  const T={FPS:60,SHOTS:[{id:"first",startFrame:0,endFrame:40},{id:"middle",startFrame:40,endFrame:180},{id:"last",startFrame:180,endFrame:200}]};
  const sample=(frame,loop)=>transitionAt(T,frame,[{to:"first",kind:"flare",before:1,loop}]);
  assert.equal(sample(199),null);
  assert.equal(sample(179,true),null);
  assert.equal(sample(201,true),null);
  assert.equal(sample(0,true).amount,1);
  assert.ok(sample(199,true).amount>.98);
  assert.ok(sample(199,true).progress<.5);
  assert.ok(sample(1,true).progress>.5);
});
