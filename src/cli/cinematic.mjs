// BlockRig extra. Run from a video made with examples/template.
// https://www.remotion.dev/docs/renderer/render-frames
import {voiceSettings} from "./voice-js/settings.mjs";
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {createTimeline,directStory} from "blockrig/video";
import {CLI_DIR,fromProject} from "./project.mjs";
import {picturePage} from "./picture-page.mjs";
import {benchmark,decode,profile} from "./picture-review.mjs";
import {reference,suggest,decide} from "./refinement.mjs";

const args=process.argv.slice(2), has=k=>args.includes(k), option=k=>has(k)?args[args.indexOf(k)+1]:undefined;
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const save=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+"\n");
const root="out/cinematic";
fs.mkdirSync(root,{recursive:true});
const run=(...a)=>execFileSync(process.execPath,[path.join(CLI_DIR,"index.js"),...a],{stdio:"inherit"});
const story=()=>read("src/generated/story.json"), timing=()=>read("assets/audio/timings.json");
const timeline=()=>createTimeline(story(),timing(),{captionWords:true});

if(has("--benchmark")){
  const result=benchmark(option("--benchmark"),timeline());
  save(root+"/benchmark.json",result);
  console.log("Read-only comparison, "+result.shots.length+" shots, "+result.measurements+" samples",result.levels);
}else await cinematic();

async function cinematic(){
  const previewOnly=has("--preview"), assetArgs=has("--no-roblox")?["--no-roblox"]:[];
  const roblox=!assetArgs.length && fs.existsSync("assets/roblox/cast.json");
  const dir=fs.mkdtempSync(root+"/run-"), planFile=dir+"/plan.json";
  let vram=0;
  try{
    const memory=execFileSync("nvidia-smi",["--query-gpu=memory.total","--format=csv,noheader,nounits"],
      {encoding:"utf8",timeout:4000,stdio:["ignore","pipe","ignore"]});
    vram=Math.max(...memory.trim().split(/\s+/).map(Number));
  }catch{ /* unknown device, conservative preset */ }
  let quality=option("--quality")??(vram>=6000?"cinematic":"high");
  if(!["draft","high","cinematic","ultra"].includes(quality)) throw new Error("Unknown quality "+quality);
  const explicitTabs=process.env.CONCURRENCY;
  let concurrency=Number(explicitTabs || (vram>=6000?4:2));
  if(!Number.isSafeInteger(concurrency)||concurrency<1) throw new Error("Expected a positive CONCURRENCY");
  process.env.CONCURRENCY=String(concurrency);
  console.log(dir,quality,concurrency+" tabs, "+(vram||"unknown")+" MiB detected");
  run("docs");
  if(!fs.existsSync("assets/credits.json")||has("--assets")) run("assets");
  else run("assets", "--auto");
  const lines=fs.existsSync("assets/audio/lines.json")?read("assets/audio/lines.json"):[];
  const old=timing();
  const stale=story().shots.some(s=>s.narration && (!old.clips[s.id] || !fs.existsSync("assets/audio/"+s.id+".wav") ||
    (lines.length && !lines.some(l=>l.id===s.id && l.text===(s.say||s.narration) && l.emotion===s.emotion && l.speaker===s.speaker))));
  // Expressive cache keys also cover linked runs, breath audio and level edits.
  if(has("--voice") || old.placeholder || stale || voiceSettings(story().voice).expressive) run("voice",...(story().shots.some(s=>s.narration)?[]:["--music-only"]));
  if(fs.existsSync("docs/delivery.json")) run("direct","--auto");
  run("beats");
  const {sections}=read("out/beats.json");
  const film=has("--film") && !has("--classic");
  const plan={sections,fixes:{},film};
  save(planFile,plan);
  process.env.BLOCKRIG_CINEMA_PLAN=path.resolve(planFile);
  run("foley");
  run("check");
  execFileSync(process.execPath,["node_modules/typescript/bin/tsc","--noEmit"],{stdio:"inherit"});
  const T=timeline(), direction=directStory(T,plan);
  const {renderFrames,selectComposition,ensureBrowser}=await fromProject("@remotion/renderer");
  const {getBundle,withStory}=await import("./bundle.mjs");
  const browserExecutable=fs.existsSync(".browser-path")?fs.readFileSync(".browser-path","utf8").trim():null;
  await ensureBrowser({browserExecutable});
  const {serveUrl}=await getBundle();
  const common={serveUrl,browserExecutable,chromiumOptions:{gl:"angle"}};
  const step=Math.max(1,Math.min(Math.floor(.4*T.FPS),...T.SHOTS.map(s=>s.endFrame-s.startFrame)));
  const count=Math.ceil(T.TOTAL_FRAMES/step);

  const devices=new Set();
  async function review(label,fixes){
    const inputProps=withStory({roblox,quality,cinematic:{sections,fixes,film,review:true}});
    const composition=await selectComposition({...common,id:"Story",inputProps});
    const outputDir=path.resolve(dir,label), meta=new Map();
    console.log(label+": "+count+" samples");
    fs.mkdirSync(outputDir);
    await renderFrames({...common,composition,inputProps,outputDir,everyNthFrame:step,imageFormat:"jpeg",jpegQuality:94,
      scale:.25,muted:true,concurrency,timeoutInMilliseconds:180000,onStart:()=>{},onFrameUpdate:()=>{},
      onBrowserLog:({text,type})=>{
        if(text.startsWith("GPU ") && !devices.has(text)){
          devices.add(text);
          console.log(text);
        }
        if(text.startsWith("CINE ")){
          const data=JSON.parse(text.slice(5));
          meta.set(data.frame,data);
        }else if(type==="error") console.warn(text.slice(0,200));
      }});
    const files=fs.readdirSync(outputDir).filter(f=>/\.jpe?g$/.test(f)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));
    if(files.length!==count||meta.size!==count||files.some((f,i)=>!meta.has(i*step)))
      throw new Error("Incomplete preview. Expected "+count+" images and measurements, got "+files.length+" and "+meta.size);
    const list=path.join(outputDir,"frames.txt");
    fs.writeFileSync(list,files.map(f=>"file '"+f+"'\n").join(""));
    const values=decode(["-f","concat","-safe","1","-i",list],count,files.map((_,i)=>meta.get(i*step)));
    return values.map((value,i)=>({...value,frame:i*step,file:label+"/"+files[i]}));
  }
  const forShot=(list,s)=>list.slice(Math.ceil(s.startFrame/step),Math.ceil(s.endFrame/step));
  let before=await review("before",{});
  if(![...devices].some(d=>/NVIDIA/i.test(d)) && vram>=6000){
    if(!explicitTabs){concurrency=2; process.env.CONCURRENCY="2";}
    if(!has("--quality")){
      quality="high";
      console.log("No NVIDIA WebGL context reported. Rechecking the preview at high quality.");
      before=await review("high",{});
    }
  }
  const candidates=Object.fromEntries(T.SHOTS.map(s=>[s.id,suggest(forShot(before,s),s,direction.shots[s.id])]));
  const after=await review("candidate",candidates);
  const choices=T.SHOTS.map(s=>({shot:s.id,samples:forShot(before,s).length,...decide(forShot(before,s),forShot(after,s),s,candidates[s.id])}));
  const report={quality,devices:[...devices],vram,concurrency,step,reference:reference.levels,direction,choices,before,after};
  function record(){
    const accepted=choices.filter(c=>c.accepted);
    plan.fixes=Object.fromEntries(accepted.map(c=>[c.shot,c.fix]));
    const selected=T.SHOTS.flatMap(s=>forShot(plan.fixes[s.id]?after:before,s));
    report.levels={before:profile(before),selected:profile(selected)};
    save(planFile,plan);
    save(dir+"/report.json",report);
    save(root+"/latest.json",{dir,planFile,accepted:accepted.map(c=>c.shot),levels:report.levels});
    console.log("Selected "+accepted.length+" of "+choices.length+" changes. "+dir+"/report.json");
    fs.writeFileSync(dir+"/index.html",picturePage(report));
  }
  record();
  if(previewOnly) return;
  const stage=()=>run("collide","--every","1",...assetArgs);
  try{ stage(); }catch(error){
    if(error.status!==1||!fs.existsSync("out/collide.json")) throw error;
    const {problems}=read("out/collide.json");
    const revert=choices.filter(c=>c.accepted && problems.some(p=>p.shot===c.shot));
    if(!revert.length) throw error;
    for(const choice of revert){choice.accepted=false;choice.rollback="staging";}
    record();
    stage();
  }
  run("render","--quality",quality,"--hq",...assetArgs);
  const movie="out/"+T.story.slug+(roblox?"":"-cc0")+"-"+quality+"-hq-"+(film?"film":"directed")+".mp4";
  report.export=benchmark(movie,T);
  for(const name of ["qa","motion","collide","delivery","foley"]){
    if(fs.existsSync("out/"+name+".json")) fs.copyFileSync("out/"+name+".json",dir+"/"+name+".json");
  }
  record();
  console.log(movie,report.export.levels);
}
