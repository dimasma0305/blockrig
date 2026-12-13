import test from "node:test";
import assert from "node:assert/strict";
import {createTimeline,captionLayout,ZONES} from "blockrig/video";

const measure=s=>s.length*65;
const cue={text:"RANK... LAST.",highlight:"LAST",wordStarts:[.526,1.166]};
test("CTF rank: keep the punchline off screen through the pause, including reverse seeks",()=>{
  const story={fps:60,shots:[{id:"s01",minSeconds:1},{id:"s02",narration:"And me? Rank last.",captions:[{text:"AND ME?"},{text:cue.text,highlight:cue.highlight}]}]};
  const timing={clips:{s02:{duration:1.65,words:[0,.2,.526,1.166].map(start=>({start}))}}};
  assert.equal(createTimeline(story,timing).CAPTIONS[1].wordStarts,undefined);
  const cap=createTimeline(story,timing,{captionWords:true}).CAPTIONS[1];
  assert.deepEqual(cap.wordStarts,[1.526,2.166]);
  const draw=t=>captionLayout(cap,measure,{time:t,holdHighlight:true});
  const before=draw(2.1);
  assert.deepEqual(before.lines,["RANK..."]);
  assert.equal(draw(2.166).lines.join(" "),cue.text);
  assert.deepEqual(draw(2.1),before);
  assert.deepEqual(captionLayout(cue,measure,{time:.6}).lines.join(" "),cue.text);
});
test("CTF long school caption: fit the word, balance two lines and leave room for the app buttons",()=>{
  for(const text of ["BEFORE MULTIPLICATION.","IT RAINS EVERY TIME","WAS IN A COMMENT.","THE PAGE SOURCE."]){
    const {lines,size,boxes}=captionLayout({text},measure,{top:.74});
    assert.equal(lines.join(" "),text);
    assert.equal(lines.length,2);
    assert.equal(boxes.length,lines.length);
    for(const [i,b] of boxes.entries()){
      assert.ok(b.left>=0 && b.right<ZONES.buttons.x[0]);
      assert.ok(b.top>=ZONES.top && b.bottom<=ZONES.bottom);
      assert.ok((b.right-b.left)*1080>=measure(lines[i])*size/100);
    }
  }
  assert.deepEqual(captionLayout({text:"IT RAINS EVERY TIME"},measure).lines,["IT RAINS","EVERY TIME"]);
});
test("TextBounds: a speaker tag and both rows stay above the bottom overlay on a smaller render",()=>{
  const plan=captionLayout({text:"THE STORY ENDS HERE"},measure,{width:540,height:960,top:.8,speaker:"ANNOUNCER"});
  assert.equal(plan.boxes.length,3);
  assert.ok(plan.size<=52 && plan.boxes.at(-1).bottom<=ZONES.bottom);
  assert.throws(()=>captionLayout({text:"ONE"},()=>NaN));
  assert.throws(()=>captionLayout({text:"ONE"},measure,{width:0}));
});
