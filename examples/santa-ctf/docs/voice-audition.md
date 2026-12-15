# Capture the Fineshyt voice comparison

Use the opening reaction, the softer reply and Kai's wake-up as three different acting problems. All prompts are synthetic. Both of her deliveries use `af_bella` at 1×. Kai uses `am_adam` with the standard narrator shift of 1.344× and tempo of 1.232×. The existing edit has its own timing corrections. The audition changes nothing in `assets/audio` or the movie.

## Listen locally

In this video folder, install the project's dependencies and run the following commands with FFmpeg available. Allow the speech models to finish loading. Skip `npm run docs` if the current story is already compiled.

```sh
npm run docs
npx blockrig audition --shots ara,alone --takes 5
npx blockrig audition --shots wtf --takes 8
npx blockrig audition --compare-only --shots wtf,ara,alone
```

Play `out/voice-audition/comparison.wav`. Listen for a sudden rise on “What the fuck?!”, a softer “sweetheart”, and a disappointed fall on “dream”. Each line plays in story order with its original first, then the selected audition, Fish Speech and IndexTTS2 when present. Missing files appear as null in `report.json`. The selected take index is zero-based. The log numbers takes from one. The original recordings are local production files. A clean checkout needs a voiced project to include them.

## Measured run

Pitch is the median over voiced frames in Hz. Range is the 10th to 90th percentile spread in semitones. Match uses the library's normalized transcript score. These measurements help find dropped words and pitch jumps. Listen for comic timing and character identity as well.

| Shot | Original pitch / range | Selected Chatterbox pitch / range | Take | Match |
|---|---|---|---|---|
| the opening reaction | 203 / 7.4 | 235 / 9.1 | 7 of 8 | 1.00 |
| “Ara ara, sweetheart...” | 203 / 8.0 | 239 / 6.3 | 5 of 5 | 1.00 |
| Kai's realization | 195 / 10.4 | 182 / 7.2 | 2 of 5 | 1.00 |

The first five-take pass for the opening reaction exceeded her pitch limit on all five readings. Direct Kokoro preserved the words but had only 4.0 semitones of variation. A new run reduced exaggeration after repeated high readings. The seventh take passed both checks. Some takes passed recognition before processing and failed after word shaping. The final pass checks the actual processed line again. Results can vary across synthesis runs.

### Four-way comparison on Windows

In the 23.82-second reel, each group plays original, Chatterbox, Fish Speech S2 Pro, then IndexTTS2. Times below are for the measured run. The shorter 12.20-second `before-after.wav` contains the original and Chatterbox pairs. To recreate that version, copy `comparison.wav` before adding the other engines' WAV files.

| Start | Line | Fish pitch / range | Fish match | Index pitch / range | Index match |
|---|---|---|---|---|---|
| 0.00 s | the opening reaction | 246 / 6.2 | 1.00 | 291 / 10.7 | 1.00 |
| 6.29 s | “Ara ara, sweetheart...” | 165 / 2.6 | 1.00 | 198 / 10.9 | 0.89 |
| 14.61 s | Kai's realization | 137 / 8.4 | 1.00 | 172 / 8.8 | 1.00 |

For this cast I would keep the selected Chatterbox readings. The shocked line ended 2.6 semitones above its opening, while the original fell 4.7. Her two Chatterbox medians stayed 4 Hz apart with the same voice setting. Fish kept the wording but the two readings were 81 Hz apart. Index had the widest range on both reactions. Whisper heard “Aera, Aera” on its second line. This is an automated flag for a human to check. All versions of Kai's line passed the transcript check. Both reels peaked at −0.2 dBFS.

Both extra engines ran on CPU, in separate environments on a 32 GB Windows laptop. The two CUDA package downloads restarted during installation. The local scripts use CPU builds of PyTorch 2.8.0. Index ran with explicit emotion vectors and no Qwen text model. Its logs reported 69–77 seconds of inference per line. Fish's default weight allocation failed here. The helper loads the weights into a PyTorch meta model, rebuilds its rotary and mask buffers and uses a 4096-token context. Semantic generation took 28–34 seconds per line, excluding codec and loading time. These timings cover different stages.

## Optional engines

Use separate checkouts outside BlockRig. These are benchmark dependencies only. The commands below are for Git Bash on Windows with `uv`, `hf`, Git, Python 3.11 and 3.12. Start in `examples/santa-ctf`. The local scripts use the [Fish Speech inference code](https://github.com/fishaudio/fish-speech) and the [IndexTTS2 inference code](https://github.com/index-tts/index-tts). See the [S2 Pro](https://huggingface.co/fishaudio/s2-pro) and [IndexTTS2](https://huggingface.co/IndexTeam/IndexTTS-2) model cards for their terms.

```sh
node scripts/benchmark-voices.mjs
script="$(pwd -W)/scripts/benchmark.py"
bench="$HOME/.venvs/blockrig-bench"
mkdir -p "$bench"
(
  cd "$bench" || exit 1
  export HF_HOME="$(pwd -W)/hf" UV_CACHE_DIR="$(pwd -W)/uv-cache"
  git clone https://github.com/index-tts/index-tts.git index
  git clone https://github.com/fishaudio/fish-speech.git fish
  (
    cd index || exit 1
    git checkout d9e41aac89fd00b3d71497fddb287b7f24613712
    uv sync --frozen --python 3.11 --no-install-package torch --no-install-package torchaudio
    uv pip install --no-deps torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
    hf download IndexTeam/IndexTTS-2 --local-dir checkpoints_2
    .venv/Scripts/python "$script" indextts2 --device cpu
  )
  (
    cd fish || exit 1
    git checkout 0f8a12e8a651062fdee9c33a894bdccd3a8513f1
    uv sync --frozen --python 3.12 --extra cpu
    hf download fishaudio/s2-pro --local-dir checkpoints/s2-pro
    .venv/Scripts/python "$script" fish-speech --device cpu
  )
)
npx blockrig audition --compare-only --shots wtf,ara,alone
```

For repeat runs, skip the clones and installs and use each engine's existing environment. The helper passes the same spoken text and voice prompts to both engines. Fish uses inline direction tags and Index uses explicit emotion weights. Each gets one reading per line with seed 42. Chatterbox has the advantage of multiple takes and word shaping. Treat this as an audition for this skit only. To supply separate ready-to-play recordings instead, place WAV files named after each shot under `out/voice-audition/fish-speech` or `out/voice-audition/indextts2` and run the comparison command.
