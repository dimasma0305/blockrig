# AGENTS.md: "Project Sekai After Dark" (made from examples/template)

**The rules and the skills live in the template, once:** read [`../template/AGENTS.md`](../template/AGENTS.md) and
follow it here. Where it says `.agents/skills/<stage>`, read [`../template/.agents/skills/<stage>/SKILL.md`](../template/.agents/skills/).
Improve the template's rules and skills when you learn something, so every video gets it; write only what is
specific to this video below.

## This video

"Project Sekai After Dark" (~95 s): in a city where everyone hacks, rank-4,812 player "zafir" takes Project
Sekai's tryout (the #1 CTF team: the user's own team, with its real logo, blues and handles; the leader in the
romance beat keeps an invented name): zero in crypto, rev, forensics, OSINT and misc, but the
only solve on the insane pwn and web. The flag is an address; that night is a legal red-team engagement: masks,
calling cards, grappling-hook swings between rooftops, City Hall's firewall, and a final pwn + web lock only he
can open. The quiet girl at
the cafe is the leader. Places: the day/night avenue with traffic and crowds, four code-built rooftops (A-D) plus
tower E, City Hall's top (all in src/world/World.ts). Unusual code: src/direction/performance.ts stages every shot
(swingAt/hang pin the hand to the rope path), src/direction/camera.ts guards every camera against the near
foreground (a short raycast), World.update takes nightK and stopCars (traffic queues at the zebra), and
Layers2D.tsx draws the comic bursts and the k34 flashback tint. No applyHaze: it turned the night cream.
Every camera goes through blockrig/video guardCamera in Video.tsx (out of walls and people, faces pulled into
frame; "[camera] kNN: moved ..." in the stills log says when it acted). The logo and the MC's profile picture
load from assets/brand/ (git-ignored; src/world/brand.ts): drop the picture in as assets/brand/zafir.png.

Read `docs/feedback.md` first.
