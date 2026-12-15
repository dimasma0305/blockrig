import {DEFAULT_VOICE_ENGINE,planVoiceShift} from "blockrig/voice";

// Qwen and Fish always audition a batch. Chatterbox JS keeps its opt-in review mode.
export function voiceSettings(voice, override=process.env.VOICE_ENGINE) {
  const engine = override || voice?.engine || DEFAULT_VOICE_ENGINE;
  const fish = engine === "fish-speech";
  const requested=voice?.chatterbox?.expressive;
  const takes=voice?.engine==="qwen3-tts" && engine!=="qwen3-tts" && requested<5 ? 5 : requested;
  const expressive = engine==="qwen3-tts" ? (takes??3) : fish ? (takes ?? 5) : engine === "chatterbox-js" && takes;
  const shift=voice?.chatterbox?.shift;
  if((fish || engine==="qwen3-tts" || engine==="chatterbox-js") && shift?.targetHz!=null){
    if(!expressive || shift.pitch!=null || shift.tempo!=null)
      throw Error("targetHz requires expressive Qwen, Fish Speech or Chatterbox JS and replaces fixed pitch and tempo");
    planVoiceShift(0,shift);
  }
  return {engine, fish, expressive};
}

// A one-run engine override must not pass a CustomVoice name to Kokoro.
export function voiceConfig(voice,engine){
  const cfg=voice?.chatterbox??{};
  if(engine==="qwen3-tts")return {voice:"Vivian",tempo:1,...cfg};
  const map=v=>{
    const name=v?.toLowerCase();
    if(["vivian","serena","sohee","ono_anna"].includes(name))return "af_bella";
    if(["ryan","aiden","dylan","eric","uncle_fu"].includes(name))return "am_adam";
    return v;
  };
  return {...cfg,voice:map(cfg.voice)??"am_adam",
    voices:Object.fromEntries(Object.entries(cfg.voices??{}).map(([id,v])=>[id,{...v,voice:map(v.voice)}]))};
}
