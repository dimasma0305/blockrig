// Optional Python runtime for the default local voice. No model dependencies
// are imported by blockrig/voice. Never install anything during a render.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fishPrompt,maxTakeSeconds} from "blockrig/voice";
import {CLI_DIR} from "../project.mjs";

const revision="0f8a12e8a651062fdee9c33a894bdccd3a8513f1";
const weights="1de9996b6be38b745688de084d87a5633f714e4e";
export const fishVersion=revision+":"+weights;
const runner=path.join(CLI_DIR,"voice","fish.py");

export function fishRuntime(){
  const base=path.join(os.homedir(),".venvs");
  const benchmark=path.join(base,"blockrig-bench","fish");
  const normal=path.join(base,"blockrig-fish");
  const dir=path.resolve(process.env.BLOCKRIG_FISH_DIR ||
    (!fs.existsSync(normal) && fs.existsSync(path.join(benchmark,".venv")) ? benchmark : normal));
  const python=path.join(dir,".venv",process.platform==="win32"?"Scripts/python.exe":"bin/python");
  const folder=path.join(dir,"checkpoints","s2-pro");
  const files=["codec.pth","config.json","tokenizer.json","model.safetensors.index.json",
    "model-00001-of-00002.safetensors","model-00002-of-00002.safetensors"];
  const ready=fs.existsSync(python) && fs.existsSync(path.join(dir,"fish_speech")) &&
    files.every(name=>fs.existsSync(path.join(folder,name)));
  return {dir,python,folder,ready};
}

function runPython(rt,input){
  execFileSync(rt.python,["-u",runner,input],{cwd:rt.dir,stdio:"inherit",
    env:{...process.env,PYTHONUTF8:"1",PYTHONDONTWRITEBYTECODE:"1",HF_HUB_OFFLINE:"1"}});
}

export function setupFish(){
  const rt=fishRuntime();
  console.log("Fish Speech S2 Pro (CPU) · "+rt.dir);
  console.log("Commercial use requires a separate license. https://huggingface.co/fishaudio/s2-pro/blob/main/LICENSE.md");
  if(!rt.ready){
    const run=(cmd,args,cwd)=>execFileSync(cmd,args,{cwd,stdio:"inherit"});
    for(const tool of ["git","uv","hf"])run(tool,["--version"]);
    if(!fs.existsSync(path.join(rt.dir,"fish_speech"))){
      fs.mkdirSync(path.dirname(rt.dir),{recursive:true});
      run("git",["clone","--no-checkout","https://github.com/fishaudio/fish-speech.git",rt.dir]);
      run("git",["checkout","--detach",revision],rt.dir);
    }
    run("uv",["sync","--frozen","--python","3.12","--extra","cpu"],rt.dir);
    run("hf",["download","fishaudio/s2-pro","--revision",weights,"--local-dir",rt.folder],rt.dir);
  }
  if(!fishRuntime().ready)throw Error("Fish Speech setup incomplete at "+rt.dir);
  runPython(rt,"--check");
}

export function requireFish(){
  const rt=fishRuntime();
  if(!rt.ready)throw Error("Fish Speech S2 Pro missing at "+rt.dir+
    ". Run npm run setup-voice or set BLOCKRIG_FISH_DIR to an installed checkout.");
  return rt;
}

// Generate a full batch before loading Whisper. Keep the two large models
// apart on 32 GB machines. Reuse the raw takes when rejudging pitch.
export function fishBatch(tmp,cfg,refs,voiceOf,run){
  const batches=new Map();
  function prepare(groups){
    const pending=[];
    for(const group of groups){
      const name=group.map(l=>l.id).join("+");
      if(batches.has(name))continue;
      const text=group.map(l=>l.text).join(" ");
      const candidates=Array.from({length:cfg.expressive},(_,i)=>({
        text:group.map(l=>fishPrompt(l,i)).join(" "),
        ref:refs.get(voiceOf(group[0])), seed:42+i*7919,
        tokens:Math.max(160,Math.ceil(maxTakeSeconds(text)*25)),
        label:name+" "+(i+1)+"/"+cfg.expressive,
        file:path.resolve(tmp,"fish-"+batches.size+"-"+i+".wav"),
      }));
      pending.push(...candidates);
      batches.set(name,candidates);
    }
    if(pending.length)run({prompt:cfg.prompt,jobs:pending});
  }
  return {prepare,take(group,i){
    prepare([group]); // A joined reading without a safe split needs new takes.
    return batches.get(group.map(l=>l.id).join("+"))[i];
  }};
}

export function renderFish(rt,tmp,batch){
  const file=path.resolve(tmp,"fish.json");
  fs.writeFileSync(file,JSON.stringify(batch));
  runPython(rt,file);
}
