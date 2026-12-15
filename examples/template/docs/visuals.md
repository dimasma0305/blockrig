# Visuals: the look bible

PhysicsLab uses a slate test platform, a half-stud reference grid, brass moving parts and turquoise supports. Simple beveled shapes match the solver sizes so contacts are readable. Distinct color bands show spin. Use a dedicated R15 test rig for ragdoll playback and a pinned fabric swatch to show the direction of a gust.

For shots with physical interaction, rehearse the contacts in studs before adding the final materials. Use simple boxes and spheres for the simulation tests so the contact point, center of mass and clearance can be measured. Keep rendered characters on their authored marks unless a shot calls for a ragdoll.

Break wet reflections into patches on the pavement. Start the ripples when a streak hits an exposed surface. Keep the small shower under its own cloud. Sheltering surfaces include houses and people. Let the pane behind the bedroom blinds catch moisture during rainy shots.

Let tree crowns, their outer leaves and Kenney Nature Kit grass move in one breeze. Use folded procedural leaves anchored to the faceted clumps because the kit has no individual leaf for that surface. Move Kenney clouds across the sky with the breeze. Keep dust sparse and visible only outdoors in dry air.

Size street props relative to a standing adult. Keep the same scale when the camera cuts to a child. Offset each actor's breathing, head turns and loose accessories. Let dynamic eyes find a target first. In the opening, retime the existing walk to place alternating feet on the eighth notes of the 94 BPM score. Keep the dog in step beside the hero. For distance-driven steps, use each rig's own sole height and shift its weight over the planted foot.

What the video looks like. The code follows this file; when the look changes, change it here first.

Keep the facets on the trees and the blocky faces. Let sunlight through the green edges of the canopy and soften the shadow edge on exposed skin. Darken porous surfaces as rain collects and keep the blue in the shade subtle.

Fit slatted blinds to the window in the Kenney bedroom and add a working keyboard to its desk. The slats fit the opening and the keyboard supports individual presses, so use BlockRig geometry for both. Keep the imported Toolbox room intact. Give the exterior porch fixture a small fitted metal housing with rounded edges around the existing light.

Use Poly Haven denim normal and roughness maps on cloth in close-ups. Keep the original shirts and pants as the colour layer. Leave heads, hands and shoes smooth.

Retain the Kenney Road Kit crossing. A Kenney taxi drives along the open lane beyond the dog and walkers. Use fitted curb stones and inset grilles along the asphalt. The road kit lacks individual drain and curb parts for the existing street width. Size this BlockRig trim to the sidewalk step.

## Format

- 1080×1920, 60 fps, H.264 CRF 18. Captions at 62% of the height (debug overlay shows the band).
- Keep faces and key action out of the app zones: right 14% (buttons), bottom 16% (caption, username), top 7%.
- Cut every 1–3 s; vary the angle each cut (wide, close, low, top-down, over the shoulder).

## Palette and grade

Keep the forked lightning and its falling sparks fixed at the edge of the house for both strikes. Let the first thunderclap send a faint lens ripple through the wide shot. Anchor the distortion above the house. Keep the characters readable, and clear the lens before the next line.

- Bright, saturated Roblox colours by day; cool blue-grey in storms; warm orange at golden hour.
- Use the ACES post pass. In the bedroom, pull focus from the sister to the hero as he reacts.
- One accent colour per character, repeated in clothes, hair and props.

## Cast

Keep the original classic body and Roblox faces. The template calls the BlockRig extras `faceDecalFit` and `createVisualRefiner` after dressing, before hair motion. Pass mounted meshes in `hair`, `headwear` and expression sets in `faces`. Mark blush stickers in `cheeks`. The refiner samples head-local triangles and texture alpha. It estimates eye height, seats crown accessories, lifts bangs and returns redundant overlays from `expression(name)` for the visible set to omit. Use `locks` for deliberately placed accessories. Keep the underlying assets unchanged.

Sample a fresh pose each frame. Run `refineView(actor, camera, frame)` once after final camera placement. For a deliberate hand contact pass `{ lockedArms: ["Right"] }` as the fourth argument. Set `protectFace: false` for intentional face coverage. Head clearance still applies. Arm boxes and a head sphere approximate contact. R6 gets diagnostics only for arms. Side and rear views can have zero visible samples. The checks cannot guarantee every strand, facial style or camera angle is clear.

Run `npm run refine` with the local Roblox cast to compare original welds and automatic fitting on Mika and BodyBoard in `out/refine/index.html`. Inspect `out/refine/report.json` for coverage fractions, sticker displacement in studs, joint changes in radians and remaining warnings. Static hair checks span expressions. Camera samples measure the current view. Use `PROPS='{"visualAudit":true}' LOGS=1 npm run stills -- s01` to inspect a shot. Add `"refine":false` to those props for an unadjusted baseline.

| Id | Preset | Body | Clothes | Hair / accessories | Accent | Default face |
|---|---|---|---|---|---|---|
| hero | – | Roblox default blocky avatar, kid scale | teal hoodie "{ }", jeans | messy brown hair | teal #19e3c4 | happy |
| sister | – | Roblox default blocky avatar, kid scale | pink tee "★", shorts | pigtails with yellow ties | pink #ff7eb6 | angry |
| neighbours (4) | – | Roblox default blocky avatar | tees / hoodies, seeded | mixed styles | seeded | neutral |

Preset: a ready-made character from `CHARACTER_PRESETS` (blockrig/video; `fox-baddie`, `popular-girl`, `grandpa`,
`baby`, `superhero`, `dog`...), built by src/cast/presets.ts; the other columns of its row override its face and
accent. "–": built by hand in src/cast/characters.ts. See every preset: `npm run stills -- --comp PresetLineup`.

Every character needs: a body shape, drawn Shirt/Pants, hair or headwear, and one prop or accent. A plain block body looks unfinished.

**Resting expressions.** Keep `neutral` as the story cue for each character's own resting expression. Choose a raised brow for the hero, blue eyes with blush for the sister, a rosy smile for Peach, and a chiseled grin for Ace. Keep the dramatic reactions for specific beats. The `beaming`, `freckles`, `rockstar`, `raisedbrow`, `chiseled`, `rosy` and `shades` Decals are from the AltiWyre pack below. Run `npm run faces` to register the local selections. A missing pack uses Roblox accessories.

**Classic characters.** Use the Roblox `blocky` R15 body and classic head for every starter look. Run `npm run roblox` for the wardrobe and avatar. Compare the five outfits in Studio's **BodyBoard** or run `npm run stills -- --comp BodyBoard`.

| Style | Wardrobe |
|---|---|
| `mika` | Flowy blonde hair, white fox ears, lilac sailor cardigan, berry ribbon and pleats |
| `peach` | Pink twin tails, plaid and light denim |
| `skater` | Tousled black hair and denim hoodie |
| `pop` | Headphones and purple flames |
| `midnight` | Long hair, black jacket and boots |
| `ace` | Short hair, black shirt and chain |

**Mika.** Open the `Mika` composition in Studio, or render portraits with `npm run stills -- --comp Mika 0 36 56 92`. Her `foxGirlHair`, `whiteFoxEars` and face accessories come from the Roblox manifest. Her matching school outfit is original classic clothing from `mikaUniform`. For the pout, run `npm run faces` to register AltiWyre's MS40 mouth. Without it the preview uses the embarrassed expression.

Assign a style in `storyStyles` in `src/cast/characters.ts`, for example `{ sister: "peach", hero: "skater" }`. Unassigned roles keep the starter wardrobe.

Only for an explicitly requested alternate body, use `npm run bodies` with the face pack's Open Cloud key. On Windows, `npm run bodies -- --setup` sets up a new key. Set the chosen style's `body` in `BODY_STYLES` to `girlBody`, `boyBody`, `womanBody` or `manBody`. Check the new height, ground contact and framing before rendering.

**Starter cast.** These are keys in `assets/manifest.json` under `roblox`. The default cast uses face accessories on blocky avatars. Dynamic heads are a separate option. See [facial acting](references.md#facial-acting) for the reference frames.

| Role | Hair | Shirt and pants | Face set in `src/cast/characters.ts` |
|---|---|---|---|
| hero | `heroHair` | `heroShirt`, `heroPants` | boy |
| sister | `sisterHair` | `sisterShirt`, `sisterPants` | girl |
| neighbours 0–3 | `n0Hair` through `n3Hair` | matching `n0Shirt`, `n0Pants` etc. | alternating boy and girl |

**Comic reactions.** [The reaction list](../assets/reactions.json) maps story names to Roblox accessories or Creator Store decals in [the manifest](../assets/manifest.json). Use `- faces: hero=gasp, sister=deadpan` in a shot. A full-face decal replaces the visible accessories. A mouth decal may name a paired Roblox eye accessory in `eyes`, as in the `pout` reaction. If the preferred item is missing, use the installed pack decal named by `alternate`, then the listed Roblox fallback and finally the neutral accessory set. A dynamic head uses its own FaceControls vocabulary. Keep the downloaded files in the ignored Roblox folder.

**[AltiWyre's Face Pack](https://create.roblox.com/store/asset/6557969904/AltiWyres-Face-Pack)** is a Creator Store model. Its manifest key is `altiWyre`. Keep the model, index and texture images under the ignored `assets/roblox/` folder.

1. In your personal [Roblox Creator Dashboard](https://create.roblox.com/dashboard/credentials?activeTab=ApiKeysTab), choose **Create API Key**. Name it BlockRig. Under **Access Permissions**, select API system `legacy-asset` and only the `manage` operation for [Asset Delivery](https://devforum.roblox.com/t/creator-action-required-new-asset-delivery-api-endpoints-for-community-tools/3574403). Set an expiration and optionally restrict your IP, then choose **Save & Generate key**.
2. In a Windows terminal inside the video project, run `npm run faces:setup`. Paste the key into the hidden prompt and press Enter. This starts the download and stores the key encrypted for your Windows account at `%LOCALAPPDATA%\BlockRig\roblox-open-cloud.dpapi`. Run setup again to replace it. Delete that file to forget it locally or revoke the key on Roblox. Never paste a key into chat or project files.
3. On any platform you can instead provide `ROBLOX_API_KEY` through your environment and run `npm run faces`. The environment takes precedence over the saved key. Downloads resume from the local cache. Roblox may deny individual images even when the model is accessible.
4. Open `assets/roblox/altiWyre/gallery.html` during the download and refresh it to see each new batch. Search by name or ID. Copy the exact `altiWyre/<textureId>` from a card into a reaction's `item` in `assets/reactions.json`. Keep its fallback. Run `npm run faces` again to register the selection, then `npm run docs`. Check the selected face on both leads and credit AltiWyre. Do not reupload the model.

The browser workflow still works without a key. Run `npm run roblox`, pick items from `assets/roblox/altiWyre/index.json` and repeat for their images. Both workflows prefer a Studio export at `assets/roblox/altiWyre.rbxm` or `assets/roblox/altiWyre.rbxmx` if present.

Run `npm run stills -- --comp FaceBoard 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21` to check the starter reactions on the hero (6–13) and sister (14–21). Resolve red missing labels before using a reaction in a shot.

Run `npm run stills -- --comp FaceBoard 0 1 2 3 4 5` with the downloaded cast. Compare the same head at the same scale across four expressions per frame. Frames 0–2 show the hero and 3–5 the sister. A shared face can work for related moods. For a visible change, choose two distinct sets or give the second beat a different pose. Keep the two leads' fringes above their eyes. Check automatic hair clearance with cast shadows off. Use the open smile for the hero's grin. Check that the blush sits below the eyes and appears only once. Keep the sister's anger mark for the strongest reaction. In the denial close-up, move from `embarrassed` to `grin` as he says “not”.

## Locations

| Id | What | Built from |
|---|---|---|
| street | suburban street: houses set back behind lawns, picket fences, trees, planters, street lights, a stop sign, parked cars; clouds and birds overhead; a dog | Kenney City Kit Suburban (`building-type-*`, `fence`, `tree-*`, `planter`), City Kit Roads (`road-straight`, `road-crossing`, `light-curved`, `road-sign-stop`), Car Kit (`sedan`, `suv`, `taxi`), Kenney platformer `cloud`; poly.pizza bird (CC-BY, credit) and Shiba Inu (Quaternius, CC0, animated). The hero's house is the third on the right; its yard has no fence |
| bedroom | kid's bedroom, open towards the camera | Kenney Furniture Kit: `wall`, `wallWindow`, `bedSingle`, `pillow`, `bear`, `sideTable`, `lampRoundTable`, `desk`, `computerScreen`, `chairDesk`, `bookcaseOpen`, `books`, `rugRectangle`, `pottedPlant` |

All of them: `src/world/assets.ts` (names → files), `assets/manifest.json` (sources), `assets/credits.json` (licences).

## Materials and textures

Downloaded models bring their own textures (Kenney colour maps). Large surfaces use CC0 PBR sets:

| Surface | Texture | Source |
|---|---|---|
| road | Kenney road tiles (markings included) | City Kit Roads |
| porch light | amber shaft through the rain at the front door | code |
| sidewalks, front paths | `concrete` with soft foot shadows, warm bounce and wet reflections on the near sidewalk | Poly Haven `brushed_concrete` |
| lawns, ground | `grass` | ambientCG `Grass004` |
| bedroom floor | `planks` | Poly Haven `brown_planks_04` |
| sky and reflections | HDRI per time of day | Poly Haven `kloofendal_48d_partly_cloudy_puresky` (day), `qwantani_dusk_2_puresky` (golden), `overcast_soil_puresky` (storm), `rogland_clear_night` (night) |

Code-built fallbacks (`src/kit/structures.ts`, `src/kit/textures.ts`) are not used in this video.

## Weather and time of day

Set per shot in docs/story.md (`weather:`, `time:`; `a -> b` changes across the shot).

| Preset | Rain | Snow | Fog | Wet ground | Wind | Lightning |
|---|---|---|---|---|---|---|
| clear | – | – | – | – | – | – |
| drizzle | light | – | light | half | – | – |
| rain | heavy | – | some | full | light | – |
| storm | full | – | heavy | full | strong | strikes |
| snow / blizzard | – | yes | some / heavy | – | light / strong | – |

Times: day, golden, dusk, night, storm: each picks its HDRI sky (background + reflections); the sun light follows the time for shadows. Rain, splashes, lightning, fog and wet ground are code (they follow the camera).

## Camera language

- Hook shot: high and wide, moving. Reaction shots: close, still, after the line lands.
- Aim a little below a head when something floats above it, or captions cover the face.
- Never put the camera inside a model or behind a crowd that hides the hero; check with stills.

**Roblox version**: free Toolbox maps replace two kit locations (src/world/World.ts).

| Id | Map | Placed |
|---|---|---|
| bedroom | "Random Bedroom" (9659331819): bed, gaming desk, chair, clothes rack, shelves | floor centre on the bedroom location; the hero sits on the `BigBed`'s long side; the wide shot looks from the door corner |
| street, hero's house | "Suburban House" (317197851): two storeys, flower beds, front door, garage, back-yard pool | driveway end on the sidewalk edge of the hero's lot, front to the road; the kit models in its footprint are removed |

## Performance and focus

Start with measured word times. Use a small preparation, turn and settle on idle characters. Leave planted feet and objects in hands locked. Let the camera and highlight arrive with the key word. Keep the light on faces when the background darkens. Verify text and gestures in the same frame as the audio cue.
