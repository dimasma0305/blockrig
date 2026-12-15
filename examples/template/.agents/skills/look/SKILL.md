---
name: look
description: Design and build the cast - whole Roblox avatars from packs by id (body packages, dynamic heads, outfits, animation packs), BlockRig bodies, drawn Shirt/Pants templates, layered hair, hats, glasses, headphones, backpacks, held props, faces. Use whenever a character looks plain, needs new clothes, hair or a whole new avatar, or a new character is added; check with the Lineup composition.
---

# Look: characters that are never plain

For flat anime expressions, register `animeMorphPlugin` on the project GLTFLoader before loading. Inspect `actor.morphNames` for model-specific brow, eyelid and mouth shapes. Use `actor.pose({morphs})` to separate these controls. Keep smiles and blinks from adding two full closures. Check a silent contact sheet for a clear change of emotion.

For a requested VRM anime cast, follow [the anime guide](../blockrig-api/references/anime.md). Register three-vrm in the project, light the imported MToon materials and verify a neutral portrait and a blink before dressing the set.

Use [characters and animation](../blockrig-api/references/characters.md) for rig methods, body parts, garments, face controls and clips. Check the head and attachment fit in Lineup after changing the body.

Use the [automatic character fit](../../../docs/visuals.md#cast) before adjusting individual offsets. Fit mounted Roblox meshes before capturing loose motion, and preserve intentional placements with locks. Run `npm run refine` when changing the cast.

## Choose a body and wardrobe

Check the [template styles](../../../docs/visuals.md#cast) first. Keep the classic blocky Roblox R15 body and vary the outfit, face, hair and pose. Only use `npm run bodies` for alternate torso and limb bundles when requested. Compare the actors on BodyBoard and assign the chosen looks in `storyStyles`. Preserve the classic head for face decals. Recheck staging after a height change. Keep all Roblox downloads local.

For a custom garment, test coverage in bind-pose space with `occluder` and `coveredTriangles` before hiding any body surface. For glasses, `paintedFace` already calls `fitEyewear`. Pass normalized eye centres directly only when building a custom face layer.

## Avatars from whole Roblox packs

Build a character from a whole Roblox pack by its id instead of item by item: a body package, a dynamic head with
its mood, an outfit bundle, an animation pack, or any single catalog item.

1. Find the id on the Roblox site: `roblox.com/bundles/<id>/...` is a bundle (`bundle:<id>`), `roblox.com/catalog/<id>/...`
   an item (`asset:<id>`), `roblox.com/users/<id>/profile` a player whose whole avatar you want (`user:<id>`, or
   `user:<username>`), and an outfit id `outfit:<id>`. A body package bundle (Korblox Deathspeaker 192) or a player's
   avatar brings its body colours and scales too. Free official ones: Man Face 949, Woman Face 948, Rthro Animation Package 356, Stylish
   Animation Pack 83. Bundle contents are public: `https://catalog.roblox.com/v1/bundles/<id>/details`.
2. `npm run pack -- bundle:<id> <name>` (assets skill, "Whole Roblox packs by id"): cached once on this machine,
   reused by every video, copied into the git-ignored `assets/roblox/packs/`.
3. In `src/cast/`: `const packs = usePacks()` (src/cast/packs.ts), then
   - a whole avatar: `rigFromPack(packs.boy, { outline: 0.035, shadows: true, bodyColors })`: its body parts, head
     (a dynamic head keeps its FaceControls expressions), accessories (layered clothing fitted to the body through its
     cages, rigid ones on their attachments) and classic clothing;
   - mix and match: build the rig from one pack, then `wearPack(rig, packs.outfit)` for another pack's accessories
     and clothing; your own `clothing` / `bodyParts` options win over the pack's;
   - Roblox's own movement: `packs.rthro.clip("idle" | "walk" | "run" | "jump" | "fall" | "climb" | "swim")` as a
     layer in `act()` / `poseAt` (the heaviest clip of the slot; `packs.rthro.clips.idle` lists them all);
     a dynamic head's mood is `packs.boy.clip("mood")`.
4. Look at it before using it: Sandbox (`clip: "rthro:run"`, review skill) and `npm run stills -- --comp Lineup`.
5. Still `avatarAmbient(rig.object)` on every character, and the skin set to the face plate colour when a face
   accessory paints one (below).

Fantasy bundles (knights, aliens, animal people) read as "not Roblox" to the user even when official; pick
everyday story-channel looks (rejected ids: assets skill, references/known-ids.md).

A pack that comes back with "Authentication required" needs the user signed in to roblox.com in the browser pane.
Packs are Roblox's and their creators': the files never go in git (the cache lives in the user's home folder).

**Assets first:** whole packs (above), or real Roblox items from the catalog one by one (`assets` skill): dynamic heads (Man Face,
Woman Face) whose expressions come from FaceControls (`facsExpression("sad")`), free
official hair, classic shirts and pants. `npm run roblox`; renders use them by default. The drawn wardrobe and procedural hair below are the fallback for videos
that will be published or committed, where catalog items can't be used.

## Presets first

For a common type of character, name a ready-made preset in the Cast table's Preset column instead of building one
(`blockrig/video` `CHARACTER_PRESETS`): `boy`, `girl`, `nerd`, `teen-boy`, `teen-girl`, `popular-boy`, `popular-girl`,
`cute-girl`, `fox-girl`, `fox-baddie`, `noob`, `dad`, `mom`, `grandpa`, `grandma`, `baby`, `superhero`, `superheroine`,
`supervillain`, `dog`. Default face, Pose, Skin and Accent columns override the preset; "–" means the video builds that
character itself.

| Id | Preset | Default face | Accent |
|---|---|---|---|
| vixen | fox-baddie | smug | #ff7b00 |

`npm run docs` copies the rows into story.json (`story.cast`, checked: unknown presets and faces fail);
`buildPresets(story.cast, rb, lib)` (src/cast/presets.ts) gives `{ people, pets }` by id, and each person's `preset.face`
and `pose` clip are its defaults for `act()`. See them all: `npm run stills -- --comp PresetLineup`. Presets use the
manifest's catalog items where they name them (hair, clothes, faces, fox ears and kitsune tails, capes, glasses, the
bow, the pacifier, grey hair). The rest (masks, the cane, some outfits) are drawn stand-ins until a catalog item is
found: follow the `roblox-items` skill (any price, premium UGC included) and add it under the preset's key.
Pets are glTF models (no rig).

## Building a character

A bare rig is flat-coloured blocks. Every character gets five layers (all in `src/cast/`), recorded in the Cast
table of `docs/visuals.md` first.

1. **Body** — Roblox's own default blocky R15 avatar for everyone, girls too: `"blocky": { "kind": "default" }` in assets/manifest.json (its body meshes, classic head and clothing compositing, from the Roblox install and asset delivery; `npm run roblox`). `person()` builds it `strict`, so a part BlockRig would draw itself is an error, not a stand-in. Kids: Roblox body scales (`scale: { height: 0.9, width: 0.75, depth: 0.75 }`), not other shapes. A catalog body (`"kind": "body"`, ROBLOX Girl, Rthro...) only for a character that asks for one. Skin tones from `SKINS`. (Without Roblox items, `--no-roblox`, the drawn blocky fallback stands in.)
2. **Clothes as Roblox templates** — `src/cast/wardrobe.ts` paints 585×559 Shirt/Pants canvases (`clothing: { shirt, pants }`), composited by BlockRig like Roblox. Garments: `hoodie(base, accent, logo, seed, back)`, `teamJacket`, `chefJacket`, `uniformShirt`, `tee(base, print)`, `crop`, `jacket`, `polo`, `cardigan`, `onesie`, `suit`, `cargo`, `jeans`, `shorts`, `skirt`, `slacks`, `tights`, `onesiePants`; `shoes()` draws sneakers. Shade and grain every face; flat fills look untextured.
3. **Hair** — `hair(style, colour, { streak, seed, tie })`: messy, swept, spiky, slick, pigtails, bun, afro, buzz. Root-to-tip gradient + outline. A streak or tie colour = identity.
4. **Accessories by attachment** (as in Roblox) — `rig.attachTo(obj, "HatAttachment" | "HairAttachment" | "FaceFrontAttachment" | "BodyBackAttachment", offset)`: caps, headphones, glasses, visors, backpacks; `foxEars`, `foxTail` (WaistBackAttachment), `cape` (NeckAttachment), `mask`, `bow`, `pacifier`, `cane` (RightGripAttachment).
5. **Held props by weld** — `rig.weld(obj, "RightHand", { c0 })`. Hands reach exact points with `rig.addIKControl({ type: "Position", chainRoot, endEffector, pole })`.

Wrap every prop in `outlined()` so it matches the rig's outline. Layered clothing (`addLayeredClothing`) hides the
body under it automatically (HSR), so nothing pokes through.

## Faces

Roblox faces only, with Roblox behaviour: a dynamic head (FaceControls: `facsExpression(name)`), face accessories
(`faceSets`, one set per emotion), or a classic face Decal (`createFace({ images })`: swapping its image is instant).
Use `faces:` in docs/story.md for the main pose and `act()` in performance.ts for the performance. Keep the expression on the head as the camera moves.

For [JakessWorld's reference](https://www.youtube.com/shorts/I_GV7PBFtCU), compare the two reactions at 0:23 and the side-eye at 1:15. Aim for contrasting eye openings, brow angles and mouth shapes. Try a restrained listener opposite a shocked speaker. Keep a calm expression through the setup and change it on the reveal. Let a head turn or shoulder drop carry the follow-through. Use a close-up when the mouth or glance makes the joke.

For comic acting, pick a name from [assets/reactions.json](../../../assets/reactions.json). Use only verified Roblox face accessories and Creator Store decals. Check the source ID and creator in the manifest. Keep the images and meshes local. Inspect FaceBoard frames 6–13 for the hero and 14–21 for the sister. Frames 13 and 21 compare the four featured AltiWyre looks. Give each character a resting expression for neutral shots. Pair mouth-only decals with a Roblox `eyes` accessory. Preview the `mika` style separately in the Mika composition. Red labels mean a fallback is showing or the face is missing.

Run `npm run stills -- --comp FaceBoard 0 1 2 3 4 5`. Check the actual rendered combinations before assigning roles. The starter maps several names to the same items. If two beats read alike, change the set or the acting. An overlay such as blush needs a base face. Use the existing accessory, decal or dynamic head path, and keep any additional licensed assets in the project's manifest and local cache.

## Real Roblox items

Hair, heads, faces, clothing and bundles from the catalog can be worn: one by one (`npm run roblox`, `assets` skill)
or as whole packs by id (`npm run pack`, above). Roblox allows them in videos; the files stay out of git.

## Held things (torches, flags, swords, tools)

Hold them the Roblox way, never with a hand-made weld rotation (a hand-rolled rotation held torches backwards):
model the handle +Y up and -Z forward, `rig.equipTool(handle, { grip })` (Humanoid:EquipTool: RightGripAttachment
and Tool.Grip; `grip.pos` is the point of the handle in the fist), and play BlockRig's `clips.toolHold` on top of
the shot's clip (Roblox's "toolnone": right arm forward; only that arm is keyed, so walking still plays). In that
pose the handle stands upright. With the arm hanging, a Roblox grip points the handle backwards: that is why the
pose is needed. Small things carried low (a bucket, a lantern, a sack) are welded to the hand hanging down.

## Checklist

- Distinct silhouette from neighbours (shape, hair, hat). One accent colour across hair, clothes, props.
- Readable at 10 studs. `npm run stills -- --comp Lineup` and look before using a new character.

## The reference look (user's references, 2026-11-27)

Characters, from https://www.youtube.com/shorts/Xd_yEnAdiGo:
- classic blocky bodies, very pale slightly pink skin (girls `#fcf3f0`, boys `#f0cdb0`), detailed layered outfits;
- big fluffy anime hair with bangs and volume, never hiding the eyes;
- 2D anime faces with clear expressions. Change on a thought or reaction. For comic exaggeration, follow the acting notes under Faces above.
  Use Roblox face accessories per emotion (`faceSets`) or a dynamic head. The starter needs Roblox items to show faces.
  Roblox-accurate: face textures are drawn untouched; many paint a face plate in the skin tone they were made for
  (catalog items come in "White" / "Light" versions), so the character's skin is set to that plate colour (measured
  on load, `plate`), as a player wears the face that matches their skin. Most anime "faces" are whole head
  shells (1.2 studs, FaceCenterAttachment) built around the classic head; BlockRig's head has the same shape
  (`HEAD_CORNER`), so separately bought hair and faces fit like a set. A face that floats or shows a second skin tone
  means a shape mismatch: measure the mesh (size, attachment) before blaming the texture;
- evenly lit, like Roblox's strong avatar ambient: `avatarAmbient()` (blockrig/video) on every character, so faces
  stay readable in shade.
Light, sky and surfaces: see the world skill ("The look").
