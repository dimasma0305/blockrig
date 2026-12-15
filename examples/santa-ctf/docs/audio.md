# Audio

Use `npm run voice` for the Qwen performance. After changing timing run `npm run physics`, review the shots, then run `npm run render -- --stream` and `npm run dream:qwen` for the local mix with recorded Foley and Lost Kitten. The earlier Fish comparisons below require their archived renders.

Run `npm run preview:sfx` to reuse the corrected picture from `out/capture-the-fineshyt-revised.mp4`, the archived Fish Speech takes and the local Lost Kitten edit. If the corrected picture is missing, the script tries the reflection, physics, body and seat edits, the automatic limb edit, the motion edit, the wrist edit, then POV v2. It rebuilds the mix from clean stems and writes `out/santa-ctf-recorded-sfx.mp4`. Review the isolated effects in `out/recorded-sfx/assets/audio/foley.wav` and their sources in `out/recorded-sfx/assets/credits.json`.

Open `out/recorded-sfx/listen.html` after rendering. Switch mixes at the same playhead position, jump to a cue or play one sample. The source links open each recording's licence page.

## Voice

- engine: qwen3-tts
- voice: Ryan
- expressive: 3
- shift: none
- duckDb: 4
- pitch: 1
- exaggeration: 0.62
- cfg: 0.5
- tempo: 1.16
- gap: 0.055
- commaPause: 0.12
- stopPause: 0.19

## Voices

- reader: Vivian
- mom: Vivian

Ryan voices Kai. Vivian reads the wish and returns for the teasing reply. Keep both actors at natural pitch. Use the shot instructions for the changes in emotion.

## Performance

Run `npm run preview:voice` to audition the alternate ending with the corrected picture. Use the third local Fish Speech reading for Kai with the original am_adam reference and a soft sigh. The dry take and reviewed clip live in `assets/audio/performances`. The preview keeps the existing picture and captions. Keep the natural pause after “Oh” and check the words against the locked ending. The new mix goes to `out/santa-ctf-smooth-voice.mp4`.

Use recorded paper and fabric for the list and sleeves. Land the mechanical Enter key on the visible press, followed by the acceptance chime. Give bridge steps a wooden surface and the turn on ice a skate glide. Keep space around the disappearance, then sound the bedside alarm in two pairs. Rebuild the mix with the Fish Speech takes, music and new Foley separately.

[Listen to and reproduce the three-line audition](voice-audition.md) with the original dialogue and three local engines.

She catches on “What”, snaps at the last word, then checks the list in disbelief. Let “maxed” and the final question stand out. Ease back for “Ara ara”, linger on “sweetheart” and tease him on “even”. Kai volunteers without hesitation, takes a beat to think, then commits to the punchline. After the alarm, let the breath after “Oh” hang and let “dream” fall away.

## Music

- wtf: none
- list: quirky-arp-dream
- team: none
- ara: quirky-arp-dream
- capture: none
- win: quirky-arp-dream
- stare: none
- spark: none
- gone: none

Run `npm run dream:preview` after the film render to audition the cut locally alongside the visible YouTube player. Start the reference Short at 12.25 seconds under her stare. Fade up for two beats so the first close-up lands on the kick at 13.15, the turn into the waltz at 24.88 and the duet at 28.49. Ease out over the last three beats of the reach and leave the empty rink quiet. These positions apply to this Short only. The YouTube player requires internet access.

For the separate local mix, run `npm run dream:fish`. It uses the finished Fish Speech MP4 and restores the supplied MP3 from the BlockRig music cache. Matching the reference’s bass and percussion to this recording places the pickup at 67.896 seconds in the song. Fade in for two beats, keep the music 8 dB below its recorded level, then fade out over the final three beats. Leave the clean version for the Shorts editor.

Land the first full-volume beat on spark and reach silence when she disappears 58 beats later at 133 BPM. Play the bedside alarm in pairs, let it stop when Kai sits up, then leave room for his quiet realization.
