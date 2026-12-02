# Visuals: the look bible

What "OPSEC Level" looks like. The code follows this file; when the look changes, change it here first.

## Format

- 1080×1920, 30 fps, H.264. Captions at 62% of the height. Faces and key action out of the app zones (right 14%, bottom 16%, top 7%).
- **The OPSEC level sign** over a head (src/world/boards.ts `levelTag`): "OPSEC" and the number on a dark rounded sign, coloured by level: red below 10 (Dad's -10 blinks), orange below 50, green below 90, gold from 90; grey at zero. `levels:` in docs/story.md says who shows what.
- On-screen posts are drawn as a generic social app (no real logos): the neighbor's keys in 4K, Dad's boarding pass, Mom's birthday post. Names are made up (Leo Hartono, neighbor_tom, proud_mom_ayu).

## Cast

Everyone is Roblox's default blocky avatar with real catalog hair and clothing (files git-ignored, `npm run roblox`).

| Id | Role | Roblox items |
|---|---|---|
| hero | me, the OPSEC 99 | heroHair, heroShirt / heroPants, the funny "template" faces |
| friend | my neighbor (OPSEC 2) | n0Hair, n0Shirt / n0Pants |
| xor | my teacher (OPSEC 1) | the anime dynamic head, g5Hair |
| dad | Dad (OPSEC -10) | dadHair, dadShirt / dadPants |
| mom | Mom | momHead, momHair, momShirt / momPants |
| tm1, tm2, kidA, kidB | the class, the street | their own hair and clothing |
| Mr. Whiskers | the dog (OPSEC 1000) | Poly Pizza shiba (CC0), drawn sunglasses |

## Locations

| Id | What | Built from |
|---|---|---|
| town | the street: road, sidewalks, houses, trees, a THINK BEFORE YOU POST billboard | Kenney suburban kit, drawn billboard |
| preschool | the classroom: desks with laptops facing the projector board | Kenney furniture |
| room | my room: gaming desk and monitor, bed, posters | Roblox Toolbox "Random Bedroom" (9659331819) |
