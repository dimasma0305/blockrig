---
name: assets
description: Find and download assets for a video BEFORE building anything in code - CC0 models (Kenney, KayKit, Quaternius via poly.pizza), HDRI skies and PBR textures (Poly Haven, ambientCG), animals, clouds, and Roblox catalog items (hair, faces, heads, layered clothing, animations, bundles) for local use through the user's signed-in browser. Use whenever a video needs any model, environment, sky, texture, animal, face, clothing or hair, when the user wants real Roblox items, their avatar or more people for a scene, or just says "download some assets" or "get my avatar".
---

# Assets

For [VRM characters](../blockrig-api/references/anime.md), record the specific model's permission and source. Cache the verified file outside Git in the project and test a clean restore before rendering.

## Recorded sound effects

List effects with `npx blockrig sfx`. Run `npx blockrig sfx key` and listen to `out/sfx-key.wav`. Built-in sounds use pinned CC0 Freesound HQ MP3 previews. Keep FFmpeg available for decoding. Foley and render restore only the sounds they use, first from the project, then from `~/.cache/blockrig/sfx`, then online. A failed download or checksum stops the mix. Never substitute a generated effect.

For offline work, run `npx blockrig sfx --all` or choose a short `$preload` list in `assets/manifest.json` and run `npm run assets -- --only sfx`. Add or override a name under `sfx`. For example, with your own `assets/audio/sfx/my-door.wav` use this manifest fragment.

```json
{
  "sfx": {
    "$preload": ["key", "cloth"],
    "door": {"file": "my-door.wav", "author": "Studio", "licence": "Own recording", "start": 0.1, "duration": 0.8}
  }
}
```

For an online clip, replace `file` with a public direct HTTPS `url`, source `page` and lowercase `sha256` of the downloaded bytes. Check the licence on that page before use. Use WAV, MP3, FLAC or OGG. Set `start` and `duration` in seconds, `volume` for story playback and `loop: true` only for ambience. Check `assets/credits.json` for authors, licences and source links. Keep recordings and prepared WAVs out of Git.

## Visual assets and music

Use [packs and Roblox assets](../blockrig-api/references/assets.md) to choose between manifest restoration, a whole pack and individual items. Inspect dimensions with `npx blockrig asset-sizes` before placing a model.

**Assets first.** Use downloaded assets for models, environments, skies, clouds, animals, textures, faces, clothes and
hair before building anything in code; the code-built kit is only a fallback. Downloads are listed in
`assets/manifest.json` and land in git-ignored folders under `assets/`; licences stay next to them.

The starter enables `"$autoFetch": true` in the manifest. Studio, stills, staging and render commands check for missing files. Keep Roblox downloads separate. For licensed recordings, use the `music` section with a filename ending in .mp3, .wav, .flac or .ogg and a `sourceEnv` variable beginning with `BLOCKRIG_`. Set that variable locally to an absolute file path or a direct HTTPS download. Use `url` for public download links only. Keep a public reference in `page`. See [audio.md](../../../docs/audio.md) for the optional Metric example.

## Where to get each kind of asset (checked 2026-11-27, no login or API key needed)

| Need | First choice | Also | Licence |
|---|---|---|---|
| houses, suburb, roads, street lamps, fences, cars, benches, hydrants | Kenney `city-kit-suburban`, `city-kit-roads`, `car-kit` | KayKit City Builder Bits (`road_straight`, `road_junction`, `streetlight`, `bench`, `bush`, `car_sedan`, `firehydrant`); Kenney starter-kit GLBs (`building-small-a`, `road-straight-lightposts`) | CC0 |
| city buildings, shops, signs | Kenney `city-kit-commercial`, `city-kit-industrial` | KayKit `building_A`…`building_H`, `trafficlight_A`, `dumpster`, `watertower` | CC0 |
| furniture: bed, lamps, desk, sofa, TV, shelves | Kenney `furniture-kit` | Quaternius Ultimate House Interior / Furniture Pack via poly.pizza (bundles `2SXnFbwFzm`, `pgvx8Zkq8v`) | CC0 (poly.pizza: check each model) |
| trees, rocks, flowers, grass clumps | Kenney `nature-kit` | Quaternius Stylized Nature MegaKit via poly.pizza (`T34GZFA0fm`) | CC0 |
| clouds | Kenney platformer `cloud.glb` | poly.pizza Clouds `b3Kia9N2fS2`, Cumulus `5ckRCisrnXh` | CC0 / CC-BY (credit) |
| dogs, cats, farm animals | Quaternius Animated Animal Pack via poly.pizza (`ILAPXeUYiS`, Shiba Inu `y4wdQpg767` animated) | Kenney `cube-pets` | CC0 |
| birds | no verified CC0 animated bird: poly.pizza static birds (Bird `8Ph79kHbt9s`, Flying gull `eMNhHDZakYp`, Sparrow `3rTjKefT184`) and flap them in code | Khronos Fox for an animated reference | CC-BY 3.0 (credit "Poly by Google") |
| sky, sun, clouds, light | Poly Haven HDRI: `kloofendal_48d_partly_cloudy_puresky` (day), `venice_sunset`, `qwantani_dusk_2_puresky`, `rogland_clear_night`, `satara_night`, `overcast_soil_puresky`, `kiara_1_dawn` | ambientCG `EveningSkyHDRI049A`, `NightEnvironmentHDRI011` | CC0 |
| road, grass, wood, brick, fabric, concrete, tile textures | Poly Haven: `asphalt_02`, `road_damaged`, `grass_ground`, `brown_planks_04`, `brick_4`, `denim_fabric`, `brushed_concrete`, `brown_floor_tiles` | ambientCG: `Asphalt033`, `Road012A`, `Grass004`, `Bricks105`, `Planks040`, `Fabric087`, `Concrete049`, `Tiles141` | CC0 |
| faces / expressions | Roblox catalog faces and face accessories (see below), first choice | Roblox only: dynamic heads, face accessories, or classic face decals (no drawn faces) | Roblox (videos allowed) |
| clothes, hair, accessories | Roblox catalog, first choice | the drawn wardrobe and procedural hair | Roblox (videos allowed) |

### How to download each (for `blockrig assets`)

- **Kenney packs** (zip with GLB, FBX and OBJ: use the GLB folder): GET `https://kenney.nl/assets/<slug>` keeping cookies, then GET `https://kenney.nl/download-link/<hex of "assets/<slug>">` with those cookies and `Referer: https://kenney.nl/assets/<slug>` → `{ url }` (signed, expires) → GET it. Without cookie + Referer you get `{"error":"forbidden"}`; use GET, not HEAD.
- **Kenney starter kits**: `https://raw.githubusercontent.com/KenneyNL/<repo>/main/models/<name>.glb` (repos: Starter-Kit-City-Builder, Starter-Kit-3D-Platformer, …).
- **KayKit City Builder Bits**: `https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0/main/addons/kaykit_city_builder_bits/Assets/gltf/<name>.gltf` plus its `<name>.bin` and the shared `citybits_texture.png`.
- **Poly Haven**: list `https://api.polyhaven.com/assets?t=hdris|textures|models`; files `https://api.polyhaven.com/files/<id>` → `hdri.<res>.hdr.url`, texture maps (`Diffuse`, `Rough`, `nor_gl` at `<res>.jpg`), models `gltf.<res>.gltf.url` + its `include` map. Pin `1k` (HDRIs `2k`): 4K files are huge. Its models are photoreal: use it for skies and textures, not props.
- **ambientCG**: search `https://ambientcg.com/api/v2/full_json?type=Material&q=<q>&limit=5&sort=Popular&include=downloadData`; download `https://ambientcg.com/get?file=<Id>_1K-JPG.zip` (follows a redirect; ~10 MB each).
- **poly.pizza** (hosts Quaternius and many others; the API needs a key, the pages don't): `https://poly.pizza/m/<id>` contains `"Licence"`, `"Animated"` and the file `https://static.poly.pizza/<uuid>.glb`; bundles at `/bundle/<id>`. Licences are mixed: read and record `"Licence"` for every model; credit CC-BY ones in the video description.
- **Quaternius' own site** links to Google Drive (not scriptable): use poly.pizza instead.
- GitHub's API allows 60 requests/hour without a token: hard-code file lists in the manifest and use raw.githubusercontent.com.

## Using them

List packs under `cc0` (base URL + files), textures under `textures`, skies under `hdri`; `npm run assets`. Each
pack keeps its licence file next to it. Prefer GLB; low-poly matches blocky characters, photoreal doesn't. Load
models with GLTFLoader inside `delayRender` / `continueRender` so they never appear late in some frames.

## Roblox catalog items and Toolbox maps (first choice for every video)

Roblox allows Roblox avatars and catalog items in videos, monetized too (Developer Relations, devforum.roblox.com/t/1843674, 2022): use them freely in the shorts. The downloaded FILES stay out of git (assets/roblox, fetched per machine by `npm run roblox`): videos yes, redistributing asset files no. Two rules from those guidelines: a TV show or film with classic R6/R15 avatars needs Roblox's OK;
a channel whose name uses "Roblox" or "Blox" says it is not affiliated with Roblox. The user signs in to Roblox in the browser pane themselves; never type passwords or read
cookies, and never send their Roblox id or name to anything but Roblox itself.

**Pick by quality, not price.** The user wants premium, good-looking avatars like popular story channels. Search
sorted by favourites (`SortType=1&SortAggregation=5`, from a roblox.com page; `Category=1` for accessories, `Category=3`
+ `Subcategory=56/57` for shirts/pants) and take the most-favourited items that fit the character: premium UGC hair
(Rush_X, genkroco, bunnexh...) and trendy y2k / emo / aesthetic outfits over plain free basics. Asset delivery serves
paid items too. Check the new cast in `Lineup` before rendering. A face accessory's plate colour is measured on load
and the character's skin follows it, as in Roblox (look skill).

**Find free official items** (creator Roblox, price 0) from a roblox.com page in the browser pane:
`https://catalog.roblox.com/v1/search/items/details?CreatorName=Roblox&MaxPrice=0&SalesTypeFilter=1&Limit=30&Category=<c>&Keyword=<k>`
— shirts `Category=3&Subcategory=56`, pants `Category=3&Subcategory=57`, hair `Category=1&Keyword=hair` (keep
assetType 41), dynamic heads `Category=1&Keyword=face` (bundles with bundleType 4: Man Face 949, Woman Face 948).
There are no free classic face decals: expressions come from dynamic heads (FaceControls), see `facsExpression`.
Public lookups (no login, `curl -A "Mozilla/5.0"`): an item's name, type and creator at
`https://economy.roblox.com/v2/assets/<id>/details` (AssetTypeId 41 = hair); every bundle by a creator at
`https://catalog.roblox.com/v1/users/<userId>/bundles?limit=100` (user 1 is Roblox). Ids checked earlier, and
bundles the user rejected: [references/known-ids.md](references/known-ids.md).

**Fetch them** (`blockrig roblox`, a loop because each item references meshes and textures):
1. List items in `assets/manifest.json` under `roblox`: `{ "heroHair": { "assetId": 376548738, "kind": "hair" }, "heroShirt": { "assetId": 382537702, "kind": "shirt" }, "boyHead": { "bundle": 949, "kind": "head" }, "mapHouseA": { "assetId": 317197851, "kind": "map" } }`. Kinds: head, hair, face (face accessories), shirt, pants, map.
2. `npm run roblox` downloads what it can and writes `assets/roblox/needs.json` for the rest.
3. Resolve the needs in the browser pane **on an `https://assetdelivery.roblox.com/...` page** (same origin; from roblox.com the request is blocked): `fetch("/v2/assetId/<id>", { credentials: "include", headers: format ? { "Roblox-AssetFormat": format } : {} })` → `locations[0].location`. Bundle contents come from `https://catalog.roblox.com/v1/bundles/<id>/details`, which only works from a roblox.com page. Heads need format `avatar_meshpart_head`.
4. The script it prints returns one compact line per link (`key c|f sc hash exp hmac`, a third of the full URL's
   size); save that text as `assets/roblox/locations.txt` (or merge full `{ key: url }` links into
   `assets/roblox/locations.json`) and run `npm run roblox` again. Repeat until it says "roblox items ready" (three rounds: items, then their meshes/textures/templates, then head meshes).

It writes `assets/roblox/cast.json`; `src/cast/roblox.ts` loads it, `buildCast(rb)` dresses each character (dynamic head,
hair, shirt, pants), and `act()` turns story faces into FaceControls with BlockRig's `facsExpression`.
Renders use them by default once downloaded (`npm run render`, `npm run stills`); `--no-roblox` / `ROBLOX=0`
make an all-original cut (`out/<slug>-cc0.mp4`).

**Free maps** (houses, rooms, streets) come from the Toolbox, not the catalog. Search from a roblox.com page:
`https://apis.roblox.com/toolbox-service/v1/marketplace/10?keyword=<house|bedroom|street>&includeOnlyVerifiedCreators=true`
then pick models that are mostly Parts and MeshParts (few unions). Some return 403 until the user takes them into
their inventory; skip those. A map is ready as soon as its parts are: its meshes and images arrive in later rounds,
and a few images may be "not approved" by Roblox (harmless). See the `world` skill for placing it.

**Pitfalls:** layered hair (a MeshPart Handle with a WrapLayer, e.g. "Braided Hair") is placed by wrapping around the
head's cage, not by its attachment: pick classic hair (SpecialMesh or MeshPart without WrapLayer) unless you wire up
`addLayeredClothing({ wrap })`. Signed CDN links expire within hours: fetch soon after resolving.

`npm run check` notes any source file that loads `roblox/` so it never slips into a published render.

## Whole Roblox packs by id (`npm run pack`)

For a whole bundle (a body package, a dynamic head with its mood, an animation pack, an outfit), a player's whole
avatar (`user:<name or id>`), an outfit (`outfit:<id>`) or any single asset, reference it by its Roblox id instead of
listing its items: `npm run pack -- bundle:356 rthro` (or `user:<name> name`, `asset:<id> name`)
adds it to `assets/manifest.json` "packs" and fetches it. Files are downloaded once into the shared cache
(`~/.cache/blockrig/roblox`) and reused by every video. While files are missing it keeps running (start it in the
background). In the in-app browser pane, on https://assetdelivery.roblox.com with the user signed in to Roblox: run
`assets/roblox/pack-round.js` (javascript tool), save what it returns as `assets/roblox/pack-links.txt`, and repeat
with the new `pack-round.js` until it prints "packs ready" (usually 2-3 rounds). In a normal browser (the user's
Chrome), `assets/roblox/pack-links.js` run once feeds every round by itself; the in-app browser blocks it.
`--refresh` fetches players' avatars and outfits again. "Authentication required" means the browser isn't signed in to Roblox: ask the user to sign in there.
In code: `usePacks()` (src/cast/packs.ts) and `rigFromPack` / `packs.<name>.clip("run")` from `blockrig/pack`;
see a clip in the Sandbox with `clip: "rthro:run"`.

## Real creator images (channel avatars, team logos, video thumbnails)

When the story names real YouTube channels or CTF teams and the user asks to show them "like their real video or
profile picture": download them, never redraw them.
- Channel avatar: `https://www.youtube.com/@<handle>` → `<meta property="og:image" content="...">` (ask for `=s400-c-k-c0x00ffffff-no-rj`);
  the channel banner is the `yt3.googleusercontent.com/...=w2120-fcrop64=...` link in the same page.
- Video thumbnails: the page's `"videoId":"<11 chars>"` → `https://i.ytimg.com/vi/<id>/hqdefault.jpg`. Look at them
  before choosing (a channel's latest thumbnail may not show the person).
- CTF team logos: `https://ctftime.org/team/<id>` → `/media/team/<file>`.
- Save them in `assets/brands/` and git-ignore it: they are the creators' own images (videos only, like Roblox
  items; tell the user posting them is their call). Load them before the canvas mounts (nasa `src/world/brands.ts`)
  and draw them on boards (`pic()`, `videoCard()`, `poster()`, `standee()` in nasa `src/world/boards.ts`).
- No full-body art exists? Make a cardboard standee: the real avatar as the head over a drawn body in the
  character's colours, alpha cut-out with a white border (nasa `standee()`).
