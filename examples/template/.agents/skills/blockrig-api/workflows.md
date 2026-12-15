# Ordered workflows

The guide reads each stage, task ID and goal, matching phrases, ordered steps and final check. Use inline code for inventory names. Qualify ambiguous names with their group and a dot. Keep one decision per step.

## story

### start — Plan a new short
Match new short, new video, story, script, plan, workflow, getting started, start here, hook, storyboard

1. Write each action and response in docs/story.md. Check the draft with `compileStory` or run npm run docs.
2. Prepare the cast and measured speech. Reuse the project's `createTimeline` and `directStory` for timing and direction.
Verify Read the setup and payoff together. Check the shortest shot and a reaction in stills before rendering.

### timing — Keep shot timing consistent
Match shot timing, duration, retime, timeline, sync dialogue, word timing, narration timing, revoice

1. Check narration and shot IDs against docs/story.md. Rebuild timings after editing the spoken lines.
2. Use `createTimeline` with measured timings. Sample shotAt using frame divided by FPS, then sample `editAt` in local seconds.
Verify Check the last spoken word, the cut and the next shot's first frame. Preserve timed silence.

## look

### anime — Animate a rigged VRM character
Match anime, 3d anime girl, vrm avatar, vrm, vroid, anime character, spring bones, anime lacks emotion, anime facial acting, vrm expressions

1. Check model permission and register a three-vrm loader in the video. Use `loadAnimeAvatar` with that loader or `createAnimeActor` with a fresh VRM.
2. Place the root in metres. Drive normalized joints, expressions and wrist targets from one absolute time. Attach props at the resulting hand points.
3. If emotions look flat, use `animeMorphPlugin` for legacy VRoid names before loading. Inspect actor.morphNames and direct the eyes, brows and speaking mouth separately in pose.
4. Bake hair springs at fixed steps. After each pose, sample the bake before drawing.
Verify Compare a close frame before and after seeking backwards. Check the grip, face and hair in motion.

### cast — Build and dress a character
Match avatar, rig, outfit, wardrobe, r15, r6, cast, shirt, clothes, clothing, character, hair, hat

1. Reuse the cast definition in src/cast. Select the requested body with `createRig` before adding clothes.
2. Apply classic clothing with `Rig.setClothing`. Weld hair or hats with `Rig.addAccessory` after fitting the head.
Verify Inspect Lineup and a turning head in FaceBoard. Check hair clearance and the silhouette.

### expression — Make the face read
Match facial expression, reaction, eyes, mouth, talk, lips, blink, smile, smiles, laughing, stares, gaze, face, lipsync, lip sync, talking, laughs

1. Choose a supported face in the cast. Set its expression with `Rig.setExpression` and use `faceDecalFit` for a printed face.
2. After the base pose, add `actingBeat` and use `talkBeats` for spoken words. Adjust the gaze only if it misses the listener.
Verify Inspect FaceBoard and a close-up at phone size. Keep eyes clear of hair, hands and text.

## roblox-items

### clip — Import and sample an animation
Match animation clip, keyframe, curveanimation, rbxm, animation import, retarget, import animation, keyframesequence, emote

1. Read the supplied model with `parseRbxm` and check `animationRigType` before selecting an animation.
2. Convert with `keyframeSequenceToClip`. Seek the clip with `poseAt` using the shot clock.
Verify Inspect PoseLab at the start, peak and loop boundary. Confirm the rig type and joint motion.

## assets

### assets — Restore missing files
Match missing, restore, download assets, cache, missing music, missing texture, asset, assets, download song

1. Check assets/manifest.json and the requested local files. Keep private music sources in the configured environment variable.
2. Use npm run assets for manifest files. Use the pack workflow for Roblox bundles.
Verify Check file presence and credits. Preview the affected prop or cue before rendering.

### pack — Load a Roblox pack
Match bundle, roblox item, catalog, accessory pack, pack, avatar id, outfit id

1. Check the supplied reference with `blockrig/pack.parsePackRef` and the pack cache before fetching anything.
2. Use `loadPack` with the project's loaders. Choose `wearPack` for an existing body or `rigFromPack` for a complete avatar.
Verify Inspect Lineup. Confirm the intended body, hair and wardrobe.

## world

### set — Lay out a readable set
Match map, environment, set layout, location, build a set, scenery, layout, roblox map, world, backdrop

1. Reserve actor and camera space in `Plan` before placing scenery. Check the dimensions with `auditAssets`.
2. For an imported map, pass its resolved parts to `buildRobloxMap`. Use `placeOn` to find support for the cast.
Verify Inspect PlanLab and the camera path. Run npm run collide after staging.

### screens — Keep a device display readable
Match laptop, phone, print, poster, monitor, device, display, screen, insert, app, text message, alarm clock, verdict, keyboard screen

1. Locate the display with `screenSurface` or use the existing screen group. Keep an authored print or board when present.
2. Draw the content with `panel` or `appScreen`. For a dedicated insert, inspect `screenRect` and frame it with `screenShot`. In POV aim at the display from the eyes.
Verify Check the smallest lettering at phone size before and after the display changes.

### lighting — Shape light around the subject
Match light, lights, lamps, shadows, shadow, lighting, dawn, sunset, bright, dark, dim, daylight, sun, lamp, night scene, window, morning

1. Check the existing scene lights. Sample `daylight` for a time-of-day rig and `mixDaylight` only across a change.
2. Check `subjectLights` for a face in shadow. Add `lightShaft` only where a visible source motivates it.
Verify Compare face and sky detail at both ends. Check for highlight clipping or a visible exposure step.

### physics — Simulate moving props and character impacts
Match physics, rigid body, gravity, momentum, impulse, bouncing, friction, tipping, ragdoll, rope, weld, hinge, spring, collision response, soft body, cloth simulation, cushion compression, structural stress, fracture, shatter

1. Choose the solids and write the initial pose in studs. Use `captureBody` and `physicsActor` for a posed actor or ragdoll.
2. Run `bakePhysics` once for the shot. Inspect impact times and the center of mass with `samplePhysics`.
3. Seek from shot seconds with `applyPhysics`, `applySurface` or `applyRagdoll`. Keep the solver out of render callbacks.
Verify Compare before and after impact, replay frames out of order, then run npm run collide -- --every 1.

### fluids — Drive props with water or wind
Match buoyancy, sinking, fluid dynamics, flowing water, water pressure, lift and drag, aerodynamics, turbulence, wind physics

1. Set the water domain with `bakeWater` and inspect pressure and velocity with `sampleWater`. For air sample `windAt`.
2. Add `fluidLoads` to the body and call `bakePhysics` with matching units and gravity.
Verify Check displacement at rest and direction of drag. Repeat the same time sample after a seek.

## materials

### reflection — Ground actors on reflective surfaces
Match ice, icy, reflection, reflections, mirror, reflective, wet pavement, puddle, puddles, glossy, rink, missing reflection, cropped reflection

1. Check the receiver height and the contact points. Update `contactShadows` after posing.
2. Place `localReflection` on the receiving surface. Reuse the surface shape for a curved or joined floor. Include instanced scenery when the camera can see it in the mirror.
3. Update after posing with the final camera on every shot showing the surface, including POV. Dispose on teardown.
Verify Check the low-angle glide, the POV turn and the outer edge for hard cutoffs or a missing pass.

### surface — Give surfaces texture and scale
Match texture, material, fabric, cloth, tile, floor, roughness, shiny, plastic, flat surface

1. Inspect the existing material and real dimensions. Check the manifest for a matching PBR set first.
2. Use `materialLook` for map parts. Choose `fabricFinish` for cloth or `tileRelief` for tiled surfaces.
Verify Check MaterialBoard and the nearest shot for visible grain, seams and scale.

## world

### weather — Keep precipitation in world space
Match snow, snowy, snowfall, rain, rains, weather, blizzard, storm, drizzle, raining, snowing, flakes, precipitation

1. Check for a weather field in the location. Create `createPrecipitation` once if needed.
2. Update with absolute time and the final camera. Use `rainCover` for sheltered surfaces and `auditWeather` during review.
Verify Inspect a moving camera and a cut. Snow or rain should stay attached to the world.

## voice

### pitch — Keep a high voice smooth
Match high pitch, high pitched, pitched up, smooth voice, robotic voice, metallic voice, robotic sound, squeaky, chipmunk, pitch

1. Compare the dry line with the published mix. If the performance is flat, use `scorePerformance` to audition other readings first.
2. Try npx blockrig pitch take.wav --target 180 --limit 1.22. Set the narrator shift in docs/audio.md with `planVoiceShift` and check the final audio with `reviewVoiceShift`.
Verify Listen to the dry and pitched comparison, then check the encoded words and captions against the face. Preserve the timing of locked shots.

### speech — Direct a voice performance
Match voice, voiceover, dialogue, narration, tts, flatter, emotion, expressive, speech, qwen3-tts, qwen, queen tts, fish speech, voice acting, expressive voice, voice sounds flat, rising question, speech inflection, voice model

1. Keep the chosen speaker and engine in docs/audio.md. Use `planPerformance` to choose emphasis and delivery.
2. For Qwen3-TTS, set instruct on the shot or use one tone per sentence. Keep acting directions out of captions. For a rising question use inflection rise. Preview the model script with `planVoiceTake`.
3. Compare takes using `scorePerformance` and `matchScore`. Rebuild word timing only for changed speech.
Verify Run npm run check. Compare words, pace and speaker pitch with the intended performance.

### sfx — Choose recorded sound effects
Match sfx, foley, footsteps, sound effects, sound effect, ambient sounds, recordings, replace generated sound effects, download sounds, key click

1. List recordings with npx blockrig sfx. Audition one with npx blockrig sfx key. For a missing sound, follow the assets skill to add a licensed recording.
2. Place a shot cue or a moving event in scripts/foley.mjs. Use `stepTimes` for contacts and `spatialGain` for pan and distance. Avoid doubling the same action.
Verify Run npm run foley and check out/foley.json. Listen to assets/audio/foley.wav and the audio-only mix against the spoken line.

### mix — Balance dialogue, music and Foley
Match music, music ducking, background music, mix, volume, audio, soundtrack, too loud, quiet

1. Inspect existing cues and measured narration. Use `musicSections` for section boundaries and `stepTimes` for footfalls.
2. Use `speechGain` for voice ducking or `spatialGain` for moving sources. Check for existing gain automation first.
Verify Check peaks and timing in the encoded file with npx blockrig qa. Preserve a supplied master mix.

### beats — Synchronize action to music
Match on beat, rhythm, beat, beats, bpm, beat sync, in time with, dance, dances, dancing, sync to music, footwork, waltz, choreography

1. Inspect the measured beat times from npm run beats. Use `detectBeats` for decoded mono samples if needed.
2. Share the same clock across `accentTrack` for light and `footfallTrack` for gait. Use `auraDance` only for an appropriate R15 performance.
Verify Check the first and last foot plants against the cue and watch for drift across cuts.

## camera

### pov — Film through a character’s eyes
Match pov, first person, through their eyes, from his eyes, from her eyes, eye level, head camera, head mounted, bodycam, from the eyes, through the eyes, point of view

1. Choose the viewer in docs/story.md, for example POV hero -> sister +body. Keep the speaker independent. Place and pose both rigs with `poseAt` before sampling eyes.
2. Use `povCamera` with a listener or world target. Apply `applyCamera`, then scope `hideForPOV` to the viewer and restore visibility on cleanup. Keep positional camera guards off this view.
Verify Inspect the first frame, head turn and cut back. Keep sleeves clear of faces. Pass the viewer to the staging probe.

### typing — Land a hand on a keyboard
Match typing, presses enter, presses a key, pressing a key, keyboard, keystroke, key press, press enter, pressing enter, misses the keyboard, misses the key, hand misses key, keycap, fingers, hits enter, press a key, typing on a laptop

1. Measure the resting key in `keyBank` and convert its contact to world space. Create one `createKeyTrack` per hand from timed presses.
2. After `poseAt`, sample one track time for both key depth and `reachHand`. Use the actual contact point and a consistent elbow pole.
Verify Pass contact targets to `motionSample` during the press. Check `reviewMotion` and inspect the frame where the key bottoms out.

### flicker — Trace a flickering hand or head
Match hand flicker, head flicker, hand flickering, head flickering, hand or the head is flickering, head pops, hand jumps

1. Compare consecutive frames in the same shot. Check when a speaker stops talking and when a hand passes a cheek.
2. Keep `talkBeats` active through the pause and sample `poseAt` at absolute times. Check `createVisualRefiner` arm corrections and use `reachHand` with followForearm for a free gesture.
Verify Run the collision check with --every 1. Compare adjacent frames in the encoded MP4, including the POV and the end of the word.

### limbs — Automatically check wrists and ankles
Match weird hand, weird foot, hand and foot, hands and feet, automatic limb, wrist snap, ankle snap, bent wrists, unnatural movement, limb jumps, limb review

1. Run `poseAt` and finish contact and visual fitting. Keep `refineLimbs` active on the entire cast in the render path.
2. Pass its results into `motionSample`. Compare sorted frames with `reviewMotion`, including during POV and rapid turns.
Verify Run the collision check with --every 1. Inspect the corrections and warnings in out/motion.json, then compare contact and release against the previous cut.

### hands — Make hands meet a target
Match reach, reaches, reaching, hands, hand, contact, grab, grabs, grasp, touch, hold, holding, hug, handhold, handshake, wrist, elbow, ik, hand misses, broken wrist, folded mitten, wave, followForearm

1. Pose and ground the actors with `poseAt` and `groundRig`. Measure the target in world space after the target actor moves.
2. Call `reachHand` with the intended contact and pole. For a wave set followForearm to true. For a fixed prop supply its world orientation. Preserve the solved arm through later refinement.
Verify Compare contact and release with `motionSample` and `reviewMotion`. Move the actor closer if the point is unreachable.

### walk — Fix sliding feet and drifting steps
Match walking, walks, runs ahead, skips, running, footsteps, walk, runs, jog, walk cycle, foot slide, sliding, slipping, feet, sprint, foot plants, chasing, chase, backwards foot, ankle, ankleRoll, shoe, heel

1. Check obstacles with `walkPath` when needed. Derive travel from distance and sample `walkCycle` on the same clock.
2. Apply `poseAt`, then `groundRig` with lift preserved when airborne. For a stiff trailing shoe call cycle.plant last with the path, ankleRoll and audit enabled.
Verify Inspect the contact frames with `motionSample` and `reviewMotion`. Compare footfalls to Foley.

### seated — Settle a seated actor onto a surface
Match sits on, sitting, seated, seat, sofa, couch, bench, chair, perched, sinks into, floats above, feet inside couch, legs through sofa, feet inside the couch, seat clip

1. Inspect the seat top and classify its surface with `surfaceOf`. Use `restOn` to account for softness when setting the height manually.
2. Apply `poseAt` first. For automatic surface placement use `placeOn` with `ON_SEAT`. For a known resting height use `groundRig` directly.
3. For dangling legs call `fitSeat` with the world edge and outward horizontal normal before hand contacts. Change the pose if the returned gap is negative.
Verify Inspect both shins, boots and the cushion edge. Enable seatLegs on the staging probe and check for seat-clip throughout the shot.

### frame — Frame a dialogue or action shot
Match camera, frame, framing, shot, composition, close up, wide, angle, view, dialogue shot, zoom, shot size

1. Check the authored camera and pose. Use `rigSubject` and `frame` to fit visible speakers around captions.
2. For an automatic angle sample `planShot` and `shoot`. For authored framing keep the intended view and use `applyCamera` after adjustments.
Verify Check `reviewFaces` at the start, midpoint and end with the measured caption boxes.

### move — Smooth a moving camera
Match smooth camera, follow, sweep, tilt, pull back, camera move, pan, dolly, orbit, push in, tracking, track, arc, cinematic camera, jitter, shaky, wobble, camera shake, spins, swing wide

1. Choose a stable subject after posing. Use `orbitPath` for an arc around it or `cameraPath` for a move between marks.
2. Use ordered keys on one clock. Apply the resulting view with `applyCamera` before focus and effects.
Verify Check the midpoint and both endpoints. Sample `reviewMotion` across the turn for jitter.

### punch — Time a reveal or punchline
Match punchline, punch, crash zoom, last word, emphasis, reveal, joke, shocked, surprise, reaction shot, snap zoom, accent, impact, punch in

1. Find the emphasized word in the measured captions with `shotAccent`. Keep the reaction on the same clock.
2. Use the accent's frame method for a brief push. Add `cameraKick` or `SpeedLines` only when the reaction needs more energy.
Verify Check the syllable and the rebound. Keep the face and caption legible.

## vfx

### captions — Keep captions away from faces
Match captions, caption, subtitle, subtitles, text covers face, captions cover, captions hide, captions overlap, overlapping text, caption overlap, caption timing, words, karaoke

1. Measure the loaded font through `useCaptionLayout` with the same timeline as the picture. Keep the resulting boxes.
2. Use that layout in `Captions` and share the boxes with `createProbe`. Adjust the caption band or camera when a word hides the eyes.
Verify Inspect the longest highlighted word with DebugOverlay and run npm run collide.

### focus — Pull focus between subjects
Match rack focus, depth of field, dof, focus, blur, blurry, bokeh, focus pull

1. Pose both targets and apply the final camera. Identify the two world points for a pull or all subjects for a shared focus range.
2. Reuse `usePost` and its focus method. It selects `rackFocus` for a pull or `subjectFocus` for steady focus.
Verify Inspect both ends and the midpoint. Keep display text sharp for inserts.

### cut — Connect shots without a jump
Match cut, vanishes, jump cut, transition, flash, match cut, crossfade, hard cut, whip pan, continuity, disappears, wake up

1. Compare the last and first poses, screen position and timing. Use `matchCut` if the subject should stay aligned.
2. For a timed overlay use `ShotTransition` once with the incoming shot ID. Keep the existing shot durations.
Verify Step across the cut in both directions. Verify the audio cue and restored viewer visibility.

### effects — Give a payoff a clear visual cue
Match vfx, effect, effects, magic, spark, victory, celebration, aura, confetti, explosion, particles, lightning, burst

1. Choose one event time and one subject. Use `particleBurst` for a short burst or `heroAura` for a sustained celebration.
2. Sample from the event time. Use `shockAt` only when a projected wave supports the action. Reset inactive effects on seeks.
Verify Compare the peak and a clean frame. Keep the eyes clear and check that sparks vanish before the next scene.

## review

### staging — Diagnose blocked views or collisions
Match collision, collide, clipping, hidden, obstruction, blocked, occlusion, through wall, inside wall, camera in wall, floating, camera clipping, camera clips, camera inside, staging, intersects, overlaps, body parts clipping, characters clipping, clipping through objects

1. Reproduce the offending frame. Inspect actor placement and the camera with `createProbe` and `reviewFaces`.
2. Fix the stage or line of sight first. For a third-person camera use `guardShot` across the interval. For POV adjust the pose or eye offset.
3. After `refineLimbs`, run `guardBodies` on all visible actors and solid props. Review remaining body-clip hits and adjust poses or blocking before widening any contact allowance.
Verify Run npm run collide and recheck frames on both sides of the failure.

### review — Find the next useful improvement
Match improve, polish, better, quality, review, check, fix, refine, diagnose, feedback, cinematic, audit, boring, improve video, better video

1. Review the shot action and the cut on either side at phone size. Identify one visible problem before choosing an effect.
2. Check `reviewFaces` for readability and `reviewMotion` for continuity. Compare the same frame and audio timing after one change.
Verify Run npm run check and npm run collide. Keep the change only if it fixes the observed problem.

## render

### export — Render and verify a preview
Match render, export, preview, mp4, gif, final, qa, flicker, black frames, frozen frames, output, nvenc, stream, faster rendering

1. Check the project scripts, voice timing and version of the mix. Review representative stills and run npm run collide first.
2. Use npm run cinematic -- --preview for trials. For an approved full cut use the project's render workflow with a separate output.
3. For separated revisions try npm run render -- --stream. The Node CLI uses `streamEncoder` and `streamShots`. Keep --stream on subsequent --only renders to reuse its cache.
Verify Run npx blockrig qa on the MP4. Inspect decoded frames, duration, frame rate and audio streams.
