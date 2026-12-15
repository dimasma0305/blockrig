// Qwen3-TTS 12 Hz CustomVoice. Model dependencies stay out of the library.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {execFileSync,spawnSync} from "node:child_process";
import {planVoiceTake} from "blockrig/voice";
import {CLI_DIR} from "../project.mjs";

export const qwenVersion="0c0e3051f131929182e2c023b9537f8b1c68adfe";
const dir=path.resolve(process.env.BLOCKRIG_QWEN_DIR || path.join(os.homedir(),".venvs","blockrig-bench","qwen"));
const python=path.join(dir,".venv",process.platform==="win32"?"Scripts/python.exe":"bin/python");
const model=path.join(dir,"model");
const run=(cmd,args)=>execFileSync(cmd,args,{stdio:"inherit"});
function synth(input){
  if(!fs.existsSync(python)||!fs.existsSync(path.join(model,"speech_tokenizer","model.safetensors")))
    throw Error("Qwen3-TTS missing at "+dir+". Run blockrig setup-voice --qwen or set BLOCKRIG_QWEN_DIR.");
  execFileSync(python,["-u",path.join(CLI_DIR,"voice","qwen.py"),model,input],{stdio:"inherit",
    env:{...process.env,PYTHONUTF8:"1",PYTHONDONTWRITEBYTECODE:"1",HF_HUB_OFFLINE:"1",TRANSFORMERS_OFFLINE:"1"}});
}
export function setupQwen(){
  if(!fs.existsSync(python)){
    fs.mkdirSync(dir,{recursive:true});
    run("uv",["venv","--python","3.11",path.join(dir,".venv")]);
  }
  // Recover from an interrupted install even if the venv itself already exists.
  const missing=packages=>spawnSync(python,["-c","from importlib.util import find_spec; import sys; sys.exit(any(find_spec(s) is None for s in sys.argv[1:]))",...packages]).status!==0;
  if(missing(["torch","torchaudio"])){
    const cuda=spawnSync("nvidia-smi",["-L"],{stdio:"ignore"}).status===0;
    run("uv",["pip","install","--python",python,"torch==2.6.0","torchaudio==2.6.0","--torch-backend="+(cuda?"cu124":"cpu")]);
  }
  if(missing(["qwen_tts","transformers","accelerate","soundfile"]))
    run("uv",["pip","install","--python",python,"qwen-tts==0.1.1","transformers==4.57.3","accelerate==1.12.0"]);
  if(!["config.json","model.safetensors","speech_tokenizer/config.json","speech_tokenizer/model.safetensors"].every(f=>fs.existsSync(path.join(model,f))))
    run("hf",["download","Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice","--revision",qwenVersion,"--local-dir",model]);
  synth("--check");
}

export function qwenBatch(tmp,cfg,voiceOf,generate=synth,cache=path.resolve("out","qwen-cache")){
  const batches=new Map();
  const key=g=>g.map(l=>l.id).join("+");
  function prepare(groups){
    const pending=new Map();
    for(const group of groups){
      const name=key(group);
      if(batches.has(name))continue;
      const who=voiceOf(group[0]);
      const voice=who==="narrator"?cfg.voice:cfg.voices[who].voice;
      // Existing Kokoro speaker codes retain their gender when auditioning Qwen.
      const speaker=/^[a-z]f_/i.test(voice)?"Vivian":/^[a-z]m_/i.test(voice)?"Ryan":voice;
      batches.set(name,Array.from({length:cfg.expressive},(_,take)=>{
        const {script,options}=planVoiceTake(group,{engine:"qwen3-tts",take});
        const spec={speaker,text:script,...options};
        const hash=createHash("sha256").update(qwenVersion+JSON.stringify(spec)).digest("hex");
        const job={...spec,engine:"qwen3-tts",label:name+" "+(take+1),file:path.join(cache,hash+".wav")};
        if(!fs.existsSync(job.file)||process.env.VOICE_ONLY)pending.set(hash,job);
        return job;
      }));
    }
    if(pending.size){
      fs.mkdirSync(cache,{recursive:true});
      const file=path.resolve(tmp,"qwen.json");
      fs.writeFileSync(file,JSON.stringify([...pending.values()]));
      generate(file);
    }
  }
  return {prepare,take(group,i){prepare([group]);return batches.get(key(group))[i]}};
}
