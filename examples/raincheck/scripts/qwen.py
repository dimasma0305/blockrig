"""Local Qwen3-TTS CustomVoice audition. No production WAVs are changed."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import time

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

# https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice
REVISION = "0c0e3051f131929182e2c023b9537f8b1c68adfe"
DIRECTION = {
    "shock": "In English, a bright young adult woman in an anime comedy. Startled, blurt out Wait, pause, then let WHAT shoot up in disbelief. Quick and spontaneous.",
    "palm": "In English, a bright young adult woman in an anime comedy. Say For softly, hesitate in embarrassment, then lift your pitch in disbelief on hand. A deflated little question.",
    "spare": "In English, a bright young adult woman in an anime comedy. Sound flustered and falsely cheerful on the first sentence. Then brighten with triumphant relief, stressing spare.",
    "boast": "In English, a bright young adult woman in an anime comedy. Proud and excited, with a big smile in your voice. Punch windproof like it is a brilliant invention.",
}
BRISK = {
    "shock": "Young adult woman, bright American English. Sound genuinely stunned. A sharp, quick double take.",
    "palm": "Young adult female voice, American English. A short comic question with a little embarrassed upward squeak at the end. Speak quickly and clearly.",
    "spare": "Young adult woman speaking American English. Nervous at first, catch your breath between sentences, then bounce back, trying to sound casually confident.",
    "boast": "Young adult woman with a bright American accent, bursting with pride. Quick and playful, emphasize the invention.",
}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=Path.home()/".venvs/blockrig-bench/qwen/model")
    parser.add_argument("--speakers", nargs="+", default=["Vivian","Serena"])
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--brisk", action="store_true")
    parser.add_argument("--pickups", type=int, nargs="*", default=[])
    parser.add_argument("--selected", action="store_true", help="Recreate the four Vivian takes used for the alternate cut")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    story = json.loads((root/"src/generated/story.json").read_text(encoding="utf-8"))
    lines = {s["id"]:s["narration"] for s in story["shots"] if s["narration"]}
    if not torch.cuda.is_available():
        raise RuntimeError("This audition expects CUDA PyTorch.")
    start = time.monotonic()
    model = Qwen3TTSModel.from_pretrained(str(args.model), device_map="cuda:0",
        dtype=torch.bfloat16, attn_implementation="sdpa", local_files_only=True)
    print("GPU", torch.cuda.get_device_name(), "ready in", round(time.monotonic()-start,2), "seconds")
    supported = {s.lower() for s in model.get_supported_speakers()}
    for speaker in args.speakers:
        if speaker.lower() not in supported:
            raise ValueError(speaker)
    jobs=[(key,instruction,args.seed,args.seed+i) for i,(key,instruction) in enumerate(
        (BRISK if args.brisk else DIRECTION).items())]
    for extra in args.pickups:
        jobs.append(("palm",BRISK["palm"],extra,extra))
    if args.selected:
        args.speakers = ["Vivian"]
        jobs = [(key, BRISK[key] if key == "palm" else DIRECTION[key], 1, seed)
                for key, seed in {"boast":45, "shock":42, "spare":44, "palm":104}.items()]
    for key,instruction,folder_seed,seed in jobs:
        for speaker in args.speakers:
            directory = root / "out/qwen" / f"{speaker.lower()}-{folder_seed}"
            directory.mkdir(parents=True, exist_ok=True)
            file = directory/(key+".wav")
            settings = dict(text=lines[key], language="English", speaker=speaker,
                            instruct=instruction, max_new_tokens=88, temperature=.85)
            recipe = dict(revision=REVISION, seed=seed, settings=settings)
            card = file.with_suffix(".json")
            if file.exists() and card.exists() and json.loads(card.read_text())["recipe"] == recipe:
                continue
            torch.manual_seed(seed)
            begin = time.monotonic()
            wavs,sr = model.generate_custom_voice(**settings)
            audio = wavs[0]
            if len(audio)<sr*.22 or len(audio)>sr*6.7:
                raise RuntimeError(f"Invalid take length {len(audio)/sr:.2f}s for {key}")
            sf.write(file, audio, sr)
            info = dict(recipe=recipe,sample_rate=sr,duration=len(audio)/sr,
                        generation_seconds=round(time.monotonic()-begin,3),
                        sha256=hashlib.sha256(file.read_bytes()).hexdigest())
            card.write_text(json.dumps(info,indent=2))
            print(speaker,key,round(info["duration"],2),"seconds in",info["generation_seconds"],"seconds")
    print("Peak GPU memory allocated", round(torch.cuda.max_memory_allocated()/2**30,2),"GiB")
if __name__ == "__main__":
    main()
