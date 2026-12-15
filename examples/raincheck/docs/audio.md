# Rain Check audio

The default Qwen3-TTS performance uses the 1.7B CustomVoice model and English direction per line. Its preset voice differs from the Bella reference. Compare clarity, timing and the emotional change on the same words. Keep audition takes and the alternate cut under out/qwen.

## Voice

- engine: qwen3-tts
- voice: Vivian
- gap: 0.12

The archived Chatterbox takes use `planVoiceTake` in scripts/acting.mjs with a fixed voice and selected seeds. For alternative performances try the directions in docs/audition.json. Auditions leave the finished clips untouched.

Mina uses Vivian. The previous Chatterbox master uses a single Kokoro af_bella reference. Her boast lands on “windproof”. Listen for two distinct cries on “Wait, WHAT?!”, a breath on “fine” and the questioning lift on “hand”. The chosen takes in scripts/lines.mjs were selected from three readings per line. Measure the final speech with Whisper. Rain and distant street noise run continuously. Sync the canopy release, latch and miniature opening to recorded effects in scripts/foley.mjs. No music.
