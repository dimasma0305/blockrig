# Visuals: the look bible

What "Project Sekai After Dark" looks like. The code follows this file; when the look changes, change it here first.

## Format

- 1080×1920, 30 fps. Captions at 62% of the height (the debug overlay shows the band).
- Keep faces and key action out of the app zones: right 14% (buttons), bottom 16% (caption, username), top 7%.
- Cut every 1–3 s; vary the angle each cut (crane, low, over the shoulder, side-on swing, long lens).

## Palette and grade

- Day: bright, saturated Roblox colours, blue sky, white concrete and glass towers.
- Night (from k11): a near-black fog, a huge cyan moon, lit windows, neon shop signs, Sekai-blue calling cards
  on every screen. Sekai's own gradient (sekai.team: #00e5ea, #00b5cc, #0069a5, #003d6b), black #0b0b0b and white
  are the night's accents; the blue team's firewall is the one warm colour (orange #ff9a2e) and floods cyan when
  Sekai takes it.
- Golden hour for the ending (k35–k36).
- 2D layer: slanted comic bursts (Anton font, cyan on black or white on Sekai blue), the team's wordmark (k12, the
  end card), glitch cuts in blue/black, white flash
  cuts. A homage to stylish phantom-thief anime: our own shapes and words, no characters, logos, music or UI from any game.

## Cast

Everyone wears Roblox's default blocky R15 avatar (assets/manifest.json `blocky`), with real catalog items
(git-ignored, downloaded by `npm run roblox`).

| Id | Who | Head | Clothes | Hair / accessories | Faces |
|---|---|---|---|---|---|
| hero | me, rank 4,812 ("zafir", the user's pick; profile picture assets/brand/zafir.png) | classic head | heroShirt / heroPants (hoodie, jeans) | heroHair, gaming headset | "fun" template faces (funShock, funScream...) |
| heroTeam | me after joining (k35–36) | classic head | coatA "gothic black vintage coat", teamPants | heroHair | same |
| aiko | the quiet girl at the café = Sekai's leader (invented name: she has the romance beat) | momHead: TRUEgligreez cute anime dynamic head (blinks, glances) | momShirt / momPants | aikoHair "Long Hime Cut Black", aikoGlasses "Round Glasses" | live dynamic face, red irises |
| aikoN | the leader at night | momHead | coatA, aikoSkirt (skirt + boots) | aikoHair, maskDomino "Black Domino Mask" (comes off in k31) | live dynamic face |
| tm1, tm2, tm3 | the team: sahuang, enscribe, marc (real member names, from the user) | classic head | coatB "vkei coat", coatC, teamPants | tm1Hair + maskFox, g6Hair + maskDomino, h5Hair + maskDomino | anime face accessories |
| members | the rest of the team (the user's list): beluga (the Roblox "Beluga cat meme" avatar, Norix Avatar Studio: its own cat body and head, in coatC, no mask), trixter, zzoru, water, prefetch, unvariant, mard | classic head | coatB / coatC, teamPants | catalog hair + maskFox / maskDomino | in k12-k14 and on the later roofs |
| grandma, baby | the k02 gag | classic head | n3 / baby outfits | grannyHair, kidAHair | anime face accessories |
| crowd (12) | the street | classic head | n0–n3, dad, sister, kid shirts/pants | mixed catalog hair | anime face accessories |

Animations: Roblox's default idle, walk, run, sit and catalog emotes (typing, shocked, arms crossed...) where they
exist; our own clips (src/cast/clips.ts) for the swing, flail, leap, sprawl, flick, unmask, spread arms, fists up.

## Locations

One city (src/world/World.ts), studs:

- **city** (day and night): a four-lane avenue along Z with a zebra crossing at z = 22 and a side street at z = 0;
  raised sidewalks with lamps and trees; Kenney City Kit (Commercial) shops near the café and skyscrapers further
  down, two back rows and a low-detail skyline (CC0); moving traffic (Kenney Car Kit) that queues at the zebra; a
  café terrace (east sidewalk, z 44–59) with parasols and the "0xCAFE" sign; the bench (z 82); a big billboard over
  the side street; 14 smaller screens and 10 neon signs up the avenue; a red vending machine on the west sidewalk.
- **roofs** (night): four towers built in code (A the hideout, B with the comm mast the hooks bite into, C, D with
  the rooftop billboard and its control box) plus the tall tower E. The kit's buildings have no walkable roofs at
  the heights the swings need, so these are boxes with drawn window façades (lit at night), parapets, AC units,
  water tanks, antennas and a roof-door hut.
- **tower**: City Hall at the end of the avenue (z = -500): a columned podium, a 140-stud tower, a railed top with
  a spire, the terminal and a flag; a cage of blue laser bars (the blue team's firewall) that floods red and
  shatters in k26.

## Screens

Every screen is drawn in code (src/world/screens.ts): the scoreboard (#1 PROJECT SEKAI), my rank, my
solves-by-category bars, the tryout board (TRYOUT/TRY1-3: seven categories, five zeros, the insane pwn and web
flipping to "1 solve: nopsled"), the flag-as-address map, the challenge-author cards (AUTHOR, MY CHALL), the calling card, admin/admin, `' OR 1=1 --`, the red-team
contract, the final pwn + web lock and its exploit run, FIRST BLOOD. The team's name, logo and the handles above are real (the user's own team, at the user's request); everything else is invented.
