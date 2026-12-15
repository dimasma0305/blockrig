"""Optional Capture the Fineshyt comparison, run in each engine's own checkout and venv."""
import argparse
import json
from pathlib import Path
import random
import subprocess
import sys

import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[1] / "out" / "voice-audition"
CASES = json.loads((ROOT / "references.json").read_text(encoding="utf8"))
# IndexTTS2 order documented at https://github.com/index-tts/index-tts
# happy, angry, sad, afraid, disgusted, melancholic, surprised, calm
VECTORS = {
    "wtf": [0, .12, 0, 0, 0, 0, .78, 0],
    "ara": [.2, 0, 0, 0, 0, 0, 0, .55],
    "alone": [0, 0, .4, 0, 0, .38, 0, .1],
}
# Fish S2 Pro control tags from https://huggingface.co/fishaudio/s2-pro
TAGS = {"wtf": "[shocked]", "ara": "[low volume]", "alone": "[sad]"}


def finish(line, source, output):
    shift = line.get("shift")
    filters = ["aresample=48000"]
    if shift:
        pitch = shift.get("pitch", 1)
        filters += [f"asetrate=48000*{pitch}", "aresample=48000:resampler=soxr",
                    f"atempo={shift.get('tempo', 1) / pitch:.4f}"]
    filters.append("loudnorm=I=-16:TP=-1.5:LRA=7")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(source),
                    "-af", ",".join(filters), "-ac", "1", "-ar", "48000", str(output)], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("engine", choices=["indextts2", "fish-speech"])
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    parser.add_argument("--shots", nargs="+", choices=list(TAGS), default=list(TAGS))
    args = parser.parse_args()
    sys.path.insert(0, str(Path.cwd()))
    output = ROOT / args.engine
    output.mkdir(exist_ok=True)
    torch.set_num_threads(8)
    if args.engine == "indextts2":
        from indextts.infer_v2 import IndexTTS2
        tts = IndexTTS2(cfg_path="checkpoints_2/config.yaml", model_dir="checkpoints_2",
                        use_fp16=args.device == "cuda", device=args.device,
                        use_cuda_kernel=False, use_qwen_emo=False)
    else:
        import soundfile as sf
        from fish_speech.models.text2semantic import inference as fish
        # Keep just one copy of S2 Pro in memory. The two speaker samples
        # and these short lines need much less context than an audiobook.
        folder = Path("checkpoints/s2-pro")
        precision = torch.bfloat16
        from fish_speech.models.text2semantic.llama import precompute_freqs_cis
        # The pinned loader assigns the checkpoint tensors directly. A meta
        # skeleton avoids allocating another 4B random weights on Windows.
        with torch.device("meta"):
            model = fish.DualARTransformer.from_pretrained(folder, load_weights=True, max_length=4096)
        cfg = model.config
        # Restore the three non-persistent buffers omitted by the checkpoint.
        model.freqs_cis = precompute_freqs_cis(cfg.max_seq_len, cfg.head_dim, cfg.rope_base)
        model.fast_freqs_cis = precompute_freqs_cis(cfg.num_codebooks, cfg.fast_head_dim, cfg.rope_base)
        model.causal_mask = torch.ones(cfg.max_seq_len, cfg.max_seq_len, dtype=torch.bool).tril()
        if any(p.is_meta for p in model.parameters()):
            raise RuntimeError("Incomplete Fish checkpoint")
        model = model.to(device=args.device, dtype=precision).eval()
        with torch.device(args.device):
            model.setup_caches(max_batch_size=1, max_seq_len=cfg.max_seq_len, dtype=precision)
        codec = fish.load_codec_model(folder / "codec.pth", args.device, torch.float32)
        prompts = {}
    for line in CASES["lines"]:
        name = line["id"]
        if name not in args.shots:
            continue
        source = output / (name + ".raw.wav")
        ref = str(ROOT / (line["voice"] + ".wav"))
        print(name, line["text"], flush=True)
        torch.manual_seed(42)
        np.random.seed(42)
        random.seed(42)
        if args.engine == "indextts2":
            tts.infer(spk_audio_prompt=ref, text=line["text"], output_path=str(source),
                      emo_vector=VECTORS[name], use_random=False)
        else:
            if ref not in prompts:
                prompts[ref] = fish.encode_audio(Path(ref), codec, args.device).cpu()
            results = fish.generate_long(
                model=model, device=args.device, decode_one_token=fish.decode_one_token_ar,
                text=TAGS[name] + " " + line["text"], max_new_tokens=160,
                prompt_text=[CASES["prompt"]], prompt_tokens=[prompts[ref]])
            codes = torch.cat([r.codes for r in results if r.action == "sample"], dim=1)
            audio = fish.decode_to_audio(codes.to(args.device), codec)
            sf.write(source, audio.cpu().float().numpy(), codec.sample_rate)
        finish(line, source, output / (name + ".wav"))


if __name__ == "__main__":
    main()
