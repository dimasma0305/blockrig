# Audio

## Voice

The narrator of viral Roblox story shorts: a young, slightly high male voice. Measured on four viral shorts
(3-6M views; `blockrig/src/cli/voice/analyze_ref.py`, numbers in docs/references.md): 160-210 wpm overall; sentences spoken
fast (200-330 wpm) with a 0.35-0.65 s beat between them; matter-of-fact lines flat (2-3 semitones of pitch movement)
and very fast; hooks and reactions lively (5-15 st), excited lines jumping 30-50% higher. Here: one narrator on every
line (one voice sample), the hook `flat` (calm, normal speed), every word clear first.

- engine: chatterbox-js
- expressive: 5
- voice: am_adam
- duckDb: 4
- pitch: 1
- exaggeration: 0.6
- cfg: 0.5
- tempo: 1.12
- gap: 0.12
- commaPause: 0.14
- stopPause: 0.25
- panic: exaggeration 1.4, cfg 0.3, gain 2
- shift: pitch 1.344, tempo 1.232

With `expressive: 5`, Chatterbox JS auditions five performances for each line or connected passage. Choose 5–10. Remove the setting to stop at the first acceptable take. Expect longer uncached synthesis. When reactions run too high, later takes reduce exaggeration. If every reading fails, unshifted voice samples can try Kokoro directly as a final fallback. The report identifies the engine. Reuse approved takes by running `npm run direct` for word-level edits.

A spoken shot can set `intensity` (0–1), `delivery` (explosive, animated, teasing, tender, restrained or fading), `emphasis` (one word as spoken) and `breath` (gasp, sigh, hesitate or none). Without overrides, the mood and caption highlight guide the performance. Drop a short mono recording at `assets/audio/breaths/gasp.wav` or `sigh.wav` for a real breath. The fallback is a synthetic air sound. Hesitation adds silence. Keep breath files local.

Give adjacent fragments the same speaker, location and delivery. A trailing comma, ellipsis, semicolon, colon or em dash links them. Use `connect: true` to request a link or `connect: false` to break it. Silent reactions, locks, changed intentions and unsafe splits keep separate readings. A line's measured stressed word drives the gesture and camera. With positive `duckDb`, the bed dips farther for quiet delivery. The manual `docs/delivery.json` plan takes precedence over automatic emphasis.

Run `npm run audition -- --shots s03,s06` to listen before changing production audio. Inspect `out/voice-audition/report.json` for the words, pitch range and selected take. The reel plays each original and its alternate, followed by any comparison files in `out/voice-audition/fish-speech/<shot>.wav` and `out/voice-audition/indextts2/<shot>.wav`. Use `--compare-only` to compare existing readings. Missing files are marked null.

Engines (`npm run setup-voice` installs the offline ones):

| Engine | What | Needs |
|---|---|---|
| chatterbox | expressive, emotion control; voice copied from a Kokoro sample; very short lines fall back to Kokoro | NVIDIA GPU, `npm run setup-voice` (~3 GB) |
| kokoro | clean, flat intonation, fast | `npm run setup-voice` (~340 MB) |
| edge | Microsoft neural voices | `pip install edge-tts`; sends the text to Microsoft (ask the user first) |
| sapi | Windows' built-in voice | nothing; robotic placeholder |

Each shot's `emotion:` in story.md picks how the narrator says it (see the voice skill's table); a line ending in "!" without one is `panic`.

## Delivery

Keep the opening dry and matter-of-fact. Bring out “rains” in the setup, let “truth” trail off and stress “she” just before the punchline. `npm run direct` reads `docs/delivery.json` and processes the existing voice clips. Adjust each shot's `emphasis` by word in dB and listen in context. An empty object restores the original takes. Optional `starts` mark each word in seconds on a specific source take. Pair them with its `sha256` from the delivery report so new takes use their own timing.

## Music

Use `npm run beats` to measure the pulse of the music before timing accents. See `out/beats.json` for the local grid in seconds. Add the section start for video time. A null attack marks a predicted beat without a nearby hit. Keep the track and check by ear when a section has no clear pulse.

- s01: quirky-arp-dream

For a victory shot, start the `phonk` theme on that shot in this list. Add `- aura: 0.8` to the same shot in `docs/story.md` to bring in the hero's halo on the first bass hit. The beat lasts 0.4 seconds.

quirky-arp-dream (the default): a bouncy, awkward broken-chord loop at 94 bpm tuned to A = 451 Hz, over Db, Db6/Bbm, Bbm and an augmented A-Db-F
twist (the user's notes on a song they like: its tempo, tuning and chords are free to use, its riff is not, so the
arpeggio order and top line are our own).

Themes are synthesized in code (blockrig/src/cli/music.mjs; `npx blockrig music` lists them, `npx blockrig music <theme>` plays one into out/). Scored themes (blockrig/src/cli/music-score.mjs), each a written 8-bar earworm hook in a sound familiar from viral Roblox shorts, a seamless loop that repeats under its section: happy, comedy, mystery, suspense, action, cyber, triumph, sad, chill, heartfelt; `<theme>-hook` brings the tune forward (no narration), `<theme>-bed` drops it (underscore only). Two song families, each one tune in mood variants (use one to keep one song through a video): town (slowed dreamcore synths: town, town-tense, town-sad, town-happy, town-funny, town-hype, town-memory) and lullaby (a 3/4 waltz: lullaby, lullaby-sad, lullaby-dream, lullaby-memory). Hand-written tracks: memory, memory-faded (blockrig/src/cli/music-memory.mjs), goofy-piano, sneaky-piano (blockrig/src/cli/music-piano.mjs), brainrot (blockrig/src/cli/music-brainrot.mjs), story (blockrig/src/cli/music-story.mjs), bedroom (blockrig/src/cli/music-bedroom.mjs), casio (blockrig/src/cli/music-casio.mjs), quirky-arp-dream (the default: the quirky-arp loop on soft piano and dream synths, no drums) and quirky-arp (the same on staccato piano, a detuned synth and a lo-fi beat) (blockrig/src/cli/music-arp.mjs). Mixed at 0.13, about 14 dB under the voice. No chart songs; the user adds trending sounds in the app.

## Export review

Run `npx blockrig qa out/rain-knows.mp4`. The optional `docs/mix-check.json` enables audio review. Use `{}` for levels or add `beats` keyed by shot with cue times in seconds from the cut. Check `audio` in `out/qa.json`. Positive offsets mean late music. Review weak matches by ear. Overrides with `--track` skip cue comparisons during rendering.

## Sound effects

Use `npm run render -- --audio-only` to hear `out/rain-knows-mix.m4a`. This story uses `scripts/foley.mjs` for a passing car and concrete steps in the opening, interior room tone, thunder timed to both flashes and a wide shower that fades on the confession. The last shower stays next to the sister. New projects start with this optional track disabled.
