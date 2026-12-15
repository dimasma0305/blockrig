# Rain Check

A 11.1-second vertical comedy about an umbrella with an unusually small backup. This example uses the optional [BlockRig anime adapter](../../src/anime/index.js) and a VRM avatar. The Roblox compositions in the starter are replaced by a single Story composition.

## Rebuild

Install dependencies at the repository root first. Run these commands in this directory with Node and FFmpeg on PATH. The first run downloads the avatar, speech and alignment models, sound effects and the headless browser.

```sh
npm ci
npm run assets
npm run setup-voice
npm run voice
npm run check
npm run stills
npm run collide -- --every 1
npm run preview
```

Review the stills before the final two steps. The finished file is `out/Rain-Check.mp4`. The preview uses a streamed picture pass, an uncompressed mix and a constant gain calculated from the measured loudness and peak. It leaves the intermediate render alone.

## Audition Qwen3-TTS

Run this optional experiment after preparing the project above. Use Python 3.11 with CUDA PyTorch, `qwen-tts==0.1.1` and a local [CustomVoice 1.7B](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice) snapshot including its speech tokenizer. Pass `--model PATH` if the snapshot lives outside `~/.venvs/blockrig-bench/qwen/model`. The selected Vivian performance uses a quicker take for the final question.

```sh
python scripts/qwen.py --selected
node scripts/qwen-review.mjs vivian-1
node scripts/qwen-preview.mjs vivian-1
cd out/qwen/preview-vivian-1
npm run check
npm run stills -- shock@0.49 palm@0.54
npm run collide -- --every 1
npm run preview
```

Listen to `out/qwen/vivian-1/audition.wav` from the project folder. Review the stills before rendering. The alternate workspace has its own `out/Rain-Check.mp4`, mouth cues and word timings. The regular `npm run voice` workflow keeps Chatterbox.

## Adapt the shot

Edit [the script](docs/story.md) and regenerate the voice when dialogue changes. [RainCheck.tsx](src/RainCheck.tsx) loads the actor with three-vrm and draws the captions. [stage.ts](src/stage.ts) poses joints, targets the wrists and samples baked springs. [acting.ts](src/acting.ts) uses measured word starts and speech energy to drive the brows, eyelids and mouth separately. [reactions.ts](src/reactions.ts) draws the comic accents. The shared Qwen pipeline selects new takes and `scripts/sync.mjs --mouth` measures mouth cues on the finished audio. Use `npm run voice:chatterbox` for the older [Chatterbox performance](scripts/acting.mjs). The reach and palm offsets are calibrated for this avatar. The frame checks cover face placement, handle proximity and the miniature umbrella's position. Verify mesh contacts visually.

See [sources](docs/references.md) for reuse terms and [visual direction](docs/visuals.md) for timing notes.
