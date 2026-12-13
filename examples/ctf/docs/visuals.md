# Visuals: the look bible

## Format

1080×1920, 60 fps, H.264 CRF 18 for review and CRF 16 for the high-quality export. Keep faces clear of captions and the app zones. Hold focus on the featured heads and include the receipt in the bakery shot. Keep the screen insert sharp across the frame.

## Palette and grade

The street has blue skies, warm sun, painted shopfronts and leafy trees. Keep teal and magenta for the contest effects, gold for wins and green for flags. Reserve scanlines for the terminal and keep the RGB glitch cuts on s05, s07, s10 and s12.

## Motion

Use the Roblox R15 avatar with catalog hair, outfits and facial reactions. Keep the team jackets, chef whites and school uniforms for their roles. Layer imported gestures over a relaxed idle. Let each child celebrate on a different beat. The hero looks up, then folds on the last-place reveal. Use the shared R15 walk cycle for pedestrians and the approach to the terminal. The route follows the barrier gap. Animate from distance so the feet slow down with the character. Use a soft key and rim on the featured characters.

## Cast

| Id | Body | Clothes | Hair / accessories | Accent | Rank tag |
|---|---|---|---|---|---|
| hero | blocky R15 | black hoodie with green trim, cargo pants | messy black hair, teal headset | teal | #8,000,000,000 (red) → #1 (gold) |
| baker | wide R15 | chef jacket, jeans | chef hat, moustache | gold | #4,021 |
| kids (2) | scaled R15 | school uniforms, shorts | pink hair / buzz + cap, backpacks | pink / cyan | #77, #78 |
| pros (4) | tall / slender | numbered team jackets (magenta) | catalog hair and visors; laptops in hand | magenta | #1–#4 |
| crowd (12) | scaled R15 | catalog outfits, tees, hoodies and team jackets | seeded hair, glasses, headphones; laptops in s14 | teal | seeded |

## Locations

| Id | What | Built from |
|---|---|---|
| street | Shops, trees, street lights, parked cars and a rooftop scoreboard | Kenney City Kit Commercial, Suburban, Roads and Car Kit. Build the bakery counter and school entrance around the actors so the receipt and sign line up with their gestures. |
| plaza (x = 400) | A stepped tower, tiled forecourt, barriers, dome and surrounding skyline | Kenney towers frame the bespoke Vault. Its doors must slide open under the dome. |

All downloads: `src/world/assets.ts` (names → files), `assets/manifest.json` (sources), `assets/credits.json` (licences, all CC0).

## Materials and textures

| Surface | Texture | Source |
|---|---|---|
| road | `asphalt`, with painted lane lines | Poly Haven `asphalt_02` |
| sidewalks | `concrete` | Poly Haven `brushed_concrete` |
| buildings, props, cars | their own Kenney colour maps | Kenney |
| plaza floor | slate tiles with wet reflections | code |

## Weather and time

Use Poly Haven's Kloofendal sky on the street and Overcast Soil for the storm at the Vault. The clouds light the buildings and reflect in the glass. Rain and lightning peak during the attack. The light warms through s12 as the rain stops. Cut back to blue sky for the victory. Keep the crown of each street and plaza tree lit by the sun with layered foliage and cascaded shadows.

## Scale

Use one standing adult without accessories as the reference for the whole street. The standard 5.1-stud avatar represents 1.75 m. Allow 3 m per shop floor and a 2.2 m door. The bakery counter comes up to the waist. Size the traffic furniture by height and cars by width. Reserve the measured footprint of each car.

## Victory

Start the halo on 'one' in s13. Leave room for the closing line, then close in on the hero. Follow the racing boat across a red sunset for seven beats. Put the hero on the bow at z=6 and the existing cast in single file on the centreline behind him, 3.7 studs apart. The project packs have no matching longboat or dark lenses. Shape the original hull around those seats, fit the shades to the existing headset, and drive the wake and reflections with a time-based shader. Save the wings and lightning for the second drop. On beat seven recall the bowed, last-place player in monochrome. Slice through the number and match the face to the victor on beat eight. Pull back to reveal a solar halo and hold the floating pose. The halo, shock front and lightning are drawn by the eclipse shader to follow the changing radius. The moving plasma, fractured feathers and orbiting fragments are original shaders and geometry so their motion follows the beat and the camera.
