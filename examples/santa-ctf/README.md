# Capture the Fineshyt

An English, vertical Christmas short made from the [BlockRig template](../template). A woman finds an unusual wish on the Christmas CTF list. Kai has his own answer to what CTF stands for. Contains strong language.

## Render locally

Run from this folder with Node, FFmpeg and the parent BlockRig checkout. Use the template's [asset workflow](../template/.agents/skills/assets/SKILL.md) to prepare the local cast. The short uses the classic R15 body, catalog hair and reaction decals. Place the original 576 × 1280 screenshot at `assets/brands/santa-meme.jpg`. That file, imported assets, generated voices and video stay local.

```sh
npm install
npm run assets
npm run roblox
npm run setup-voice
npm run voice
npm run physics
npm run cinematic -- --preview --quality cinematic
npm run cinematic -- --quality cinematic
```

For the Qwen cut, run `npm run check`, `npm run stills` and `npm run collide -- --every 1`. Then use `npm run render -- --stream` followed by `npm run dream:qwen`. The local mix is `out/Capture-the-Fineshyt-Qwen.mp4`. Keep `out/santa-ctf-stream.mp4` for a clean dream.

After rendering, double-click [preview-dream.cmd](preview-dream.cmd) on Windows or run `npm run dream:preview` with Chrome installed and an internet connection. Click **Play dream** to watch the montage alongside the reference Short or **Full film** to include the setup. Leave both windows open and use the animation window to pause or scrub. The Short fades in two beats before the snow. **Song in** starts at 12.25 seconds in that specific Short. This preview leaves the MP4 unchanged.

The [Lost Kitten reference](https://www.youtube.com/shorts/WVKFdpq5w28) inspired the new POV sequence. The standard export keeps the dream free of background music. Add Metric’s song in Shorts, from the first snowy close-up until the frame when she vanishes. Run `npm run dream` for precise times in `out/shorts-music.json`. With a licensed local recording, `npm run dream -- song.wav 0` after the full render mixes a separate `out/santa-ctf-lost-kitten.mp4`. The last argument is the start in seconds within the recording.

The full pass checks staging and exports `out/santa-ctf-cinematic-hq-film.mp4`. Run `npm run refine` to compare the cast before and after automatic fitting in the dialogue shots. Use `npm run studio` to scrub the timeline in Story.

## Edit the short

- [Story](docs/story.md) sets the English dialogue, captions and shot lengths. Regenerate the voice after changing dialogue.
- [Audio](docs/audio.md) sets the voices and music sections. Qwen uses Vivian for the reader and Ryan for Kai. Keep the legacy pickup scripts out of the Qwen run. [Delivery](docs/delivery.json) sets word emphasis in dB. Kai uses BlockRig’s default `am_adam` narrator. Santa uses `af_bella` at natural pitch for both her shocked reading and her softer “Ara ara” delivery. [Foley](scripts/foley.mjs) cues the paper, keyboard and score chime.
- [Workshop](src/world/Workshop.ts) builds the set, meme print, laptop and floating hearts.
- [Direction](src/direction/Christmas.ts) animates the actors and props and chooses the camera for each shot. [Snowy park](src/world/Aurora.ts) and [dance direction](src/direction/Aurora.ts) stage the lap reveal, first-person run and twirl, and a duet and the vanishing hand. [Bridge](src/direction/Bridge.ts) follows Santa on the waterfront. [Wake](src/direction/Wake.ts) brings Kai back to his bedroom. [Video](src/Video.tsx) handles lighting, focus, review and captions.
