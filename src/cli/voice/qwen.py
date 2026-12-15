"""Run a local CustomVoice batch once, before the JS Whisper pass."""
import json
import sys
from pathlib import Path

import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel


def main():
    folder, batch = sys.argv[1:]
    gpu = torch.cuda.is_available()
    device = "cuda:0" if gpu else "cpu"
    dtype = torch.bfloat16 if gpu and torch.cuda.is_bf16_supported() else torch.float32
    model = Qwen3TTSModel.from_pretrained(folder, device_map=device, dtype=dtype,
                                         attn_implementation="sdpa", local_files_only=True)
    supported = {s.lower() for s in model.get_supported_speakers()}
    print("Qwen3-TTS CustomVoice", device, sorted(supported))
    if batch == "--check":
        return
    jobs = json.loads(Path(batch).read_text(encoding="utf-8"))
    for job in jobs:
        if job["speaker"].lower() not in supported:
            raise ValueError("Unknown Qwen speaker " + job["speaker"])
    for job in jobs:
        torch.manual_seed(job["seed"])
        wavs, rate = model.generate_custom_voice(
            text=job["text"], language="English", speaker=job["speaker"],
            instruct=job["instruct"], max_new_tokens=job["maxTokens"],
            temperature=job["temperature"])
        target = Path(job["file"])
        tmp = target.with_suffix(".part.wav")
        sf.write(tmp, wavs[0], rate)
        tmp.replace(target)
        print(job["label"], job["speaker"], round(len(wavs[0])/rate, 2), "s")


if __name__ == "__main__":
    main()
