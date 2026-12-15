import { test } from "node:test";
import assert from "node:assert/strict";
import { SFX, parseSfx, sfxCues, ambienceSections } from "../src/cli/sfx.mjs";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {catalog,ensureSfx,loadSounds} from "../src/cli/sound-bank.mjs";
import {writeWav} from "../src/cli/music.mjs";

test("story cues and performed gestures have pinned recording sources",()=>{
  for(const name of "whoosh swish impact land boom riser zip hook keys click blip error ding pop card glass wind city key shield chime cloth ruffle paper shutter whoop thunder rain room motor alarm vibrate magic skate step asphalt grass wood wood2 metal wet snow".split(" ")){
    const s=SFX[name];
    assert.equal(s.licence,"CC0-1.0",name);
    assert.match(s.url,/^https:\/\//);
    assert.ok(s.author && s.title && s.page && s.sha256.length===64);
    assert.ok(s.duration>0 && s.volume>0);
  }
});

test("missing recordings restore from the network once, repair offline and reject changed bytes",async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-sfx-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const x=Float32Array.from({length:9600},(_,i)=>Math.sin(.04*i));
  const wav=path.join(dir,"test.wav");
  writeWav(wav,[x,x]);
  const bytes=fs.readFileSync(wav);
  const sha256=createHash("sha256").update(bytes).digest("hex");
  const clip={url:"https://example.test/clip.wav",page:"https://example.test/",sha256,author:"fixture",licence:"test",duration:.1};
  const options={library:catalog({clip}),dir,cache:path.join(dir,"cache"),creditsFile:path.join(dir,"credits.json")};
  let requests=0;
  t.mock.method(globalThis,"fetch",async url=>{
    requests++;
    assert.equal(url,clip.url);
    return new Response(bytes);
  });
  const {files,version}=await ensureSfx(["clip","clip"],options);
  const [l,r]=loadSounds(files).get("clip");
  assert.equal(l.length,4800);
  assert.ok(l.every(Number.isFinite) && Math.max(...r)>.8 && Math.max(...r)<1);
  assert.equal(JSON.parse(fs.readFileSync(options.creditsFile))["sfx/clip"].source,clip.page);
  fs.writeFileSync(files.clip,"truncated");
  assert.equal((await ensureSfx(["clip"],options)).version,version);
  assert.deepEqual(loadSounds(files).get("clip"),[l,r]);
  options.library=catalog({clip:{...clip,start:.04}});
  assert.notEqual((await ensureSfx(["clip"],options)).version,version);
  assert.equal(requests,1);
  options.library=catalog({clip:{...clip,sha256:"0".repeat(64)}});
  await assert.rejects(ensureSfx(["clip"],options),/SHA-256 mismatch/);
  assert.equal(requests,2);
  assert.throws(()=>catalog({bad:{...clip,url:undefined,file:"../test.wav"}}),/Invalid sfx/);
  await assert.rejects(ensureSfx(["typo"],options),/Unknown sound/);
});

test("parseSfx: name, when (a fraction or seconds), volume", () => {
  assert.deepEqual(parseSfx("whoosh@0.2, impact@0.55 x0.8, keys@1.2s, pop"), [
    { name: "whoosh", at: 0.2, seconds: false, gain: 1 }, { name: "impact", at: 0.55, seconds: false, gain: 0.8 },
    { name: "keys", at: 1.2, seconds: true, gain: 1 }, { name: "pop", at: 0, seconds: false, gain: 1 }]);
});

test("sfxCues and ambienceSections: placed on the shots' own times", () => {
  const story = { shots: [{ id: "a", sfx: "whoosh@0.5" }, { id: "b", sfx: "pop@0.25s" }], ambience: [{ fromShot: "a", name: "city" }, { fromShot: "b", name: "none" }] };
  const shots = [{ id: "a", start: 0, end: 60 }, { id: "b", start: 60, end: 90 }];
  assert.deepEqual(sfxCues(story, shots, 30).map((c) => [c.name, c.at]), [["whoosh", 1], ["pop", 2.25]]);
  assert.deepEqual(ambienceSections(story, shots, 30, 3).map((a) => [a.name, a.from, a.to]), [["city", 0, 2]]);
});
