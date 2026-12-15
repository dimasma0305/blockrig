# Changelog

## Unreleased

- **CI compatibility.** On three r128, `AnimeActor.point`, `reachHand` and `refineLimbs` could read a stale bone transform before rendering. They now refresh the parent chain when sampling offsets. The Node and Bun physics benchmark runs with just the root dependencies.

- **CTF dialogue.** `matchScore` recognizes Whisper’s paired “ah-rah, ah-rah” spelling of “ara ara” while rejecting dropped or extra repetitions.

- **Qwen3-TTS.** The Rain Check audition led to a new local default for narration and dialogue. `planVoiceTake` separates CustomVoice instructions from spoken words. The CLI uses three seeded readings, checks the selected audio with Whisper, and caches raw takes by preset and direction. Explicit engine selections still work.

- **Voice acting.** Rain Check needed more than one mood for “It's fine! I brought a spare!” and a rising last word in “For... my hand?!” The shared `planVoiceTake` plans reproducible Fish, Chatterbox JS and Kokoro prompts. Fish accepts sentence-level `tones`. Expressive auditions support `inflection` and report the final pitch movement as `terminal` in semitones. Existing lines retain their original scoring unless directed.

- **Facial acting.** Rain Check's preset smile and blink left most of the avatar's facial controls unused. Register `animeMorphPlugin` to recover older VRoid names when all primitives agree. Use `actor.morphNames` and `pose({morphs})` to direct brows, eyelids and speech separately. Overrides release on the next pose, including backward seeks.

- **Anime avatars.** The optional `blockrig/anime` entry adds `loadAnimeAvatar` and `createAnimeActor`. Pose a VRM, solve arm reaches, grip props and replay baked spring motion at any frame. Rain Check demonstrates the workflow with a short umbrella gag.

- **Dialogue motion.** In Santa CTF, Kai's head snapped back and shifted the POV after “Me!” at 6.55 seconds. `talkBeats` now eases the nod and phrase sway back to rest. Small hand movements near the cheek could also switch abruptly between shoulder and elbow corrections. `createVisualRefiner` now uses the local clearance gradient for those contacts before trying the wider search.

- **Frame timing.** Joining Santa CTF's segments accumulated 8 ms of MP4 rounding. The FFmpeg concat list now derives each duration from adjacent timeline boundaries.

- **Rendering separated shots.** Santa CTF restarted render tabs between edits and saved each frame to disk. The opt-in `blockrig render --stream` uses `streamShots` and `streamEncoder` from `blockrig/render` to capture missing ranges together and pipe ordered frames to FFmpeg. It probes NVENC, falls back to libx264 and keeps a separate output and shot cache.

- **Rink reflections.** Santa CTF lost reflections in POV and clipped both skaters at the edge of a square. `localReflection` accepts a planar `shape`, opt-in `instances` and a per-root `weight` so joined ice surfaces can reflect both actors and surrounding scenery in every shot.

- **Bun preparation.** Pin Bun 1.4.5 locally for guide lookups, story compilation and physics baking, including Santa’s pose capture. `npm run benchmark:runtimes` compares fresh processes with output checks. Full exports and the test runner stay on Node.

- **Physics quality.** Long chains stretched under load and small waves flattened early. `bakePhysics` now uses extra solver iterations for jointed scenes. `bakeWater` uses limited MUSCL reconstruction, HLL fluxes and two-stage time integration by default. Compare both with `npm run benchmark:physics`.
- **Physical response.** R15 elbow and knee hinges, moment-sensitive seams, corotational and Neo-Hookean cushions, two-sided cloth pressure, divergence-free gusts, spherical buoyancy and stable centered drag are available in `blockrig/physics`. Santa CTF uses the shared entry for upholstery, hat motion and snow kicked up at foot contacts.

- **Water and wind.** `blockrig/physics` adds `bakeWater` and `sampleWater` for shallow flow and hydrostatic pressure, `fluidLoads` for buoyancy, drag and lift, and `windAt` for a seekable gust field.

- **Material response.** `bakePhysics` can break pre-cut assemblies at overloaded welds and capture soft-body cloth and cushions. `applySurface` samples the deformed world-space mesh at render time.

- **Offline physics.** The staging probe reports overlaps but props need motion on impact. The optional `blockrig/physics` entry adds `bakePhysics`, `samplePhysics`, `applyPhysics`, `captureBody`, `physicsActor` and `applyRagdoll` for fixed-step rigid interactions and seekable playback. Rapier comes from the caller.

- **Whole-body staging.** Arms crossed a desk and each other while torso probes passed. `guardBodies` checks posed R6 and R15 boxes against scenery and other actors, corrects small overlaps and reports blocked corrections. `solidBoxes` can expand instances. The template runs the guard before motion capture and `blockrig collide` reports remaining overlaps. Optional `walkCycle().plant` setting `shinClearance` raises the heel when a thick shin clips level ground during a walk or jog.

- **Seated legs.** Santa's boots disappeared through a couch because the staging probe only checked the torso and hips. `fitSeat` measures R15 shin and foot boxes against the cushion edge. `createProbe` with `seatLegs: true` reports `seat-clip` when legs penetrate the seat under the hips. The template enables both checks.

- **Automatic limb review.** Folded wrists and ankles escaped stance and contact checks. The template now runs `refineLimbs` after posing on every frame. It bounds R15 joint rotation, re-solves reached grips and protects foot plants. `reviewMotion` records corrections and flags unresolved bends or sudden movement within a shot.

- **R15 gestures and strides.** Santa's raised mitten folded back over the cuff and the trailing shoe stayed nearly level during a run. Use `reachHand` with `followForearm: true` to aim the grip with a neutral wrist and `walkCycle().plant` with `ankleRoll: true` to raise the heel in swing. Both options preserve existing poses when omitted.

- **Smooth narration.** Kai's last line sounded mechanical after separate pitch and tempo edits. The new template uses `planVoiceShift` to cap a single rate change, and `reviewVoiceShift` to flag clipping, lost inflection and timing differences. `blockrig pitch` creates a local listening comparison. Existing fixed-rate projects keep their settings.

- **Audio-only edits.** `blockrig render --audio-only --wav` exports the mix as 48 kHz float stereo for further editing without an intermediate AAC encode. Audio-only renders can run without the Remotion renderer or bundler.

- **Recorded effects.** Story cues and Foley sounded synthetic. Both now use the same CC0 Freesound previews, with surface-specific steps, loop crossfades and local or online project overrides. `blockrig sfx` auditions a cue. Foley and render restore missing files, verify hashes, save source credits and rebuild a single stereo stem when a recording changes.

- **Feature discovery.** The BlockRig extra `blockrig guide` finds ordered workflows, imports and checks from a goal, an API name or the active project's shot notes. `--story` lists suggested topics per shot. `--json` supports tools. The template's feature references supply the same inventory to the guide and skill tests.

- **First-person POV.** A fixed neck offset missed turned and scaled heads. BlockRig extras `eyePosition`, `povCamera` and `hideForPOV` sample the posed head, frame a listener and restore the viewer after the cut. `directStory` accepts `POV hero -> sister` and optional `+body`. `applyCamera` accepts a near plane and up vector. `probe.check` can exclude the viewer’s face while checking physical contacts.

- **TypeScript coverage.** The template could not type-check imports of `occluder`, `mergeOccluders`, `triangleCoverage`, `coveredTriangles` or `fitEyewear`. Their signatures and `Plan.blocked` now describe the existing runtime behavior.

- **Template skills.** The [BlockRig feature guide](examples/template/.agents/skills/blockrig-api/SKILL.md) connects production tasks to public imports, commands and preview compositions. Run `npm run check:skills` to check the inventory, examples and links when changing the library or starter.

- **Missing assets.** An old credits file could hide missing downloads during cinematic production. The BlockRig CLI now checks individual files before rendering in projects with `"$autoFetch": true`. The template lists Metric’s “Lost Kitten” as an optional recording. Set `BLOCKRIG_LOST_KITTEN` to a licensed MP3 path or direct HTTPS URL. `blockrig assets --only music` verifies new audio with ffprobe and keeps private sources out of credits. Tracks with `"cache": true` can be restored offline from `~/.cache/blockrig/music/`.

- **Fish Speech by default.** Santa CTF's preferred Fish Speech performance was only available through a comparison script. The BlockRig extras `DEFAULT_VOICE_ENGINE` and `fishPrompt` now select local Fish Speech S2 Pro and direct each reading. The compiler, CLI, auditions and starter use the same choice. Explicit engine selections remain available. Run `npm run setup-voice` once in a new project. Fish weights and Python dependencies stay outside the package.

- **Voice direction.** The Christmas CTF skit could keep a flat first take or cut a single thought into unrelated readings. The BlockRig extras `planPerformance`, `scorePerformance`, `dialogueGroups`, `splitDialogue` and `cueBreath` support expressive Chatterbox JS auditions. The template compares five readings, uses measured words in `shotAccent`, and adapts `speechGain` to the delivery. `cueBreath` rounds both sides of a word boundary together so a hesitation cannot invalidate a clear take. `blockrig audition` compares local recordings without replacing production audio. Existing stories opt in with the Voice setting `expressive`.

- **CTF lighting and victory.** Trial camera adjustments left the overall picture largely unchanged. The BlockRig extras `directStory(T, {film:true})` and `post.film` select six scene palettes with depth-aware edge light, haze and shafts. `victoryCrown` adds a floating jeweled crown, orbiting light and beat-driven sparks. CTF and the starter enable these with `npm run cinematic`. Use `-- --classic` to keep the previous finish.

- **CTF cinematic workflow.** CTF's custom competition and dream sets lacked the preview measurements used by the starter. Both now use the BlockRig extra `reviewFaces` to project named heads for picture review. CTF retains its choreographed inserts, adjusts the wet floor and subject lights with the selected plan, and uses the measured track for rim light and concert bloom.

- **Automatic direction.** New shot IDs could leave an empty stage and generated projects lost the starter's Foley. The BlockRig extras `directStory`, `editAt`, `musicStructure` and `chooseDressing` plan performances, edits, sound and set dressing. The template's `npm run cinematic` measures trial renders against a numeric profile of the 21-shot CTF cut, keeps improvements by shot and checks staging before a separate HQ export. Explicit staging and voice cues take priority. Silent reels no longer fail the `pace` check. A sudden halo at the beat looked like an extra cut. `editAt` eases in the automatic aura, and cinematic music-only exports get a measured, peak-limited gain adjustment.

- **CTF performance.** Rigid listeners, static caption emphasis and camera moves that missed a revoiced word now have opt-in BlockRig extras. `actingBeat` layers stance and delayed free arms. `shotAccent` drives lens and light before staging. `captionLayout` keeps animated emphasis within the checked area. Multiword captions such as SIGNED UP now highlight as a phrase with emphasis enabled. `transitionAt` can bridge a looping cut. The template uses these options and the stereo foley cues `cloth`, `shutter`, `whoop` and `chime`.

- **Resting faces.** The starter cast shared generic idle expressions and the noob preset forced a stock smile. The template now resolves `neutral` per character and adds seven AltiWyre reactions. `selectedDecals` includes pack alternatives for sixteen otherwise missing reaction items. High printed eyes could disappear under bangs. The BlockRig extra `faceDecalFit(rig, image)` accounts for transparent margins on full-face decals and leaves paired mouths on their original alignment.

- **Automatic character fit.** Classic bangs hid eyes, blush sat on brows or doubled up, and a wave could cross the face. The opt-in BlockRig extras `createVisualRefiner` and `faceDecalFit` measure head geometry and visible texture pixels, fit hair, hats and overlays, and check arm clearance from the shot camera. The template uses them for the Roblox cast. Run `npm run refine` there for paired Mika and BodyBoard stills and a diagnostic report.

- **Mika.** The template adds a classic R15 character and a rooftop performance. The `pout` reaction pairs AltiWyre's mouth decal with a Roblox eye accessory. Full-face decals still hide other facial features when seeking between frames.

- **Classic Roblox lineup.** All five template looks use the blocky R15 body. The BlockRig extra `optional: true` on body entries lets `fetchRoblox` reuse installed alternate bodies without requesting them during standard browser downloads.

- **Body variety.** The template used one blocky silhouette for the cast. The opt-in BlockRig extra `robloxCli(["--open-cloud", "--bodies"])` now downloads R15 body bundles and keeps existing heads, faces and wardrobe. The template adds five selectable character styles and a BodyBoard turntable.

- **Automatic face downloads.** Browser download rounds made large decal packs slow to collect. The opt-in BlockRig extra `robloxCli(["--open-cloud", "altiWyre"])` uses Roblox Asset Delivery, resumes missing images and updates the searchable local gallery during the download. The template includes `npm run faces` and a Windows `npm run faces:setup` prompt.

- **Creator Store face packs.** A model containing many Decals could only be used as a map or a single image. The opt-in `decalPack` kind in `fetchRoblox` indexes texture IDs and paths from a model or Studio export. The template registers AltiWyre's pack and loads only selected reaction images.

- **Comic reactions.** The starter cast reused faces for different reactions and story validation rejected catalog-specific names. `blockrig docs` now accepts project reactions mapped to Roblox face or decal IDs in `assets/reactions.json`. The template switches between accessories and classic face decals on each frame and marks missing items in FaceBoard.

- **CTF scene changes.** Flashes had separate hand-timed halves and the switch out of the dream needed a blink. BlockRig extras `transitionAt` and `ShotTransition` centre a flare, blink, dip or wipe on the incoming shot. Durations fit neighbouring shots and follow narration edits. The template uses a flare on the storm cut.

- **Three r128 teardown.** `heroAura` and `subjectLights` could throw when removing the effect, lights and their targets. Detach each object through its parent on all supported versions.

- **CTF retiming.** A shifted shot could replay stale breathing or accessory motion. `blockrig render` now checks absolute frame ranges, reuses the picture across CLI-only review or speech changes and skips browser startup on a complete cache hit.

- **CTF rain and foot contact.** A still could hide camera-relative rain, sliding feet or missed keys. Use `auditWeather` to replay the field from an offset lens and `motionSample` with `reviewMotion` to compare planted ankles, hands, joint rotations and camera moves. The template and CTF write `out/motion.json` during staging. Incomplete browser reports now fail the check.

- **CTF reverse angle.** `guardShot` now accepts normalized cut times to keep corrections from the outgoing angle out of the incoming one. CTF hides the rank through the pause, highlights the winning line on the chime and cuts to the returning professional's reaction.

- **CTF captions gave away the last-place joke.** Opt into `captionWords` on `createTimeline` and hold the final highlight for its spoken cue. `captionLayout` and the Remotion `useCaptionLayout` hook fit measured phrases inside the app margins. `createProbe` checks both lines and speaker tags through `captionBoxes`.

- **CTF steps and timing.** The typing sound missed the keys, the storm had little depth and footsteps were absent. The optional `blockrig foley` command combines project cues and existing effects in one stereo track for Studio and export. `stepTimes` finds foot plants through speed changes. `spatialGain` sets pan and distance and `backgroundGain` opens quiet intervals under the narration. Preview the actual mix with `blockrig render --audio-only`. Fixed the syntax error in `blockrig new` and cleared story-specific sound cues on creation.

- **Storm transitions.** The template street disappeared for a frame per render tab on changes to the sky. `createSkyCache` converts loaded panoramas before the main draw. `lightningAt` shares the gradual CTF flash and weaker second pulse with the template to avoid cuts during lightning.

- **Exported sound.** Opt in with `docs/mix-check.json` for loudness, decoded sample peaks, true peak and music sync in `blockrig qa`. A missing audio stream, silence, overload or measured beat drift fails the standalone check. Weak matches need review.

- **CTF split “actual” and the hero reacted late to “last”.** `whisperWords` reads the JS model's trailing word boundaries. `addPauses` uses sustained breaths and `trimToSpeech` bounds word cues. `directSpeech` and `blockrig direct` produce separate takes with word emphasis, corrected onsets and relocated silence. The timeline and renderer use the same copies. Cached JS takes retain their fades and timestamps.

- **Vault shield timing.** CTF beams changed direction independently of their ripples and the last volley had no contacts. `strikeTrack` ties each arrival to its beam, local light and `shockAt` wave. `particleBurst` adds world-sized GPU trails, `forkedBolt` lights the strike point and `shardFall` leaves fragments on the floor.

- **CTF beat accents.** `poseEcho` samples actual earlier rigid poses without retaining previous frames. `post.impact()` adds an optional pass for tapered peripheral streaks, colour separation, contrast, an expanding ripple or heat distortion.

- **CTF Street Walk timing.** `footfallTrack` fits smooth travel through selected footfall times and eases into the last planted pose. `accentTrack` drives a light or gust from timed hits without summing overlapping peaks.

- **CTF's opening impact masked the repeating beat.** `detectBeats` estimates the tempo and timing of recurring attacks from mono samples. The opt-in `blockrig beats` command analyses a cue or shot before the voice and effects are mixed in.

- **Rain passed through CTF players and props.** Optional `rainCover` stops `createPrecipitation` at a top surface and moves splash timing to the hit. `wetGlass` adds pane-local beads and `localReflection` can vary with puddles on pavement.

- **CTF street air.** The canopy stayed rigid while people and rain moved. `treeWind` combines `windMotion` and `leafSpray` for a coherent breeze and individual anchored leaves. `grassPatch` batches plants, `driftCloud` moves clouds and `dustMotes` adds a local particle volume.

- **CTF street.** Flat strips and parked cars left the approach static. `streetTrim` instances individual curb stones, drain grilles and road paint. `vehiclePass` places a moving vehicle and rolls its wheels from the distance travelled, including after a seek. `laneStart` keeps a pedestrian clear of the cast for an entire shot.

- **CTF close-ups.** The keyboard was a grid of blank blocks, the windows looked painted on and cuffs shared their finish with hands. `keyBank` moves the lettering and keycaps together. `beveledBox`, `windowBlinds`, optional detailed laptops and `fabricFinish` add dimension to set pieces and clothing while keeping the original sizes, screen and shirt artwork.

- **CTF scale and tree checks.** A stretched vehicle or an unlit tree mesh could pass staging. `auditAssets` checks tagged models against the adult reference and flags unlit or missing materials and missing shadows. Both example projects run these checks on the first staging frame.

- **CTF surfaces and colour.** The plaza had a flat uniform sheen and the tree crowns lost detail against the sky. `tileRelief` adds normal and roughness maps. `wetSurface` restores the dry finish when seeking. Optional `createCascades` transmission keeps existing shader hooks on tagged skin and foliage. `exposureMultiplier` applies stops and post `splitTone` separates cool shade from warm light.

- **CTF exposure review.** `blockrig qa` records per-shot luminance, clipped-pixel fractions and warnings for persistent overexposure, lost shadows or abrupt exposure steps. Decoding errors and empty streams now fail the check.

- **CTF plaza light.** Contact washed out under the team in the rain. `contactShadows` follows each shoe, `localReflection` adds the people and barriers on wet tiles and hands in the display, and `lightShaft` scatters light in mist. The optional `bounce` in `createLighting().update` returns some sun from the ground.

- **CTF render settings.** `renderQuality` sets the shadow, ambient occlusion and focus detail together. Template and CTF exports can select draft, high, cinematic or ultra with `--quality` and use separate output and cache paths. Existing videos keep their original sampling defaults.

- **CTF crane and chase.** `cameraPath` carries motion through intermediate framings, `cameraKick` ties recoil to shield hits, `whipPan` joins the reaction and `matchCut` places the winner in the narrowing frame. `guardCamera` can test for clipping at the near-plane corners with `protectLens`. Changing `guardShot` sampling density now rebuilds its cached corrections.

- **CTF terminal insert.** `rackFocus` and the optional fourth argument to `post.focus` transfer focus between two subjects independently of camera aim. The template uses the same pull on the bedroom reaction. The close-up exposed block hands covering the keys, so `reachHand` now accepts a contact point on the hand.

- **CTF typing.** `createKeyTrack` times each hand and keycap to the same presses and can curl a supplied finger chain. `reachHand` uses the R15 grip point to position a flat hand on a prop and reports unreachable targets.

- **CTF spectators reacted together.** `actingBeat` times breathing, a preparatory movement and settling to a cue. Dynamic eyes lead the head turn. `followThrough` adds delayed motion to hair, accessories and loose clothing from a fixed attachment pivot.

- **CTF starts and stops.** `travelProgress` integrates separate acceleration and braking intervals with steady travel in between.
- **CTF walkers.** A single floor height and a fixed ankle offset left smaller characters floating and let feet slide around corners. The optional `walkCycle().plant` samples individual steps, solves both legs from the rig's proportions and shifts the pelvis over the supporting foot.

- **CTF rain moved with the camera.** `createPrecipitation` anchors rain and snow to world coordinates and puts expanding rings on the ground at the actual impact points. CTF and the template share the fix. A local shower can still follow an explicit cloud position.

- **CTF camera motion.** `orbitPath` interpolates timed camera angles, height, aim, distance, roll and field of view around a moving subject. A turn can sweep through a beat without stopping at each key or cutting through the subject.

- **CTF dance.** `auraDance({ style: "pacu" })` gives the R15 winner a seven-beat standing routine and a raised-hand floating finish. The original eight-beat clip remains the default.

- **CTF's wing reveal.** `eclipseAura.update` can now light the sky with `lightning`, expand a shock front with `wave` and draw a rotating solar `halo`. All three are opt-in and seekable.

- **CTF victory edit.** The BlockRig extra `eclipseAura` animates an eclipse, a pair of crystal wings and orbiting debris. The CTF example times the colour and spread to its music. `createProbe` recognises deliberate flight via `airborne` and still checks for obstacles.

- **Music swaps for a finished short.** `blockrig render --track s13 none` removes a guide section while retaining dialogue and effects. A local file in place of `none` and an optional `--offset` in seconds produce a separate mix. The original `phonk-130` guide starts its drop at 0.8 s.

- **CTF scale and victory pose.** The BlockRig extra `humanScale` sizes scenery from a standing adult without hats or pose changes. The new `auraDance` R15 clip rolls the arms and floats into a seated pose over eight beats.

- **Flat trees in CTF wide shots.** `createCascades` brings the template's camera-following shadows to
  `blockrig/video` with first-frame support for new materials. `treeCanopy` adds seeded foliage that casts
  and receives shadows in a single instanced mesh per tree. Both are BlockRig extras.
- **The ending needed a stronger beat.** The new `phonk` theme has a two-beat pickup and a bass drop
  at 0.8 s. `musicSections` now rounds each shot to frames when an fps is supplied. Studio and the
  exporter use the same section gain. The BlockRig extra `heroAura` follows the character in 3D
  and supports out-of-order frames. CTF and the template accept `- aura: 0.8` in a shot.

- **Soft faces in CTF close-ups.** `post.focus(target, camera, heads)` refreshes the camera clip planes
  every frame. The BlockRig extra `subjectFocus` includes the depth of all featured faces and falls back
  to the aim point on inserts. `subjectLights` restores the original colours when a shot override ends.
- **Music and effects masked words in the CTF reveal.** The BlockRig extra `speechGain` lowers the background
  during measured narration, holds through short gaps and releases into silence. Set `duckDb` under Voice
  in `docs/audio.md` to opt in. CTF and the template use 4 dB. Studio applies the same curve to music.
- **Fine text and colour edges in the final video.** `blockrig render --hq` captures PNG frames and encodes
  H.264 at CRF 16 with a BT.709 colour matrix. Its output and shot cache are separate from standard renders.

- **Foot sliding in Everybody Plays CTF**. The BlockRig extra `walkCycle` builds an R15 walk or jog and
  seeks its `poseAt` layer by distance using `timePosition`. The crowd faces forward and the hero turns
  through the barrier gap with `walkAlong`. The template uses the same walk.
- **Victory jumps stayed on the floor**. The new `rig.rootOffset` getter isolates animated translation from
  HipHeight. The BlockRig extra `groundRig(..., { preserveLift: true })` keeps positive lift during flight
  while the staging check still measures the actual ground.
- Restored `examples/ctf` with the shared CLI, cast loader, timeline, camera and lighting helpers, staging
  check, devices, rank tags and Remotion components. Reactions follow the recorded narration. The dome
  now draws impact ripples at the beam endpoints, and the terminal highlight follows the requested frame.

- **Key and rim lights on the people in the shot** (`subjectLights`, new): a soft key light from beside the camera
  on the faces, a weak fill on the other side and a coloured rim light behind that outlines heads and shoulders
  against the background. The lights follow the camera and the subjects every frame, cast no shadows and use
  separate day and night strengths (`SUBJECT_LIGHT`). Without them, night shots were dark coats on dark roofs. The
  template's Video.tsx uses it.
- **Sound effects and ambience** (`blockrig sfx`, new): 16 synthesized one-shots (whoosh, impact, land, boom, riser,
  zip, hook, keys, click, blip, error, ding, pop, card, glass, swish) and looped `wind` / `city` beds, made in code
  (no samples, nothing copyrighted). Cue them per shot in docs/story.md (`- sfx: whoosh@0.3, land@0.85 x0.7`, at a
  fraction of the shot or `@2s`) and set beds under `## Ambience` in docs/audio.md (`- k11: wind`). `blockrig docs`
  checks the names and `render` mixes them under the voice and music. Changing a cue re-mixes only the audio, not
  the picture. `blockrig sfx whoosh` writes out/sfx-whoosh.wav to listen to.
- **Acting** (`lookAt`, `talkBeats`, new): a listener turns their head, and a little of their chest, towards
  whoever is talking. A speaker's head nods into each word and sways between phrases. Both are layered after poseAt
  and are frame-pure, so any clip keeps playing underneath.
- **Frame QA** (`blockrig qa`, new; `render` runs it at the end): decodes the video small and reports, per shot,
  hard cuts inside a shot, one-frame flicker (the picture popping away and back), black frames and frozen
  stretches. A shot that cuts on purpose says `- qa: cut` in docs/story.md; a shot's opening transition is skipped.
  Writes out/qa.json and exits 1 on a problem.

- **Meshes with more than 26 bones** (`writeMesh`): the writer splits a skinned mesh into subsets of up to 26
  bones (the format's limit per subset) instead of refusing, keeps a dynamic head's FACS data in 6.00, and treats an
  empty first LOD (`[0, 0]`, from a decoded Draco mesh) as the whole mesh. The Roblox fetcher saves a decoded
  dynamic head as 6.00, so it keeps its expressions. Found with a cat avatar's head that would not download.
- **The face guard skips the back of a head** (`guardCamera` faces as `{ head, forward }`): a face turned away from
  the camera (a shot from behind someone) is no longer something to aim at. The template's Video.tsx passes
  rigSubject's forward.

- **Laptops face their user** (`useDevice`, new): puts a laptop or tablet with its keyboard under both hands and its
  screen turned to the rig. A device's screen faces its +Z, so its user sits on that side. Setting the device's yaw
  to the rig's own facing (the obvious guess) turned the screen away from them.
- **One screen-shot angle per shot** (`shotChoice`, new; `screenShot`, `guardShot`): inside guardShot, every sample
  votes on screenShot's `avoid` angle and the whole shot uses one. Per frame, a typing hand crossing the line flipped
  a laptop zoom between two angles, which read as flicker.
- **The whole head in frame** (`guardCamera` faces, `checkFraming`): the face guard now keeps the whole head inside
  the frame (`head`, default 0.75 studs), not just its middle, which could land on the edge with the top of the head
  cut off. checkFraming reports such a head as `cut`.

- **No more camera glitches between frames** (`guardShot`, new): guardCamera for a whole shot. It samples the shot,
  picks one detour (higher / to a side) for all of it, and applies a smooth correction. Per frame, a crane past a
  parasol flipped between "in front of" and "around", and a fly-by passed a tower on alternating sides. The
  template's Video.tsx uses it.
- **Smooth camera shake** (`applyCamera`, `shakeOffset`): shake is a few-hertz handheld wobble instead of a new
  random spot every frame, which made the background flicker in close-ups.
- **Screen shots that frame the screen** (`screenShot`, `screenRect`, new): a Cam from the device's real screen
  corners, solved so the whole screen sits in the safe frame (left of the buttons, above the captions). Optional push
  in, and `avoid` (the people) turns the angle until nothing blocks the screen. Hand-aimed laptop shots cut the text
  off by a few centimetres.
- **Overhead name tags** (`nameTag`, `placeTag`, `tagPop`, new): Roblox-style usernames that pop out over heads, as
  sprites in the scene (exactly over the head in any camera).
- **Action scenes** (`pendulum`, `releaseArc`, `hangFrom`, `chaseCam`, `ropeCam`, `speedRamp`, `fovPunch`,
  `impactShake`, new; blockrig/remotion `SpeedLines`):
  - a grappling swing is a real pendulum (the rope keeps its length, fastest at the bottom), with a release arc;
  - the body hangs along the rope;
  - chase and rope cameras;
  - slow motion that ramps in and out and stays continuous;
  - an FOV punch and a shake kick on impacts;
  - anime speed lines.

- `blockrig/voice` standard dialogue voices (`STANDARD_VOICES`, `parseVoice`): docs/audio.md "## Voices" can name
  `girl`, `old-man` or `old-woman` instead of picking a Kokoro voice (`- grandma: old-woman`, `- aiko: girl 1.05` for
  another pitch). Old voices also talk slower: a voice's `tempo` scales its lines' speed (chatterbox-js).

- `blockrig/video` `fitEyewear(rig, layer, eyes)`: masks, glasses and visors (FaceFrontAttachment accessories smaller than
  the face) move onto the eyes a painted head actually has. They are made for a classic head; on an anime dynamic head
  a domino mask sat on the forehead. `paintedFace` calls it once per character, so every painted head gets it.
- `guardCamera`: the camera may not sit inside, or be pushed through, the thing it looks at (a crane up to a billboard
  went straight through it).

- **Cameras never inside things** (`blockrig/video` `guardCamera`, new): the last word on any Cam, after drift and before `applyCamera`. A wall, a car, a parasol or a building on the line to the target moves the camera: a short step in front of it, else the same shot from a little higher or to the side (same distance and lens, least change first), and only then a step through. People count only when the camera is inside one (hair, a head), so over-the-shoulder framings stay. Faces the shot is about that sit just off the frame (a stud or two, up to 18 degrees of turn) are turned into it; faces far off are left out on purpose. It returns `guarded` (what it did), and the stills and render logs print it as `[camera] k07: moved around detail-parasol-a_1`. The template's Video.tsx runs it on every shot. Found on examples/sekai, where hand-placed cameras ended up inside tower facades, parasols and teammates' heads once the staging moved, and two-shots missed a face by a stud.
- **Boxes confirmed against triangles** (`segmentHits`, `reallyHit`, new): a mesh's bounding box only approximates a parasol's canopy, a tree's cone or an arch. A box on the line now counts only when the real triangles are crossed (both faces), so `checkFraming` and the shot planner stop reporting faces "hidden" by a parasol nowhere near them.
- **Fixed: two mouths on a painted face** (`paintedFace` / `liveFace`): the head's own painted mouth was erased only in a small oval, so a wide smile or a cat-like "w" stayed beside the mouth picture. The whole mouth (its dark lines, flood-filled from the darkest spot, rejected if it runs into the eyes or hair) is erased now, and the picture is placed where it was (`own` on the returned face).
- **A shy blush** (`paintedFace` `set({ blush })`, `liveFace`, `BLUSH`): soft pink on the cheeks under each eye. `liveFace` turns it on for embarrassed, shy, flustered and love (and a little for nervous).

- **Fixed: heads poking through hair** (`blockrig/roblox`): a face accessory is a whole-head shell slightly larger than the head, so its bare skin plate showed through catalog hair (bald patches over the brow and sides). `loadRobloxCast` now runs every face through the new `clearPlate(img, plate)`, which makes the plate's skin texels transparent: the shell keeps the painted eyes, brows and mouth, and the head underneath (already wearing the plate's skin) is what the hair covers, as in Roblox.
- **Character presets** (`blockrig/video` cast: `CHARACTER_PRESETS`, `castPreset`, `parseCast`, `checkCast`, `presetGroups`; BlockRig extra): 20 ready-made characters a video's `docs/visuals.md` Cast table names in a Preset column (`| vixen | fox-baddie | smug |`, with Default face, Pose, Skin and Accent overrides). Kids (`boy`, `girl`, `nerd`), teens, `popular-boy` / `popular-girl`, `cute-girl`, `fox-girl` (a kitsune), `fox-baddie`, the classic `noob`, `dad` / `mom`, `grandpa` / `grandma`, `baby`, `superhero` / `superheroine` / `supervillain`, and a `dog`. Each is Roblox's default blocky R15 avatar with its own body scales, skin, Shirt / Pants, hair, accessories on Roblox attachments, default expression and pose, plus the template's downloaded catalog hair, clothing and faces to use instead. `compileStory(story, audio, { visuals })` copies the rows into `story.cast` and checks them; `blockrig docs` passes `docs/visuals.md`. The template builds them (`src/cast/presets.ts`: `presetPerson`, `presetPet`, `buildPresets`), with new drawn garments (`crop`, `jacket`, `polo`, `cardigan`, `onesie`, `suit`, `skirt`, `slacks`, `tights`, `onesiePants`), drawn stand-ins for fox ears and tail, a cape, a mask, a bow, a pacifier and a cane, a `stoop` clip, and a `PresetLineup` composition. Pets have no rig (BlockRig rigs are humanoid), so `dog` is the template's animated glTF Shiba.
- **Scored music** (`blockrig music`, `src/cli/music-score.mjs` and `music-synth.mjs`): the themes happy, comedy, mystery, suspense, action, cyber, triumph, sad and chill are now arranged tracks, plus a new `heartfelt`, built to the "Ultimate Earworm" blueprint: each is one written 8-bar hook over its own chords, in the blueprint's key and tempo (bars 1-2 introduce, 3-4 reinforce, 5-6 contrast, 7-8 recall and turn around), played as a seamless loop (13-27 s, tails wrapped into the start, mastered in steady state) that the render and `Soundtrack` repeat under the section (`loop: true` in timings.json). One dominant hook timbre per theme, chosen from sounds viewers know from viral Roblox shorts (marimba with celesta sparkle, phonk cowbell over a gliding 808, comedy bassoon and oom-pah tuba, pizzicato, music box, Rhodes and vibes with vinyl crackle, felt piano, horn fanfare); a countervoice answers only in the hook's gaps; pads, comping, arpeggios and bass follow the chord symbols, read with [scribbletune](https://github.com/scribbletune/scribbletune) (MIT, now a dependency; slash chords and C9, A7b9, CmMaj7 included), which also makes the arpeggios and rhythms. Subtle swing and humanising, new stereo synths (FM Rhodes, modelled piano, mallets, Karplus-Strong guitar and pizzicato, analog leads, pads, strings, brass, horn, bassoon, tuba, whistle, cowbell, 808, a synthesized drum kit), reverb, ping-pong delay, sidechain, and mastering with a dip where the narrator's voice sits. Every theme has three mixes: `<theme>` (voice-safe), `<theme>-hook` (tune forward, for shots with no narration) and `<theme>-bed` (no tune, underscore only). `npx blockrig music` lists the themes and writes one's loop (`npx blockrig music cyber-hook --seed 2`; add seconds to hear it repeat).
- **One song per video: song families**, one tune in mood variants each, so a video keeps one song through its mood changes (each section starts at the bar the song has reached). `town` (slowed dreamcore synths: Bbmaj7 F#m(add9) Dmaj7 F#maj7, a soft triangle arpeggio, no bass, muffled) with `town-tense`, `town-sad`, `town-happy`, `town-funny`, `town-hype`, `town-memory`; and `lullaby` (a 3/4 waltz: F#m B7/D# Gmaj7 Gm9 D/F# E7 D#m7b5) with `lullaby-sad`, `lullaby-dream`, `lullaby-memory`. Sound and progression measured from reference videos, melodies original. New: `meter` (3/4), `slowed` (resampled like a slowed edit, still seamless), `wow` (tape wobble), `record` (a worn 78: band-limited, near mono), the `dream` and `dreamlead` synth patches. Crypto now uses the lullaby family, OPSEC and Bug Farm the town family.
- **`quirky-arp-dream` is the default**: the quirky-arp loop on soft piano and a triangle-wave dream synth, a quiet pad and a soft bass, no drums, muffled in a big reverb (like the "In this town" dreamcore and "Fallen Down (Reprise)" references). A video whose docs list no music gets it (`DEFAULT_MUSIC` in `blockrig/voice`); `quirky-arp` stays as it was. Crypto uses it under the whole video.
- **Music is quieter under the narration**: mixed at 0.13 instead of 0.2 (render and `Soundtrack`), about 14 dB under the voice, the middle of the 12-18 dB guideline; it measured about 10 dB under before.
Video first: the README leads with the example video and how a video is made; the characters are the part underneath.

- **Automatic shots** (`blockrig/video` shoot): `cameraIntent` reads a story camera note, `planShot` / `planShots` find the camera for the whole shot (framing, faces turned to the camera, nothing hiding a face or standing at the lens, the floor, the 180-degree line) and re-solve where a face gets hidden partway; `shoot`, `scoreShot`, `shotIssues`, `SHOT_TYPES`.
- **Framing check:** `checkFraming` (hidden faces with `occluders`), `rigSubject`.
- **Movement:** `walkPath` / `walkAlong` walk around furniture; `keepApart` / `bodyRadius` keep people out of each other; `solidBoxes` / `segmentHits` are the solid boxes both use.
- **Props and screens:** `robloxProp`, `decalPoster`, `screenSurface`, `fitToScreen`.
- **`blockrig/roblox`:** `loadRobloxCast`, `avatarRig` (strict), `defaultAvatar`, `ROBLOX_ANIMATIONS`, `robloxLayer`; `blockrig/roblox/fetch` downloads a manifest's items. Unions draw as their real shapes (`decodeCsgMesh`).
- **Animations:** `robloxClip`, `animationsIn`, `animationRigType`, `maskClip`, `UPPER_BODY`.
- **Screens** (`blockrig/video` ui): `drawApp` / `appScreen` draw real-looking app screens from a spec: Windows 11 / macOS / Ubuntu desktops; Windows Terminal (PowerShell, cmd), macOS Terminal (zsh), GNOME Terminal (bash); Chrome, Edge, Firefox, Safari; iPhone and Android with the camera (selfie), lock screen and calls; WhatsApp, Telegram, iMessage, Discord; X, Facebook, Instagram, LinkedIn, Reddit, each in its phone and web version; bug bounty report pages (HackerOne, Bugcrowd) and payouts (bounty awarded, earnings). The OPSEC and Bug Farm videos use them. Frame-pure, `reveal` across a shot; gallery in `examples/screens.html`. The template kit re-exports them.
- **Devices** (`blockrig/video` ui): `appDevice` (iPhone, Android, tablet, laptop, monitor, TV showing an app spec), `holdDevice` (held up at a rig's hand), `appScreenOn` (an app on a model's own display); OPSEC and Bug Farm use them instead of hand-built phones; the template kit re-exports them and the world skill points to them.
- **`blockrig` command** (`src/cli`, `bin`): the video pipeline (docs, voice, check, stills, collide, render, make, preview, assets, roblox, pack, new, setup-voice, bench, fast-gpu, asset-sizes) moved from each video's `scripts/` into the library; the videos' npm scripts call it and their `scripts/` folders are gone. Packages only the video installs (Remotion, Kokoro, Transformers.js, onnxruntime, draco3d) load from the video's `node_modules` (`src/cli/project.mjs`).
- **Live demo** (`examples/index.html`): a scene planned in the browser with `blockrig/video`: camera notes you can edit, a walk around the table, `keepApart` and the framing check on every frame. The character playground moved to `examples/rig.html`.
- **Examples:** `examples/crypto` ("My Crypto Teammate") and `examples/opsec` ("OPSEC Level") are the examples; the older ctf, sawit and nasa projects are removed (they stay in git history).

## 0.3.0

BlockRig's purpose is now making Roblox-style story videos fast and good: the characters plus the rest of the video.

- **Faster renders (template):**
  - the Remotion bundle is cached and shared by stills, collide and render (assets linked, not copied);
  - every shot is its own cached video segment; `--only s03` re-renders one shot and reuses the rest;
  - the soundtrack is mixed by ffmpeg instead of a browser pass (14 s to 0.4 s);
  - one browser serves the whole render;
  - the MP4 is joined without re-encoding.

  - A shot's frames depend on the shot, not on its place in the video. Shots are whole frames (`startFrame`/`endFrame` exact). Each shot has a `seed`, and `shotClock(shot, local)` is its own clock (world time, camera shake and `GlitchCut` use it). The render keys each shot by the code hash without the story data, plus that shot's own entry and clip. Re-voicing one line re-renders only that shot (51 s against 129 s for a full render), and `stills.mjs` and `render.mjs` take shot ranges from `createTimeline`.

  - The story data goes into the render as input props, so a re-voice reuses the bundle. Bundles have no source maps (63 MB to 29 MB).
  - Each segment is encoded while the next shots draw.
  - render.mjs uses 4 tabs in its shared browser: 15 frames/s against 10–11 with 8, and a shorter start.
  - **Fixed a hang:** the soundtrack's ffmpeg `amix` over many delayed inputs hung on some runs (once for 4 hours, in the 49-input nasa video), and with a fixed-length pad it came out at a different length on some runs. The mix is now a sum in Node at exact sample offsets (same loudness). Every ffmpeg call has `-nostdin` and a time limit.

  On the template: a no-change re-render takes 3 s and one shot or re-voiced line 25 s; before, every render took 168 s. `scripts/bench.mjs` measures render settings.
- **README:** compacted (640 to 314 lines) for people and coding agents; AGENTS.md "The README" sets the rules, and `test/readme.test.js` fails when the README names an export, rig method, file or image that doesn't exist.
- Removed lip sync (`mouthAt`, `talk`, `faceFor`) and the timeline's per-shot `words`: unused.

- **Faces are Roblox's only.** Removed the drawn, animated faces: `drawFace`, `EXPRESSIONS`, `FACE_DEFAULTS`, `expression`, `mixFace`, parameter faces, blinking, `lookAt`, `talk` and image crossfades (`fade`), plus `examples/faces.html` and `docs/faces.png`. `createFace({ images })` is a classic face Decal: `set(name)` replaces its image instantly, as in Roblox; `face:<name>` clip markers and `rig.setExpression(name)` still swap it. Moving faces are dynamic heads (`facsExpression`, FaceControls) and face accessories. Story `faces:` names are checked against the FACS presets. The videos' no-Roblox fallback no longer draws a face.

- **Avatars by user or outfit:** `user:<name or id>` (users API, then avatar API: worn items, equipped emotes, body colours, scales, R6/R15) and `outfit:<id>`. A bundle's outfit brings its colours and scales; `rigFromPack` uses them. Roblox's 429 is retried with backoff. Checked on real files: Korblox Deathspeaker (bundle 192) built and running; `user:Roblox` resolves 17 items.
- **The browser step, simpler:** links travel compactly. `npm run pack` waits and keeps fetching round after round: a normal browser feeds it through a 127.0.0.1 link server (`linkServer`, `browserLoop`); the in-app browser (which blocks 127.0.0.1) runs `pack-round.js` and saves `pack-links.txt`.
- **`frame()`**: framing by where faces land (height, margins with shoulders, out of the caption band). **`ZONES` / `captionBand`**: one source for the captions, the app zones, framing and the staging check.
- **`surfaces()` / `placeOn()`**: characters rest on what is under them by raycast (map part boxes, meshes), sunk by softness.
- `StoryShot` types `emotion`, `say`, `note`, `light`, `time`.
- **`blockrig/remotion`** (Captions, Soundtrack, Vignette, Scanlines, GlitchCut, FlashCut, ScreenFlash, DebugOverlay) and **`blockrig/remotion/post`** (`usePost`, `createPost`, `POST_DEFAULTS`), with optional peer dependencies.
- Template: kit Captions / Soundtrack / Overlays / DebugOverlay / post now come from the library (one shared `scripts/webpack.mjs` resolves the library's imports from the video). s07 uses `frame()`. `npm run make` runs the whole pipeline and writes `out/report.html`. The voice keeps takes whose text, voice and mood didn't change.

- **`blockrig/pack`: whole Roblox packs by id.** `resolvePack("bundle:356", store)` works out a bundle (or a single asset) from what is cached and lists what to fetch next. `loadPack` turns it into rig parts, head, accessories (layered ones fitted), clothing, clips by slot (Roblox's own animation-pack slots and weights) and maps. `rigFromPack` / `wearPack` dress a rig. **`blockrig/pack/cache`** keeps one disk cache for every video (`~/.cache/blockrig/roblox`): bundle details come from the public catalog, asset files come from links the signed-in browser provides (`locateScript`, `addLinks`), and `exportPack` copies a pack next to a video. `describeMap` moved here from the template. The template has `npm run pack`, `usePacks()` and a Sandbox `clip: "<pack>:<slot>"`. Checked end to end on the real Rthro Animation Package (bundle 356).

- **`blockrig/video`**: a new entry point (`src/video/`, typed in `src/video/index.d.ts`) with the shared parts of every story short, moved out of the video template and tested: `createTimeline` / `speakersOf` (voice-timed shots and captions, speaker tags), `rng` and easing, `poseAt` / `groundRig` (frame-pure posing), camera recipes and `applyCamera`, `createLighting` / `TIMES` / `mixDaylight` / `avatarAmbient` / `applyLook`, `surfaceOf` / `restOn`, `buildRobloxMap` (Roblox parts, wedges, mesh modifiers, MeshParts, NormalId decals, lights, solid colliders), `createProbe` / `loadRapier` (the Rapier staging check), boards (`panel`, `text`, `pic`, `videoCard`, `browserWindow`, `banner`, `poster`, `standee`) and `loadImages`. Framework-free: the video passes in Rapier, canvases and images.
- Fixes made on the way: the staging check skips things whose parent is hidden and scales map colliders with their group, and the probe has `free()` so it can be rebuilt per shot. Roblox maps merge their parts without `three/examples`, so they also work on three r128.
- `examples/template` imports these from `blockrig/video`; its `src/kit` keeps only what needs React, Remotion or post-processing, and its own look. `examples/ctf`, `examples/sawit` and `examples/nasa` keep their own kit copies.
- **Every problem from the videos' feedback logs is fixed in the library**, with a test each (README: "Problems found while making videos"):
  - **`blockrig/voice`** (new, no dependencies): `matchScore` / `spellNumbers` (takes saying "$5,000" or "11" count as right), `moodOf` / `EMOTIONS` / `emotionSettings` (one narrator for every mood, "!" panics), `voiceOf` (a voice per speaker), `judgeTake` / `maxTakeSeconds` (words, then pitch, then length; babble capped), `alignWords` / `estimateWords`, `medianPitch` (YIN), `trimToSpeech`, `addPauses` (silence at commas and stops, never inside a word), `pace`, `pitchReport`, `wordTimeProblems`, `musicSections` (`none` = silence).
  - **Fixed while moving it:** the voice scripts' YIN walked past the dip and read every voice about 7% low.
  - **Found on the first full run:** a take judged against the voice sample could still fail `npm run check`, which compares with the median of the finished takes. `pitchReport` now returns `outliers`, and the template's voice script re-voices them against the median (new seeds; the better take is kept).
  - **`blockrig/video`**: `Plan` (the layout plan, now without Turf), `layer` / `groundConflicts`, `lightsByLocation`, `compileStory` / `checkStory` (the docs checks), `trimUnion` (desk and table top unions no longer cover the chair: `buildRobloxMap` trims them by default and lists them in `map.dropped`), a seated character is no longer "inside" its own chair, and `check(camera, cast, { captions })` reports `caption-over-face`. `groundRig` records `seated`.
  - The template's `npm run collide` passes the caption band while a caption is showing, so `caption-over-face` is reported. On its own sample story it found two real cases (s01: the caption over the back of the hero's head; s07: over the sister's head).
  - `examples/template` uses the library's plan and ground layers (its `kit/plan.ts` and `kit/ground.ts` are gone), and its scripts run on the library: `docs.mjs` is `compileStory` (same story.json as before, also on nasa's 66 shots), `check.mjs` uses `pace` / `pitchReport` / `wordTimeProblems`, `voice.mjs` uses `trimToSpeech` / `estimateWords` / `musicSections` (same timings and music files), and `voice-js/make_voice.mjs` uses the moods, voices, take judging, pitch, word times and pauses. Takes now record `yin: 2`, and the check never compares them with takes measured by the old pitch tracker. Its skills point at `blockrig/video` and `blockrig/voice` instead of the removed kit files.
- README, AGENTS.md and package.json describe the new purpose; `package.json` `exports` has `./video` and per-entry `types`.

Also in this release, for the characters:

- **Head shape matches Roblox's classic head**: the top and bottom edges are rounded with a 0.29-stud radius (`HEAD_CORNER`), measured from catalog face accessories built as shells around that head. With the old, tighter rounding the head poked through those shells near the edges and showed as a two-tone "mask". `headGeometry(height, radius, corner)`.
- Meshes with non-finite vertices load safely: the triangles using them are dropped (one old v3 hair carried a NaN vertex).
- **Accessories are drawn at the size their handle draws them**: `describeAccessory` returns `scale` and `offset` (SpecialMesh.Scale / Offset, or a MeshPart's Size / InitialSize) and `addAccessory(mesh, { attachment, map, scale, offset })` applies them before the weld. Old beards, hats and hair were drawn at the mesh file's own size: Andrew's Beard (Scale 0.55) came out nearly twice as big, its mustache over the eyes.
- **Elbows and knees bend like Roblox's R15 block rig**: limb parts now reach past their joints and overlap, with the sizes measured from Roblox's R15 block rig (UpperArm 1.169 tall, 0.251 past the elbow; LowerArm 0.267 above it; legs likewise: `R15_OVERLAP`). Parts used to end exactly at each joint, so every bend opened a wedge-shaped gap. Classic clothing templates still split at the joints. Tested.
- **`clips.toolHold`**: Roblox's "toolnone" hold (right arm forward, only that arm keyed). With `rig.equipTool` (Roblox's grip), a handle modelled +Y up stands upright in it; with the arm hanging it points backwards, which is how torches came out reversed. Tested.
- Mesh normals are normalised on load (one beard shipped normals 0.3 to 1.7 long).
- **The head never shows through a face accessory any more** (a mouth cut into two triangles): face shells are low-poly, and between their vertices the flat facets dipped up to 0.02 studs inside the smooth head. `addAccessory` now lifts every FaceCenterAttachment shell off the head by its own deepest facet dip plus 0.01 (at least `FACE_LIFT`, 0.03; real catalog faces: 0.03 to 0.08), solved so each facet's centre clears the head, and face accessories (FaceCenter/FaceFront) also draw with a depth offset towards the camera.

- Removed the "Ice Statue" story example (`examples/story`, `docs/story.mp4`); "Everybody Plays CTF" and the video template remain.

- **CurveAnimation checked against Roblox Studio**: a CurveAnimation built and saved in Studio 0.748 decodes key for key, and evaluates to Studio's own values (float curves within 1e-6, rotations within 0.0003°). The blobs and Studio's values are a test fixture (`test/fixtures/studio-curves.json`, with the script that made them).

- **Smaller things**: `createRig({ shadows })` / `rig.setShadows(cast, receive)` (outlines never cast; later parts follow); `rig.clone(over)` rebuilds a rig the same way (welded objects cloned, live face shared unless given); `rig.dispose()` frees what the rig made and leaves your textures and welded props; `rig.update(dt)` runs faces and IK without an Animator; three.js `BufferGeometry` is accepted wherever a parsed mesh is (`meshFromGeometry`); legacy BrickColor BodyColors are read (`BRICK_COLORS`, `brickColorHex`, palette from rbx-dom, MIT).

- **HipHeight**: `rig.hipHeight` measures Humanoid.HipHeight from the body (R6: 0) and can be set to raise or lower the body.
- **IKControl**: `rig.addIKControl({ type, chainRoot, endEffector, target, pole, weight, priority, offset })` for Position, Rotation, Transform and LookAt chains, with part or attachment end effectors; solved after the Animator (`rig.solveIK()`). `examples/ik.html`, `docs/ik.png`.

- **Welds and tools**: `rig.weld(object, part, { c0, c1 })` (Weld: Object = Part * C0 * C1^-1), `rig.attachTo(object, attachment, objectAttachment)` (RigidConstraint), `rig.equipTool(handle, { grip })` / `unequipTool()` (Humanoid:EquipTool's RightGrip weld with `Tool.Grip`), `rig.partCFrame(name)`, `rig.welds`, `rig.unweld()`, and `describeTool()` for gear `.rbxm` files. Body attachments carry orientations; grip attachments default to the standard -90° about X. Checked with Roblox's Linked Sword on the ROBLOX Boy, R6 and R15 bodies.
- The story example welds its props with `rig.weld` (frames unchanged).

- **CurveAnimation import**: `curveAnimationToClip()` (and `keyframeSequenceToClip()`, which hands CurveAnimations on) reads joint folders with `Vector3Curve` positions, `EulerRotationCurve` (RotationOrder) or `RotationCurve` rotations, `MarkerCurve`s and FaceControls `FloatCurve`s, and samples them into a clip. Key blobs (`ValuesAndTimes`) follow the community layout in rbx-dom#657 (not yet checked against a Studio export); `decodeFloatCurve` / `decodeRotationCurve` / `decodeMarkerCurve`, `evalFloatCurve` / `evalRotationCurve`.
- Readers: string properties that aren't valid UTF-8 come back as raw bytes (BinaryString), and `.rbxmx` BinaryStrings are base64-decoded.

- **Layered clothing fit (WrapLayer → WrapTarget)**: body parts take their `WrapTarget` cage (`bodyParts[name].cage`, read by `describeBodyParts`), and `rig.addLayeredClothing(mesh, { wrap })` fits a garment to the body by matching its inner cage to the body cages through their template UVs, then skins it on the rig's bind pose. Layers stack by `Order` (each fits to the outer cage of the one below). `fitLayer()`, `cageMap()`, `cageKey()`; `describeAccessory()` returns the WrapLayer origins and the SurfaceAppearance ColorMap. Checked with Roblox's Zip Hoodie, Knit Sweater and Casual Sweats on the ROBLOX Boy and Woman bodies.
- Garment bones named `Root`, `HumanoidRootNode` and `Head` map to the rig's root and neck.

- **AnimationTrack**: `animator.loadAnimation(clip)` and `animator.play()` return Roblox-style tracks: `play(fadeTime, weight, speed)`, `stop(fadeTime)`, `adjustSpeed` (negative plays backwards), `adjustWeight(weight, fadeTime)`, settable `timePosition`, `looped`, `priority`, `length`, `isPlaying`, `weightCurrent` / `weightTarget`, `getTimeOfKeyframe`, `getMarkerReachedSignal(name)` (with the marker's value), and `stopped` / `ended` / `didLoop` / `keyframeReached` signals; `animator.getPlayingAnimationTracks()`.
- **Behaviour change (parity)**: a fade's time is now the time to go from the current weight to the target, as in Roblox (it was a rate of one full weight per fadeTime). Markers fire in time order. Imported markers carry `kind: "marker" | "keyframe"`.
- The story example poses frames with `timePosition` and `update(0)` instead of reaching into the Animator.

- **Dynamic heads (FACS)**: `parseFacs()` reads a head mesh's FACS block (bone and control names, quantized pose matrices, 2- and 3-pose correctives); `rig.setHead()` with such a mesh makes a dynamic head driven by `rig.faceControls` (Roblox's 50 FaceControls) and `rig.applyFaceControls()`; the head texture is layered over HeadColor3. Checked on the official Woman Face and Man Face heads.
- **Face animation**: `keyframeSequenceToClip()` imports FaceControls NumberPoses (mood animations), and the Animator blends face controls by priority and weight.
- `.rbxm` reader: Float64 properties (NumberPose.Value).
- Fixes: meshes with a degenerate LOD table (`[0, 0]`) rendered nothing; `setHead()` and body parts modified the parsed mesh they were given, so a mesh shared by several rigs went wrong.

- **Roblox avatar bodies**: `createRig({ bodyParts })` builds joints from body-package rig attachments (`buildBodyFromParts`, like `Humanoid:BuildRigFromAttachments`) and fits each MeshPart to its `Size` (classic clothing is projected onto the meshes; tested on the official ROBLOX Boy and Woman packages); `describeBodyParts()` reads `R15ArtistIntent` / `R15Fixed` folders.
- **BodyColors**: `createRig({ bodyColors })`, `rig.setBodyColors()`, `describeBodyColors()`; the binary `.rbxm` reader now decodes Color3 and BrickColor properties.
- **Classic clothing**: Shirt, Pants and T-shirt images on the 585×559 template, composited per body region (body colour, Pants, Shirt, T-shirt); `rig.setClothing()`, `describeClothing()`, `templateUVs()`, `TEMPLATE`.
- **Body attachments**: `rig.addAccessory()` welds to body attachments (`BodyBackAttachment`, grips, waist, collars, feet), `rig.bodyAttachments`.
- `examples/clothing.html` and `docs/clothing.png`; `ONLY=name npm run screenshots`.
- The story example (`examples/story`): a 26-second short made with BlockRig, Remotion and three.js.
- Bundlers: version-specific three.js colour-space constants are read at run time.
- 135 tests.

## 0.2.0

- **Import real Roblox animations**: `keyframeSequenceToClip()` turns a `KeyframeSequence` from a `.rbxm` into a clip. Pose CFrames become joint Transforms (rotation and translation), with Pose.Weight, PoseEasingStyle/Direction (legacy Cubic quirk, CubicV2), Loop, Priority, named keyframes and KeyframeMarkers; R6 poses are converted out of the classic C0 frames.
- **Roblox head shapes**: `describeHead()` reads a head asset's SpecialMesh (MeshId, Scale, Offset) and its attachment Vector3Values; `rig.setHead()` places it by its `NeckRigAttachment`, and accessories then weld to the new head's own attachments; `rig.headBounds()`.
- **More Roblox formats**: `.mesh` v1.00/v1.01 (text; v1.00 half scale, flipped UVs) and XML `.rbxmx` models (`parseRbxmx`, auto-detected by `parseRbxm`).
- The Animator plays quaternion poses, per-joint translations (`rig.setJointOffset`) and pose weights.
- **Expressions**: `createFace()` live faces with 17 built-in expressions and 21 blendable parameters, automatic blinking, `lookAt`, `talk`, fades, `face:<name>` clip markers, `rig.setExpression()`, and `rig.addFaceDecal()` / `createFaceDecal()` for any head.
- **Body types**: R6 rigs, R15 shapes (`classic`, `slender`, `buff`, `tall`, `child`, or custom), Roblox-style `height/width/depth/head` scaling, `rig.setBodyPart()`, and `toR6` / `toR15` / `retargetAll` clip retargeting.
- **Face decals, Roblox-style**: `createFace({ images })` swaps face images instantly, like replacing a Head `face` Decal's Texture; optional crossfade, `images.blink`, and fallback to procedural faces. `face:<name>` markers use the same instant swap.
- **AGENTS.md**: the Roblox-parity rule, a mechanism map (parity / approximation / extra) and the known differences; `CLAUDE.md` points agents at it.
- The head joint accepts `Head` as an alias for `Neck`.
- 85 tests, including new regression snapshots for body layouts and face drawing.

## 0.1.0

- First version: `.mesh` v2–v7 and `.rbxm` readers, mesh writer, R15 rig, skinned layered clothing, accessories, an Animator with easing, priorities, weights, fades and markers, a procedural coat, 49 tests and CI.
