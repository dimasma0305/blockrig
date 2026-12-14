// Recreate the two synthetic speaker prompts used for the Santa auditions.
// Only the optional comparison engines need a separate copy on disk.
import fs from "node:fs";
import {KokoroTTS} from "kokoro-js";
const root="out/voice-audition/";
const story=JSON.parse(fs.readFileSync("src/generated/story.json","utf8"));
const cfg=story.voice.chatterbox;
const prompt=cfg.prompt??"In this world, everybody plays the game. Even the bakery hides a secret in its receipts. Kids learn it before they can read. And me? I'm ranked last. Tonight is the final.";
const model=await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX",{dtype:"fp32",device:"cpu"});
fs.mkdirSync(root,{recursive:true});
const voices=new Set(), lines=[];
for(const id of ["wtf","ara","alone"]){
  const s=story.shots.find(s=>s.id===id);
  const actor=cfg.voices[s.speaker], {voice,pitch}=actor??cfg;
  if(pitch!==1 || !["af_bella","am_adam"].includes(voice))throw Error("Check the Santa benchmark cast");
  if(!voices.has(voice)){
    const sample=await model.generate(prompt,{voice,speed:.95});
    fs.writeFileSync(root+voice+".wav",Buffer.from(sample.toWav()));
    voices.add(voice);
  }
  lines.push({id,text:s.say||s.narration,voice,shift:actor?null:cfg.shift});
}
fs.writeFileSync(root+"references.json",JSON.stringify({prompt,lines},null,2));
