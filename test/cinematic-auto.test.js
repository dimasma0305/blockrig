import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera,Vector3} from "three";
import {reviewFaces,createTimeline,directStory,editAt,chooseDressing,footfallTrack} from "blockrig/video";
import {musicStructure,pace} from "blockrig/voice";
import {reelGain} from "../src/cli/audio-qa.mjs";
import {measurePicture,profile} from "../src/cli/picture-review.mjs";
import {reference,suggest,decide} from "../src/cli/refinement.mjs";

test("CTF Camera.FieldOfView keeps the measured face area aligned on vertical and zoomed shots",()=>{
  const camera=new PerspectiveCamera(90,9/16,.1,100);
  camera.position.set(1,0,2);
  camera.updateMatrixWorld(true);
  const head=new Vector3(1,0,0);
  const subjects=[{name:"hero",head},{name:"behind",head:new Vector3(0,0,3)}];
  const [box,...others]=reviewFaces(camera,subjects,.5);
  assert.equal(box.name,"hero");
  assert.deepEqual(others,[]);
  assert.ok(Math.abs(box.top-.375)<1e-8 && Math.abs(box.bottom-.625)<1e-8);
  assert.ok(Math.abs((box.right-box.left)*camera.aspect-.25)<1e-8);
  camera.zoom=2;
  camera.updateProjectionMatrix();
  assert.ok(Math.abs(reviewFaces(camera,subjects,.5)[0].top-.25)<1e-8);
  assert.deepEqual(head.toArray(),[1,0,0]);
});

const timeline=shots=>createTimeline({fps:60,width:1080,height:1920,
  shots:shots.map((s,i)=>({id:"take"+i,location:"street",minSeconds:1.6,...s}))});
const styles=["cold-walk","superstar","aura-farming","comic-failure","emotional-reveal","cinematic-victory","dream-sequence"];

test("CTF presets direct new shot ids and the same music contacts drive travel and Foley",()=>{
  const T=timeline(styles.map(style=>({style})));
  const sections=[{start:0,end:2,grid:{coverage:1,beats:[{time:.1},{time:.55},{time:1}]},structure:[{kind:"drop",time:.55}]}];
  const original=JSON.stringify(T);
  const plan=directStory(T,{sections});
  assert.deepEqual(Object.values(plan.shots).map(s=>s.style),styles);
  assert.equal(plan.transitions.length,6);
  const walk=plan.shots.take0, travel=footfallTrack(walk.steps);
  assert.equal(walk.cue,.55);
  const steps=plan.events.filter(e=>e.sound==="step");
  assert.ok(steps.length>=3);
  steps.forEach((e,i)=>assert.equal(travel(e.at),i*.5));
  assert.deepEqual(plan.events.filter(e=>e.sound==="shutter").map(e=>e.at),plan.shots.take1.shutters);
  assert.ok(plan.shots.take1.shutters.length);
  assert.ok(plan.events.some(e=>e.sound==="whoop"));
  const impact=editAt(walk,.55,1.6);
  assert.ok(impact.pulse>editAt(walk,.45,1.6).pulse);
  editAt(walk,1,1.6);
  assert.deepEqual(editAt(walk,.55,1.6),impact);
  assert.equal(JSON.stringify(T),original);
});

test("Shot locks, continuity resets, highlighted narration and explicit speakers survive direction",()=>{
  const T=timeline([{camera:"low",time:"day",prop:"cup",style:"superstar",locked:true},
    {camera:"low",time:"day",prop:"key",speaker:"sister",narration:"The key",captions:[{text:"The key",highlight:"KEY"}]},
    {camera:"low",time:"night",continuity:"reset",staging:"directed"}]);
  const plan=directStory(T);
  assert.equal(plan.shots.take1.lead,"sister");
  assert.ok(plan.delivery.take1.emphasis.KEY>0);
  assert.equal(plan.notes.filter(n=>/prop|identical/.test(n.reason)).length,2);
  assert.ok(!plan.notes.some(n=>/time/.test(n.reason)));
  assert.deepEqual(suggest([{}],T.SHOTS[0],plan.shots.take0),{});
  assert.ok(!plan.events.some(e=>e.shot==="take0"));
  assert.throws(()=>directStory(timeline([{style:"typo"}])),/unknown style/);
});

test("Superstar reel keeps dynamics and headroom when the music replaces the narrator",()=>{
  assert.equal(reelGain({input_i:"-29",input_tp:"-16"}),12);
  assert.equal(reelGain({input_i:-29,input_tp:-5}),3);
  assert.equal(reelGain({input_i:-14,input_tp:-5}),0);
  assert.equal(reelGain({input_i:"-inf",input_tp:"-inf"}),0);
});

test("One-frame aura activation on the drop no longer reads as a cut",()=>{
  const plan=directStory(timeline([{style:"aura-farming",aura:.69}])).shots.take0;
  const frame=n=>editAt(plan,n/60,1.6);
  assert.equal(frame(41).aura,0);
  assert.ok(frame(42).aura>0 && frame(42).aura<.1);
  assert.equal(frame(51).aura,1);
  for(let i=40;i<52;i++) assert.ok(Math.abs(frame(i).aura-frame(i+1).aura)<.18);
});

test("The silent preset reel has no narration to rush or drag",()=>{
  assert.equal(pace([{minSeconds:1.25}],1.25).problem,undefined);
});

test("Music changes use decoded energy and nearby attacks, including silent breaks",()=>{
  const pcm=[.1,.14,.5,0].flatMap(x=>Array(50).fill(x));
  const sections=musicStructure(pcm,100,{bpm:240,beats:[{attack:1.07}]});
  assert.deepEqual(sections.map(s=>s.kind),["sustain","build","drop","break"]);
  assert.equal(sections[2].time,1.07);
  assert.throws(()=>musicStructure([],0));
});

test("Dressing rejects oversize vehicles and picks the largest fitting model",()=>{
  const choices=[1,3,2].map(x=>({size:{x,y:1,z:2}}));
  assert.equal(chooseDressing(choices,{x:2.5,y:2,z:2}),choices[2]);
  assert.equal(chooseDressing(choices,{x:1,y:2,z:1}),undefined);
});

test("CTF picture comparison rejects missing subjects, caption overlap and non-improving rerenders",()=>{
  assert.equal(reference.shots.length,21);
  assert.equal(reference.shots.reduce((n,s)=>n+s.measurements,0),reference.measurements);
  const face={left:.35,right:.62,top:.1,bottom:.3};
  const frame=(n,faces=[face],captions=[])=>measurePicture(new Uint8Array(144*256).fill(n),{faces,captions});
  const low=[frame(22)], good=[frame(113)],s={seed:1}, fix=suggest(low,s,{});
  assert.ok(fix.ev>0 && fix.ev<.3);
  assert.equal(suggest(low,{time:"night"},{}).ev,0);
  assert.equal(decide(low,good,s,fix).accepted,true);
  for(const trial of [low,[frame(255)],[frame(113,[])],[frame(113,[face],[face])],[]])
    assert.equal(decide(low,trial,s,fix).accepted,false);
  assert.deepEqual(profile(good).median,[113,113,113]);
  assert.throws(()=>measurePicture([3]));
});

test("Review sliders cover every trial frame and safely quote story labels",async()=>{
  const {picturePage}=await import("../src/cli/picture-page.mjs");
  const shot="<take>", before=[0,12].map(frame=>({frame,file:"before/"+frame+".jpg"}));
  const scores={loss:0,clip:0,visible:1,risks:0};
  const html=picturePage({quality:"high",before,after:before.map(a=>({...a,file:a.file.replace("before","candidate")})),
    reference:reference.levels,levels:{before:reference.levels,selected:reference.levels},
    choices:[{shot,samples:2,before:scores,after:scores,accepted:false}],
    direction:{shots:{[shot]:{style:"story"}},notes:[]}});
  assert.match(html,/&lt;take&gt;/);
  assert.doesNotMatch(html,/<take>/);
  assert.equal(html.match(/<img /g).length,4);
  assert.match(html,/candidate\/12\.jpg/);
  assert.match(html,/max="1"/);
});
