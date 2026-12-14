import {DEFAULT_VOICE_ENGINE} from "blockrig/voice";

// All production commands honour the same per-run override. Fish always
// auditions a batch. Chatterbox JS keeps its opt-in review mode.
export function voiceSettings(voice, override=process.env.VOICE_ENGINE) {
  const engine = override || voice?.engine || DEFAULT_VOICE_ENGINE;
  const fish = engine === "fish-speech";
  const takes = voice?.chatterbox?.expressive;
  const expressive = fish ? (takes ?? 5) : engine === "chatterbox-js" && takes;
  return {engine, fish, expressive};
}
