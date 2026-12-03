---
title: My Crypto Teammate
slug: crypto
fps: 30
size: 1080x1920
---

# My Crypto Teammate

- **Hook (first 2 s):** My CTF teammate cracks every crypto challenge in thirty seconds.
- **Plot:** Three years on the same team, camera always off, one word in chat. I picture a forty-year-old cryptographer. At the finals, in person, a girl sits at our table: she is xorQueen. We win, and now we date.
- **Twist:** her password is encrypted with my birthday.
- **Comment bait:** what's your teammate's real face?
- **Length:** ~30 s, 13 shots, 3 locations (my room, the finals hall, the street at sunset).
- **Dialogue:** `speaker:` me / xor / dad is spoken in that voice (docs/audio.md "Voices"); `say:` is how a name is pronounced.
- **The cute character:** xorQueen wears an anime dynamic head (gold eyes, brown wolf cut): she blinks, glances and talks (blockrig facsLive); I keep the template faces, swapped per line.

<!--
How to write a shot (blockrig/src/cli/docs.mjs compiles this file into src/generated/story.json):

### <id> · <location>
> Narration, one or two sentences. Leave the quote out for a silent shot, and give it a "min".

- captions: 2-4 WORDS | PER CAPTION | *ONE* WORD IN STARS IS HIGHLIGHTED   (must cover the narration, in order)
- speaker / say / note / title / timer / screen: see above
- action, camera, emotion, faces, time, mood, light, min: see the template
-->

## Shots

### s01 · room
> My CTF teammate cracks every crypto challenge in thirty seconds.

- captions: MY CTF *TEAMMATE* | CRACKS EVERY | *CRYPTO* CHALLENGE | IN *THIRTY* SECONDS.
- say: My C-T-F teammate cracks every crypto challenge in thirty seconds.
- action: me at my desk, the voice call on my monitor: xorQueen, camera off, the flag already in
- camera: over my shoulder onto the screen, slow push in
- emotion: flat
- faces: hero=shocked
- screen: CALL
- time: night
- mood: funny
- light: indoor

### s02 · room
> Three years on the same team. Camera off. One word in chat:

- captions: THREE *YEARS* | ON THE SAME TEAM. | CAMERA *OFF*. | ONE WORD IN CHAT:
- action: the team chat on my monitor, every message from her the same
- camera: close on the screen
- emotion: flat
- faces: hero=neutral
- screen: CHAT
- time: night
- mood: funny
- light: indoor

### s03 · room
> I pictured a forty-year-old cryptographer.

- captions: I *PICTURED* | A FORTY-YEAR-OLD | *CRYPTOGRAPHER*.
- action: what I imagine: a huge bearded-looking muscle man in my room, arms crossed, an RSA sign
- camera: low angle on him
- emotion: neutral
- faces: dad=smug
- time: night
- mood: funny
- light: indoor

### s04 · hall
> Then we made the finals. In person.

- captions: THEN WE MADE | THE *FINALS*. | IN *PERSON*.
- action: the finals hall, banners, team tables, me walking in
- camera: wide, then tracking beside me
- emotion: excited
- faces: hero=grin
- title: CTF FINALS
- time: day
- mood: tense

### s05 · hall
> Everyone showed up... except our crypto guy.

- captions: EVERYONE *SHOWED UP*... | EXCEPT OUR | *CRYPTO* GUY.
- action: me at our table looking around, the chair next to me empty
- camera: on me and the empty chair
- emotion: sad
- faces: hero=sad
- time: day
- mood: tense

### s05b · hall
> I texted: where are you? She replied: behind you.

- captions: I *TEXTED*: | WHERE ARE YOU? | SHE REPLIED: | *BEHIND* YOU.
- action: me reading my phone at the table, then turning round
- camera: close on me and the phone
- emotion: scared
- faces: hero=scared
- time: day
- mood: tense

### s06 · hall
> Then a girl sat down at our table.

- captions: THEN A *GIRL* | SAT DOWN | AT OUR *TABLE*.
- action: she walks in and sits in the empty chair, opens her laptop
- camera: over my shoulder onto her
- emotion: neutral
- faces: hero=dazed, xor=neutral
- time: day
- mood: story

### s07 · hall
> Padding oracle? Easy.

- captions: PADDING *ORACLE*? | *EASY*.
- speaker: xor
- action: she glances at the challenge, smug
- camera: close on her
- emotion: smug
- faces: xor=smug
- time: day
- mood: story

### s08 · hall
> Wait... YOU'RE xorQueen?!

- captions: WAIT... | *YOU'RE* XORQUEEN?!
- say: Wait... you're Zor-Queen?!
- speaker: me
- action: me jumping up, arms out
- camera: close on me
- emotion: shocked
- faces: hero=shocked
- time: day
- mood: funny
- min: 2.2

### s09 · hall
> Camera off. You talk too much.

- captions: CAMERA *OFF*. | YOU TALK | TOO *MUCH*.
- speaker: xor
- action: she does not look up, typing
- camera: over my shoulder onto her
- emotion: flat
- faces: xor=smug
- time: day
- mood: funny

### s09b · hall
> Also... I liked your writeups.

- captions: ALSO... | I LIKED YOUR *WRITEUPS*.
- say: Also... I liked your write-ups.
- speaker: xor
- action: she looks away, shy, a blush
- camera: close on her
- emotion: whisper
- faces: xor=embarrassed, hero=embarrassed
- time: day
- mood: story
- min: 2.4

### s10 · hall
> We took first place. By three points.

- captions: WE TOOK | *FIRST* PLACE. | BY THREE *POINTS*.
- action: confetti, the trophy on our table, both of us cheering
- camera: push in on the two of us
- emotion: excited
- faces: hero=laugh, xor=happy
- time: day
- mood: triumph

### s11 · town
> Now we're dating. Her password? Encrypted... with my birthday.

- captions: NOW WE'RE *DATING*. | HER *PASSWORD*? | ENCRYPTED... | WITH MY *BIRTHDAY*.
- action: the two of us walking down the street at sunset
- camera: tracking beside us
- emotion: happy
- faces: hero=embarrassed, xor=happy
- time: golden
- mood: calm
