---
name: world
description: Build the locations and atmosphere - structure (houses, rooms, streets, props), weather (rain, storm, lightning, snow, fog, wet ground) and time of day (day, golden, dusk, night, storm). Use when a place looks empty or flat, when adding a location, or when the user asks for weather, mood or atmosphere.
---

# World: structure and atmosphere

Use [world and effects](../blockrig-api/references/world.md) for layout, prop selection, maps, lights, screens and weather. Validate occupied footprints in PlanLab and test the finished set with `npm run collide`.

## Assets first

For moving solids, use the shared [physics entry](../blockrig-api/references/physics.md). Bake from authored poses and use the same sampled world transforms for visuals and collision review. Skip the bake for static scenery.

Buildings, roads, lamps, fences, trees, cars, furniture, clouds, birds and skies come from downloaded assets
(`assets` skill: CC0 model kits, Poly Haven HDRI skies with real sun and clouds, PBR textures). Place them with
GLTFLoader inside `delayRender`. The code builders below are the fallback when no asset fits; say why in docs/visuals.md.

```ts
// src/world/assets.ts lists names -> files; Video.tsx loads them (useAssetLibrary) before the canvas mounts
const house = lib.model("building-type-a", { scale: 15 });        // Kenney city kits: 1 unit = 15 studs
const bed = lib.model("bed", { scale: 5.5 });                       // Kenney furniture: ~5.5
const dog = lib.model("dog", { height: 2.6 }); lib.pose(dog, "Walk", local); // fit by size; glTF animation, frame-pure
scene.background = lib.sky("day");                                  // Poly Haven HDRI (also PMREM for reflections)
const grass = lib.pbr("grass", { repeat: [w / 6, d / 6] });         // PBR set at real size
```

**Roblox version (the default when downloaded): free Toolbox maps.** (A Toolbox model can also come as a pack by id:
`npm run pack -- asset:<id> house`; `packs.house.map` is ready for `buildRobloxMap(data, { meshes, images })`.) A house, a room or a street someone built in Roblox looks
more like the reference shorts than any kit. Add it to `assets/manifest.json` (`{ "mapHouseA": { "assetId": 317197851,
"kind": "map" } }`), fetch it with the Roblox loop (`assets` skill), and draw it with `buildRobloxMap` (blockrig/video):
parts, wedges, corner wedges, balls, cylinders, mesh modifiers, MeshParts with their textures, decals, textures and
lights, merged per material, with the CC0 PBR sets for surface detail. Then:

1. `npm run stills -- --comp MapLab <frames>`: each map gets a full orbit (quarter turns show which way a
   house faces) and a look from inside. Read sizes and names off `assets/roblox/<map>/map.json`.
2. Place it in `World.ts` the way `ROBLOX_ROOM` and `ROBLOX_HOUSE` do: anchor a known point (a room's floor centre;
   the end of a house's driveway on the sidewalk edge), turn its front towards the camera or road, remove the kit
   models inside its footprint, and find props with `map.find(/BigBed/)` (a Box3) to stand characters on them.
3. Keep the kit version working: it is what the public render uses.

Supply decoded CSG geometry in `assets.unions` when available. Missing geometry falls back to boxes. A map whose front yard
sits in the hero's spot pushes him into flower beds: anchor the lot edge, not the facade.

**Screens** (phones, laptops, monitors, TVs, billboards): never draw an app by hand. `appDevice("iphone" | "laptop" |
"monitor" | ..., spec)` is a ready device showing a real-looking app (blockrig/video drawApp: chats, social media, terminals,
bug bounty reports, the camera...), `holdDevice(device, rig)` holds it up at a hand, and `appScreenOn(model, spec, facing)`
puts an app on a downloaded model's own display. Every spec is in examples/screens.html.

Calibrate once per set with `const m = humanScale(adultRig)` from `blockrig/video`. Pass `{ height: m(0.95) }` for a waist-high counter. Use the fitted model's `userData.size` for its plan footprint and keep adult scale in shots of children.

Measure an unknown model first: `npx blockrig asset-sizes assets/kenney/<kit>/<model>.glb` (size, animations).
Keep cameras on the inside of fences and hedges, or leave the hero's own lot open.

## Structure fallback (src/kit/structures.ts)

Scale: a character is ~5 studs, a door ~7, a storey ~10. Everything is seeded and textured.

| Builder | Gives you |
|---|---|
| `suburbanStreet({ length, perSide, seed, M })` | road with markings, curbs, sidewalks, lawns, houses set back with paths, fences, mailboxes, trees, bushes, parked cars, lamp posts, power poles and wires, hydrant, bins. Returns `houses[]` with door spots. |
| `house(M, { w, d, floors, wall, wallTex, roof, door, garage, seed })` | walls, gable shingle roof, chimney, door with knob, porch with posts, framed windows with curtains (lit at night), garage |
| `room(M, { w, d, h, wall, floor, floorColour })` | floor, three walls (open side to the camera), ceiling, skirting, window |
| props | `bed`, `tableLamp` (with light), `floorLamp`, `desk` (lit monitor), `chair`, `sofa`, `tv`, `shelf` (books), `rug`, `tree`, `bush`, `fence`, `lampPost`, `mailbox`, `car`, `bench`, `hydrant`, `trashBin`, `powerPole` + `wires` |

Rules: no empty boxes. A street needs layers (road, curb, sidewalk, lawn, fence, house, roofline, sky) and clutter
at character height: budget about a dozen small props per location. Houses get one to three windows per wall: a grid
of windows reads as an office block and the user rejected it. A room needs a bed/sofa, a light source, a rug, something on the walls and a window. Put
locations far apart (`LOCATIONS` in src/world/World.ts) so they never share a frame. New builders go in the kit.

## The look (blockrig/video lighting; user's reference https://www.youtube.com/shorts/wVjP5B-94MM)

A strong warm afternoon sun low enough for long, crisp shadows; a deep blue sky with big bright cumulus (Poly Haven
`kloofendal_48d_partly_cloudy_puresky`); little flat fill, so shadows keep depth; saturated, contrasty colour
(`applyLook(gl)`: ACES Filmic; AgX looked washed out); clear days crisp to the horizon (fog only with weather);
surfaces with real grain and relief (Roblox maps take the PBR set's grain, tinted by the part colour). Every
composition calls `applyLook(gl)`. The sky only shows when the camera looks level or up: shoot low (camera skill).

## Weather (src/kit/weather.ts)

Per shot in docs/story.md: `weather: clear | overcast | fog | drizzle | rain | storm | snow | blizzard`, plus
`lightning 0.3 1.1` (strike times in the shot), numbers to scale (`rain 0.5`), and `a -> b` to change across a shot.

- Use `createPrecipitation` from `blockrig/video` through the kit's `createWeather`. Rain, splash rings and snow stay in world space during camera moves. Set `ground` to the pavement height in studs.
- Wet ground: `applyWetness` makes road/sidewalk/grass darker and shinier; set `wet` with rain.
- Fog: `applyFog` thickens with fog/rain/snow, coloured by the sky.
- Lightning: a light flash in 3D + `LightningFlash` overlay + sky flash; add camera shake on the strike.
- A lone cloud over one character: a second `createWeather({ area: 3 })` updated `at` that spot (see the sample's s07).
- Indoors, weather is switched off (only visible through windows).

## Time of day (blockrig/video lighting)

`time: day | golden | dusk | night | storm` (or `a -> b`): sky gradient dome with sun glow and stars, sun with soft
shadows, sky fill, exposure. Night/overcast lights windows and lamps (`Materials.setNight`).

## Layout: plan in 2D first (blockrig/video `Plan`)

Lay a location out on a flat (x, z) blueprint before anything becomes 3D, so placement follows real rules instead
of hand-tuned offsets:

1. **Zones** (keep-outs): road, crossing, sidewalks, paths and driveways, and a **stage** for every spot where a
   character acts and the cameras stand (the hero's lawn and the ground between it and the road). Nothing is placed
   on a zone unless `except` names it (cars on the road, lamps on the sidewalk).
2. **Areas**: lots, yards, rooms: where things may go.
3. **Footprints**, biggest first: `plan.place(name, rect(x, z, w, d, angle))` returns false when it would overlap,
   so the kit house, tree or car is simply not added. A Roblox map reserves its whole lot (`force`), and the kit
   models around it make room on their own.
4. **Fillers**: `plan.scatter(yard, { count, radius, gap, rng })` for trees and bushes, `plan.along(a, b, step)` for
   fences, hedges and lamps (gaps appear where paths and the stage are).

`world.plan.conflicts()` lists overlaps that were forced; PlanLab (`npm run stills -- --comp PlanLab 0 1`, add
`ROBLOX=0` for the all-original cut) draws every zone and footprint over the real street from above. Adding a location:
give it its own plan and a stage for each of its shots.

## Real-world light balance (LOOK in blockrig/video lighting)

Shadows only read like the real world when the sun is several times brighter than the light that fills the shade.
In three.js that fill (the environment map, the hemisphere light, the characters' self-light) is not blocked by
objects, so it lights shadows nearly as much as open ground and they look shallow and washed out (the user's
words). `LOOK` keeps it low for every scene: `env: 0.3` (scene.environmentIntensity), `fill: 0.3` (hemisphere),
`avatar: 0.05` (characters' self-light), `sun: 1.6`. Shaded sides of faces and bodies go clearly darker and cast
shadows show solidly on the ground. Lights that should throw shadows at night (fires, torches) need their own:
the vfx skill.

## Sun shadows to the horizon (src/kit/cascades.ts, three's CSM)

One shadow map covers one box around the camera; everything outside it has no shadow, and wide shots look flat
(the user: "so many objects don't have correct shadows"). The world uses cascaded shadow maps: three cascades,
sharp up close and coarser far away, following the camera to 700 studs. They replace the sun's own shadow and patch
every lit material as it appears (`createCascades` in buildWorld's update). Every shadow-worthy thing must still
`castShadow` (downloaded models, Roblox maps, instanced trees and characters do) and the ground `receiveShadow`.
Cost: the shadow pass runs once per cascade; with fire shadows a night shot can take twice as long (40 -> 79 s per
180 frames). Checking: wide shots in stills should show a shadow under every tree, house and person.

## Lighting presets (src/kit/lightRig.tsx, drei)

By default the sky photo (HDRI) lights each scene. For a shot that needs a mood, name a preset in docs/story.md
(`- light: golden`): its image-based light is made of glowing shapes (drei `<Lightformer>`s rendered once into an
environment map) instead of the photo, and the whole video gets contact-hardening soft shadows (`<SoftShadows>`,
PCSS: sharp where a foot meets the ground, soft further away). Presets:

| Preset | For |
|---|---|
| day | bright Roblox afternoon: white sky softbox, blue fill, warm ground bounce |
| golden | late afternoon: low warm strip, little blue fill, warm rim |
| night | moonlit blue top, cool moon rim, orange firelight from low on one side |
| indoor | rooms: warm ceiling softbox, cool window, dark walls |
| studio | close-ups: big soft key, dim fill, bright rim |

Keep the shot's `time:` consistent with it (the sun and exposure still come from `time:`). Try presets in the
Sandbox first (`light` prop, `soft` for the soft shadows). Add a preset by adding an entry to `LIGHT_PRESETS` and to
the list in blockrig/src/cli/docs.mjs. Both are frame-pure (the environment renders once, the PCSS noise depends on the pixel).

## Ground layers: never two surfaces at one height (blockrig/video `layer`)

Flat ground pieces that lie on each other (grass, a field of soil, a road, a square, burnt ground) flicker when two
share a height: the depth buffer can't tell which is on top, worse at a distance (a forest floor and the soil beside
it flickered under the kids in a sawit-video shot). Every flat ground goes through `layer(mesh, n)`: 0 is the base
grass, higher numbers draw on top (a road over a field: road 2, field 1). It sets the height step and a polygon
offset, which wins at any distance. `checkGround(root)` at the end of buildWorld throws if two overlapping surfaces
share a layer, so the render fails with the two names instead of flickering. The camera near plane is 0.3 (not 0.1)
for the same reason: depth precision.

## Check

`npm run stills -- --comp WeatherLab 0` (and other frames) for weather; PlanLab for the layout; stills of every
outdoor shot; then `npm run collide` (review skill): it finds cameras inside walls, faces hidden behind trees or
poles, and characters inside props or floating.

## Roblox maps: unions (learned on the nasa video)

Only unions without decoded geometry use fallback boxes. An L-shaped desk top became one 13 x 12 stud slab that covered the
chair, so the hero sat through the desk in every shot. `buildRobloxMap` now handles that case itself: a desk or table
top union that furniture pokes up through is trimmed to the largest rectangle clear of it (the console says
"trimmed ... Desk/Union"; `map.dropped` lists them with their stand-ins; `unions: "skip"` or `"box"` to change it).
Other unions (walls, roofs, dormers) stay boxes: if one still covers the acting area, `skip` it and draw a simple
box where the real shape is. `npm run collide` names them ("inside Desk/Union").
Keep the cushion in the probed solids. The torso check excludes the seat under the hips. With `seatLegs: true` the probe separately tests lower legs and boots against that supporting collider. Derive the world edge and outward normal for `fitSeat` from the same seat geometry.

Include furniture, rails, handheld props and moving solids in `guardBodies`. Give each solid a meaningful name. Use live transforms for moving objects. A conservative box can fill a hollow or curved prop, so supply separate solid pieces where needed. Check all actors together. Limit deliberate contact by part, counterpart, shot and depth.

## Render speed: lights per place

Every light costs every pixel of every material, wherever it is. With five places each lit by its own lamps, all of
them were shading every frame. Switch each place's lights on only while the camera is there:
`const lamps = lightsByLocation(root, LOCATIONS)` once (blockrig/video: the nearest location owns a light; the sun
and sky lights are shared), then `lamps.show(shot.location)` every frame.
