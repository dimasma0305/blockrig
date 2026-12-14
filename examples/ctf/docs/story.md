---
title: Everybody Plays CTF
slug: ctf
fps: 60
size: 1080x1920
---

# Everybody Plays CTF

- **Hook:** In this world, everybody plays CTF (capture-the-flag hacking contests), even the bakery and schoolkids.
- **Plot:** The hero is ranked last. At the World Final the pros throw zero-days, rainbow tables and a botnet at the Vault and fail. The hero views the page source: the flag is in a comment. Rank one.
- **Twist:** his phone wakes him up. Even the competition was a dream. It has not started yet. He signs up anyway. This time last place is a starting point.
- **Weather arc:** sunny street → storm during the attack (lightning on the hits and on "Nothing worked!") → the sky clears when the flag is found.

<!-- Shot format: see examples/template/docs/story.md. Edit this file, then npm run docs. -->

## Shots

### s01 · street
> In this world, everybody plays CTF.

- captions: IN THIS *WORLD*, | EVERYBODY PLAYS *CTF*.
- staging: directed
- action: open on a mystery rank for YOU and crane down past the sky scoreboard into the tree-lined street; people walk, rank tags floating over them
- emotion: neutral
- camera: sweep sideways past the scoreboard, then drop between the shopfronts to street level
- weather: clear
- time: day
- mood: hype

### s02 · street
> Even the bakery hides a flag in its receipts.

- captions: EVEN THE *BAKERY* | HIDES A *FLAG* | IN ITS RECEIPTS.
- staging: directed
- action: the baker hands over bread; a receipt hologram pops up with a glowing flag{...} line
- sfx: pop@0.82s x0.55
- emotion: neutral
- camera: medium on the baker at the shop counter, slight push-in
- faces: baker=happy
- weather: clear
- time: day
- mood: funny

### s03 · street
> Kids learn SQL injection before multiplication.

- captions: *KIDS* LEARN | *SQL* INJECTION | BEFORE MULTIPLICATION.
- staging: directed
- action: two kids outside the school cheer and clap at a floating ' OR 1=1-- hologram; the school sign glitches
- sfx: blip@0.12s x0.5
- emotion: flat
- camera: low angle on the kids, school sign above
- faces: kids=grin
- weather: clear
- time: day
- mood: funny

### s04 · street
> And me? Rank... last.

- captions: AND *ME*? | RANK... *LAST*.
- staging: directed
- style: comic-failure
- action: the hero alone on the pavement, the rank tag above them pops up with the number #8,000,000,000; glance up, then slump on the last word
- sfx: error@1.22s x0.4
- emotion: sad
- camera: hold on the hero through the pause and reveal the tag on "last"
- faces: hero=sad
- weather: clear
- time: day
- mood: sad

### s05 · plaza
> Tonight is the World Final. One flag, locked inside the Vault.

- captions: *TONIGHT* IS | THE WORLD *FINAL*. | ONE *FLAG*, | LOCKED INSIDE THE *VAULT*.
- staging: directed
- action: reveal the Vault tower under the hex firewall dome, searchlights sweeping, crowd behind barriers
- sfx: boom@0.4s x0.55
- emotion: serious
- camera: wide low orbit around the dome
- weather: rain; lightning 0.4
- time: storm
- mood: tense

### s06 · plaza
> The pros threw everything.

- captions: THE *PROS* | THREW *EVERYTHING*.
- staging: directed
- action: the pro team steps forward in formation and raises their laptops
- sfx: swish@0.42s x0.55
- emotion: serious
- camera: three-quarter view of the team stepping forward, slow push
- faces: pros=determined
- weather: storm
- time: storm
- mood: tense

### s07 · plaza
> Zero-days. Rainbow tables. An actual botnet.

- captions: ZERO-DAYS. | *RAINBOW* TABLES. | AN ACTUAL *BOTNET*.
- staging: directed
- action: packet beams and a rainbow beam hit the dome, impacts ripple; a swarm of drones dives in; sparks
- sfx: zip@0s x0.39, zip@0.48 x0.29, swish@3.05s x0.48
- emotion: serious
- camera: track across the beams, recoil on the dome hits and whip into the failed attempt
- faces: pros=furious
- weather: storm; lightning 0.5 1.6
- time: storm
- mood: action

### s08 · plaza
> Nothing worked!

- say: NOTHING worked?!
- captions: *NOTHING* WORKED.
- staging: directed
- action: dome flickers and holds; drones drop; the pros slump
- sfx: error@0.48s x0.45
- emotion: shocked
- camera: finish the pan on the lead professional and push into the reaction as the team slumps
- faces: pros=sad
- weather: storm; lightning 0.05
- time: storm
- mood: panic
- min: 1.15

### s09 · terminal
> So I tried the one thing nobody did.

- say: So, I tried the one thing nobody did.
- captions: SO I *TRIED* | THE *ONE* THING | *NOBODY* DID.
- staging: directed
- action: the hero picks up speed, turns through the gap in the crowd and settles in front of the terminal
- sfx: whoosh@0.38 x0.23
- emotion: serious
- camera: follow the turn from above, slow at the gap and descend behind the hero toward the terminal
- faces: hero=determined
- weather: rain
- time: storm
- mood: tense

### s10 · terminal
> I viewed the page source.

- say: I viewed... the page source.
- captions: I *VIEWED* | THE PAGE *SOURCE*.
- staging: directed
- action: the hero's hand on the keyboard (IK), the screen fills with HTML
- emotion: flat
- camera: side insert on the moving hands at the keyboard
- weather: rain
- time: storm
- mood: tense

### s11 · terminal

- staging: directed
- locked: true
- action: silent beat: the screen scrolls and one green comment line lights up: <!-- flag{it_was_in_the_source} -->
- sfx: ding@0.32s x0.75
- camera: push into the selected comment on the chime, then hold it to read
- faces: hero=shocked
- weather: drizzle
- time: storm
- mood: tense
- min: 1.3

### s12 · plaza
> The flag was in a comment!

- say: The FLAG was in a comment?!
- captions: THE *FLAG* | WAS IN A *COMMENT*.
- staging: directed
- action: the dome shatters into hexes, the Vault opens, glyph confetti bursts, the crowd's jaws drop
- sfx: glass@0.08s x0.28, boom@0.39s x0.2
- emotion: shocked
- camera: pull back from the opening Vault, then cut to the lead pro doing a double take on "comment"
- qa: cut
- faces: hero=laugh, pros=shocked, crowd=shocked
- weather: rain -> clear
- time: storm -> day
- mood: triumph
- min: 1.8

### s13 · plaza
> Now I'm rank one!

- say: Now I'm rank ONE!
- captions: *NOW* I'M | RANK *ONE*.
- staging: directed
- style: cinematic-victory
- action: the sky scoreboard flips; the hero's tag pops up as #1; wind up, jump and land on bent knees
- sfx: pop@0.29s x0.7, ding@0.41s x0.8
- emotion: excited
- camera: low angle on the hero, scoreboard behind
- faces: hero=grin
- weather: clear
- time: day
- mood: triumph
- aura: 0.41
- min: 1.5

### s14 · street
> And everybody in this world checks the source first.

- say: And everybody in this world... checks the source first.
- captions: AND *EVERYBODY* | IN THIS *WORLD* | CHECKS THE *SOURCE* | FIRST.
- staging: directed
- action: back on the street, everyone checks the result on their laptops, screens glowing green
- emotion: smug
- camera: crane up to the scoreboard, then snap back to the hero and match his face into the first stride
- qa: cut
- faces: baker=smug, kids=grin
- weather: clear
- time: day
- mood: funny
- min: 2.98333

### s15 · street

- staging: directed
- style: aura-farming
- action: the winner strides slowly through two rows of spectators who turn in sequence. He dips his chin in the hush, lifts it with a smirk on the bass hit and plants the last step. He cups an ear, opens his arms to the fans, crouches and jumps backwards. A crowd films the jump on their phones. Camera flashes go off as the fans catch him and lift him above the street as he raises a fist
- camera: track backwards in one low shot, ease in for the glance, drop low on the returning bass and settle on the planted pose. Cut close for the challenge, pull wide for takeoff and sweep overhead for the crowd surf
- faces: hero=smug
- weather: clear
- time: day
- mood: triumph
- qa: cut
- min: 15.2

### s16 · arena

- staging: directed
- style: superstar
- action: the raised fist carries into a sold-out night concert. He brings the mic to his mouth and throws an arm to the thousands of fans. The crowd answers with a sea of lights
- camera: match the fist, swing out behind him over the runway, then come back to the front on the big hit
- weather: clear
- time: night
- mood: triumph
- qa: cut
- min: 6.5

### s17 · mansion
> I even bought my mom a mansion.

- captions: I EVEN BOUGHT | MY *MOM* | A *MANSION*.
- emotion: happy
- staging: directed
- style: dream-sequence
- action: stage light gives way to moonlight over his palm-lined estate. His car is parked by the illuminated pool and his gold number one crest hangs above the doors
- camera: glide over the pool into the light of the upper floor
- weather: clear
- time: night
- min: 3.25

### s18 · bedroom

- staging: directed
- style: dream-sequence
- action: his phone rings in his ordinary bedroom. His eyes snap open, he bolts upright and looks at the phone. The World CTF countdown still has an hour to go. He looks back in disbelief and flops onto the pillow
- camera: start tight on his sleeping smile, pull back as he sits up, cut to the phone countdown and back to his deflated reaction
- weather: clear
- time: day
- qa: cut
- min: 4.25

### s19 · bedroom
> Wait. I still have an hour.

- captions: *WAIT*. | I STILL HAVE | AN *HOUR*.
- staging: directed
- style: emotional-reveal
- action: the tears stop as he remembers the timer. He pushes himself upright and looks towards his desk
- camera: hold on the pillow after the landing, widen as he turns
- faces: hero=determined
- emotion: shocked
- weather: clear
- time: day
- min: 2.15

### s20 · desk
> So I signed up for real.

- captions: SO I *SIGNED UP* | FOR *REAL*.
- staging: directed
- locked: true
- action: at a small desk the hero presses a key on his laptop. His real entry is confirmed
- camera: his point of view over the keyboard as the screen changes
- emotion: serious
- sfx: ding@0.92s x0.34
- weather: clear
- time: day
- min: 2.05

### s21 · desk
> Last place. For now.

- captions: *LAST PLACE*. | FOR *NOW*.
- staging: directed
- style: cinematic-victory
- action: the same last-place number from the street appears above the laptop. This time he straightens his shoulders and smiles
- camera: return to his face over the screen and push in on the smile
- emotion: smug
- weather: clear
- time: day
- min: 2.15
