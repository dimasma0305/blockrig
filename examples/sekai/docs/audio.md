# Audio

## Voice

Qwen3-TTS CustomVoice runs locally. Use `npm run setup-voice` before the first voice run. Keep the existing mix for picture-only revisions. See [voice setup](../../template/docs/audio.md).

The narrator of viral Roblox story shorts: a young, slightly high male voice. Measured on four viral shorts
(3-6M views; `blockrig/src/cli/voice/analyze_ref.py`, numbers in docs/references.md): 160-210 wpm overall; sentences spoken
fast (200-330 wpm) with a 0.35-0.65 s beat between them; matter-of-fact lines flat (2-3 semitones of pitch movement)
and very fast; hooks and reactions lively (5-15 st), excited lines jumping 30-50% higher. Here: one narrator on every
line (one voice sample), the hook `flat` (calm, normal speed), every word clear first.

- engine: qwen3-tts
- voice: Ryan
- pitch: 1
- exaggeration: 0.6
- cfg: 0.5
- tempo: 1.12
- gap: 0.12
- commaPause: 0.14
- stopPause: 0.25
- panic: exaggeration 1.4, cfg 0.3, gain 2
- shift: none

Engines (`npm run setup-voice` installs the offline ones):

| Engine | What | Needs |
|---|---|---|
| qwen3-tts | Default local CustomVoice | Python 3.11 via `npm run setup-voice` |
| chatterbox | expressive, emotion control; voice copied from a Kokoro sample; very short lines fall back to Kokoro | NVIDIA GPU, `npm run setup-voice` (~3 GB) |
| kokoro | clean, flat intonation, fast | `npm run setup-voice` (~340 MB) |
| edge | Microsoft neural voices | `pip install edge-tts`; sends the text to Microsoft (ask the user first) |
| sapi | Windows' built-in voice | nothing; robotic placeholder |

Each shot's `emotion:` in story.md picks how the narrator says it (see the voice skill's table); a line ending in "!" without one is `panic`.

## Voices

The leader speaks her own lines (the user, 2026-12-03: "make the leader actually have voice instead of texting"):
a standard library voice (blockrig/voice STANDARD_VOICES: girl, old-man, old-woman). The narrator is zafir.

- aiko: Vivian

## Music

- k01: quirky-arp-dream

One song for the whole video (the user's default), mixed at 0.13. The night half keeps the same loop: no extra themes unless the user asks.

quirky-arp-dream (the default): a bouncy, awkward broken-chord loop at 94 bpm tuned to A = 451 Hz, over Db, Db6/Bbm, Bbm and an augmented A-Db-F
twist (the user's notes on a song they like: its tempo, tuning and chords are free to use, its riff is not, so the
arpeggio order and top line are our own).

Themes are synthesized in code (blockrig/src/cli/music.mjs; `npx blockrig music` lists them, `npx blockrig music <theme>` plays one into out/). Scored themes (blockrig/src/cli/music-score.mjs), each a written 8-bar earworm hook in a sound familiar from viral Roblox shorts, a seamless loop that repeats under its section: happy, comedy, mystery, suspense, action, cyber, triumph, sad, chill, heartfelt; `<theme>-hook` brings the tune forward (no narration), `<theme>-bed` drops it (underscore only). Two song families, each one tune in mood variants (use one to keep one song through a video): town (slowed dreamcore synths: town, town-tense, town-sad, town-happy, town-funny, town-hype, town-memory) and lullaby (a 3/4 waltz: lullaby, lullaby-sad, lullaby-dream, lullaby-memory). Hand-written tracks: memory, memory-faded (blockrig/src/cli/music-memory.mjs), goofy-piano, sneaky-piano (blockrig/src/cli/music-piano.mjs), brainrot (blockrig/src/cli/music-brainrot.mjs), story (blockrig/src/cli/music-story.mjs), bedroom (blockrig/src/cli/music-bedroom.mjs), casio (blockrig/src/cli/music-casio.mjs), quirky-arp-dream (the default: the quirky-arp loop on soft piano and dream synths, no drums) and quirky-arp (the same on staccato piano, a detuned synth and a lo-fi beat) (blockrig/src/cli/music-arp.mjs). Mixed at 0.13, about 14 dB under the voice. No chart songs; the user adds trending sounds in the app.

## Sound effects

The user asked for them (2026-12-04, "implement it all": sound design as part of the quality pass). All synthesised in
code (blockrig/src/cli/sfx.mjs: no samples, nothing to credit), named per shot in docs/story.md ("- sfx: whoosh@0.2"):
hooks, whooshes and landings in the action, keys and blips on the screens, pops for the usernames, a boom on FIRST
BLOOD. `npx blockrig sfx` lists them.

## Ambience

- k01: city
- k11: wind
- k20b: city
- k22: wind
- k34a: city
- k34: wind
- k35: city
