// The timeline of this video: docs/story.md compiled to src/generated/story.json (npm run docs), placed on the
// measured narration (assets/audio/timings.json, from npm run voice).
import story from "./generated/story.json";
import { getInputProps } from "remotion";
import timings from "../assets/audio/timings.json";
import { createTimeline, parseWeather, mixWeather, daylight, mixDaylight, type Shot, type StoryFile, type Timings } from "./kit";

// The render scripts pass the current story data as input props (blockrig/src/cli/bundle.mjs withStory), so a cached bundle
// built from older data renders the current story: a re-voice or a story edit needs no new bundle. Studio and the
// CLI use the files imported above.
const live = (getInputProps() as { storyData?: { story: unknown; timings: unknown } }).storyData;
export const T = createTimeline((live?.story ?? story) as unknown as StoryFile, (live?.timings ?? timings) as unknown as Timings);
export const { FPS, WIDTH, HEIGHT, SHOTS, TOTAL_FRAMES } = T;
/** Each voiced line's words (start / end in s into the shot): the speaker's lip-sync. */
export const WORDS: Record<string, { word: string; start: number; end: number }[]> = Object.fromEntries(
  Object.entries(((live?.timings ?? timings) as unknown as Timings).clips ?? {}).map(([id, c]) => [id, (c as any).words ?? []]));

const split = (v: string | undefined) => (v ?? "").split("->").map((x) => x.trim()).filter(Boolean);
/** The shot's weather at progress p ("rain -> clear" blends across the middle of the shot). */
export function weatherAt(shot: Shot, p: number) {
  const [a, b] = split(shot.weather);
  if (!b) return parseWeather(a);
  return mixWeather(parseWeather(a), parseWeather(b), Math.min(1, Math.max(0, (p - 0.25) / 0.5)));
}
/** The shot's time of day at progress p ("storm -> golden" blends the same way). */
export function daylightAt(shot: Shot, p: number) {
  const [a, b] = split((shot as any).time);
  if (!b) return daylight(a);
  return mixDaylight(daylight(a), daylight(b), Math.min(1, Math.max(0, (p - 0.25) / 0.5)));
}
