import fs from "node:fs";
import {encodeWav,planVoiceTake} from "blockrig/voice";
import {loadChatterbox,SR} from "../../../src/cli/voice-js/chatterbox.mjs";
import {decode} from "../../../src/cli/voice-js/finish.mjs";

// Selected by listening to three readings of each line. One voice throughout.
const direction={
  boast:{seed:752,exaggeration:.82,maxTokens:93},
  shock:{seed:700,exaggeration:1,maxTokens:52},
  spare:{seed:1161,exaggeration:.74,maxTokens:106},
  palm:{take:1,seed:938,exaggeration:.9,maxTokens:86},
};

export async function record(dir,takes){
  let model;
  for(const line of takes){
    const {id}=line;
    const {script:text,options}=planVoiceTake(line,{engine:"chatterbox-js",cfg:.48,...direction[id]});
    const file=dir+"/"+id+".wav";
    const signature=JSON.stringify({text,options});
    if(fs.existsSync(file)&&fs.existsSync(file+".json")&&fs.readFileSync(file+".json","utf8")===signature)continue;
    if(!model){
      model=await loadChatterbox();
      await model.setVoice(decode(dir+"/ref.wav",SR));
    }
    const audio=await model.speak(text,options);
    fs.writeFileSync(file,Buffer.from(encodeWav(audio,SR)));
    fs.writeFileSync(file+".json",signature);
    console.log(id,text,audio.length/SR);
  }
}
