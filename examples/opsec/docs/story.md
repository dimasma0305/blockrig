---
title: OPSEC Level
slug: opsec
fps: 30
size: 1080x1920
---

# OPSEC Level

- **Hook (first 2 s):** In this world, everyone's OPSEC level floats above their head.
- **Plot:** My neighbor posts his house keys in 4K (level 2), my teacher's password is on a sticky note on the projector (level 1), my dad posts every boarding pass (level -10). I'm a 99: VPN, burner phone, tape on my webcam. One point from 100, Mom posts my baby photo with my full name, birthday and my first pet's name. Zero.
- **Twist:** the dog, Mr. Whiskers (my "first pet", the answer to my security question), is still a thousand.
- **Comment bait:** what's YOUR OPSEC level?
- **Length:** ~30 s, 15 shots, 3 locations (the street, the classroom, my room).
- **The levels:** a sign above everyone's head, `OPSEC` and a number, coloured by level (red at the bottom, gold at 90+). `levels:` in a shot says who shows which number (`a -> b` counts across the shot).

<!--
How to write a shot (blockrig/src/cli/docs.mjs compiles this file into src/generated/story.json):

### <id> · <location>
> Narration, one or two sentences. Leave the quote out for a silent shot, and give it a "min".

- captions: 2-4 WORDS | PER CAPTION | *ONE* WORD IN STARS IS HIGHLIGHTED   (must cover the narration, in order)
- levels: who=number (who=a -> b counts across the shot)
- action, camera, emotion, faces, time, mood, light, min, screen: see the template
-->

## Shots

### o01 · town
> In this world, everyone's OPSEC level floats above their head.

- captions: IN THIS *WORLD*, | EVERYONE'S | *OPSEC* LEVEL | FLOATS ABOVE | THEIR *HEAD*.
- say: In this world, everyone's op-sec level floats above their head.
- action: the street, people standing around on their phones and laptops, a level sign over every head
- camera: crane down over the street
- emotion: flat
- levels: dad=-10, mom=7, friend=2, tm1=45, tm2=12, kidA=3, kidB=60, hero=99
- time: day
- mood: funny

### o02 · town
> My neighbor's a two.

- captions: MY *NEIGHBOR'S* | A *TWO*.
- action: my neighbor in front of his house, waving, a red 2 over him
- camera: medium on neighbor
- emotion: neutral
- faces: friend=happy
- levels: friend=2
- time: day
- mood: funny

### o03 · town
> He posted his new house keys. In 4K.

- captions: HE POSTED HIS | NEW *HOUSE KEYS*. | IN *4K*.
- action: he holds his phone up proudly: his post, a crisp photo of his keys, every notch visible
- camera: close on the phone
- emotion: smug
- faces: friend=grin
- screen: KEYS
- levels: friend=2
- time: day
- mood: funny

### o04 · preschool
> My teacher's a one.

- captions: MY *TEACHER'S* | A *ONE*.
- action: the classroom, the teacher at the front by the projector board, the class at their desks
- camera: wide on the class
- emotion: neutral
- faces: xor=happy
- levels: xor=1
- time: day
- mood: funny

### o05 · preschool
> Her password is on a sticky note. On the projector.

- captions: HER *PASSWORD* | IS ON A | STICKY NOTE. | ON THE *PROJECTOR*.
- action: the projector board: a giant sticky note with her password; the whole class leans in, typing
- camera: over the class onto the board
- emotion: shocked
- faces: xor=happy, tm1=grin, tm2=grin
- screen: STICKY
- levels: xor=1
- time: day
- mood: funny

### o06 · town
> My dad's negative ten.

- captions: MY *DAD'S* | NEGATIVE *TEN*.
- action: Dad on the street with his suitcase, a blinking -10 over him
- camera: low angle on dad
- emotion: flat
- faces: dad=smug
- levels: dad=-10
- time: day
- mood: funny

### o07 · town
> He posts every boarding pass.

- captions: HE POSTS EVERY | *BOARDING PASS*.
- action: Dad holds up his phone, proud: his boarding pass, barcode and all
- camera: close on the phone
- emotion: sad
- faces: dad=happy
- screen: BOARDING
- levels: dad=-10
- time: day
- mood: funny

### o08 · room
> Me? Ninety-nine.

- captions: ME? | *NINETY-NINE*.
- action: me in my gaming chair, turned to the camera, hood up, a gold 99 over my head
- camera: low angle on me
- emotion: smug
- faces: hero=smug
- levels: hero=99
- time: night
- mood: funny
- light: studio

### o09 · room
> VPN. Burner phone. Tape on my webcam.

- captions: *VPN*. | *BURNER* PHONE. | TAPE ON MY *WEBCAM*.
- say: V-P-N. Burner phone. Tape on my webcam.
- action: my monitor: VPN connected, a burner phone, the webcam taped over; me typing
- camera: over my shoulder onto the screen
- emotion: smug
- faces: hero=smug
- screen: OPSEC
- levels: hero=99
- time: night
- mood: funny
- light: indoor

### o10 · room
> Today I was one point from a hundred.

- captions: TODAY I WAS | ONE POINT | FROM A *HUNDRED*.
- action: the level over my head flickers up, 99 to 99.9; I grin
- camera: close on me
- emotion: excited
- faces: hero=grin
- levels: hero=99 -> 99.9
- time: night
- mood: funny
- light: indoor

### o11 · room
> Then Mom posted my baby photo.

- captions: THEN *MOM* | POSTED MY | *BABY PHOTO*.
- action: Mom comes into my room holding her phone up, beaming
- camera: medium on mom
- emotion: scared
- faces: mom=happy, hero=scared
- levels: mom=7, hero=99.9
- time: night
- mood: funny
- light: indoor

### o12 · room
> Full name. Birthday. Caption: his first pet was Mr. Whiskers!

- captions: *FULL NAME*. | *BIRTHDAY*. | CAPTION: | HIS FIRST PET WAS | *MR. WHISKERS*!
- say: Full name. Birthday. Caption: his first pet was Mister Whiskers!
- action: her post on my monitor: my baby photo, full name, birthday, school, and the dog's name
- camera: close on the screen
- emotion: panic
- faces: mom=happy, hero=scared
- screen: MOM POST
- levels: hero=99.9
- time: night
- mood: funny
- light: indoor

### o13 · room
- captions: ...
- action: silent: my face as the level spins down
- camera: close on me, push in
- faces: hero=shocked
- levels: hero=99.9 -> 0
- time: night
- mood: funny
- light: studio
- min: 1.2

### o14 · room
> Zero.

- captions: *ZERO*.
- action: me slumped in my chair, a grey 0 over me
- camera: wide on me
- emotion: sad
- faces: hero=sad
- levels: hero=0
- time: night
- mood: funny
- light: indoor

### o15 · room
> And Mr. Whiskers? Still a thousand.

- captions: AND *MR. WHISKERS*? | STILL A *THOUSAND*.
- say: And Mister Whiskers? Still a thousand.
- action: the dog on the rug in sunglasses, a gold 1000 over him
- camera: low angle on the dog, push in
- emotion: smug
- levels: dog=1000
- time: night
- mood: funny
- light: indoor
- min: 2.2
