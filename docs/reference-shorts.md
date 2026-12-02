# What viral Roblox story shorts do (reference notes)

Studied frame by frame on 2026-11-29 from the user's references, all from one channel (@SphinxRBLX, 590K subscribers, 1–10M
views per short):
- "This vampire girl wants my blood"
- "This girl could control gravity"
- "My crush has never lost at rock paper scissors"
- "This demon girl wants my daughter"
- "Every girl wants to marry me"

These are notes on technique only. Nothing from those videos is copied into BlockRig.

## Faces: two kinds of character

| | Main character (the narrator, "me") | Cute character (the girl, the crush) |
|---|---|---|
| Head | Classic block head with a **template face**: a Roblox face decal | **Anime dynamic head**: big glossy eyes, coloured irises, tiny mouth, blush |
| What changes | The decal is **swapped once per beat**: wide eyes plus an "o" mouth for shock, sweat drop, squint, deadpan. It holds for the whole line. | The expression holds per beat (shocked "o", nervous "~~~" mouth, smug tongue-out, closed "^^" eyes). On top of it the face is alive. |
| Blinks | No | Every few seconds, sometimes twice in a row |
| Pupils | No | They drift and dart between glances, and look away when shy. |
| Mouth while talking | Stays on the decal's mouth | Opens and closes with the words; the expression stays underneath. |
| Extras | Sweat drop, bandage | Blush that appears for flustered lines, glowing eyes for "scary" |

In BlockRig:
- Main character: `createFace({ images })`, then `face.set(name)` per shot (the `faces: me=shocked` line in story.md).
- Cute character: a dynamic head, driven every frame by `facsLive({ t, expression, words, seed })` (blockrig, facs.js).
  - It returns Roblox FaceControls: the expression plus blinks (`blinkAt`), glances (`gazeAt`) and a talking mouth (`mouthAt`, one open-close per syllable, rounder lips on "o" and "u").
  - The mouth follows the line's word times from the voice step.
  - Give each character their own `seed`, so they don't blink in sync.
  - **One call does all of it:** `liveFace(rig, { mouths, iris, seed })` once, then every frame
    `face.update({ t, clock, expression, words, sees, speaker })` (blockrig/video):
    - **Mouth pictures, lip-synced to the text.** `visemeAt(t, words)` (blockrig) splits each word into its sounds
      and picks a mouth picture per sound (open "A", round "O", happy "D", half-open "E", closed "MBP"...), swapped
      like a 2D animator's mouth chart. Between words the mouth rests on the expression's shape ("~" calm or happy,
      "O" shocked). The pictures are Roblox Creator Store decals named `mouthA`, `mouthO`... in
      assets/manifest.json (`"kind": "decal"`), turned into a set by `mouthSet(roblox.decals)`. A pack missing a
      shape borrows the nearest one (`MOUTH_FALLBACK`), and each shape is sized by its drawn part (`MOUTH_SIZE`).
      The crypto video uses an anime set by "Lightning and darkness".
    - **Eyes that look at what she sees.** Her pupils aim at the speaker, else at whatever in `sees` (other
      characters' heads, props) is most in front of her face (`gazeToward`), with small darts. Nothing in view: her
      own glances. Blinks too.
    - **Painted for flat faces.** Many cute heads paint the whole face as one flat picture: the eyes never blink or
      glance and the jaw opens onto pale skin. `liveFace` paints the blinks, pupils and mouth pictures onto the face
      texture (`paintedFace`); `iris` tints the eyes a vivid colour, like the references' glowing eyes.
    - Pass `clock` (the video's time): a close-up lasts 1.5-2.5 s, and a shot's own clock often cuts before the
      first blink or glance.
  - While she talks, layer `gestures.lookUp` so her face comes up to the camera. A seated character looking down at
    a laptop hides her whole face under the fringe.

## Camera

- **Close-ups dominate.** Most shots are face-level medium close-ups or tighter, with the face in the top half (captions sit below the chin). Wide shots appear only to set a place and last 1–2 s.
- **The camera is never fully still.** It slowly pushes in on the speaker, or drifts sideways a little, like a handheld camera on a slider. A static frame reads as a screenshot.
- **Over the shoulder in conversation.** The listener's head and shoulder, out of focus, fill a third of the frame in the foreground, and the speaker is sharp behind.
- **A slightly low angle** on the cute or threatening character (looking up at her), and eye level or a little high on the main character when he's small or in trouble.
- **Shallow depth of field.** Backgrounds and foreground shoulders are soft, which makes the plastic toys look like miniatures.
- **Moving with the characters.** When someone walks, the camera tracks alongside or behind at their pace instead of panning from a fixed spot.
- **Cuts on every line:** 1–3 s per shot. A beat change ("Three months later…") is a fade to black, or a flat colour card with centred text. For a twist, a glitch or whip cut.
- **Reaction shots.** After a surprising line, cut to the main character's face (the shocked decal) for half a second.

## Body language (the R6 body does the acting)

The faces are small, so the body carries the emotion, with big, readable poses held for the beat:
- **Thinking or smug:** one hand raised to the chin or mouth, head tilted.
- **Shocked:** arms flung out wide, the body leaning back, sometimes a small hop.
- **Panic or "how?!":** both hands up to the face or head.
- **Shy or flustered:** arms in, shoulders up, head down and turned away (with blush and eyes looking aside).
- **Confident:** arms crossed or hands on hips, chest out, chin up.
- **Defeated:** slumped, head down, arms hanging.
- **Clumsy:** falls, trips into the other character, objects dropping.
- **Idle is never dead.** A gentle breathing bob and a small weight shift, even in a "still" pose.
- **Characters face each other and lean in** when talking, not stand side by side facing the camera.

## Light and colour (the cinematic look, the default since 2026-11-30)

From a second reference ("My Hands Can Only Make One Sign", studied 2026-11-30):
- **Warm, directional sunlight** with soft-edged shadows, and shade that is lifted and warm, never black.
- **Hazy air.** The background fades into a warm haze, with light shafts where sun comes through windows.
- **Shallow depth of field.** Sharp on the actor, soft before and behind.
- **A film grade.** Warm highlights, slightly teal deep shade, a gentle contrast curve, a little extra saturation.

In BlockRig these are on by default:
- `blockrig/remotion/post`: `POST_DEFAULTS` has `dof: 3`, `grade: 1` (and `vignette`, 0 because videos draw a 2D one).
  Call `post.focus(camTarget, camera)` every frame. `{ dof: 0, grade: 0 }` is the old flat look.
- `blockrig/video`: `applyHaze(scene, HAZE.indoor | HAZE.dim | HAZE.outdoor)` every frame (the weather's thicker
  fog wins), and `sunbeam(from, to)` for sun through a high window (a soft-shadow spot plus light shafts).
- The template's Video.tsx does all of this, and has soft (PCSS) shadows on for every video.

## Gaps in BlockRig, for later

- **Roblox bodies.** Bodies come from catalog body bundles too: list one in assets/manifest.json as `{ "bundle": <id>, "kind": "body" }` and `npm run roblox` fetches its R15 meshes. Characters wear it through `look(..., body)` in src/cast/characters.ts. **By default everyone wears Roblox's default blocky body, girls too** (the user's choice, 2026-11-30: the viral shorts' look): Roblox's own default blocky R15 avatar: `"blocky": { "kind": "default" }` in assets/manifest.json takes its character model, classic head mesh, default face and compositing meshes from the Roblox install and fetches its 15 body meshes. Clothing is composited through Roblox's compositing meshes, and the cast's rigs are `strict` (every part a Roblox mesh). A body bundle (ROBLOX Boy 109, ROBLOX Girl 108, Woman, Rthro...) only when a character names one. The Lineup composition shows every downloaded `test...` body (Woman, Man, Rthro Casey, Junkbot, a UGC doll) for checking new body types. Links for many files at once come in through `npm run roblox -- receive` (the browser step submits a form to it).
- **Roblox props and pictures.** Props come from the Creator Store too ("kind": "map" in assets/manifest.json, placed by
  `robloxProp(rb, lib, name, { height | width | longest }, fallback)` in the crypto example's src/world/World.ts): the
  crypto video's laptops, trophy, gaming chairs and phone are Creator Store models, and its wall posters are Creator Store
  decals ("kind": "decal", `decalPoster`). Pick models built from MeshParts: unions (CSG) draw as boxes (a trophy cup
  came out as a block). Skip real brands and franchise art (a "trophy" turned out to be the FIFA World Cup). Free CC0
  packs (Kenney furniture, city kits) fill the rest; only story text (screens, signs, scoreboards) is drawn.
- **Roblox animations.** Videos can use real Roblox animations instead of hand-made clips: list them in assets/manifest.json as `"kind": "animation"` (an Animation asset, an emote or an animation pack item; `"loop": false` for one-shot emotes), and `npm run roblox` fetches them. The cast loader turns them into clips with `robloxClip`. **Prefer Roblox animations to hand-made clips** (the user's choice, 2026-11-30): the crypto video swaps every clip that has a Roblox match by name (`ROBLOX_FOR` in src/direction/performance.ts): Roblox's default walk, idle and sit, the /e point, cheer and dance emotes, and catalog emotes for typing, shocked, hands to the face, crossed arms, thinking, shy and sad. Emotes over a seated character move only the upper body (`maskClip`); in close-ups the shock moves only the arms so the face stays on the camera. Our own clips remain the fallback, and for actions Roblox has no animation for (phone to the ear, holding a cup, carrying).
- **Gesture clips.** `clips` has idle, wave, showtime, run, card, victory and toolHold. Missing: chinThink, handsToFace, armsOut (shock), crossArms, handsOnHips, shy, slump, point.
- **Camera helpers.** `src/video/camera.js` has move, pushIn, orbit, follow, lowAngle and topDown, and applyCamera takes `roll`. Missing: overShoulder, a slow handheld drift on every hold, a tracking shot beside a walker, and depth of field / foreground blur.
- **Transitions.** Fade to black and a "time-skip" colour card.
- **A cute anime dynamic head** in the cast. BlockRig can already pose one (rig.faceControls); a video needs a dynamic head asset fetched through the template's assets skill (`npm run roblox`).
