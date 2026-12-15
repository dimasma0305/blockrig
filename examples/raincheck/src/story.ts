import {getInputProps} from "remotion";
import {createTimeline, type StoryFile, type Timings} from "blockrig/video";
import story from "./generated/story.json";
import timings from "../assets/audio/timings.json";

type VoiceData = Timings & {clips:Record<string,{mouth?:number[]}>};
const live = (getInputProps() as {storyData?:{story:StoryFile;timings:VoiceData}}).storyData;
export const voiceData = live?.timings ?? timings as unknown as VoiceData;
export const T = createTimeline(live?.story ?? story as unknown as StoryFile,
  voiceData, {captionWords:true});
