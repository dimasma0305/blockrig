// Compare real offline commands in new processes. Keep outputs out of the videos.
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const fromRoot=file=>path.resolve(root,file);
const santa="examples/santa-ctf/",template="examples/template/";
const capture="out/physics-capture/poses.json";
const verify=process.argv.includes("--verify");
const trials=verify?0:6;
const candidates=process.argv.slice(2).filter(s=>s!=="--verify");
// Windows spawnSync does not follow npm's .cmd shim. Use the pinned local
// executable for both platforms, even when a different Bun is on PATH.
const bun=fromRoot(process.platform==="win32"?"node_modules/bun/bin/bun.exe":"node_modules/.bin/bun");
const engines=[process.execPath,...(candidates.length?candidates:[bun])].map(exe=>{
  const command=exe.includes("/")||exe.includes("\\")?path.resolve(exe):exe;
  const r=spawnSync(command,["--version"],{encoding:"utf8"});
  if(r.error||r.status!==0)throw r.error??Error(r.stderr);
  return {command,name:path.basename(command)+" "+r.stdout.trim()};
});

function measure(cwd,engine,task){
  const output=task.output&&path.join(cwd,task.output);
  if(output&&fs.existsSync(output))fs.unlinkSync(output);
  const start=performance.now();
  const r=spawnSync(engine.command,[fromRoot(task.script),...task.args??[]],{cwd,timeout:120000});
  const ms=performance.now()-start;
  if(r.error||r.status!==0)throw r.error??Error(engine.name+" "+task.name+" "+r.stderr.toString().slice(0,1200));
  const hash=createHash("sha256").update(output?fs.readFileSync(output):r.stdout).digest("hex");
  return {ms,hash};
}

// Run the real bake scripts inside the root package scope. Each example
// has its own package.json, but a clean root install has no example dependencies.
const dir=fs.mkdtempSync(fromRoot(".blockrig-bench-"));
try{
  function copy(file,source=template){
    const dest=path.join(dir,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(fromRoot(source+file),dest);
  }
  for(const file of ["docs/story.md","docs/audio.md","docs/visuals.md","assets/manifest.json","assets/reactions.json"]){
    if(fs.existsSync(fromRoot(template+file)))copy(file);
  }
  fs.mkdirSync(path.join(dir,"src/direction"),{recursive:true});
  function bakeScript(source,name){
    const dest=path.join(dir,name+".mjs");
    fs.copyFileSync(fromRoot(source+"scripts/physics.mjs"),dest);
    return dest;
  }
  const tasks=[
    {name:"Guide",script:"src/cli/index.js",args:["guide","physics","--json"]},
    {name:"Story",script:"src/cli/index.js",args:["docs"],output:"src/generated/story.json"},
    {name:"PhysicsLab",script:bakeScript(template,"physics-lab"),output:"assets/physics-lab.json"}
  ];
  if(!verify&&fs.existsSync(fromRoot(santa+capture))){
    copy(capture,santa);
    tasks.push({name:"Santa",script:bakeScript(santa,"santa"),output:"src/direction/physics-bake.json"});
  }else if(!verify)console.log("Skipping Santa, no local pose capture.");
  for(const task of tasks){
    const reference=measure(dir,engines[0],task).hash;
    const samples=engines.map(()=>[]);
    console.log(task.name,reference);
    for(const engine of engines.slice(1)){
      if(measure(dir,engine,task).hash!==reference)throw Error(task.name+" output mismatch with "+engine.name);
    }
    if(verify)continue;
    for(let round=0;round<trials;round++){
      for(let j=0;j<engines.length;j++){
        const i=(j+round)%engines.length;
        const {hash,ms}=measure(dir,engines[i],task);
        if(hash!==reference)throw Error(task.name+" output mismatch with "+engines[i].name);
        samples[i].push(ms);
      }
    }
    for(const [i,values] of samples.entries()){
      const times=[...values].sort((a,b)=>a-b);
      const median=(times[trials/2-1]+times[trials/2])/2;
      console.log(" ",engines[i].name,median.toFixed(1)+" ms median",values.map(Math.round));
    }
  }
}finally{
  fs.rmSync(dir,{recursive:true,force:true});
}
