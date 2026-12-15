// The blockrig command (src/cli): the video pipeline, one copy for every video. These check the dispatcher and the
// project loader without rendering (rendering needs a video project with Remotion installed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {writeWav} from "../src/cli/music.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src/cli/index.js");
const run = (args, cwd = root) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });

test("Santa remix keeps story effects in an uncompressed stereo mix and clears removed cues",{
  skip:spawnSync("ffmpeg",["-version"]).status!==0
},t=>{
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-mix-"));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const save=(file,value)=>fs.writeFileSync(path.join(cwd,file),JSON.stringify(value));
  for(const sub of ["src/generated","assets/audio/sfx"]) fs.mkdirSync(path.join(cwd,sub),{recursive:true});
  const x=Float32Array.from({length:4800},(_,i)=>Math.sin(.1*i));
  writeWav(path.join(cwd,"assets/audio/sfx/a.wav"),[x,x]);
  save("assets/manifest.json",{sfx:{key:{file:"a.wav",duration:.1,author:"fixture",licence:"test"}}});
  save("assets/audio/timings.json",{clips:{}});
  function render(sfx){
    save("src/generated/story.json",{slug:"test",fps:60,shots:[{id:"intro",minSeconds:1,sfx}]});
    const result=run(["render","--audio-only","--wav","--no-roblox"],cwd);
    assert.equal(result.status,0,result.stderr);
    const wav=fs.readFileSync(path.join(cwd,"out/test-cc0-mix.wav"));
    assert.equal(wav.toString("ascii",0,4),"RIFF");
    const start=wav.indexOf("data")+8;
    assert.equal(wav.length-start,48000*8);
    return wav.subarray(start);
  }
  const audio=render("key@0.25s");
  assert.ok(audio.subarray(0,12000*8).every(x=>!x));
  assert.ok(audio.subarray(12000*8).some(Boolean));
  assert.ok(render("").every(x=>!x));
});

test("blockrig: help lists every pipeline command; an unknown command fails", async () => {
  const help = run(["help"]); assert.equal(help.status, 0);
  for (const c of ["docs", "voice", "audition", "direct", "foley", "beats", "cinematic", "check", "stills", "collide", "render", "make", "preview", "assets", "roblox", "pack", "new"]) assert.ok(help.stdout.includes("  " + c + " "), c);
  const bad = run(["nope"]); assert.equal(bad.status, 1); assert.match(bad.stderr, /unknown command "nope"/);
  assert.ok(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).bin.blockrig === "src/cli/index.js", "package.json bin");
});

test("blockrig: every command file exists; the video's packages load from the project, with a clear error when missing", async () => {
  const src = fs.readFileSync(cli, "utf8");
  for (const [, file] of src.matchAll(/:\s*\["([\w-]+\.mjs)"/g)) assert.ok(fs.existsSync(path.join(root, "src/cli", file)), file);
  const { fromProject } = await import("../src/cli/project.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-cli-")), was = process.cwd();
  try {
    fs.mkdirSync(path.join(tmp, "node_modules/fake-pkg"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "node_modules/fake-pkg/package.json"), JSON.stringify({ name: "fake-pkg", type: "module", exports: { ".": { import: "./main.js" } } }));
    fs.writeFileSync(path.join(tmp, "node_modules/fake-pkg/main.js"), "export const hello = 'from the project';");
    process.chdir(tmp);
    assert.equal((await fromProject("fake-pkg")).hello, "from the project");
    await assert.rejects(() => fromProject("not-installed-anywhere-xyz"), /not installed in this video project/);
  } finally { process.chdir(was); fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("blockrig direct: replay from dry audio, skip stale markers and restore the source", async t=>{
  if(spawnSync("ffmpeg",["-version"]).status!==0) return t.skip("ffmpeg unavailable");
  const {encodeWav}=await import("blockrig/voice");
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-direction-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const file=f=>path.join(tmp,f), dry=file("assets/audio/s01.wav"), output=file("assets/audio/directed/s01.wav");
  fs.mkdirSync(file("assets/audio"),{recursive:true});
  fs.mkdirSync(file("docs"));
  const original=Buffer.from(encodeWav(new Float32Array(48000).fill(.25),48000));
  fs.writeFileSync(dry,original);
  const data={clips:{s01:{duration:1,words:[{word:"go",start:.1,end:.8}]}}};
  const timing=file("assets/audio/timings.json");
  fs.writeFileSync(timing,JSON.stringify(data));
  function apply(plan){
    fs.writeFileSync(file("docs/delivery.json"),JSON.stringify(plan));
    const result=run(["direct"],tmp);
    assert.equal(result.status,0,result.stderr);
    return JSON.parse(fs.readFileSync(timing));
  }
  const stale={s01:{sha256:"old",starts:[.2],emphasis:{go:2}}};
  assert.equal(apply(stale).clips.s01.words[0].start,.1);
  const report=JSON.parse(fs.readFileSync(file("out/delivery.json")));
  assert.equal(report.s01.matched,false);
  stale.s01.sha256=report.s01.sha256;
  const first=apply(stale), audio=fs.readFileSync(output);
  assert.equal(first.clips.s01.words[0].start,.2);
  assert.notDeepEqual(audio,original);
  assert.deepEqual(apply(stale),first);
  assert.deepEqual(fs.readFileSync(output),audio);
  assert.deepEqual(apply({}),data);
  assert.deepEqual(fs.readFileSync(dry),original);
});

test("blockrig new clears the previous film's delivery and Foley, and supports adding a cached stem",()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-story-"));
  const read=p=>JSON.parse(fs.readFileSync(path.join(dir,p),"utf8"));
  const write=(p,s)=>fs.writeFileSync(path.join(dir,p),s);
  try{
    const created=run(["new",dir,"Sound check"]);
    assert.equal(created.status,0,created.stderr);
    const guide = ".agents/skills/blockrig-api";
    assert.ok(fs.existsSync(path.join(dir, guide, "SKILL.md")));
    assert.deepEqual(fs.readdirSync(path.join(dir, guide, "references")).sort(),
      fs.readdirSync(path.join(root, "examples/template", guide, "references")).sort());
    assert.deepEqual(read("docs/delivery.json"),{});
    assert.match(fs.readFileSync(path.join(dir,"docs/audio.md"),"utf8"),/^- engine: qwen3-tts\s*$/m);
    assert.equal(read("package.json").scripts.cinematic,"blockrig cinematic --film");
    for(const sub of ["src/generated","assets/audio/sfx"]) fs.mkdirSync(path.join(dir,sub),{recursive:true});
    const record=freq=>{
      const x=Float32Array.from({length:4800},(_,i)=>Math.sin(i*freq));
      writeWav(path.join(dir,"assets/audio/sfx/test.wav"),[x,x]);
    };
    record(.1);
    write("assets/manifest.json",JSON.stringify({sfx:Object.fromEntries(["key","step","cloth"].map(n=>
      [n,{file:"test.wav",author:"fixture",licence:"test",duration:.1}]))}));
    write("src/generated/story.json",JSON.stringify({fps:60,shots:[{id:"intro",minSeconds:1}]}));
    const data="assets/audio/timings.json", script="scripts/foley.mjs";
    write(data,'{"clips":{}}');
    const prepare=()=>{
      const r=run(["foley"],dir);
      assert.equal(r.status,0,r.stderr);
      return r.stdout;
    };
    prepare();
    assert.equal(read(data).foley,undefined);
    write("src/generated/story.json",JSON.stringify({fps:60,shots:[{id:"intro",minSeconds:1,style:"cold-walk"}]}));
    prepare();
    assert.ok(read("out/foley.json").events.some(e=>e.sound==="step"));
    const cue=at=>write(script,'export default async () => ({events:[{shot:"intro",at:'+at+',sound:"key"}]});');
    cue(.1);
    prepare();
    const stem=read(data).foley;
    assert.ok(fs.statSync(path.join(dir,"assets",stem.file)).size>48_000);
    assert.equal(read("out/foley.json").events[0].sample,4800);
    assert.match(prepare(),/unchanged/);
    write("assets/"+stem.file,"truncated");
    assert.doesNotMatch(prepare(),/unchanged/);
    assert.ok(fs.statSync(path.join(dir,"assets",stem.file)).size>48_000);
    record(.23);
    prepare();
    assert.notEqual(read(data).foley.key,stem.key);
    const changed=read(data).foley.key;
    cue(.2);
    prepare();
    assert.notEqual(read(data).foley.key,changed);
    write(script,"export default () => null;");
    prepare();
    assert.deepEqual(read(data),{clips:{}});
  }finally{
    fs.rmSync(dir,{recursive:true,force:true});
  }
});

test("CTF performance: moving a shot changes the cache key for its breathing and accessories",async()=>{
  const {pictureKey,visualSource}=await import("../src/cli/visual-cache.mjs");
  const key=(start,quality="high")=>pictureKey(JSON.stringify,"code",{}, {id:"s01"},null,
    {start,end:start+12},"assets",{quality});
  assert.notEqual(key(3),key(4));
  assert.notEqual(key(3),key(3,"ultra"));
  assert.equal(key(3),key(3));
  for(const file of ["cli/voice/model.py","video/index.d.ts","cli/qa.mjs","cli/audio-qa.mjs"])
    assert.equal(visualSource(path.normalize(file)),false,file);
  for(const file of ["video/footsteps.js","cli/webpack.mjs","cli/render.mjs","remotion/index.js","cli/frame-format.mjs"])
    assert.equal(visualSource(path.normalize(file)),true,file);
});

test("Warm render: browser-free joins need matching metadata and normal cache policy",async()=>{
  const {warmSize}=await import("../src/cli/visual-cache.mjs");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-size-"));
  try{
    const file=path.join(dir,"composition.json");
    const get=(key,options={})=>warmSize(file,key,{fresh:false,only:[],...options});
    assert.equal(get("a"),undefined);
    for(const bad of ["{","{}",'{"signature":"a","width":0,"height":1920}']){
      fs.writeFileSync(file,bad);
      assert.equal(get("a"),undefined);
    }
    const size={width:1080,height:1920};
    fs.writeFileSync(file,JSON.stringify({...size,signature:"a"}));
    assert.deepEqual(get("a"),size);
    assert.equal(get("b"),undefined);
    assert.equal(get("a",{fresh:true}),undefined);
    assert.equal(get("a",{only:["s01"]}),undefined);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
