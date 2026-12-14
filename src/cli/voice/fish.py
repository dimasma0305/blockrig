"""Run one batch of local Fish Speech S2 Pro takes for the BlockRig CLI.

Use the isolated Python and checkout selected by fish.mjs. See the upstream
fish_speech/models/text2semantic/inference.py in the pinned checkout.
"""
import json
import sys
from pathlib import Path

import soundfile as sf
import torch

sys.path.insert(0, str(Path.cwd()))
from fish_speech.models.text2semantic import inference as fish
from fish_speech.models.text2semantic.llama import precompute_freqs_cis


def load_models(folder, device):
    # Initializing 4B random parameters before loading the real ones exhausted
    # memory on the Santa CTF laptop. The pinned loader assigns the weights.
    with torch.device("meta"):
        model = fish.DualARTransformer.from_pretrained(folder, load_weights=True, max_length=4096)
    cfg = model.config
    # Rebuild the three non-persistent buffers omitted from the checkpoint.
    model.freqs_cis = precompute_freqs_cis(cfg.max_seq_len, cfg.head_dim, cfg.rope_base)
    model.fast_freqs_cis = precompute_freqs_cis(cfg.num_codebooks, cfg.fast_head_dim, cfg.rope_base)
    model.causal_mask = torch.ones(cfg.max_seq_len, cfg.max_seq_len, dtype=torch.bool).tril()
    if any(p.is_meta for p in model.parameters()):
        raise RuntimeError("Incomplete Fish checkpoint")
    model = model.to(device=device, dtype=torch.bfloat16).eval()
    with torch.device(device):
        model.setup_caches(max_batch_size=1, max_seq_len=cfg.max_seq_len, dtype=torch.bfloat16)
    codec = fish.load_codec_model(folder / "codec.pth", device, torch.float32)
    return model, codec


def synthesize(batch, device="cpu"):
    torch.set_num_threads(8)
    model, codec = load_models(Path("checkpoints/s2-pro"), device)
    prompts = {}
    for job in batch["jobs"]:
        ref = job["ref"]
        if ref not in prompts:
            prompts[ref] = fish.encode_audio(Path(ref), codec, device).cpu()
        torch.manual_seed(job["seed"])
        print("Fish Speech", job["label"], flush=True)
        results = fish.generate_long(
            model=model, device=device, decode_one_token=fish.decode_one_token_ar,
            text=job["text"], max_new_tokens=job["tokens"],
            prompt_text=[batch["prompt"]], prompt_tokens=[prompts[ref]])
        parts = [r.codes for r in results if r.action == "sample"]
        if not parts:
            print("No audio generated for", job["label"], flush=True)
            continue
        wave = fish.decode_to_audio(torch.cat(parts, dim=1).to(device), codec)
        sf.write(job["file"], wave.cpu().float().numpy(), codec.sample_rate)


if __name__ == "__main__":
    if sys.argv[1] == "--check":
        print("Fish Speech imports ready")
    else:
        synthesize(json.loads(Path(sys.argv[1]).read_text(encoding="utf8")))
