---
title: Project Sekai After Dark
slug: sekai
fps: 30
size: 1080x1920
---

# Project Sekai After Dark

- **Hook (first 2 s):** In this world, everyone is a hacker.
- **Plot:** Everyone in the city hacks (grandma runs Nmap, the dog does OSINT), and everyone wants to join Project
  Sekai, the number one CTF team in the world. I'm rank 4,812, I solve one warmup a weekend, and the quiet girl at
  the café's next table keeps asking me for hints. I'm bad at almost every category, except two. Sekai posts a
  tryout: challenges in every category. I score zero in crypto, rev, forensics, OSINT and misc, but the hardest pwn
  and the hardest web have zero solves worldwide, and I solve both, alone. The flag is an address: a rooftop,
  midnight. At midnight the city turns neon and Sekai is there in masks, with a
  red calling card: "we take every flag". Then they jump off the roof on grappling hooks, and I follow. Building to
  building they hack the city (the billboard password is admin, admin; SQLi vending machines, format-string traffic lights) until every screen shows their calling card.
  "This is a crime!" — she shows me the contract: the mayor hired them, the whole city is a CTF tonight, fully in
  scope. The last flag sits on top of City Hall behind the blue team's firewall; Sekai pops it, then gets stuck on
  the final lock: the hardest pwn and web, the only two things I'm good at. Heap overflow, SQL injection, root.
  First blood: me.
- **Twists:** (1) the polite top team are masked phantom hackers at night; (2) it's all legal: a signed city-wide
  red-team engagement; (3) the world's best team gets stuck and the rank-4,812 nobody, bad at everything else, solves it; (4) the
  leader takes off her mask: she's the quiet girl from the café; (5) she wrote the tryout's pwn and web, and every
  hint I gave her was the tryout (social engineering), though the hints weren't the only reason she sat there; (6) loop: next year's tryout pwn is mine.
- **Comment bait:** which category are you bad at?
- **Real team:** Project Sekai is the user's own CTF team (sekai.team), shown with its real name, its logo and its
  blues (cyan #00e5ea to navy #003d6b), always as the best and kindest team. The MC is zafir (the user's choice of
  handle and profile picture); the three masked teammates use real member names the user gave (sahuang,
  enscribe, marc; the full list: sahuang, enscribe, marc, beluga, trixter, zzoru, water, prefetch, unvariant, mard). The leader, the one in the romance beat, keeps an invented name (Aiko)
  so no real teammate is cast in a romance. The night part is a legal city-wide CTF / authorized red-team
  engagement. The night look is a homage to stylish phantom-thief anime (masks, calling cards, bold comic text),
  in Sekai's blues: no characters, logos, music or UI from any game.
- **In-group jokes:** strings on everything, SEKAI{...} flags, ROP gadgets, admin/admin, SQLi, format strings, no stack canary, zero solves, heap overflow, never trust the challenge author, "writeup? coming soon" (the user asked for more CTF jokes).
- **Length:** ~1.5 min, 38 shots, one city (day street and café terrace, night rooftops, City Hall tower).

<!--
How to write a shot (blockrig/src/cli/docs.mjs compiles this file into src/generated/story.json):

### <id> · <location>
> Narration, one or two sentences.

- captions: 2-4 WORDS | PER CAPTION | *ONE* WORD IN STARS IS HIGHLIGHTED   (must cover the narration, in order)
- action, camera, emotion, faces, weather, time, mood, light, min, say, note: see the template
-->

## Shots

### k01 · city
> In this world, everyone is a hacker.

- captions: IN THIS *WORLD*, | EVERYONE IS | A *HACKER*.
- action: downtown at noon: tall towers, a crowd crossing the zebra, cars and taxis rolling, every passer-by holding a glowing laptop or phone; a billboard shows a scrolling terminal
- camera: high wide crane down between the towers onto the crossing
- emotion: flat
- weather: clear
- time: day
- mood: calm

### k02 · city
> Grandma runs Nmap. The baby pops shells. Even the dog does OSINT.

- captions: GRANDMA RUNS *NMAP*. | THE BABY | POPS *SHELLS*. | EVEN THE *DOG* | DOES OSINT.
- say: Grandma runs en-map. The baby pops shells. Even the dog does oh-sint.
- action: three quick beats on the sidewalk: grandma on a bench with a laptop (port scan on screen), the baby beside her on the bench with a tiny laptop ("$ whoami: root"), a dog at their feet sniffing a phone showing a map pin
- camera: low dolly along the sidewalk past the three
- emotion: happy
- faces: grandma=smug, baby=laugh
- weather: clear
- time: day
- mood: funny

### k03 · city
> And everyone wants to join one team.

- captions: AND EVERYONE | WANTS TO JOIN | ONE *TEAM*.
- action: the whole crowd stops and looks up
- camera: low angle from the crossing, people looking up past the camera
- emotion: serious
- faces: hero=happy
- weather: clear
- time: day
- mood: tense

### k04 · city
> Project Sekai. Number one in the world.

- captions: PROJECT *SEKAI*. | NUMBER *ONE* | IN THE WORLD.
- action: a giant billboard on a tower: a CTF scoreboard, "#1 PROJECT SEKAI", miles ahead of everyone
- camera: low, up at the billboard, slow push in
- emotion: excited
- weather: clear
- time: day
- mood: hype

### k05 · city
> Me? Rank 4,812.

- captions: ME? | RANK *4,812*.
- action: me at a café terrace table with my laptop, the scoreboard on my screen, my name far down the list
- sfx: keys@0.1 x0.6
- camera: medium on me across the table, the street behind
- emotion: flat
- faces: hero=embarrassed
- weather: clear
- time: day
- mood: funny

### k06 · city
> Crypto, rev, forensics? I'm bad at almost everything. Except two things.

- captions: CRYPTO, REV, | *FORENSICS*? | I'M BAD AT | ALMOST *EVERYTHING*. | EXCEPT | *TWO* THINGS.
- say: Crypto, rev, forensics? I'm bad at almost everything. Except two things.
- action: my profile on the laptop: a bar per category, almost all empty, two bars hidden behind "???"; then a proud shrug
- sfx: click@0.15
- qa: cut (the laptop screen, then my face)
- camera: over my shoulder to the laptop, then a quick cut-in to my face
- emotion: smug
- faces: hero=grin
- weather: clear
- time: day
- mood: funny

### k07 · city
> The quiet girl at the next table plays too. She always asks me for hints.

- captions: THE *QUIET* GIRL | AT THE NEXT TABLE | PLAYS TOO. | SHE ALWAYS | ASKS ME | FOR *HINTS*.
- action: the girl at the next table (big glasses, hoodie, a coffee) leans over and points at my screen; I explain, proud
- camera: two-shot across both tables
- emotion: neutral
- faces: hero=happy, aiko=happy
- weather: clear
- time: day
- mood: calm

### k07a · city
> Um... zafir? Could you show me that pwn trick again?

- captions: UM... *ZAFIR*? | COULD YOU SHOW ME | THAT *PWN* TRICK | AGAIN?
- say: Um... Zafir? Could you show me that pwn trick again?
- speaker: aiko
- action: she leans over the gap between the tables, a little shy, and asks (her own voice)
- camera: close on her, my laptop's glow on her glasses
- emotion: whisper
- faces: aiko=embarrassed, hero=happy
- weather: clear
- time: day
- mood: calm

### k07b · city
> Easy! No canary, so we overflow the buffer and...

- captions: *EASY*! NO CANARY, | SO WE OVERFLOW | THE *BUFFER* AND...
- action: she slides her chair from her table to right beside mine and leans in; I point at my screen, explaining, proud
- camera: two-shot across both tables, slow push in
- emotion: excited
- faces: hero=happy, aiko=embarrassed
- weather: clear
- time: day
- mood: funny

### k07c · city
> Can you sit a little closer? I can't see the screen.

- captions: CAN YOU SIT | A LITTLE *CLOSER*? | I CAN'T SEE | THE *SCREEN*.
- speaker: aiko
- action: she cuts in softly, already in the chair right beside me, eyes on me, not the screen; I freeze mid-sentence
- camera: the same two-shot, pushed in
- emotion: whisper
- faces: aiko=embarrassed, hero=shocked
- weather: clear
- time: day
- mood: funny

### k07d · city
> She's literally next to me!

- captions: SHE'S *LITERALLY* | NEXT TO ME!
- action: the two of us side by side at my table, her chair pulled right up against mine; I stare at the camera
- camera: the two of us from across my table
- emotion: shocked
- faces: hero=shocked, aiko=embarrassed
- weather: clear
- time: day
- mood: funny

### k08 · city
> Then Sekai posted a tryout. Challenges in every category.

- captions: THEN SEKAI POSTED | A *TRYOUT*. | CHALLENGES IN | EVERY *CATEGORY*.
- action: every phone and laptop on the street buzzes at once; the billboard flips to "SEKAI TRYOUT": crypto, rev, forensics, OSINT, misc, pwn, web
- sfx: blip@0.25, blip@0.32 x0.7, blip@0.4 x0.8, swish@0.55 x0.6
- camera: wide street, everyone's screens lighting up, push in to the billboard
- emotion: excited
- faces: hero=shocked
- weather: clear
- time: day
- mood: hype

### k09 · city
> Crypto: zero. Rev: zero. Forensics, OSINT, misc: zero.

- captions: CRYPTO: *ZERO*. | REV: *ZERO*. | FORENSICS, OSINT, | MISC: *ZERO*.
- say: Crypto: zero. Rev: zero. Forensics, oh-sint, misc: zero.
- action: my tryout page: every category stamped 0, red crosses
- sfx: error@0.3 x0.8
- qa: cut (the tryout on my laptop, then my face)
- camera: close on the laptop screen, then my face over it
- emotion: flat
- faces: hero=embarrassed
- weather: clear
- time: day
- mood: funny

### k10 · city
> But the hardest pwn and the hardest web? Zero solves worldwide.

- captions: BUT THE HARDEST *PWN* | AND THE HARDEST *WEB*? | ZERO SOLVES | *WORLDWIDE*.
- say: But the hardest pone and the hardest web? Zero solves worldwide.
- action: two rows at the bottom of the board, "pwn/insane" and "web/insane", both 0 solves, glowing red
- camera: tight on the screen, quick zoom onto the two rows
- emotion: serious
- faces: hero=determined
- weather: clear
- time: day
- mood: tense

### k10b · city
> Until me. Both of them. Alone.

- captions: UNTIL *ME*. | BOTH OF THEM. | *ALONE*.
- action: the two rows flip green, "1 solve: zafir", FIRST BLOOD twice; I grin
- sfx: ding@0.2, ding@0.55
- camera: close on my face lit by the screen
- emotion: smug
- faces: hero=grin
- weather: clear
- time: day
- mood: triumph

### k10c · city
> The flag was an address. A rooftop. Midnight.

- captions: THE *FLAG* | WAS AN ADDRESS. | A *ROOFTOP*. | *MIDNIGHT*.
- action: the flag on my screen: "SEKAI{r00ft0p_t0w3r_A_00:00}", a map pin on a tower
- sfx: blip@0.35
- camera: over my shoulder, push in on the flag
- emotion: excited
- faces: hero=grin
- weather: clear
- time: day
- mood: hype

### k11 · city
> At midnight, the city changed.

- captions: AT *MIDNIGHT*, | THE CITY *CHANGED*.
- action: the same skyline at night: neon signs, red and black light, windows glowing; I climb out of a roof door
- sfx: riser@0.35 x0.6
- camera: high wide over the neon city, down to me on the roof
- emotion: whisper
- faces: hero=scared
- weather: clear
- time: night
- mood: tense

### k12 · roofs
> Project Sekai was there. In masks.

- captions: PROJECT SEKAI | WAS *THERE*. | IN *MASKS*.
- action: the whole team on the roof edge, backlit by a huge red moon and neon, black coats, white masks: four in front, seven behind (beluga is the Beluga cat); their usernames pop out over their heads one by one, Roblox style (sahuang, enscribe, marc, "???" over the leader, then beluga, trixter, zzoru, water, prefetch, unvariant, mard)
- sfx: pop@0.25s, pop@0.43s, pop@0.61s, pop@0.79s, pop@0.85s x0.7, pop@0.95s x0.7, pop@1.05s x0.7, pop@1.15s x0.7, pop@1.25s x0.7, pop@1.35s x0.7, pop@1.45s x0.7
- camera: high behind me, the two rows of the team in front
- emotion: shocked
- faces: hero=shocked, aiko=smug
- weather: clear
- time: night
- mood: tense

### k13 · roofs
> Their leader threw me a card. We take every flag.

- captions: THEIR *LEADER* | THREW ME A *CARD*. | WE TAKE | EVERY *FLAG*.
- action: the leader flicks a red calling card; it spins into my hand: "SEKAI{WE_TAKE_EVERY_FLAG}"
- sfx: card@0.1, click@0.36
- camera: medium on the leader, whip to the card in my hand
- emotion: smug
- faces: aiko=smug, hero=shocked
- weather: clear
- time: night
- mood: hype

### k14 · roofs
> Then they jumped.

- captions: THEN THEY *JUMPED*.
- action: the team turns and runs off the roof edge, one after another, into the dark
- sfx: swish@0.2, whoosh@0.5
- camera: behind me as they leap off
- emotion: shocked
- faces: hero=shocked
- weather: clear
- time: night
- mood: hype
- min: 1.4

### k15 · roofs
- action: grappling hooks fire, ropes snap onto the tower across the street, the team swings over the traffic far below in wide arcs and lands running
- sfx: hook@0.03, whoosh@0.3, whoosh@0.5 x0.7, land@0.85
- camera: wide side view across the street, following the swing arc
- weather: clear
- time: night
- mood: hype
- min: 2.4

### k16 · roofs
> So I jumped too!

- captions: SO I *JUMPED* TOO!
- action: someone left me a spare hook; I run and jump off the edge
- sfx: hook@0.4, whoosh@0.58
- camera: low in front of me as I jump toward the camera
- emotion: panic
- faces: hero=scared
- weather: clear
- time: night
- mood: hype

### k17 · roofs
> A grappling hook is just a ROP chain. One bad gadget, and you fall.

- captions: A GRAPPLING HOOK | IS JUST | A *ROP* CHAIN. | ONE BAD *GADGET*, | AND YOU *FALL*.
- action: me swinging wildly on the rope over the street, legs flailing, cars far below
- sfx: zip@0.03, whoosh@0.35, whoosh@0.7 x0.6
- camera: from above, looking down past me at the traffic
- emotion: scared
- faces: hero=scared
- weather: clear
- time: night
- mood: hype

### k18 · roofs
> I landed. Barely.

- captions: I *LANDED*. | *BARELY*.
- action: I hit the next roof, tumble, and lie flat; the team already running past
- sfx: impact@0.22, land@0.4 x0.6
- camera: low on the roof, me sliding into frame
- emotion: flat
- faces: hero=dazed
- weather: clear
- time: night
- mood: funny

### k19 · roofs
> Building to building, they hacked the whole city.

- captions: BUILDING TO *BUILDING*, | THEY HACKED | THE WHOLE *CITY*.
- action: the team runs across rooftops and swings over gaps, laptops out, a screen flipping red behind each landing
- sfx: land@0.25, whoosh@0.45, land@0.7 x0.7
- camera: tracking alongside the run, wide
- emotion: excited
- faces: aiko=determined
- weather: clear
- time: night
- mood: hype

### k20 · roofs
> The billboard password? Admin, admin.

- captions: THE BILLBOARD *PASSWORD*? | ADMIN, *ADMIN*.
- action: a team member at a billboard's control box types admin / admin: "ACCESS GRANTED"
- sfx: keys@0.1, ding@0.6
- qa: cut (the billboard's ACCESS GRANTED pops on)
- camera: over the shoulder onto the login screen
- emotion: smug
- faces: aiko=smug
- weather: clear
- time: night
- mood: funny

### k20b · city
> Vending machines: SQL injection. Traffic lights: format string bug.

- captions: VENDING MACHINES: | SQL *INJECTION*. | TRAFFIC LIGHTS: | FORMAT *STRING* BUG.
- say: Vending machines: sequel injection. Traffic lights: format string bug.
- action: down on the street a vending machine sprays free cans at a crowd ("' OR 1=1 --" on its screen), then every traffic light on the avenue flickers "%x %x %x" and goes all green
- sfx: click@0.1, swish@0.5 x0.7, blip@0.6, blip@0.7 x0.7
- qa: cut (the vending machine, then the traffic lights)
- camera: street level, quick cut from the vending machine to the row of traffic lights
- emotion: excited
- weather: clear
- time: night
- mood: funny

### k21 · city
> Every screen in the city showed their calling card.

- captions: EVERY *SCREEN* | IN THE CITY | SHOWED THEIR | CALLING *CARD*.
- action: billboards, shop signs and tower screens flip one after another to the red and black calling card; people on the street look up
- sfx: swish@0.02, blip@0.3, blip@0.55 x0.8
- camera: high wide over the street, screens flipping in a wave
- emotion: excited
- weather: clear
- time: night
- mood: hype

### k22 · roofs
> Wait. This is a crime!

- captions: WAIT. | THIS IS A *CRIME!*
- action: I grab my head in panic
- camera: close on me, quick push
- emotion: panic
- faces: hero=scared
- weather: clear
- time: night
- mood: panic

### k23 · roofs
> She showed me a contract. Signed by the mayor.

- captions: SHE SHOWED ME | A *CONTRACT*. | SIGNED BY | THE *MAYOR*.
- action: the leader holds up her phone: "AUTHORIZED RED TEAM ENGAGEMENT", signed
- sfx: blip@0.2
- camera: over my shoulder onto her phone, her masked face behind it
- emotion: serious
- faces: aiko=smug, hero=shocked
- weather: clear
- time: night
- mood: tense

### k24 · roofs
> The whole city was a CTF tonight. Fully in scope.

- captions: THE WHOLE CITY | WAS A *CTF* | TONIGHT. | FULLY IN *SCOPE*.
- say: The whole city was a C-T-F tonight. Fully in scope.
- action: the leader spreads her arms at the neon city; big comic letters "IN SCOPE"
- sfx: swish@0.08 x0.8
- camera: low behind her, the city spread out ahead
- emotion: excited
- faces: aiko=grin
- weather: clear
- time: night
- mood: hype

### k25 · roofs
> Last flag: on top of City Hall. Behind the blue team's firewall.

- captions: LAST *FLAG*: | ON TOP OF | CITY *HALL*. | BEHIND THE | BLUE TEAM'S *FIREWALL*.
- action: City Hall's tower across the city, a blue laser grid wrapped around its top, a glowing flag above it
- sfx: riser@0.25 x0.8
- camera: long lens from our roof to the tower, slow push
- emotion: serious
- weather: clear
- time: night
- mood: tense

### k26 · tower
> Sekai popped it in seconds. Crypto, rev, forensics. Easy.

- captions: SEKAI POPPED IT | IN *SECONDS*. | CRYPTO, REV, | FORENSICS. *EASY*.
- action: the team swings in; the laser grid floods with hex, glitches and shatters
- sfx: hook@0.1, whoosh@0.28, glass@0.33, land@0.8
- camera: wide on the tower top as the grid breaks
- emotion: excited
- faces: aiko=determined
- weather: clear
- time: night
- mood: hype

### k27 · tower
> Then the last lock. Pwn and web. Even their leader got stuck.

- captions: THEN THE *LAST* LOCK. | *PWN* AND WEB. | EVEN THEIR LEADER | GOT *STUCK*.
- say: Then the last lock. Pone and web. Even their leader got stuck.
- action: a terminal at the top of the tower shows "FINAL LOCK: pwn + web, 0 solves" over a wall of hex; the leader stares at it, frozen
- sfx: error@0.1
- camera: medium on the leader at the terminal
- emotion: shocked
- faces: aiko=sad, hero=shocked
- weather: clear
- time: night
- mood: tense

### k28 · tower
> But those are the only two things I'm good at.

- captions: BUT THOSE ARE | THE ONLY *TWO* THINGS | I'M *GOOD* AT.
- action: I step up to the terminal
- camera: low, me stepping into frame past the leader
- emotion: happy
- faces: hero=determined, aiko=shocked
- weather: clear
- time: night
- mood: hype

### k29 · tower
> Heap overflow. SQL injection. Root.

- captions: HEAP *OVERFLOW*. | SQL *INJECTION*. | *ROOT*.
- say: Heap overflow. Sequel injection. Root.
- action: I type fast; the exploit runs line by line, "[+] shell", "# whoami: root"
- sfx: keys@0.03, keys@0.42, blip@0.85
- camera: over my shoulder onto the terminal
- emotion: smug
- faces: hero=smug
- weather: clear
- time: night
- mood: hype

### k30 · tower
> Flag. First blood. Me!

- captions: *FLAG*. | FIRST *BLOOD*. | *ME!*
- action: the flag "SEKAI{n0b0dy_1s_4_n0b0dy}" pops; a giant red "FIRST BLOOD" banner; fireworks of red sparks
- sfx: boom@0.03, ding@0.12
- camera: low hero shot, me with fists up, the flag glowing above
- emotion: excited
- faces: hero=laugh
- weather: clear
- time: night
- mood: triumph

### k31 · tower
- action: the leader steps up and slowly takes off her mask
- camera: close on her face as the mask comes off
- faces: aiko=smug, hero=shocked
- weather: clear
- time: night
- mood: tense
- min: 1.6

### k32 · tower
> The quiet girl from the café.

- captions: THE *QUIET* GIRL | FROM THE *CAFÉ*.
- action: it's her: same face, same smile; I stand there frozen
- camera: two-shot, her smiling, me shocked
- emotion: shocked
- faces: aiko=happy, hero=shocked
- weather: clear
- time: night
- mood: tense

### k33 · tower
> She smiled. She wrote those challenges.

- captions: SHE *SMILED*. | SHE *WROTE* | THOSE CHALLENGES.
- action: she winks and holds up her phone: "pwn/insane · web/insane · author: aiko"
- sfx: blip@0.3
- camera: close on her, slow push
- emotion: smug
- faces: aiko=wink
- weather: clear
- time: night
- mood: funny

### k34a · tower
> Teach me again tomorrow?

- captions: TEACH ME | AGAIN *TOMORROW*?
- speaker: aiko
- action: flash of the café (warm, faded): she smiles at me over her laptop and asks
- camera: two-shot across both tables
- emotion: whisper
- faces: aiko=happy, hero=happy
- weather: clear
- time: night
- mood: funny
- min: 1.8

### k34 · tower
> And every hint I gave her was the tryout.

- captions: AND EVERY *HINT* | I GAVE HER | WAS THE *TRYOUT*.
- action: flash of the café: me explaining, her nodding; back on the tower, I sit down hard
- sfx: land@0.34
- qa: cut (the café flashback, then the tower)
- camera: medium on me, the city behind
- emotion: shocked
- faces: hero=dazed, aiko=happy
- weather: clear
- time: night
- mood: funny

### k34b · tower
> Rule one of CTF: never trust the challenge author.

- captions: RULE ONE | OF *CTF*: | NEVER TRUST | THE CHALLENGE *AUTHOR*.
- say: Rule one of C-T-F: never trust the challenge author.
- action: she taps the calling card in my hand and grins; the card flips to "TRYOUT: PASSED"
- sfx: card@0.45, ding@0.52
- camera: close two-shot on the card between us
- emotion: smug
- faces: aiko=grin, hero=dazed
- weather: clear
- time: night
- mood: funny

### k34c · tower
> Zafir... the hints weren't the only reason I sat next to you.

- captions: *ZAFIR*... | THE HINTS WEREN'T | THE ONLY *REASON* | I SAT | NEXT TO *YOU*.
- say: Zafir... the hints weren't the only reason I sat next to you.
- speaker: aiko
- action: she steps in close, looks away and smiles; a faint pink on her cheeks; I freeze
- camera: two-shot, pushing in on the two of us
- emotion: whisper
- faces: aiko=embarrassed, hero=shocked
- weather: clear
- time: night
- mood: funny

### k35 · city
> Now I'm on Project Sekai. Writeup? Coming soon.

- captions: NOW I'M ON | PROJECT *SEKAI*. | *WRITEUP*? | COMING *SOON*.
- action: morning; the scoreboard billboard shows a new member on the team; me in a black team jacket next to her at the café; she scoots her chair a little closer
- camera: low on the two of us, the billboard behind
- emotion: happy
- faces: hero=happy, aiko=happy
- weather: clear
- time: golden
- mood: triumph
- light: golden

### k36 · city
> Next year's tryout? I'm writing the pwn.

- captions: NEXT YEAR'S *TRYOUT*? | I'M WRITING | THE *PWN*.
- say: Next year's tryout? I'm writing the pone.
- action: I hold up my phone: "pwn/insane · author: zafir · 0 solves"; I smirk at the camera
- sfx: click@0.2
- camera: close on me holding the phone up, push in
- emotion: smug
- faces: hero=smug
- weather: clear
- time: golden
- mood: funny
- light: golden
