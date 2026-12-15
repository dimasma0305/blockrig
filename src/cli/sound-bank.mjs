// BlockRig extra. Only metadata ships with the CLI. Source recordings live in
// the user's shared cache and edited stereo WAVs in the video's ignored audio folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {SR,writeWav} from "./music.mjs";

const json = file=>JSON.parse(fs.readFileSync(file,"utf8"));
const hash = b=>createHash("sha256").update(b).digest("hex");
const editVersion = hash(fs.readFileSync(new URL(import.meta.url)));
const bank = json(new URL("sound-bank.json",import.meta.url));
const shared = path.join(os.homedir(),".cache/blockrig/sfx");
const folder = "assets/audio/sfx";
const formats = {mp3:"mp3",wav:"wav",flac:"flac",ogg:"ogg"};

export function catalog(overrides={}) {
  const result = Object.create(null);
  for (const [name,s] of Object.entries({...bank,...overrides})) {
    if (name.startsWith("$")) continue;
    const ext = path.extname(s?.file ?? s?.url ?? "").slice(1).toLowerCase();
    if (!/^[a-z][a-z0-9_-]*$/i.test(name) || !s?.licence || !s.author || !Object.hasOwn(formats,ext) ||
        !Number.isFinite(s.start??0) || (s.start??0)<0 || !(s.duration>0 && s.duration<=120) ||
        !Number.isFinite(s.duration) || !Number.isFinite(s.volume??.35) || (s.volume??.35)<0 ||
        (s.loop!==undefined && typeof s.loop!=="boolean") ||
        (s.file ? !/^[\w-][\w .-]*$/.test(s.file) || s.url :
        !/^https:\/\/[^?#]+$/.test(s.url) || !/^[a-f0-9]{64}$/.test(s.sha256) || !s.page))
      throw Error("Invalid sfx/"+name+". Supply author, licence, duration and a local filename or public HTTPS URL, page and SHA-256.");
    result[name]={volume:.35,start:0,...s,ext};
  }
  return result;
}
export const SFX=catalog(fs.existsSync("assets/manifest.json")?json("assets/manifest.json").sfx:{});

function atomic(file,write) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+"."+randomUUID()+".part";
  try { write(tmp); fs.renameSync(tmp,file); }
  finally { fs.rmSync(tmp,{force:true}); }
}
function valid(file,digest) {
  return fs.existsSync(file) && hash(fs.readFileSync(file))===digest;
}
async function download(name,s) {
  let data;
  for(let attempt=0;attempt<3;attempt++){
    try {
      const response=await fetch(s.url,{signal:AbortSignal.timeout(90000)});
      if(!response.ok) throw Error("HTTP "+response.status);
      const chunks=[];
      let size=0;
      for await(const chunk of response.body) {
        size+=chunk.byteLength;
        if(size>32*1024*1024) throw Error("file larger than 32 MiB");
        chunks.push(chunk);
      }
      data=Buffer.concat(chunks);
      break;
    } catch(e) {
      if(attempt===2) throw Error("Cannot restore sfx/"+name+" from "+s.page+" ("+e.message+"). Check the connection or provide a local recording.");
      await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
    }
  }
  if(hash(data)!==s.sha256) throw Error("SHA-256 mismatch for sfx/"+name+". Verify the recording at "+s.page+" before updating the manifest.");
  return data;
}

// Canonical PCM written by writeWav. This also permits lossless local recordings
// in the mix format on machines without the optional input codecs.
export function readStereo(data) {
  if(data.length<48 || data.toString("ascii",0,4)!=="RIFF" || data.toString("ascii",8,16)!=="WAVEfmt " ||
    data.readUInt32LE(16)!==16 || data.readUInt16LE(20)!==1 || data.readUInt16LE(22)!==2 ||
    data.readUInt32LE(24)!==SR || data.readUInt16LE(34)!==16 || data.toString("ascii",36,40)!=="data" ||
    data.readUInt32LE(40)!==data.length-44 || data.length%4) throw Error("Invalid stereo PCM file");
  return [0,1].map(c=>Float32Array.from({length:(data.length-44)/4},(_,i)=>data.readInt16LE(44+i*4+c*2)/32768));
}

function decode(file,s) {
  const start=Math.round(s.start*SR), count=Math.round(s.duration*SR);
  if(s.ext==="wav"){
    try{return readStereo(fs.readFileSync(file)).map(x=>x.slice(start,start+count))}catch{ /* other WAV formats use FFmpeg */ }
  }
  const raw=execFileSync("ffmpeg",["-nostdin","-v","error","-xerror","-protocol_whitelist","file",
    "-f",formats[s.ext],"-i",file,"-ss",String(s.start),"-t",String(s.duration),"-ar",String(SR),
    "-ac","2","-f","f32le","pipe:1"],{maxBuffer:48*1024*1024,timeout:60000});
  const floats=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  return [0,1].map(c=>Float32Array.from({length:floats.length/2},(_,i)=>floats[i*2+c]));
}

function edit(file,s) {
  const pair=decode(file,s), length=pair[0].length;
  let peak=0;
  for(const side of pair) for(const v of side) peak=Math.max(peak,Math.abs(v));
  if(!Number.isFinite(peak)||peak<.00001||length<SR*.01) throw Error("silent, empty or invalid recording");
  // Crossfade the last part of a bed into its beginning. Keep transients
  // aligned with the cue and soften the end of every cropped one-shot.
  const overlap=s.loop?Math.min(Math.floor(length/4),Math.round(SR*.15)):0;
  const n=length-overlap, release=Math.min(n/4,SR*.065);
  return pair.map(x=>{
    const y=x.slice(overlap);
    for(let i=0;i<n;i++){
      if(overlap && i>=n-overlap){
        const j=i-n+overlap, u=j/overlap;
        y[i]=y[i]*(1-u)+x[j]*u;
      }
      const edge=overlap?1:Math.min(1,(i+1)/24,(n-i)/release);
      y[i]*=.88*edge/peak;
    }
    return y;
  });
}

/** Restore only requested cues. Content hashes invalidate both project edits and subsequent mixes. */
export async function ensureSfx(names,{library=SFX,dir=folder,cache=shared,creditsFile="assets/credits.json"}={}) {
  const files=Object.create(null), credits=fs.existsSync(creditsFile)?json(creditsFile):{};
  const digests=Object.create(null);
  let changed=false;
  for(const name of new Set(names)) {
    const s=library[name];
    if(!Object.hasOwn(library,name)) throw Error("Unknown sound effect: "+name);
    const source=s.file?path.join(dir,s.file):null;
    if(source && !fs.existsSync(source)) throw Error("Missing local recording "+source);
    const digest=source?hash(fs.readFileSync(source)):s.sha256;
    const key=hash(JSON.stringify([editVersion,digest,s.start,s.duration,s.loop]));
    const dest=path.join(dir,"prepared",name+".wav");
    const previous=credits["sfx/"+name];
    let wav=previous?.wav;
    if(previous?.key!==key || !wav || !valid(dest,wav)) {
      const cached=path.join(cache,digest+"."+s.ext);
      const data=!source && !valid(cached,digest) ? await download(name,s) : null;
      let pair;
      try {
        if(data) atomic(cached,tmp=>{
          fs.writeFileSync(tmp,data);
          pair=edit(tmp,s);
        });
        else pair=edit(source??cached,s);
      }
      catch(e){ throw Error("Cannot decode sfx/"+name+". Check FFmpeg and the selected time range. "+e.message.slice(0,180)); }
      atomic(dest,tmp=>writeWav(tmp,pair));
      wav=hash(fs.readFileSync(dest));
    }
    const credit={author:s.author,licence:s.licence,source:s.page??"Local recording",title:s.title??name,
      start:s.start,duration:s.duration,sha256:digest,key,wav};
    if(JSON.stringify(previous)!==JSON.stringify(credit)) {
      credits["sfx/"+name]=credit;
      changed=true;
    }
    files[name]=dest;
    digests[name]=[wav,s.volume,s.loop];
  }
  if(changed) atomic(creditsFile,tmp=>fs.writeFileSync(tmp,JSON.stringify(credits,null,2)+"\n"));
  return {files,version:hash(JSON.stringify(digests))};
}
export function loadSounds(files) {
  return new Map(Object.entries(files).map(([name,file])=>[name,readStereo(fs.readFileSync(file))]));
}
