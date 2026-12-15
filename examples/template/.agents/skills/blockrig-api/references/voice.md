# Speech, music and Foley

Choose recordings with `npx blockrig sfx`. See the [assets skill](../../assets/SKILL.md) for project overrides. Foley and render restore missing recordings and mix story cues, ambience and directed events once. Check the cue list in `out/foley.json` and provenance in `assets/credits.json`.

Edit `docs/audio.md` for engines, speakers and tracks, `docs/story.md` for shot cues and `docs/delivery.json` for existing takes. Keep voice models in the production pipeline. The functions below work with script data, measured words and audio samples.

```js
import { fishPrompt, planPerformance, speechGain } from "blockrig/voice";

const line = { id: "arrival", narration: "We made it!", emotion: "excited" };
const take = planPerformance(line, 0);
const gain = speechGain([{ start: 1, audioDuration: 2, duckOffset: take.duck }], 8);
if (gain(2) >= gain(0)) throw Error("Check dialogue ducking");
console.log(fishPrompt(line, 0), gain(2));
```

## Direct one line

```js
import {planVoiceTake} from "blockrig/voice";
const line = {text:"It's fine! I brought a spare!", tones:"nervous | confident"};
const qwen = planVoiceTake(line);
const alternate = planVoiceTake(line, {engine:"chatterbox-js", take:1, seed:752});
console.log(qwen.script, qwen.options.instruct, alternate.script, alternate.options);
```

Use `tones` with one short direction per sentence separated by a vertical bar. Put whitespace after sentence punctuation. Fish omits tags at zero intensity and every fifth take for comparison. `take` counts from zero. Qwen, Fish and Chatterbox JS plan seeds and token limits. Override `seed` and `maxTokens` to repeat reviewed settings. Chatterbox JS accepts `temperature`, `cfg` and `exaggeration` and uses the planned capitalization. `base` and `highTakes` have the same meaning as in `planPerformance`. Kokoro uses the clean text and an empty options object. The project supplies speaker references, devices and model versions.

## `blockrig/voice`

| Names | How to use them |
|---|---|
| `DEFAULT_VOICE_ENGINE`, `fishPrompt` | Use `qwen3-tts` by default and honor explicit engine choices. Use `fishPrompt` only for an explicit Fish reading. |
| `planVoiceTake` | Qwen returns clean speech and `options.instruct` with sentence tones, emphasis and inflection. An optional shot `instruct` replaces the base mood direction. Default temperature is 0.85, first seed 42. Build one repeatable audition for a line or connected group. Import from `blockrig/voice`. Use `text` for recognition and `script` for synthesis. Save `options` alongside a chosen take and keep the same speaker reference. |
| `STANDARD_VOICES`, `parseVoice`, `voiceOf` | Parse each speaker’s voice, pitch and tempo. Reuse the selected voice across moods. Qwen maps older female and male Kokoro codes to Vivian and Ryan. When overriding a Qwen project with Fish or Chatterbox JS the CLI translates CustomVoice presets to Kokoro reference codes and promotes shorter batches to five takes. |
| `EMOTIONS`, `EMOTION_NAMES`, `LOUD_EMOTIONS`, `moodOf`, `emotionSettings` | Resolve mood and delivery parameters from a line before generating takes. |
| `planPerformance`, `scorePerformance` | Plan emphasis, breath, ducking and intensity by take. Compare the recording, sample rate, transcript and word timing against the line. For `inflection` use `rise`, `fall` or `level`. The optional preference ranks otherwise intelligible, in-range takes. `terminal` measures the last voiced pitch change in semitones and is null with too little voicing. `ending` compares the whole reading. |
| `planVoiceShift`, `reviewVoiceShift` | Pass the dry median in Hz and `{targetHz:180,maxPitch:1.22}` to plan a bounded playback rate. Compare dry and finished mono samples at the same rate with `reviewVoiceShift(dry, finished, sr, plan)`. Check errors and audition warnings. |
| `dialogueGroups`, `splitDialogue`, `cueBreath` | Group connected readings, split at measured word boundaries and insert the requested breath. Recheck word positions after editing. |
| `numberWords`, `spellNumbers`, `normalizeWords`, `matchScore` | Expand numbers and compare a normalized transcript to the spoken script, including pronunciation overrides. For a scripted “ara ara”, `matchScore` also recognizes the paired Whisper spelling “ah-rah, ah-rah”. |
| `wordCount`, `syllables`, `pace` | Estimate density, then check words per minute against the measured duration and silent holds. |
| `pitchLimit`, `maxTakeSeconds`, `judgeTake`, `medianPitch`, `pitchReport` | Measure pitch from PCM, reject unclear or overlong takes and compare drift within each speaker’s recordings. |
| `speechBounds`, `trimToSpeech` | Locate audible material, trim padded edges and retain the adjusted word times. |
| `whisperWords`, `alignWords`, `estimateWords`, `wordTimeProblems` | Use measured Whisper timestamps when available. Fall back to estimated words when needed. Check ordering and bounds against the final clip. |
| `pauseAfter`, `addPauses`, `directSpeech` | Insert punctuation pauses before timing is locked. For an existing cut, adjust emphasis and move pauses within the same total duration. |
| `encodeWav` | Write edited PCM to WAV bytes at the actual sample rate. |
| `DEFAULT_MUSIC`, `musicSections` | Resolve score changes by shot and keep intentional silent sections. |
| `detectBeats`, `musicStructure` | Analyze mono samples at their sample rate, then pass the beat grid to the structure analysis. Use drop or break times to cue edits. |
| `speechGain`, `backgroundGain`, `spatialGain` | Pass a positive ducking depth in dB and sample the gain function at video seconds. Include quiet windows for background layers and pan and distance for stereo Foley. |

Qwen defaults to Vivian, natural pitch, and 3 takes (1–10). Cast named presets in `docs/audio.md` and run `npm run setup-voice`. Inspect `assets/audio/auditions/qwen3-tts` for selected WAVs, settings and rejections. Run `npm run audition -- --shots s01,s03 --takes 3` on narrated shots before selecting takes. Run `npm run voice` to produce timing, `npm run direct` for delivery changes and `npm run beats` for cue analysis. Feed final word times into [direction](direction.md) and rebuild `scripts/foley.mjs` output with `npm run foley` after timing changes. Validate with `npm run check`.
