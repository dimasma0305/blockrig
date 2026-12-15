---
name: roblox-items
description: Dress characters in real Roblox catalog items (hair, faces, ears, tails, capes, glasses, bows, hats, shirts, pants) at ANY price, paid and premium UGC included, instead of drawing stand-ins. Use whenever a character, a character preset or a cast row needs hair, an accessory or clothes, whenever something is drawn in code that the catalog has, or when the user says "use Roblox assets", "make it cuter", "like the Roblox shorts".
---

# Roblox items: use the real thing, at any price

Use [packs and Roblox assets](../blockrig-api/references/assets.md) for item delivery and [characters and animation](../blockrig-api/references/characters.md) for attachment welds and garment cages. Keep browser access with the user and downloaded files in ignored asset directories.

Roblox allows Roblox avatars and catalog items in videos, monetized too (Developer Relations,
devforum.roblox.com/t/1843674). **Price does not matter**: a paid or premium UGC item is as usable in a short as a
free one, and asset delivery serves it the same way. Never filter searches to free items, and never draw an ear, tail,
cape, hair or pair of glasses in code when the catalog has one. Drawn stand-ins (src/cast/props.ts) are only for what the
catalog truly lacks, and only until an item is found.

Two rules stay: the downloaded FILES never go in git (assets/roblox is git-ignored; videos yes, redistributing files
no), and avoid items built on someone else's trademark (a "Superman Cape"): pick a generic look-alike.

## 1. Search the catalog (all prices, best first)

From any `https://catalog.roblox.com` page in the browser pane (no sign-in needed), sort by favourites and keep the
asset types that fit the slot:

```js
const r = await fetch(`/v2/search/items/details?Keyword=${encodeURIComponent("kitsune tails")}&Category=11&Limit=120&SortType=1`);
(await r.json()).data.filter((d) => d.itemType === "Asset" && [46, 47].includes(d.assetType))
  .sort((a, b) => b.favoriteCount - a.favoriteCount).slice(0, 6).map((d) => `${d.id} ${d.name} (${d.creatorName})`);
```

No `MaxPrice`, no `SalesTypeFilter`. Asset types: 8 hat, 41 hair, 42 face, 43 neck, 44 shoulder, 45 front, 46 back
(capes, wings, tails), 47 waist (tails), 11 shirt, 12 pants. Space the calls about 2 s apart (the API answers 429 when
rushed). Prefer the most-favourited item that matches the character's palette and style (the reference shorts: anime
faces, long layered hair, kitsune tails, big bows).

## 2. Check it downloads

For a `decalPack`, use the [Open Cloud workflow](../../../docs/visuals.md#cast) when configured. Run `npm run faces` for AltiWyre's pack. If a key is needed, the user can run `npm run faces:setup` locally on Windows. Never request a key or cookies in chat. Choose an exact item from the gallery, update `assets/reactions.json`, rerun `npm run faces` and check FaceBoard. Skip the browser rounds for this pack.

On an `https://assetdelivery.roblox.com` page: `fetch("/v2/assetId/<id>", { credentials: "include" })`. `locations`
present = good. "Authentication required" means it needs the user signed in to Roblox in the browser pane: either ask
the user to sign in there (never sign in for them), or take the next-best item that downloads.

## 3. Add it to the manifest, under the slot's key

`assets/manifest.json` "roblox": `"foxTail": { "assetId": 4524992705, "kind": "accessory", "about": "Kitsune Tail (WhoToTrus): fox-baddie preset" }`
(`kind`: `hair`, `accessory`, `face`, `shirt`, `pants`). Character presets name these keys: `roblox: { hair, shirt,
pants, faces }` and each accessory's `roblox: "<key>"` (blockrig/video CHARACTER_PRESETS); a downloaded item replaces
the drawn stand-in automatically (src/cast/presets.ts). For a slot that differs per character, give each its own key
(`heroCape`, `villainCape`).

## 4. Download (rounds)

For a Creator Store model of face decals such as [AltiWyre's Face Pack](../../../docs/visuals.md#cast), use `kind: "decalPack"`. Run the download rounds for the model, pick an exact `item` from the local pack index for each desired reaction, then run the rounds for those textures. Keep all creator files local. Check FaceBoard before using an expression.

1. `npx blockrig roblox receive` in the background (the receiver on 127.0.0.1:8799).
2. `npx blockrig roblox`: downloads what it has links for and writes `assets/roblox/needs.json`.
3. In the browser pane on an assetdelivery.roblox.com page, run the browser step for the needs (the script the CLI
   prints, or the same loop over just the items you want: skip `map*/union-*`, those never resolve). It posts the
   links to the receiver; the page then shows the receiver, so navigate back before the next round.
4. Repeat 2-3: the first round gets the item, the next its mesh and texture. Done when `assets/roblox/cast.json` has
   the key with `mesh`, `texture` and its `attachment`.

## 5. Look at it

`npm run stills -- --comp PresetLineup 30 150` (frame 30 front, 150 turned: capes and tails show from the side) or
the video's own Lineup. Things to check: the item sits on the right attachment (the item brings its own), colours
match, nothing hides the face, no bare head shows through the hair (a face item's skin plate is cleared by
blockrig/roblox `clearPlate`; if a head still pokes out, the hair is too small for it: pick another). For a close-up:
`PROPS='{"only":["dad","nerd"]}' npm run stills -- --comp PresetLineup 30` (`"faces":false` hides the face items). Very old items (2010-2016) often use v1 text meshes that can render dark or sideways
here: swap to a newer item rather than fight it.
