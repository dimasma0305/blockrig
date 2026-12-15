# Audio

Keep the same young narrator throughout. Let the joke at school land dryly, then slow down on the last-place confession. Build urgency as the pros try everything. Give the quiet solution space before the surprise, save the biggest lift for the victory and land the final line with a knowing smile.

## Voice

Qwen3-TTS CustomVoice runs locally. Use `npm run setup-voice` before the first voice run. Keep the existing mix for picture-only revisions. See [voice setup](../../template/docs/audio.md).

- engine: qwen3-tts
- voice: Ryan
- pitch: 1
- shift: none
- exaggeration: 0.6
- cfg: 0.5
- gap: 0.24
- duckDb: 4
- commaPause: 0.17
- stopPause: 0.34
- panic: exaggeration 1.12, cfg 0.38, gain 1.5

## Delivery

Keep the narrator's timbre. Let the voice fall away after “And me?” and hold the silence before “last”. Build through the three attacks. Give “actual” one uninterrupted breath. Put the hesitation after “viewed” so that “the page source” reads as one thought. Let “comment” and then “one” carry the payoff. Match the reaction cues to the spoken words.

Run `npm run direct` to apply `docs/delivery.json` to the local recordings. Starts and silence edits in seconds are specific to the measured takes. Recheck them on replacement audio. Emphasis is in dB. Keep the approved victory recording and the timing of all spoken shots.

## Music

Use `npm run beats -- s15` to separate the initial impact from the repeating bass pattern. See `out/beats.json` for the local grid in seconds. Add the section start for video time. A null attack marks a predicted beat without a nearby hit. Keep the track and check by ear when a section has no clear pulse.

- s01: quirky-arp
- s04: none
- s05: suspense
- s11: none
- s13: phonk-130
- s19: quirky-arp-dream

Drop the town music for the last-place confession. Let the storm carry the silent close-up and the surprised reveal. Use the [INSVNIA extended edit](https://www.youtube.com/watch?v=Y2_gApid9L4) of Mustafa Saboori's *Aura Farming*. Ease the buildup in under the closing line and align the bass drop at 17.30 seconds in the recording with the first stride. Fourteen beats at 110.5 BPM carry the walk. The first foot hits with the edit. Pick up the repeated bass at 0.665 s and 2.865 s into the take, with passing steps on the subdivisions between. Keep the sixth step on the extra return hit at 4.344 s. Let the next two clear bass notes guide the pullback. Plant the last step at 7.195 s. Continue the same recording through another fourteen beats, with a rising crowd, a breath before the leap, a low hit on the catch and a final lift. Leave a heartbeat of quiet before the drop. Thin out the track as the winner lowers his head and restore it with a low impact and a ringing overtone on beat eight. The source and mix stay out of git. The synthesized guide is a fallback when the source is missing.

## Export review

Run `npx blockrig qa out/ctf-cinematic-hq.mp4`. The optional `docs/mix-check.json` enables audio review. Use `{}` for levels or add `beats` keyed by shot with cue times in seconds from the cut. Check `audio` in `out/qa.json`. Positive offsets mean late music. Review weak matches by ear. Overrides with `--track` skip cue comparisons during rendering.

## Sound effects

Run `npm run render -- --audio-only` to hear the final mix in `out/ctf-mix.m4a`. The tag, beam launch, transition and glass cues in `story.md` share a stereo effects track with `scripts/foley.mjs`. See `out/foley.json` for timing.

Follow the pros and the approach across wet concrete, with a long tail in the plaza. Let each beam ring out from its point of arrival. Bring the rain closer and quieter at the keyboard. Use the two hands' press times for individual taps. Clear the background before "last", the vault chime and the first stride. Put the closing steps on dry asphalt under the existing victory recording.

## Ambience

- s01: city
- s05: wind
- s10: none
- s14: city
- s15: none

## Encore and wake-up call

Keep the same instrumental phrase through the street jump. Layer cheers and camera shutters around the flight. Continue the selected recording from 32.50 seconds at the arena cut, with the crowd singing back. Let the concert ring out into a quieter original music-box phrase, then interrupt it with the phone alarm. Use paired chirps with a vibration under them, a duvet swish as he sits up, a countdown tick and a muffled pillow landing. Preserve the spoken takes.

Let him sound proud about buying a home for his mother. Leave the alarm, countdown and fall back onto the pillow free of speech. Turn the surprised intake on “Wait” into resolve. Put a key tap under the real entry and bring back the opening musical idea for the final look. Leave a pause before “For now”.

## Cinematic pass

Compare a steadier delivery for the rapid list against the same narrator. Keep the original stride grid. Follow the near sleeve, camera shutters, audience calls and the bedroom alarm with stereo cues. Bring the quiet room back under the real entry.
