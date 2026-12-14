# Capture the Fineshyt

An English, vertical Christmas short made from the [BlockRig template](../template). Santa finds an unusual wish on the Christmas CTF list. Kai has his own answer to what CTF stands for. Contains strong language.

## Render locally

Run from this folder with Node, FFmpeg and the parent BlockRig checkout. Use the template's [asset workflow](../template/.agents/skills/assets/SKILL.md) to prepare the local cast. The short uses the classic R15 body, catalog hair and reaction decals. Place the original 576 × 1280 screenshot at `assets/brands/santa-meme.jpg`. That file, imported assets, generated voices and video stay local.

```sh
npm install
npm run assets
npm run roblox
npm run voice
npm run cinematic -- --preview --quality cinematic
npm run cinematic -- --quality cinematic
```

The snow sequence uses the same [Aura Farming edit](https://www.youtube.com/watch?v=Y2_gApid9L4) as the CTF short. The [mix script](scripts/aurora-mix.mjs) reads a local copy at `../ctf/out/amv/insvnia.webm` with the drop at 17.30 seconds. A first setup without that file uses a synthesized guide. Run `npm run soundtrack` to replace the guide once the recording is available. This preserves the voice takes.

The full pass checks staging and exports `out/santa-ctf-cinematic-hq-film.mp4`. Run `npm run refine` to compare the cast before and after automatic fitting in the dialogue shots. Use `npm run studio` to scrub the timeline in Story.

## Edit the short

- [Story](docs/story.md) sets the English dialogue, captions and shot lengths. Regenerate the voice after changing dialogue.
- [Audio](docs/audio.md) sets the voices and music sections. The [pickup script](scripts/pickup.mjs) records Santa’s first four lines directly with the base voice and checks the words. Kai uses BlockRig’s default `am_adam` narrator. Santa uses `af_bella` at natural pitch for both her shocked reading and her softer “Ara ara” delivery. [Foley](scripts/foley.mjs) cues the paper, keyboard and score chime.
- [Workshop](src/world/Workshop.ts) builds the set, meme print, laptop and floating hearts.
- [Direction](src/direction/Christmas.ts) animates the actors and props and chooses the camera for each shot. [Snowy park](src/world/Aurora.ts) and [dance direction](src/direction/Aurora.ts) stage the lap reveal, first-person run and twirl, and the final duet. [Video](src/Video.tsx) handles lighting, focus, review and captions.
