# Visuals: the look bible

What "The Bug Farm" looks like. The code follows this file; when the look changes, change it here first.

## Format

- 1080×1920, 30 fps, H.264. Captions at 62% of the height; faces and key action out of the app zones (right 14%, bottom 16%, top 7%).
- Bugs are glowing beetles growing on the crops (src/world/boards.ts `bugSprite`, drawn: no asset carries one).
- Screens and signs are drawn as plain text (no real logos or names): the Bounty Office board (REPORTS TODAY, counting to 10,000), the slop report, AI TRIAGE, the tractor manual's page one, the cheque.

## Cast

Everyone is Roblox's default blocky avatar with real catalog hair and clothing (files git-ignored, `npm run roblox`).

| Id | Role | Roblox items |
|---|---|---|
| dad | the old farmer (hoe, drawn) | dadHair, dadShirt / dadPants |
| hero | the kid who reads the manual | heroHair, heroShirt / heroPants, the funny "template" faces |
| xor | the Bounty Office triager | the anime dynamic head, g5Hair |
| friend | the tractor seller | n0Hair, n0Shirt / n0Pants |
| tm1, tm2, kidA, kidB | the new farmers | their own hair and clothing |

## Locations

| Id | What | Built from |
|---|---|---|
| farm | six rows of crops on dirt (corn, wheat, pumpkin, carrot), fences, logs, trees, the Bounty Office barn, the FREE AI TRACTORS sign, six tractors | Kenney nature kit, car kit (tractor) and suburban kit (barn), all CC0 |
| preschool | the Bounty Office inside: desks, the big board, a mountain of paper reports | Kenney furniture, drawn board, code-built paper |
