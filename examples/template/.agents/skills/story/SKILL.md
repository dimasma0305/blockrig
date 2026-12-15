---
name: story
description: Write the story, narration, captions and shot list in docs/story.md for a viral Roblox-style short - the hook, escalation, twist, silent reaction beats, and per-shot action, camera, faces, weather and time of day. Use first for a new video, and whenever the user wants a story, script, idea, hook, plot or shot list, or says a video is boring or needs a better story.
---

# Story

Use [story and direction](../blockrig-api/references/direction.md) for the supported story, cast and timing helpers. For automatic staging, remove `staging: directed` when replacing a demo shot. Preserve intentionally authored shots.

For first-person narration choose whose eyes the audience sees through. Use `- camera: POV hero` to follow the head, or `- camera: POV hero -> sister` to watch the listener. Swap the names for the reverse angle. `speaker` still controls the voice. See the [camera skill](../camera/SKILL.md#first-person-shots).

## Shape

Write the visible action and key prop explicitly. For example, “She presses Enter on the laptop and the result turns green” gives `npx blockrig guide --story` enough information to surface contact and display checks. Keep camera notes separate. Review the proposed topics against the intended performance.

1. **Hook in the first line (2 s)**, a rule of the world: "In this town, …", "In this world, …", "Never …". No greeting.
2. **Make it personal:** one line on who the narrator is and why they break the rule.
3. **Escalate in threes:** each beat one clear action in one place, stakes rising.
4. **Silent reaction beat** right after the biggest surprise: no narration, `min: 1.2–1.6`, a face or the world reacting (storm, crowd turning).
5. **Twist that echoes the hook**, so the video loops. Leave one question for the comments.

A very short clip (5–10 s) works as a single joke: setup, reaction, payoff.

Original stories and characters only. Use popular videos for format and pace, never their plots, characters or lines.
Keep it watchable by a broad young audience: no gore, nothing sexual.

## Budget

Plan ~2.7 words a second overall (≈160 wpm, measured on popular shorts):

| Video | Words | Shots |
|---|---|---|
| 5 s | ~13 | 3–4 |
| 15 s | ~40 | 7 |
| 30 s | ~80 | 14 |
| 60 s | ~160 | ~28 |

Two or three locations; each costs build time.

## Writing shots in docs/story.md

When the intention changes mid-line, separate sentences with punctuation and whitespace. For Qwen use `- instruct: Start calm, then blurt out the last word` for a specific performance. For Qwen and Fish, `- tones: nervous | confident` gives the two sentences different delivery. Use `- inflection: rise`, `fall` or `level` to rank the last word in expressive auditions. Keep acting directions out of captions and speech text.

The comment at the top of `docs/story.md` is the format. Per shot:

- `> narration` — one or two short sentences. Punctuate for speech: "?" rises, "..." is a beat, "!" adds energy (the mood itself comes from `emotion:`).
- `captions:` 2–4 words each, separated by `|`, covering the narration in order; one `*word*` highlighted per caption at most.
- `action:` one action the rig can do (clips in `src/cast/clips.ts`: walk, run, sit, point, shrug, armsCrossed, lookUp, gasp, panic, slump, cheer, celebrate…). Emotion = pose + face.
- `camera:` position, tightness, at most one move; vary it every shot (wide, close, low, top-down, over-shoulder).
- `emotion:` how the narrator says it, from the line's meaning (neutral, happy, excited, panic, shocked, scared, sad, serious, smug, angry, whisper). Read the story aloud in your head and mark each line; vary it, since a flat run of one mood is boring. Never use "!" just to add energy to a sad line.
- `faces:` can also use the Roblox reaction names in [assets/reactions.json](../../../assets/reactions.json) on classic heads, e.g. `hero=gasp, sister=deadpan`. Other face expressions (dynamic-head presets / face-accessory sets: neutral happy grin laugh smug wink determined angry furious roar shocked scared sad hurt sleepy embarrassed dazed).
- `weather:` and `time:` for every outdoor shot; `a -> b` changes across the shot (storm -> golden for relief).
- `mood:` one word, for music and colour.
- `light:` (optional) a lighting preset for the shot: day, golden, night, indoor, studio (world skill). Leave it out for the sky's own light.

- `speaker:` (dialogue): who says the line (me, mom, dad...). It gets that character's own voice (docs/audio.md "## Voices", voice skill) and the caption a small tag in their colour (Captions `speakers`). The narrator keeps one voice; one voice for every character was "hard to understand" (nasa video).
- `say:` how the narrator pronounces a name or acronym ("C-T-Fs", "O-S-C-P", "kurenaifu"), same word count as the line; the captions keep the real spelling. Dialogue sketches with many silent beats read slower: `npm run check` measures pace over the spoken shots only.
- In docs/audio.md "Music", `- s54: none` is silence ("the music stops").

`npm run docs` checks all of this (captions cover narration, faces exist, weather/time known) and fails loudly.

## Narration psychology

The narration has one job: stop the scroll, then make leaving feel like losing something. Each rule says why it works;
the examples are from this repo's videos (OPSEC Level, The Bug Farm, My Crypto Teammate).

1. **Break a pattern in the first 2 s.** The brain skips what it expects. Formula: "In this world, [ordinary thing] +
   [one impossible rule]": "In this world, everyone's OPSEC level floats above their head." Never a greeting.
2. **Keep a question open.** An unanswered question is hard to walk away from. Plant one early, answer it late, and
   every 5–8 s answer one question while opening the next: "…and I've never seen her face." "I was one point from a
   hundred." (what goes wrong?)
3. **Be specific.** Exact numbers, times and objects make the viewer picture it, and they are funnier than vague lines:
   "He posted his new house keys. In 4K." not "he posts personal stuff"; "ten thousand reports by lunch" not "lots".
4. **Three beats, and the third breaks the pattern.** Two set a rhythm; the third goes past it, and that is the laugh:
   "Neighbor: two. Teacher: one. Dad: negative ten."
5. **First or second person.** "I" pulls the viewer into the narrator's head; "you" is stronger still for a hook:
   "You think your OPSEC is fine. Then your mom gets Facebook."
6. **Brag, small detail, collapse.** A confident narrator brought down is satisfying, as long as the fall is gentle and
   the narrator stays likeable: "Me? Ninety-nine." → "Then Mom posted my baby photo." → "Zero." Say the collapse in as
   few words as possible.
7. **The punchline word goes last, in a short sentence.** Long sentences build tension; a short one releases it, and
   the last word lands hardest: "OPSEC level after that? Zero." not "Zero was my OPSEC level after that."
8. **One silence, right before the twist.** A half-second pause makes the viewer lean in. Use it once per video
   (the silent reaction beat in "Shape"); more than once and it drags.
9. **One in-group joke, one joke for everyone.** A line only the community gets ("Did you try admin, admin?",
   "flag{example}") makes those viewers feel smart, and they share and comment to show it. Keep the main joke readable
   by anyone.
10. **End on a loop or a question.** A last line that leads back into the first gets rewatches; one small unanswered
    detail gets comments ("Mr. Whiskers is still a thousand": why?). Put an identity question in the post caption, not
    the narration: "What's YOUR OPSEC level?"

Cut: filler ("basically", "literally", "so yeah"), sentences over ~12 words, and explaining a joke after it lands. Each
costs about half a second, which a 30-second short cannot spare.

### Checklist (score the script before voicing it)

1. The hook breaks a rule or pattern, in under 2 seconds?
2. There is always an open question the viewer wants answered?
3. Every line is specific: numbers, objects, times?
4. Each punchline word is the last word of its sentence?
5. Exactly one silent beat, right before the twist?
6. One in-group joke, and the main joke works for everyone?
7. The ending loops back to the hook or leaves a question?

## Before handing off

Read the narration at speed and count words against the budget, and score it against the narration checklist above. Show the user the hook and one-line plot; let them
redirect before voicing.

## Make it easy to follow (the user found a jargon-heavy short "hard to understand")

- **Show the rule, don't only say it.** The hook "In this world, everyone…" gets an establishing shot of that world
  (a street where everyone does the thing, a billboard with the rule), then the hero.
- **One idea per joke, readable with the sound off.** A joke that needs insider knowledge or a chain of small actions
  (a plush swapped for a trophy in a suitcase) gets cut, or gets a visual punchline: the thing on a screen, a sign,
  a receipt. Ask "would a 12-year-old who never heard of X get it?"
- **Explain jargon on screen**: `- note: CTF = a hacking competition` (a white sticker under the title card).
- **Real things look real**: when the story names real channels, teams or brands and the user wants them shown,
  use their real avatars, logos and video thumbnails (assets skill, "Real creator images"), not drawn stand-ins.
