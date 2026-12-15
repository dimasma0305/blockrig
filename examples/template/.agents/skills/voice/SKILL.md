---
name: voice
description: Make the narration (one clip per shot, word timings) and music from docs/audio.md - engines (Qwen3-TTS, Fish Speech, Chatterbox, Kokoro, Edge, SAPI), pitch, pace, panic lines, checking takes you cannot hear. Use after the story is approved, and whenever the video needs a voice, voiceover, narration, text-to-speech, pitched-up voice, background music or a soundtrack, or the voice sounds wrong, robotic, too low, too fast or flat.
---

# Voice and music

Use [speech, music and Foley](../blockrig-api/references/voice.md) to choose take scoring, word alignment, beat analysis and mix helpers. Keep a separate voice assignment for each scripted speaker.

`npm run voice` compiles docs, then `blockrig/src/cli/voice.mjs` writes `assets/audio/<shot>.wav`, per-word timings and the
music into `assets/audio/timings.json`. Shot lengths and captions follow it.

Takes are kept while a line's text, voice sample, mood settings and pauses are unchanged (`key` in its .wav.json):
`npm run voice` only voices what changed, and loads no model when nothing did. `VOICE_ONLY=s03,s07` forces lines.

The scripts only run the models (Qwen3-TTS, Fish Speech, Chatterbox, Kokoro, Whisper, ffmpeg). Every decision is BlockRig's
(`blockrig/voice`, tested there): the mood of a line (`moodOf`, `EMOTIONS`), which voice speaks it (`voiceOf`),
whether a take is good (`judgeTake`: words, then pitch, then length), the caption word times (`whisperWords` for the JS decoder, `alignWords` for normal word starts), pauses
at punctuation (`addPauses`), trimming (`trimToSpeech`), pace and pitch checks (`pace`, `pitchReport`) and music
sections. The docs are compiled and checked by `compileStory` (`blockrig/video`). When a voice problem shows up, fix
it there with a test, not only in these scripts. Takes record `yin: 2` (BlockRig's YIN; the old tracker read ~7%
low): `npm run check` only compares pitches measured the same way.

## Emotional auditions

For a mood change inside one Qwen or Fish Speech line, add `- tones: nervous | confident` to a shot with two spoken sentences. Keep the transcript free of tags. Use `- inflection: rise` for a question, `fall` for a deflated reply or `level` for deadpan. Fish and expressive Chatterbox JS rank the final pitch movement among usable takes. Chatterbox and Kokoro receive no Fish tags. Use `planVoiceTake` from `blockrig/voice` to inspect the script and seed. Try `npm run audition -- --shots s01` and listen to `out/voice-audition/comparison.wav` before replacing an approved line. Keep the same voice sample. Check the last word in `report.json` and listen in context.

Use Qwen3-TTS CustomVoice by default. Run `npm run setup-voice` once. Set a speaker such as Vivian or Ryan in `docs/audio.md` and add `instruct` on a shot for a specific reading. Keep prompts out of captions. A one-run override to Fish or Chatterbox JS maps presets to Kokoro references and raises short batches to five readings. For optional Fish use `--fish`, Kokoro speaker codes and at least five takes. See [audio.md](../../../docs/audio.md) for disk requirements and licensing. The CLI generates Fish tags from the story. Keep tags out of the dialogue, captions and `say`. Use a normal-pitch `af_bella 1` for Santa and the standard narrator for Kai when comparing voices.

Qwen defaults to `expressive: 3` (1–10 readings per passage). Fish and expressive Chatterbox JS accept 5–10. The script checks pitch and words, then ranks pitch movement, ending and stress for the requested delivery. A quiet or sad line can win with a narrower range. Check `audition.trials` in each WAV’s JSON and listen to the final wording. In Santa CTF a raw “Ara ara” passed, then the processed take sounded like “our our” to Whisper. Check the mix after changes to the volume envelope.

Set intensity, delivery, breath and emphasis on the shot as described in [audio.md](../../../docs/audio.md). Compare an important line with `npm run audition -- --shots s03` before approving. The files in `out/voice-audition/` are for listening. `npm run voice` produces the timed clips. Verify each connected reading splits on silence, check the stressed word against the face and let an intentional hold survive the edit. Keep authored markers when the matching recording is available.

## The narrator users want

A young, slightly high male voice with real intonation, ~160 wpm overall (measured on a popular short: 161 wpm,
2.7 words/s including pauses), short gaps. 300 wpm was "too fast"; a flat read was "not good enough"; "!" lines
should sound panicked.

The starter uses `engine: qwen3-tts`, `voice: Vivian`, `pitch: 1`,
`tempo: 1`, `gap: 0.12`, `commaPause: 0.14`, `stopPause: 0.25` and `shift: none`.

## Smooth high voices

Keep the reference at natural pitch. For expressive Fish Speech or Chatterbox JS, use `targetHz` and `maxPitch` together in the narrator shift. A single playback-rate change lifts low takes and keeps higher takes untouched. Speed rises with pitch. Dedicated cast voices keep their own settings. Preserve an existing fixed pitch and tempo unless changing that delivery. Use `shift: none` for an unshifted narrator.

1. If the original already sounds mechanical, audition a new reading with different emphasis or breathing. Prefer natural inflection over an extreme boost. Avoid cutting digital silence into a word.
2. Audition a dry WAV with `npx blockrig pitch path/to/take.wav --target 180 --limit 1.22`. Listen to `comparison.wav` in the printed folder. The dry clip plays first. Check `report.json` for the measured pitch, range in semitones, clipping, timing drift and extra high-frequency energy. A quiet take can stay below target.
3. Check the selected audition after processing with Whisper. Run `npm run check` and listen to the final line after encoding. Warnings are reasons to review, including when too little voiced speech is measurable. A passing report cannot prove a natural performance.

| Engine | How | Notes |
|---|---|---|
| **qwen3-tts** (default) | CustomVoice 1.7B, English preset speakers and free-form direction | Python 3.11, CUDA or CPU, Whisper word checks |
| fish-speech | S2 Pro with Kokoro speaker prompts, then Whisper | Local Python 3.12 CPU batch, 5–10 takes and no engine substitution |
| chatterbox-js | plain Node, no Python, CPU: Chatterbox (MIT, ONNX via onnxruntime-node) with classifier-free guidance, voice copied from a kokoro-js `am_adam` sample as it is (then `shift`); every take checked by Whisper (Transformers.js) | same voice as the Python engine; ~10–15 s per take on a laptop CPU; first run downloads ~1.6 GB of models to `~/.cache` (tell the user) |
| chatterbox | the same model in Python on an NVIDIA GPU (`npm run setup-voice -- --legacy`) | faster with a GPU; adds per-word clarity scores |
| kokoro | open model (Apache 2.0), offline, fast | clean but flat; male voices are adult, so pitch up ×1.3–1.4 with formant shift |
| edge | Microsoft neural (edge-tts) | needs the user's OK: the text goes to Microsoft; a 403 means an outdated package: `pip install --upgrade edge-tts` (7.2.8 failed, 7.3.1 worked) |
| sapi | Windows voice | placeholder only |

chatterbox-js needs only `npm install` (`blockrig/src/cli/voice-js/`). With expressive auditions disabled, each line gets up to 8 seeded takes and keeps the first
that Whisper hears word for word *and* whose pitch is within the check's limits of the other lines' median (so
`VOICE_ONLY=s04 npm run voice` re-voices one line to match the rest). CFG matters: without it 1 in 4 takes slurred
or babbled; with it every CTF line passed in 1–3 takes. Per-emotion `cfg` is in `EMOTIONS`.

Whisper writes numbers as digits ("$5,000", "11"): the matcher spells them out before comparing, so "five thousand
dollars" is not flagged. Very short lines ("Thanks.", "After the Sun.") are the hardest: the model adds or drops words;
a different emotion, or `say:` with a beat ("After... the Sun."), gives new takes.

## Emotion: say each line the way it means

Every narrated shot has `emotion:` in docs/story.md. The narrator must sound like the line: "Rank... last." is
**sad** (it was once marked "!" and came out cheerful: never use "!" to mean "emotional").

**One consistent voice per speaker.** Keep the narrator’s voice stable across all narration. Give scripted dialogue its assigned speaker. For Chatterbox, emotion changes how strongly a line is
performed (exaggeration, cfg), its tempo by at most 5%, and its loudness. Separate voice samples per mood (an excited
reading, a sad reading...) made each line sound like a different speaker and the user could not follow the story;
a fast "deadpan" tempo made the hook hard to catch. **Never shift pitch per line or per mood, add filters, or use a per-mood sample** (the one `shift` for every narrator line is the exception: it keeps the narrator one voice). `npm run check` flags any
clip whose pitch drifts more than 20% from the narrator's median.

| Emotion | Use for | Delivery |
|---|---|---|
| neutral | plain set-up lines | base settings |
| flat | a strange rule or a matter-of-fact line, stated calmly ("In this town, it rains every time someone lies.") | exaggeration 0.45, cfg 0.5, normal tempo (the 1.2x "viral" tempo was too fast to follow) |
| happy | good news, warm lines | brighter |
| excited | hype, the hook, wins, lists building up | energetic, a bit faster, louder |
| panic | lies, chaos, "oh no" | most intense, fast, loud |
| shocked | sudden reveals, "Nothing worked!" | intense |
| scared | fear, threats | anxious, a bit fast, softer |
| sad | losses, loneliness, confessions | slow, flat, soft |
| serious | stakes, rules, determination | slower, steady |
| smug | punchlines, twists, "I did it my way" | relaxed, a bit slower |
| angry | arguments | intense, loud |
| whisper | secrets, tension before a reveal | quiet, slow |

Lesson: an early version also pitched sad lines down (184 → 128 Hz) and it sounded like another voice. Tune or add
emotions in `docs/audio.md` (`- emotions: ...` is passed to the script as `emotions`) or in `EMOTIONS`.

## Background: what real channels do (researched 2026-11; the settings above win)

- One creator's published recipe for a Roblox horror short: ElevenLabs "Adam", all lines in one request, tempo-only
  speed-up 1.15–1.25x (~210 wpm, no pitch shift), 0.1–0.3 s between lines with the longest before the twist, word
  timestamps from speech recognition drive cuts and captions; music ~6 dB under the voice and dipping under words, a
  low drone under that, one big sound effect every 7–10 s, from free libraries (Pixabay, Mixkit).
- Popular story shorts credit "Original Sound" (narration and music mixed in by the creator) and show "[music]"
  captions: music runs under the whole narration.
- The genre has two narrator styles: a fast, high, natural young voice for everyday stories and a deep, firm
  adult voice for horror. Both are natural voices sped up; a robotic TTS voice is only ever a placeholder.

## Pace and emotion

- Pace is set by `tempo` (time-stretch, same pitch) and `gap`; `npm run check` reports wpm overall. Aim 150–170.
- Emotion is per line (`emotion:`); a line ending in "!" without one defaults to panic. A line has one mood, so split a shot's narration into two shots when the mood turns mid-line.
- Each clip is trimmed to the speech; pauses inside a line ("Rank... last!") stay.

## Check the final words

Every Qwen, Fish Speech or Chatterbox take is transcribed (Whisper: Transformers.js for Qwen, Fish and Chatterbox JS, faster-whisper in Python) and retried until it says the script; the match is saved next
to each clip and `npm run check` flags anything below 85%. Listen to the encoded clip when audio tools are available. If you only checked transcription, say so. When users
dislike the voice, make numbered samples of the same line (vary voice, pitch, exaggeration, tempo) and let them
pick. To compare with a reference video, put its script in out/ref (git-ignored) and render it with each option at
the reference's length.

## Directing recorded lines

Use `npm run direct` after changing `docs/delivery.json`. The JS voice pipeline also runs it when the file exists. Each shot accepts an `emphasis` object keyed by spoken word in dB. The report in `out/delivery.json` gives the SHA-256 digest of each selected source clip. Include that digest as `sha256` for take-specific `starts` (one per spoken word in seconds) or `moves` (a list of pause edits). An edit such as `{"from":2.1,"to":1.713,"duration":0.25}` moves 250 ms of digitally silent samples from the gap at 2.1 s to an existing breath near 1.713 s. Starts refer to the source. Edits run in order and move the words with them. Review by ear. The effect writes separate WAVs, preserves shot lengths and skips old markers when a take changes. Clear the shot entry and run again to restore its source.

## Music

Synthesized in `blockrig/src/cli/music.mjs` (no downloads, nothing to credit). Set sections in docs/audio.md (`- s04: suspense`);
each section gets its own seed, so two sections of one theme have different tunes. Mixed at 0.13 (about 14 dB under the voice). Never chart songs; the user adds
trending sounds when posting.

- **Scored themes** (the default choice): happy, comedy, mystery, suspense, action, cyber, triumph, sad, chill, heartfelt.
  `blockrig/src/cli/music-score.mjs`, built to the user's "Ultimate Earworm" blueprint: each theme is one written 8-bar hook
  (bars 1-2 introduce, 3-4 reinforce, 5-6 contrast with a thinner band, 7-8 recall and a pickup that turns back to bar 1)
  over its own chords, in the blueprint's key and tempo, so the loop is 13-27 s. One dominant hook timbre, picked from
  the sounds viewers know from viral Roblox shorts (marimba + celesta sparkle, cowbell phonk with 808 glide, comedy bassoon
  and oom-pah tuba, pizzicato sneak, music box, Rhodes and vibes lo-fi with vinyl crackle, felt piano, horn fanfare); a
  countervoice answers only in the gaps the hook leaves (comedy keeps its awkward pauses empty), and pads, comping and
  arpeggios stay on the bar's chord (scribbletune reads the chord symbols, A/C#, C9, A7b9, CmMaj7 included, and makes the
  arpeggios and rhythms). Subtle swing, light humanising, stereo, mastered with a dip at 2.8 kHz under the narrator. Each
  section's file is the seamless loop (tails wrapped around), `loop: true` in timings.json; the render and Soundtrack repeat
  it for the section (0.05 s fade in, 0.6 s fade out).
- **Three mixes of every theme:** `<theme>` is voice-safe (the default, hook pulled back), `<theme>-hook` brings the tune
  forward for shots with no narration, `<theme>-bed` drops the tune (underscore only, under dense talking).
  `- s04: suspense-bed` in docs/audio.md. The music is mixed at 0.13, about 14 dB under the voice (12-18 dB is the guideline; at 0.2 it measured only about 10 dB under, which the user found too loud).
- **One song per video: the song families.** The user found a different theme on every beat "too much songs": score a
  video with one family, a variant per beat; each section picks up the tune at the bar the song has reached
  (blockrig/src/cli/voice.mjs). Both were built from reference videos the user shared, by measuring them in the
  browser pane (pitch-class chroma per bar for the chords, onset spacing for the tempo, band energy for the sound;
  nothing downloaded): only the progression and the sound are taken, the melody is our own.
  - `town`: slowed dreamcore synths (an "In this town" video): roots a major third apart, Bbmaj7 F#m(add9) Dmaj7
    F#maj7, a soft eighth-note triangle arpeggio, no drums or bass, muffled under 1.8 kHz, written 3 semitones up and
    slowed by exactly 3. Variants `town-tense`, `town-sad`, `town-happy`, `town-funny`, `town-hype` (slowed phonk),
    `town-memory` (the tune as a worn 1930s ballroom record: band-limited, near mono, warbling).
  - `lullaby`: a 3/4 waltz (a gentle game-soundtrack reprise): 111 bpm, F#m B7/D# Gmaj7 Gmaj7 Gm9 D/F# E7 D#m7b5,
    soft piano over held strings and a round bass. Variants `lullaby-sad`, `lullaby-dream` (on the town's synths),
    `lullaby-memory`.
  A theme can set `meter: 3`; `slowed` is real resampling (pitch and tempo together) with a tape wobble (`wow`), and
  stays a seamless loop. The songs these sounds come from (slowed piano edits, game soundtracks, The Caretaker's "It's
  Just a Burning Memory", which samples a 1931 song) are never used, nor their melodies.
- **Hear one before choosing:** `npx blockrig music` lists the themes and what each sounds like; `npx blockrig music cyber`
  writes its loop to out/music-cyber.wav, `npx blockrig music cyber 40` 40 s of it repeating (`--seed n` for another take:
  other fills and humanising, the same tune). Then `npm run voice -- --music-only` rebuilds the video's music.
- **A new mood** is one entry in `THEMES` in music-score.mjs: bpm, key, eight chord symbols, the hook (`on` beats, `dur`,
  eight bars of notes, "-" a rest) and its instrument, then the parts around it (counter, pad, comp, arp, bass, drums as
  one-bar scribbletune patterns `"x-x-x-xx"`: x hit, - rest, _ hold) and what bars 5-6 drop.

## Measure, don't guess (blockrig/src/cli/voice/analyze_ref.py)

Compare our lines with the user's reference shorts by numbers: words per minute per sentence, pause between
sentences, median pitch and pitch movement in semitones (docs/references.md has the method and the measured
viral numbers). Viral narrators: fast inside sentences (200-330 wpm), a 0.35-0.65 s beat between them (`gap`),
flat lines 2-3 st, lively lines 5-15 st, excited lines up to +50% pitch. Numbers guide, the listener decides: copying
their speed made our hook too fast, so being understood comes first (clarity bar: every word >= 0.6, mean >= 0.85). `npm run check` allows high-energy lines
(panic, shocked, excited, angry, happy) 35% above the median; anything else, and anything lower, stays within 20%.

## Punctuation is timing

A comma is a short breath, "..." or a full stop inside a line a beat. Fast and flat takes often run straight
through them, so after choosing a take the voice script makes every comma at least `commaPause` (0.22 s) and every
inner "..."/"."/"!"/"?" at least `stopPause` (0.4 s) of real silence (measured from loudness, not Whisper's word
gaps), cut inside a sustained quiet span between the words, and re-times the words for captions. The voice log shows
"+N pause". Write the pause you want into the line: "In this town, it rains..." gets its breath; "In this town it
rains" does not. Tune both in docs/audio.md (`commaPause`, `stopPause`).

A pause is only ever cut into real silence (quieter than 3% of the line's peak), with 6 ms fades either side; where
the words run together, no pause is added. Cutting at "the quietest point" regardless once split a word in two
("Sawit" after "hills.": Whisper's word edges were a tenth of a second off), an audible glitch the user heard. If a
line needs the beat anyway, re-voice it (another take) rather than forcing a cut.

## Music

Every theme is synthesised in code (blockrig/src/cli/music.mjs), original and free to commit and post. **Default:
`quirky-arp-dream`** (blockrig/src/cli/music-arp.mjs; also what a video gets when its docs list no music): the `quirky-arp`
loop (a bouncy arpeggio, 94 bpm, tuned to A=451 Hz, over Db, Db6/Bbm, Bbm and an augmented A-Db-F twist, the awkward
colour the user likes) played on soft, ringing piano doubled by a triangle-wave dream synth, the top line sung on that
synth, a quiet pad and a soft bass, no drums, muffled, in a big reverb: the sound of the user's references (the "In this
town" dreamcore video, "Fallen Down (Reprise)"), and the one they call "the good one". `quirky-arp` is the same notes on
staccato piano, a detuned retro synth and a lo-fi beat. Keep it simple: one soft sound, a simple melody; a rebuild with
more parts and polish (stereo mastering, mood variants) was liked less. When the user brings a
transcription of a song they like, use what nobody owns (tempo, tuning, chord progression, instruments, texture)
and write the riff and melody yourself; never play a song's riff or melody note for note. Also: `casio`
(blockrig/src/cli/music-casio.mjs), built to the user's own brief: instrumental lo-fi bedroom pop, cheap 90s Casio toy
keyboard (pulse-wave stabs and rhythm box crushed to 6 bits / 11 kHz), bouncy staccato bass (root-octave-fifth
eighths, chromatic walk-ups), slightly detuned retro lead (+-12 cents), quirky awkward comedy (C E7 F Fm, a
hesitating tune with a chromatic "wah-wah" slide), 120 bpm, 4-bar loop. When the user writes a brief like that,
build to every item and show which line answers which. Also: `bedroom`
(blockrig/src/cli/music-bedroom.mjs): a dreamy two-bar guitar melody looped over Fmaj7 Em7 Dm7 Cmaj7, lo-fi, 88 bpm, the
melody the loudest band. When the user names a song ("use this, it's free"), check its page for a license first:
free to WATCH is not free to USE. A song without an explicit licence (no "no copyright", "free to use", Creative
Commons) is not used, and neither is its melody (a melody is the most protected part); make an original loop in its
vibe instead and say why. Also: `story`
(blockrig/src/cli/music-story.mjs) under the whole video: a singable 8-bar tune that is neither happy nor sad (D Dorian,
curious and thoughtful, ends open so it keeps moving), marimba and piano over a laid-back beat. The user asked for
"more of melody, that isn't happy or sad": a real tune beats a 4-note loop, but keep it singable (steps and small
leaps, one motif developed, the tune the loudest band). For a jokey short: `brainrot`
(blockrig/src/cli/music-brainrot.mjs), an earworm loop. What makes it stick (the user asked for music
"easy to remember, easy to echo", and found a full tune "too complex"):
- a hook of 3-4 notes only, on intervals everyone can already sing (the playground chant sol-mi-la-sol), in a chant
  rhythm ("da-da DUM"), repeated A A A B;
- sung ("la-la" formant voice) and doubled by a bell an octave up, LOUDER than the drums and bass (check the
  250 Hz-1 kHz band is the loudest);
- the most familiar chords (C Am F G), a bouncy bass, four-on-the-floor kick, claps on 2 and 4, hats.
Also: `goofy-piano` / `sneaky-piano` (simple 4-note piano loops), the scored themes above (and their `-hook` / `-bed` mixes), `memory` / `memory-faded` (a worn 1930s record; "not good" to the user, only on request).
Never download chart songs or copyrighted albums ("Everywhere at the End of Time" was refused for reuse; Content ID
claims it); the user adds trending sounds in the app. Optional, only when the user asks for the familiar quirky
tracks of meme shorts: Kevin MacLeod's (CC BY 4.0, monetized videos allowed with a credit), e.g. "Monkeys Spinning
Monkeys", "Sneaky Snitch", "Fluffing a Duck", "Investigations", from
`https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Exact Title>.mp3` (git-ignored, like Roblox files). Hand
the user the credit line for the description: `"<Title>" Kevin MacLeod (incompetech.com) - Licensed under Creative
Commons: By Attribution 4.0 License - http://creativecommons.org/licenses/by/4.0/`. Pick themes per shot in docs/audio.md "Music", then `npx blockrig voice --music-only` rebuilds the music without re-voicing. You cannot hear it: check loudness and
bands (`ffmpeg ... volumedetect` per band) and ask the user to listen.

## Dialogue: a voice per character

Narration is one voice. Dialogue (shots with `speaker:`) uses that character's own sample when docs/audio.md has it:

```md
## Voices
- mom: af_heart 1.0
- dad: am_michael 0.95
- friend: am_puck 1.3
- system: bf_emma 1.0
```

(Kokoro voice, pitch.) Or a standard voice by the kind of person (blockrig/voice `STANDARD_VOICES`), optionally at
another pitch: `- girl-next-door: girl`, `- grandpa: old-man`, `- grandma: old-woman 0.95`. The old voices also talk
slower (their `tempo`). Use these before hand-picking a Kokoro voice. make_voice.mjs voices each speaker's lines with its own sample, and the pitch checks (here
and in `npm run check`) compare a line only with the same speaker's other lines. Re-voice just those lines with
`VOICE_ONLY=<their ids>`. Lines spoken by the hero as a kid stay in the narrator's voice (the narrator is him).

## Sound and movement

Use [recorded effects](../assets/SKILL.md#recorded-sound-effects) for every cue. Run `npx blockrig sfx` to list names and `npx blockrig sfx key` to audition a sample. Check for a matching automatic event before adding a story cue like `sfx: key@0.14s`. Foley and render fetch recordings on demand. Only ambience marked `loop` repeats. A longer duration leaves silence after a one-shot.

Use `scripts/foley.mjs` for this video's sound direction. Its default export receives the timeline and timings. Return `null` to keep the original mix. For location sound return `{events, quiet}`. Reuse animation markers in a shared JS file. For a continuous walk, `stepTimes(duration, t => distanceAt(t)/stride)` returns contacts in shot seconds. Skip a contact already held on the cut.

- Each event takes a `shot` ID, `at` in seconds from that cut and a `sound` of step, key, shield, paper, motor, thunder, room or rain. Start with `gain: .15`. Optional `duration` and edge `fade` use seconds. A tail can cross shots. Give each take an integer `seed` for stable variations when reordering events.
- Steps accept `material` of Concrete, Asphalt, Grass, WoodPlanks, Snow or Metal, and `wet` from 0 to 1. Set `pan` from -1 to 1 and `distance` in studs, or supply a start and end pair for motion. Choose `space` of room, street or plaza and `send` for reverb.
- Each quiet interval uses absolute `from` and `to` seconds with a positive `fade` on either side. This mutes music, effects and ambience while preserving narration.
- Run `npm run foley`. Check `out/foley.json` and listen to `assets/audio/foley.wav`. Include existing story cues only once. Audition the combined mix with `npm run render -- --audio-only` before spending time on pictures. Check the final MP4 again after export.

## Matching the action

Put shared event times in `src/direction/cues.js`. The stereo cue mixer supports `cloth` for sleeve movement, `shutter` for a local phone flash, `whoop` for a crowd response and `chime` for a notification. Use the same seed and seconds for a sound on every seek. Check the final mix with the new shot boundaries after a retake.
