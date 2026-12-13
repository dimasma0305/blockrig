---
title: The Bug Farm
slug: bugfarm
fps: 30
size: 1080x1920
---

# The Bug Farm

- **Hook (first 2 s):** In this world, bugs grow on farms, and anyone can farm them.
- **Plot:** The old farmers dig by hand: one real bug, one bounty. Then the coin hunters arrive, who farm whatever pays this month (last month: coins falling from the sky; this month: bugs). Free AI tractors are handed out, the coin boss posts a guide to farming bugs "the right way", and an old farmer quotes it: it'll grow ten thousand fake bugs. Then everyone presses start and nobody looks. The Bounty Office drowns in ten thousand reports ("Critical: the website has a website"). Old farmers want the tractors banned; the coin hunters say they just follow the meta: is it wrong to learn? The old farmer walks over: we're not scared you'll take our bugs, just check them before you send them. One coin hunter kid actually reads the manual (check your bug first) and gets paid.
- **Twist:** the Bounty Office fixes the flood by buying an AI to read the AI reports. Nobody has found a bug since.
- **Comment bait:** team tractor or team hoe?
- **Inspired by** an argument (Nov-Dec 2026) between a bug-bounty community and a crypto airdrop-farming community: airdrop farmers moved into bug bounty with free AI tools, a guide to "proper" reports was mocked as a slop factory, and the bug hunters later said they had no problem with newcomers, only with unchecked AI reports. Fictional and neutral: no real people, names or handles; both sides get a joke, and the point is the one both sides share (tools are tools: check your work).
- **Length:** ~60 s, 18 shots, 2 locations (the farm, the Bounty Office). The office is built in the template's classroom (`preschool` in src/world/World.ts).

<!--
How to write a shot (blockrig/src/cli/docs.mjs compiles this file into src/generated/story.json):

### <id> · <location>
> Narration, one or two sentences.

- captions: 2-4 WORDS | PER CAPTION | *ONE* WORD IN STARS IS HIGHLIGHTED   (must cover the narration, in order)
- action, camera, emotion, faces, time, mood, light, min, screen, say: see the template
-->

## Shots

### b01 · farm
> In this world, bugs grow on farms, and anyone can farm them.

- captions: IN THIS *WORLD*, | *BUGS* GROW | ON FARMS, | AND ANYONE | CAN *FARM* THEM.
- action: the farm from above: rows of crops with glowing bugs on them, a farmer digging, the Bounty Office barn
- camera: crane down over the fields
- emotion: flat
- time: day
- mood: funny

### b02 · farm
> The old farmers dug by hand: one bug, one bounty.

- captions: THE *OLD* FARMERS | DUG BY *HAND*: | ONE BUG, | ONE *BOUNTY*.
- action: the old farmer digs with his hoe, pulls up one glowing bug, holds it up proudly
- camera: medium on dad
- emotion: neutral
- faces: dad=determined
- time: day
- mood: funny

### b13 · farm
> Then the coin hunters came to the farm.

- captions: THEN THE *COIN* | *HUNTERS* CAME | TO THE FARM.
- action: a crowd of coin hunters (the coin boss in front) walks in past the fields, coins on little parachutes drifting down behind them
- camera: wide on the crowd walking in
- emotion: excited
- faces: mom=grin, tm1=grin, tm2=happy, kidA=laugh, kidB=grin, hero=happy
- time: day
- mood: funny

### b14 · farm
> Last month, they farmed coins that fell from the sky. This month, the meta was bugs.

- captions: LAST MONTH, | THEY FARMED *COINS* | THAT FELL | FROM THE *SKY*. | THIS MONTH, | THE *META* | WAS *BUGS*.
- action: coins on parachutes falling around the crowd, everyone cheering up at them; then the coin boss points at the glowing bugs in the crops
- camera: low angle up at the falling coins, then over their shoulders onto the bugs
- emotion: excited
- faces: mom=smug, tm1=laugh, tm2=happy, kidA=laugh, kidB=grin, hero=happy
- time: day
- mood: funny

### b03 · farm
> And then, someone gave out free AI tractors.

- captions: AND THEN, SOMEONE | GAVE OUT | *FREE* AI *TRACTORS*.
- say: And then, someone gave out free A-I tractors.
- action: a row of shiny tractors under a FREE AI TRACTORS banner, a seller waving people in
- camera: wide on the tractors
- emotion: excited
- faces: friend=grin
- time: day
- mood: funny

### b15 · farm
> The coin boss posted a guide: how to farm bugs the right way.

- captions: THE COIN *BOSS* | POSTED A *GUIDE*: | HOW TO FARM BUGS | THE *RIGHT* WAY.
- action: the coin boss holds up her phone: her post, HOW TO FARM BUGS THE RIGHT WAY, a short checklist
- camera: close on her phone
- emotion: happy
- faces: mom=smug
- screen: GUIDE
- time: day
- mood: funny

### b16 · farm
> An old farmer quoted it: this guide will grow ten thousand fake bugs.

- captions: AN *OLD* FARMER | QUOTED IT: | THIS GUIDE WILL GROW | TEN THOUSAND *FAKE* BUGS.
- action: the old farmer holds up his phone: his quote post laughing at the guide, the guide under it
- camera: close on his phone
- emotion: angry
- faces: dad=furious
- screen: QUOTE
- time: day
- mood: funny

### b04 · farm
> Everyone pressed start. Nobody looked.

- captions: EVERYONE PRESSED *START*. | *NOBODY* LOOKED.
- action: new farmers on tractors drive in every direction over the crops, flattening them
- camera: low angle on the tractors
- emotion: flat
- faces: tm1=laugh, tm2=grin, kidA=laugh
- time: day
- mood: funny

### b05 · preschool
> The Bounty Office got ten thousand reports by lunch.

- captions: THE *BOUNTY* OFFICE | GOT TEN *THOUSAND* | REPORTS BY *LUNCH*.
- action: the triager at her desk, buried under a mountain of paper reports; the board: REPORTS TODAY 10,000
- camera: medium on her
- emotion: shocked
- faces: xor=dazed
- screen: REPORTS
- time: day
- mood: funny

### b06 · preschool
> Critical: the website has a website.

- captions: *CRITICAL*: | THE WEBSITE | HAS A *WEBSITE*.
- say: Critical. The website... has a website.
- action: one report on her monitor: severity CRITICAL, "the website has a website", proof of concept: a screenshot of the website
- camera: close on the screen
- emotion: flat
- screen: SLOP
- time: day
- mood: funny

### b07 · farm
> Old farmers: pests! Coin hunters: we just follow the meta. Is it wrong to learn?

- captions: OLD FARMERS: | *PESTS*! | COIN HUNTERS: | WE JUST FOLLOW | THE *META*. | IS IT WRONG | TO *LEARN*?
- action: the old farmer shaking his fist at the tractors; the coin hunters on their tractors shrugging back
- camera: wide on the argument
- emotion: angry
- faces: dad=furious, tm1=sad, tm2=sad
- time: day
- mood: funny

### b17 · farm
> Then the old farmer walked over. We're not scared you'll take our bugs.

- captions: THEN THE OLD FARMER | WALKED *OVER*. | WE'RE NOT *SCARED* | YOU'LL TAKE | OUR *BUGS*.
- action: the old farmer and the coin boss face each other between the crops; he talks calmly, she looks worried
- camera: medium on the two of them
- emotion: neutral
- faces: dad=determined, mom=sad
- time: day
- mood: story

### b18 · farm
> Just check them before you send them.

- captions: JUST *CHECK* THEM | BEFORE YOU *SEND* THEM.
- action: the old farmer holds out the tractor manual, open at page one; the coin boss smiles
- camera: medium on the two of them
- emotion: serious
- faces: dad=happy, mom=happy
- time: day
- mood: story

### b08 · farm
> And one coin hunter kid actually read the manual.

- captions: AND ONE COIN HUNTER | *KID* ACTUALLY | READ THE *MANUAL*.
- action: the kid sits on his parked tractor, reading the thick tractor manual
- camera: close on me
- emotion: neutral
- faces: hero=determined
- time: day
- mood: story

### b09 · farm
> Page one: check your bug first.

- captions: PAGE *ONE*: | CHECK YOUR | BUG *FIRST*.
- action: the manual's first page, big letters: DON'T USE IT RAW. CHECK YOUR BUG FIRST.
- camera: close on the manual
- emotion: serious
- screen: MANUAL
- time: day
- mood: story

### b10 · farm
> He found one real bug. Paid.

- captions: HE FOUND ONE | *REAL* BUG. | *PAID*.
- action: the kid holds up one glowing bug and a bounty cheque; confetti
- camera: low angle on me
- emotion: happy
- faces: hero=laugh
- time: day
- mood: triumph

### b11 · preschool
> So the Office bought an AI to read the AI reports.

- captions: SO THE OFFICE | BOUGHT AN *AI* | TO READ THE | *AI* REPORTS.
- say: So the office bought an A-I to read the A-I reports.
- action: the triager leans back, feet up; her monitor: AI TRIAGE, reports flying in and out, REJECTED REJECTED REJECTED
- camera: close on the screen
- emotion: smug
- faces: xor=smug
- screen: AI TRIAGE
- time: day
- mood: funny

### b12 · preschool
> Nobody's found a bug since.

- captions: NOBODY'S FOUND | A *BUG* SINCE.
- action: the triager asleep at her desk, the paper pile, the AI still rejecting; a bug crawls across the desk, unnoticed
- camera: wide on her
- emotion: flat
- faces: xor=sleepy
- screen: AI TRIAGE
- time: day
- mood: funny
- min: 2.2
