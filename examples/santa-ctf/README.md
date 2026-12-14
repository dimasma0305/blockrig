# Maxed Out Mom

An English, vertical Christmas short made from the [BlockRig template](../template). Kai asks Santa for a CTF teammate with maxed-out motherly instincts. Her first question is whether he's eaten.

## Render locally

Run from this folder with Node, FFmpeg and the parent BlockRig checkout. Use the template's [asset workflow](../template/.agents/skills/assets/SKILL.md) to prepare the local cast. The short uses the classic R15 body, catalog hair and reaction decals. The imported assets, generated voice files and video stay local.

```sh
npm install
npm run assets
npm run roblox
npm run voice
npm run cinematic -- --preview --quality cinematic
npm run cinematic -- --quality cinematic
```

The full pass checks staging and exports `out/santa-ctf-cinematic-hq-film.mp4`. Run `npm run refine` to compare the cast before and after automatic fitting in the dialogue shots. Use `npm run studio` to scrub the timeline in Story.

## Edit the short

- [Story](docs/story.md) sets the English dialogue, captions and shot lengths. Regenerate the voice after changing dialogue.
- [Audio](docs/audio.md) picks the two voices and music sections. [Foley](scripts/foley.mjs) cues the paper, keyboard and score chime.
- [Workshop](src/world/Workshop.ts) builds the set, scroll, laptop and lunch box. Keep the flag text on the card and laptop identical.
- [Direction](src/direction/Christmas.ts) animates the actors and props and chooses the camera for each shot. [Video](src/Video.tsx) handles lighting, focus, review and captions.
