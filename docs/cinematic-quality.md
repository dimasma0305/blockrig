# BlockRig cinematic quality

CTF reference cut at 924081c, 1080 × 1920 at 60 fps, 2,290 frames. Preserve the Street Walk take and music. Files under the examples' out directories stay local. Mark entries complete after checking the implementation, tests and actual video.

## 1. Character performance

- [x] Terrain and turned paths, independent foot contact, scaled ankles, planted stance, airborne jog, acceleration, braking and weight transfer.
- [x] Anticipation, follow-through, secondary movement of hair, clothing and accessories.
- [x] Breathing, blinks, gaze ahead of head turns and reactions anticipating measured speech.
- [x] Individual stride and posture, varied crowd attention and reactions.
- [x] Hand and prop contact, typing, finger motion on rigs with articulating fingers.

### Foot placement evidence

- The child ankle was 0.21 studs above its sole while the old floor contact assumed 0.3 studs. The optional `walkCycle().plant` uses bind measurements, stance positions sampled on the route, and a two-link leg solve. `travelProgress` controls acceleration independently of stride.
- `test/locomotion.test.js` exercises scaled rigs, a curved ramp, a curb, jog flight, changing speed and reverse seeks. The template sidewalk walk, CTF pedestrians, pros, terminal approach and Street Walk use the helpers.
- Checked the template opening and CTF frames 85, 816, 1190 and 2108. CTF passed the 382-frame staging sample and an additional 456-frame ending check. Compared the whole ending against the original soundtrack in `examples/ctf/out/ctf-stride-comparison.mp4`. The comparison uses a half-resolution preview for the new take.
- Designed for upright, uniformly scaled rigs on walkable terrain. Supply a continuous path and reachable steps. Abrupt curb edges keep the sole level.

### Acting and hand contact

- The original face plates stay rigid. The CTF cast now breathes at independent rates, and onlookers change expression and turn toward the winner at different times. The template also uses the FaceControls path for dynamic heads. The eyes begin moving before the head. Grips and loose items use a fixed rest transform, so seeking back reproduces the same frame.
- The CTF cast wears classic clothing textures with rigid hands. There are no independent shirt panels or finger joints to animate on these avatars. The loose panel and finger options are tested with a generated object and bones. CTF uses the pivot motion on hair and backpacks. Headsets and face plates remain rigid.
- A local check sampled the CTF avatar over 139 typing frames and 456 Street Walk frames. The grip points met the depressed keys and the planted ankles stayed within 0.000001 stud of the stance targets. The check uses the attachment positions, not the whole block hand silhouette. The last key follows the start of the word “source” in the measured narration.
- The relevant regression tests are in test/acting.test.js, test/hands.test.js and test/locomotion.test.js. All 314 tests passed including the snapshot update. The template passed type checking, stills and 144 staging samples. CTF passed its story, type and voice checks and all 382 staging samples.

The local full render is `examples/ctf/out/ctf-performance.mp4`. Compare it with the rain cut in `examples/ctf/out/ctf-performance-comparison.mp4`. Render time was 231.7 seconds for 2,290 uncached frames. The frame scan found no black frames, flicker or unexpected cuts. Both files have the same audio packet hashes as the rain cut. The original shot still hides much of the keyboard at 21.28 seconds. Reframe for the key contact during phase two.

## 2. Camera and rendering

- [x] Focus pulls between subjects with independent camera motion.
- [x] Continuous paths, subject framing, lens selection, parallax, handheld motion and physical impact shake.
- [x] Camera clearance, whip pans, match cuts and timed speed ramps.
- [x] Bounce approximation, contact shadows, occlusion, screen and local reflections, atmosphere and volumetric light.
- [x] PBR surfaces, skin and foliage transmission approximation, exposure and grading.
- [x] Draft, high, cinematic and ultra settings, GPU timings and renderer limits.

### Terminal insert

The side angle exposed the front of the hand touching the display. Use the local front edge of the tilted hand as the contact and a three-key orbit to keep the keyboard above the captions. The lens transfers focus from the near hand to the display during the last tap. The template applies the same feature between the sister and the hero in the bedroom.

The 24-frame preview and 382-frame CTF staging check passed, as did the template's 144-frame check. The additional contact marker check covered all 139 typing frames with the catalog avatar. See test/hands.test.js and test/quality.test.js for the generated rig and focus tests.

The 1080p60 render in `examples/ctf/out/ctf-focus.mp4` changed only frames 1240 to 1378 of the performance cut. Frame and audio packet comparisons confirmed the other shots and the soundtrack remained intact. The full render scan found no black frames, flicker or unexpected cuts. See `examples/ctf/out/ctf-focus-comparison.mp4` at 21.28 seconds for the side-by-side with the original rain cut.

### Crane, shield hits and approach

The opening moves across the storefronts while descending. The attack follows a path specified by visible height in studs with slow seeded drift. Each of the ten impacts adds a short lens recoil and roll. The whip carries into a tighter view of the third professional lowering the laptop. The hero and the chase camera use the same time ramp at the turn. The final close-up slides the head toward the first stride's screen position, with the closing bars leaving room for the smirk. Street Walk retains its original camera.

The template uses the path on the opening, drift and recoil on the storm and a near-plane guard. The guard checks four additional rays. A small object between rays, or between timed samples, can still clip. The CTF chase uses 32 guard intervals. The first pass hid a bystander under a caption. Checking every frame caught five frames of overlap on the second caption after moving it lower. The final band starts at 63.5% height for that phrase.

The camera regressions are in test/camera-motion.test.js. All 322 tests passed with and without snapshot updates. The template passed type checking, its opening still and 144 staging samples. CTF passed the story checks, all 125 chase frames and 382 samples across the cut.

Local files `examples/ctf/out/ctf-camera.mp4` and `examples/ctf/out/ctf-camera-comparison.mp4` show the new cut and a synchronized comparison with the focus cut. Inspect at 18.36 s for the reaction and 30.55 s for the match. Checked the closing bars at the last frame before the drop. Exactly 707 video packets changed across the five revised shots, with the remaining shots identical to the focus cut and the audio identical to the rain cut. The 2,290-frame scan was clean.

### Render presets

Use `npm run render -- --quality cinematic --hq` in CTF or the template. Quality selects shadow maps, ambient occlusion and depth-of-field sampling. The separate HQ flag chooses lossless intermediate captures and CRF 16. An explicit quality name selects a separate output and cache. Omitting it retains the original high settings and paths.

Measured with four render tabs at 1080 × 1920 on a GeForce RTX 4060 Laptop GPU through Chrome ANGLE D3D11. Each value is frames per second **after the first frame**. The plaza sample used frames 1035–1118 in one shared browser. The terminal sample used 1240–1378 in a fresh browser per preset in reverse order. Both used JPEG quality 95. The timings include browser capture and omit final encoding.

| Preset | Shadow maps | Occlusion | Focus resolution per axis | Plaza | Terminal |
|---|---|---|---|---:|---:|
| Draft | 2 × 1024² | Performance, half | 25% | 21.84 | 37.00 |
| High | 3 × 2048² | Medium, half | 50% | 25.11 | 31.99 |
| Cinematic | 3 × 3072² | Medium, full | 75% | 19.34 | 32.79 |
| Ultra | 4 × 3072² | Ultra, full | 100% | 23.03 | 28.83 |

Startup took 4.5–7.6 seconds. With one short sample per combination, variation can reverse the ranking. The shared browser logged a tab already closed during teardown after all four samples. The separate terminal runs completed without that warning. To repeat, run `VARIANTS=ultra,cinematic,high,draft node ../../src/cli/bench.mjs 1240 139` in Git Bash from examples/ctf.

Compare `examples/ctf/out/ctf-post-presets.mp4` and `examples/ctf/out/ctf-post-detail.png`. At frame 1277 the key edges and hand are softest in draft, and the difference between cinematic and ultra is small. Use cinematic for review of the fine edges. These are rasterized shadow maps and screen-space occlusion. The RTX device accelerates WebGL without enabling hardware ray tracing. Fine occlusion outside the image and physically traced indirect light remain unavailable.

The presets passed all 325 library tests, template type checking, an Ultra opening still, the CTF story and voice checks, and 144 template and 382 CTF staging samples. The ten-shot cache comparison above refers to the camera checkpoint before these opt-in presets.

### Contact, reflection and atmosphere

The plaza lights washed out contact under the team. A single instanced layer now follows both soles of every standing actor. It uses the bind pose and posed bone transform, darkens nearer contacts, and samples slope where a terrain function is available. It approximates each sole with a soft patch. On an abrupt ledge it can extend past the edge. Diffuse ground light returns a fraction of the sun using incidence and a surface tint. It assumes uniform ground illumination over the shot.

A mirrored view of the nearby actors, laptops and barriers appears on the wet plaza. The terminal also catches a faint reflection during typing, which turns off for the text reveal. The template uses the same reflection on its sidewalk. This is a planar pass with unlit, single-material copies and a world-space ripple. It omits complex materials and objects outside the supplied set. Background reflections still come from the sky. The shaft shader integrates density through a tapered volume in ten steps with a depth test at the far wall. Crossing geometry can occlude the whole ray. The example uses it in the sweeping searchlights and the template uses it at the porch.

Reviewed 52 samples from the attack through the typing shot, then 23 more on the approach to the dome. The initial searchlights fell outside the frame and the reflections omitted the barriers. The next pass moved the lights closer, reduced the floor reflection and included the barrier stripes. The template passed type checking, 144 staging frames and stills of the walk, porch and sidewalk. CTF passed the story, voice, types and 382 staging frames. All 331 library tests at this checkpoint passed twice including snapshot regeneration. A separate Three.js r128 installation passed all 15 targeted tests for contact, cameras, reflections and presets. The image tests and video renders use the projects' installed renderer versions.

Rendered all 2,290 frames without cache using the cinematic preset and HQ capture in 176.4 s (13.0 frames/s including browser startup). This is a production timing, not a controlled speed comparison. Local files are `examples/ctf/out/ctf-lighting.mp4` and `examples/ctf/out/ctf-lighting-comparison.mp4` versus the camera cut. Check 11.22 s for the searchlights, 13.52 s for wet contact and 21.67 s for the screen glare. The saved `lighting-feet.jpg` compares a 1:1 crop. The soundtrack packet hashes still match the rain cut.

### Skin, foliage and paving

The new optional cascade shader adds sunlight on the backlit side of exposed skin and green canopy facets. The green mask helps separate leaves from trunks in a shared texture. Tagged materials share the effect across all uses. The shader uses colour and surface angles as an approximation. It cannot measure leaf thickness, see intervening branches or scatter light through real skin. It runs on standard materials that keep the lighting shader include. The template and CTF tag heads, hands and tree roots.

The plaza uses generated tile normals, per-tile roughness and a wet response based on the original dry settings. The template uses the same wet response on imported roads, lawns and concrete. The exposure offsets in CTF are −0.06 stops in daylight and +0.09 during the storm. Split toning adds cooler low midtones in the rain. The grade leaves black and white endpoints alone.

Compared all 15 shots in `examples/ctf/out/ctf-material-comparison.mp4` against the lighting cut. The 1:1 crops in `material-detail.jpg` show canopy facets at frame 100, a reflection on the bevel at 775 and warm shade on the smirk at 2120. The full export `ctf-material.mp4` and comparison both have 2,290 frames at 60 fps and identical audio packet hashes to the rain cut. `ctf-material-qa.json` found no problems or exposure warnings. Median shot brightness moved by −2 to +6 code values. Peak white coverage stayed at or below 0.40%. The black bars on the close-up in s14 are intentional.

All 338 tests passed twice including snapshot regeneration. The isolated r128 suite passed 19 targeted tests. Checked the template types, opening still and 144 staging frames, CTF story, voice and types, a 96-frame preview and 382 staging frames. The full cinematic HQ pass on the RTX 4060 took 249.8 s (9.2 fps) with the template and test suites running concurrently for part of it. Benchmark in isolation before attributing a cost to the shaders.

## 3. World and scale

- [x] Human-relative measurements and validation of tagged static assets.
- [x] Architectural and interior detail, edge bevels and material variation.
- [x] Close-up devices, fabric detail and animated windows.
- [x] Curbs, drains, street markings, signs, pedestrians and traffic.
- [x] Wind in grass, trees and individual leaves, moving clouds, airborne dust and aerial perspective.
- [x] Shelter, character and prop impacts, wet glass, puddles and reflections. Retest world-space precipitation and local clouds.

### Measuring the set

`auditAssets` uses the existing `humanScale` reference. It measures the full model along its own axes so a turned car keeps its width. It includes inherited scale, child transforms and each instance of repeated geometry. CTF checks parked vehicles, lights, cones, trees, the counter base, key bank and paving. The template checks cars, trees, lights, signs and road surfaces. Project-specific metre ranges allow for stylized proportions. On the first staging frame `npm run collide` includes issues in `out/collide.json`.

The audit covers tagged visible geometry when the set is built. It cannot verify the shape of shader displacement or skinned bodies, detect an absent model with no tag, or judge shadows in the rendered image. `test/audit-assets.test.js` covers a rotated, then stretched car, a missing trunk material, unlit and shadowless foliage and an instanced keyboard. All 341 tests and 22 targeted r128 tests passed. Both projects passed type checking, CTF passed story and voice checks, and the template rendered its opening still. Both staging checks passed with the audit active (144 template and 382 CTF samples). This is a diagnostic change and leaves the material cut unchanged.

### Close-ups

The bakery now has a recessed work area with Kenney cabinets and fittings, a light below the cabinets and individually shaded oak panels. Look for the cabinet handles and the lamp above the baker. The chef hides much of the coffee station. The school windows have separate panes, books and banks of slats. Their programmed tilt changes with story time. The terminal hinge sits behind the first key row. All 44 legends share a texture and follow their own keys, driven by the hand track. The optional laptop keys keep the original screen position. The fabric finish uses Poly Haven normal and roughness maps on selected parts. It assumes those parts are clothed, so choose the part names to match the outfit.

Checked a 61-frame CTF preview, moved the hinge clear of the number row and added fabric detail. The story, types and 382 staging samples passed. The template passed type checking, 144 samples and s01 through s04 still review. Also inspected the Kenney bedroom with Roblox items off, where the project intentionally omits faces. All 346 library tests passed twice including snapshot regeneration, plus 30 targeted tests on Three r128.

The 2,290-frame cinematic HQ capture took 293.9 seconds with concurrent checks. `examples/ctf/out/ctf-detail.mp4` and `ctf-detail-comparison.mp4` against the material cut both retain the rain cut audio packet hashes. Reviewed `detail-review.jpg` and matched crops in `closeup-detail.jpg`. See 3.48 s for cabinetry, 5.27 s for window slats and 21.23 s for key contact. `ctf-detail-qa.json` reported no issues. The lighter school windows increased median shot luma by 18 code values with 0.42% peak white coverage.

### The street in motion

The CTF street has individual curb stones, inset metal grilles, road markings and a crossing by the school. The template keeps its existing painted Kenney road and crossing and uses the edge detail. A taxi drives down the open lane with its wheel rotation measured from the fitted tires. Both taxis use local time during the opening. A first preview using the environment clock put the car past its destination before the first frame. The taxi is staged separately from the static colliders and needs a reserved lane. The travel helper handles one straight, level pass.

The rooftop display distinguishes the player with a red or green row. Pedestrians shift their entire route to avoid occupied parts of the sidewalk. This replaces a visibility toggle that could make a walker disappear as they passed the counter. The route check assumes constant direction, fixed obstacles and sufficient room outside each excluded interval. Verify clearance with the staging check when changing the set.

The 36-frame first preview and revised 61-frame preview led to the timing fix and lower paint brightness. Reviewed the template taxi at frames 30, 120 and 160. All 350 tests passed twice and 34 targeted tests passed on r128. Template types, CTF types and story checks and both staging samples (144 and 382 frames) passed. The 2,290-frame cinematic HQ capture took 263.5 seconds alongside checks. See `examples/ctf/out/ctf-street.mp4`, `ctf-street-comparison.mp4` versus the detail cut and `street-changes.jpg` for the taxi at 1.50 s, the crossing at 5.43 s and an unobstructed smirk at 35.20 s. Both audio streams match the original rain cut packet for packet. `ctf-street-qa.json` reports no warnings. The largest median luma change was +10 on the school shot.

### Wind and aerial perspective

Both sets use one horizontal wind for instanced Kenney grass, tree crowns and folded leaves. Roots sit just below the individual faces of the faceted crown. Every frame starts from rest matrices. Dust stays in a small world-space volume and disappears in rain. The template clouds move with a constant prevailing wind while gusts bend the trees. CTF turns the background panorama slowly and adds slightly more distance haze on the street. The environment lighting stays fixed. This gives distant cloud drift without cloud deformation, changing shadows or volumetric simulation.

The wind response is a BlockRig approximation. Only the added foliage bends. The original model trunks and branches stay rigid. Grass uses one upright source mesh, and the extra leaves assume a closed convex crown clump. The folded leaf around each stem is a stylized detail intended to catch a little light at street scale.

All 354 tests passed both during snapshot regeneration and in the regular run. All 38 focused tests passed with Three r128. Snapshot data was unchanged. The unrelated IK screenshot varied at 68 dB PSNR and was left at baseline. Template types, s01 still and 144 staging frames passed. Reviewed the first CTF preview (96 samples), then smoothed gusts during weather transitions and kept sky drift independent of the rain fade. CTF story, types and 382 staging samples passed.

The 2,290-frame cinematic HQ capture took 278.7 seconds with concurrent checks (8.2 fps). See `examples/ctf/out/ctf-wind.mp4`, `ctf-wind-comparison.mp4` against the street cut and `ctf-wind-qa.json`. Reviewed `wind-review.jpg` and the matched tree crop in `wind-crowns.jpg` at 1.65 s. The added leaves are very small at this framing. The opening median luma increased from 117 to 120, the finale stayed at 57 and QA reported no problems. Audio in both MP4s matches the approved rain cut packet for packet.

### Rain on people and pavement

The earlier rain hit only a single floor. `rainCover` now indexes horizontal top faces after posing. A slanted fall intersects the highest applicable surface first. A splash starts at that contact, sometimes before the next particle cycle. The shelter grid includes heads, upper arms and torsos, the CTF barriers, terminal and tower, and the template's kit houses, lawns and sidewalks. The template's local shower uses the same query while staying over its own target. A wet reflection can now vary across the ground, using a world-space mask and a cool sky tint without another render pass. The CTF terminal has a narrow border of sliding droplets. The template's kit bedroom has a layer behind the window blinds, visible only in wet weather.

The cover uses current axis-aligned bounds and explicit rectangles. This approximates tilted objects, rounded heads and eaves. It does not model side collisions, splash history on fast-moving bodies, runoff, individual hairs or the curved shield. Snow tests vertical cover. The optional glass layer uses glints and dark edges without refraction. An imported house or room still needs explicit roof and window placement to match its geometry.

All 357 tests passed twice with no snapshot changes. All 44 targeted tests passed on Three r128. Tested roof hits over a raised floor, a moving character, a roof above the field, reverse seeks and camera-independent local showers. Template types, the opening still and 144 staging frames passed. CTF story and types passed along with 96 preview samples and 382 staging frames. Reviewed the rain against the barrier and shield, the terminal close-up and the wet crowd reflections.

The cinematic HQ render took 269.8 seconds (8.5 fps). Both the full `examples/ctf/out/ctf-cover.mp4` and the matched `ctf-cover-comparison.mp4` against the wind cut have 2,290 frames and the original rain cut audio packets. `ctf-cover-qa.json` reports no warnings. The largest median luma change was +2 during the approach. Reviewed `cover-review.jpg` and `weather-changes.jpg`. Look for the pool beside the magenta light at 13.32 s, a ring on the near shoulder at 19.97 s (`rain-shoulder.jpg`) and the small beads clear of the clue at 23.92 s.

## 4. Effects, sound and editing

Listening notes from the baseline (integrated loudness -16.9 LUFS, true peak -3.2 dBTP). Keep the pause before "last", the quiet screen reveal and the heartbeat before the first stride. The current short burst of clicks misses the new two-part hand rhythm. Drive individual key sounds from the press timeline.

- [x] GPU particles, shield impact illumination, distortion and heat, shockwaves, persistent debris, trails and branching lightning.
- [x] Detect repeating beats in the music bed and distinguish gaps from measured attacks.
- [x] Time footsteps, bass lighting, speed changes, tracking, selective motion and wind.
- [x] Impact frames, afterimages, speed lines and chromatic accents.
- [x] Preserve the slow walk and smirk. Shape the drop with an anticipatory head dip, crowd attention and a sustained final pose.
- [x] Emotional delivery, pauses and emphasis.
- [x] Location ambience, surface steps, spatial sound, reverb, impacts, transitions, ducking and silence.
- [x] Hook, foreshadowing, professional rivals' failed attempts, reactions, comedic timing, shot variety, transitions, readable captions and reveal.

### Music timing

The CTF mix uses the chosen local recording with a separate opening impact. `npm run beats -- s15` measures the final section from 30.567 s. The recurring attacks fit about 110.85 BPM with the first about 156 ms after the edit. The unmodified local recording over the same interval gave 110.83 BPM and a 156 ms offset. A separate check of the low-frequency envelope puts the following pulses near 0.70, 1.25, 1.80 and 2.35 seconds. This is close to the authored tempo of 110.5 with a phase difference of about nine frames. Preserve the first impact. Use later musical attacks and the extra beat-eight hit deliberately when choosing contacts.

`detectBeats` fits a constant tempo to a clip of mono PCM. It requires at least four matched attacks. The selected mix has 12 matches out of 14, including a gap during the deliberate dip. Tests use generated pulses, a missing beat, a loud isolated impact, a weaker offbeat, silence and a sustained tone. Half or double tempo and weak or syncopated percussion can fool the estimator. Its first pulse is not necessarily a downbeat. Grid offsets and attacks are relative to each reported section start.

The command measured 94.00 BPM in the template with every beat matched. All 360 tests, template types and CTF story and type checks passed. Listened to the last 12 seconds of the wind cut and verified the weather cut keeps that audio. The heartbeat, impact, dip and return remain audible. Beat analysis is offline and leaves the video and audio unchanged.

### Street Walk choreography

`footfallTrack` fits monotone cubic travel through the eleven chosen contacts. Each interval advances half an R15 cycle. Foot plants still use the path distance, and each spectator's turn is timed from the inverse travel curve. The opening hit, fourth and eighth beats use the authored impacts. Other steps use recurring attacks and subdivisions. The template walks on eighth notes of its own 94 BPM opening. `accentTrack` takes the strongest overlapping envelope so several hits cannot stack into a white frame.

The lens slows into the dip while the feet stay on their marks. The return at 4.344 s drives the face change, lens kick, warm rim and a gust through the hair and foliage. The last plant at 7.195 s leaves about 0.4 s to settle. No change to the selected track or the optional Moon and Eclipse timing. A 76-frame preview showed a cropped shoe in the hold. Widened the ending and reviewed debug frames 2089, 2103 and 2281.

Checked all 456 local frames on generated classic, tall and child R15 rigs (`out/rhythm-plant.json`). Stance ankle displacement and height error stayed below 0.000001 studs. The closest video frames are within 8.34 ms of the selected cues. This measures generated bodies on level ground, independent of the sampled CTF cast staging check. All 364 library tests passed twice and the snapshots were unchanged. The unrelated IK screenshot differed at 68 dB PSNR and was left at baseline. The isolated r128 checks included the four rhythm tests. Both projects passed type checks and staging (144 template and 382 CTF frames). Reviewed the template opening still. The CTF story checks passed.

The cinematic HQ render took 60.5 s for the changed shot, with the prior 1,834 video packets verified identical to the cover cut. `ctf-rhythm.mp4` and `ctf-rhythm-comparison.mp4` retain all original audio packets. See the shorter `rhythm-ending.mp4` comparison, `rhythm-review.jpg` and `ctf-rhythm-qa.json` in `examples/ctf/out`. The smirk appears on frame 2095, the nearest frame to the hit. Finale median luma went from 57 to 58. Frame QA found no issues.

### Impact frames and pose history

Two short contrast accents and tapered edge streaks follow the first step and the return. The longer return adds two earlier poses 115 ms apart. The first 37-frame trial put the bowed head over one eye. Moving the depth test back by 1.3 studs keeps the live face clear without shrinking the echoes. Repeated the same preview and staging check, then inspected the full-resolution export. `poseEcho` samples rigid meshes only. It skips skinned or morphing parts and translucent overlays. The extra posing cost applies only during the accent. The template uses the local ripple of `post.impact()` over the house at the lightning cue.

All 367 tests passed twice with unchanged snapshots. Seven focused tests passed on r128. Regenerated the README images and discarded unrelated IK raster noise (68 dB PSNR). Both projects passed type checks, the template opening and lightning stills, CTF story checks and 144 template and 382 CTF staging samples. The first encode failed to start FFmpeg. Repeating with its bin directory first on the process path rendered s15 in 42.1 seconds and completed in 55 seconds.

`ctf-echo.mp4` retains all 1,834 preceding video packets from the rhythm cut. The full export and `ctf-echo-comparison.mp4` retain the approved rain audio packets. Listened from the heartbeat through the return. Median finale luma stayed at 58/255 and frame QA passed. See `ctf-echo-qa.json`, `echo-review.jpg` and the 456-frame side-by-side extract `echo-ending.mp4` in `examples/ctf/out`. The extract has re-encoded sound.

### Vault contacts and the reveal

The old beams picked a different target every 0.4 seconds while ripples ran on a separate timer that stopped at 1.9 seconds. `strikeTrack` now samples each visible segment, impact and release from one arrival time. The endpoint is shared by the shell shader, short-lived point lights, GPU sparks and occasional lens distortion. `shockAt` projects the wave in the active lens. Only four of the fifteen contacts bend the image. Two `forkedBolt` branches descend on the thunder cues. The template attaches its two flashes and sparks to a fixed point outside the house. The initial preview showed an occluded bolt so the contact was moved out in front of the eave.

Sampled the compiled CTF schedule over the 193 frames of s07 using the measured story timeline. All fifteen contacts lie on the 24-stud dome. At most three active paths, seven recent hits and two simultaneous light pulses fit the allocated slots. The .5 and 1.6 second thunder cues land on frames 883 and 949. Fixed numerical roundoff that put some exact hits one frame late. Cues between frames wait at most 13.34 ms in this sequence. See `out/strike-timing.json`.

`particleBurst` uses instanced world-sized quads for sparks, velocity trails and glyphs. `shardFall` leaves 162 hexagons on the tiles through the following shot. They sample authored positions on the shell and settle on a flat plane. They do not simulate collisions with the cast or match each disappearing cell one for one. The lens wave samples the image and can bend intervening objects. The spatial ripple stays on the mesh. The first preview also showed a cut-off rank tag during the attack and overlapping ranks during the reveal. Both shots now leave the geometry clear. The hero's winning tag still appears in s13.

Both runs of all 372 tests passed without snapshot changes. Twelve focused tests passed on Three r128. Regenerated the screenshots and excluded unrelated IK noise (68 dB PSNR). Type checks passed. Reviewed the template opening and both strikes, the CTF debug frames and initial samples of 57 attack and 31 reveal frames. Staging passed on 144 template and 382 CTF frames. Story checks passed. The sustained bright wash on most of the dome was narrowed to a scan line. The biggest median luma change was 51 to 45 on the screen insert. The code and green outline remain visible.

The cinematic HQ pass drew 1,106 frames across s05–s13 in 154.5 seconds on the RTX 4060 Laptop. Frame QA passed over the 2,290-frame export. Compared packet hashes with the echo cut. All video before and after the plaza is unchanged and the audio matches the rain baseline. See `out/ctf-strike.mp4`, `out/ctf-strike-comparison.mp4`, `out/ctf-strike-qa.json` and `out/strike-review.jpg` under CTF. Reviewed the 460-frame comparison extract `out/strike-highlights.mp4` including its audio. Re-encoding that extract leaves the full exports untouched.

The attack narration still has a 251 ms inserted silence splitting “actual”. An isolated listening comparison in `out/pause-experiment.wav` moves this break between sentences while keeping the duration. Check the caption and voice alignment in the next pass.

### Performance and word timing

The JS recognizer's word timestamps trailed the sounds. In the earlier CTF cut, a stop inserted inside “actual” broke a word in two. The new `whisperWords` aligns the specific timestamped model's output, and `addPauses` looks for sustained breath gaps. The fallback for uncertain segmentation is an estimate. A cached JS take skips repeated trimming and fading. `directSpeech` shapes words with short fades and can move inserted digital silence to another breath. It leaves the source file and sample count intact. Fixed edits use the source digest. Listen again and mark new starts after changing the take.

Reviewed the 13 CTF and six template lines by ear and checked the waveform and a second offline transcription. Before direction, eight CTF and four template final word ends extended beyond the recordings. All 19 now have ordered, bounded cues. “Last” lands at 1.166 s in s04, down from 1.509 s. The 250 ms pause now follows “tables”. In s10 the hesitation follows “viewed”. In s13 the glow and chime meet “one” at 0.41 s. The old take for “And me?” won its audition. Of five trial readings, the new s08 and s12 performances gave the clearest contrast between defeat and disbelief. They use the same narrator. Both fit the existing shot minimums. Every shot boundary and music section matches the strike cut and the victory WAV hash is unchanged.

Local review material includes `out/delivery-compare.wav` (old then new per line), `out/ctf-voice-cuts.mp4` (four matched CTF excerpts with both mixes), `out/delivery-verify.json`, the CTF `out/delivery-audition.wav` and the original clips under `out/voice-strike-base`. These assets stay local. The template and CTF passed story checks and TypeScript. Reviewed the template opening and denial and CTF frames 505, 978 and 1601. The staging passes covered 144 and 382 samples. All 378 library tests passed on both runs, with unchanged snapshots. Sixteen voice and delivery tests also passed with Three r128. Regenerated README images and excluded only the unrelated IK noise at 68 dB PSNR.

The full HQ pass rebuilt all 2,290 frames in 208 seconds of rendering at 11 fps. Reviewed 16 frames across all shots and listened through the 38.17 s export. The earlier reaction is visible at 8.42 s. The s13 median luma rises from 61 to 74 as the light starts earlier. Frame and exposure checks passed. The local files under `examples/ctf/out/` are `ctf-delivery.mp4`, `ctf-delivery-comparison.mp4` (strike left, new audio and picture right), `delivery-review.jpg` and `ctf-delivery-qa.json`. The location mix follows below.

### Sound and movement

The earlier export played a burst of generic key noises over the close-up. It had a wind bed in the plaza and no shoe contact. The optional effects plan now shares the route, footfall, impact and key times with the visual tracks. Each project supplies its own plan. `blockrig foley` composes the plan with existing shot cues in a 48 kHz stereo track. Pan and distance in studs are authored relative to the listener. Room, street and plaza tails are synthesized. There is no geometry-based sound occlusion. Studio updates background gain per frame. The offline mixer updates it per sample.

Reviewed the solo effects, softened the shoe resonance and high-frequency rain, then listened through both mixes. In CTF, 81 directed cues include 15 shield contacts, 12 individual presses, four team steps, eight approach steps, a landing and eleven Street Walk plants. With the local R15 bodies, the step errors were below 0.00013 gait cycles. The shield and typing events were within half a sample of the visual cues. Both hands reached 0.022 studs of key travel. The template's 18 cues include 11 contacts on the 94 BPM walk, two thunder strikes and a local shower. The source victory WAV matched the earlier SHA-256 digest. Evening out the effects under speech uses the existing 4 dB duck in CTF. Brief drops in background level before the word "last", the chime and the music cut reduced decoded RMS from -41, -53 and -42 dBFS to below -72 dBFS.

Both story and type checks passed, with 382 CTF and 144 template staging samples. Inspected frames 953, 1305 and 2094 in CTF and 120, 461 and 802 in the template. Both library runs passed 390 tests with no snapshot changes. Six sound tests also passed on Three r128. Regenerated the documentation pictures and discarded only the repeated IK raster noise at 68 dB PSNR. The new-project regression creates a copy, verifies that the previous story's direction is absent, adds and revises a cue and switches back to the original mix.

The full cinematic CTF rebuild took 264 seconds at 8.7 fps and the template draft took 89 seconds at 9.7 fps under other load. Both exports passed frame, exposure and mix checks. CTF measured -16.49 LUFS and -3.06 dBTP, with zero measured offset at all 11 music cues. The template measured -17.17 LUFS and -3.03 dBTP. Compared the encoded audio packets to the two audio-only previews. Both matched exactly. Compared CTF to the sky cut and found identical Street Walk video packets across all 456 frames. Some other re-rendered shots had small image differences. Whole-film PSNR was 49.40 dB, with a 41.71 dB minimum on the vault break. Investigate repeatability separately in the performance pass.

Reviewed each export by ear and on frame sheets. The local `out/` files are `ctf-sound.mp4` and `rain-knows-sound.mp4` in their respective projects. Companion files ending in `-sound-cuts.mp4` alternate matched old and new excerpts. See `-sound-qa.json`, `-sound-check.json`, `-sound-review.jpg` and `foley.json`. CTF also has `foley-sync.json` and `ctf-sound-pauses.json`.

### Readability and the reverse angle

The opening board used to give away the last-place joke on the first frame. A closer pass now asks where YOU rank. The bakery receipt shows a small green flag that anticipates the terminal. The new measured captions leave the app controls clear. The final highlighted word can wait for its own cue. In s04 "RANK..." now holds alone from 0.526 to 1.166 seconds, then the tag and the reaction land. Both projects opt into caption words. The template holds "ME!" on the denial.

The s07 camera tightens at two major contacts. The old s11 screen already showed the answer during typing. The selected comment now arrives with the chime and holds at a larger size. In s12 a reverse angle returns to the same lead rival as s08. The laptop comes down in both hands, the eyes widen and the head turns to the winner. Separate camera plans isolate the vault wide from the reaction, and the street crane from the smirk. The slow Street Walk choreography remains intact.

The first staging run found six caption overlaps in s09 and s12 after the checks began measuring both lines and testing projected faces. The second camera setup cleared the face but left the laptop in front of the mouth. Reviewed the lowered wrist poses at frames 1526 and 1553. The final passes checked 382 CTF and 144 template frames with no staging findings. These are samples. The caption probe uses estimated central face regions on watched characters. It cannot tell whether an expression reads well.

Both library runs passed 394 tests with no snapshot changes. Twenty caption and camera tests also passed on Three r128. The only regenerated README difference was the same 68 dB IK raster noise, excluded. Both stories passed checks, TypeScript and still renders. The template draft rendered 862 frames in 67 seconds, with identical audio to the previous cut. Reviewed all seven shots and listened to the export.

The CTF cinematic HQ rebuild rendered all 2,290 frames in 182 seconds on the project RTX browser. Inspected 30 frames including the pause, comment enlargement, reverse cut and the rival's double take. Listened to the whole 38.17-second export. Both exports passed frame, exposure and audio checks. CTF retained all audio packets and zero measured offset on eleven music cues. The redrawn scoreboard also appears behind Street Walk. Local review files are `ctf-story.mp4` and `rain-knows-story.mp4` with companion `-story-comparison.mp4`, `-story-review.jpg`, `-story-check.json` and `-story-qa.json` files in each project's `out/`. The comparison shows the sound cut on the left.

## 5. Verification and performance

- [x] Detect foot slide, floating, hand misses, extreme joints, body and camera intersections.
- [x] Detect freezes and exposure changes in the video.
- [x] Detect scale errors, missing materials, unlit meshes and missing shadow flags on tagged static models.
- [x] Detect weather tracking and excessive shake.
- [x] Check repetitive framing and captions over faces.
- [x] Measure loudness, sample and true peak overload risk, and drift at designated music cues in the encoded mix.
- [x] Benchmark render costs, compare at matching timestamps, inspect picture and listen to the final audio. Record tests, staging, render and limitations per phase.

### Audio review

Enable audio QA with `docs/mix-check.json`. The template uses `{}` to check levels. CTF also lists the eleven s15 contact times. Run `npx blockrig qa out/ctf-delivery.mp4` in the CTF project. The render command saves the video even when it reports problems. Use standalone QA for a failing exit code. The report compares the number and rate of encoded frames with the story to catch an older export.

The meter reads input loudness and true peak from FFmpeg loudnorm and the decoded sample peak from astats. Review mixes below −21 or above −12 LUFS and peaks above −1 dBTP. These are suggested editing thresholds. Reaching full scale, silence and missing audio fail the check. Metering can flag overload risk but cannot reconstruct damage already in a quiet source recording.

At each cue, compare a short waveform window in the local music bed and the final mix. Search within ±120 ms on an 8 kHz mono downmix. A confident offset over one frame fails. Repetitive or masked signals can be ambiguous. Review those by ear. The test measures whether the chosen music reached the encoded picture on time. Separate beat detection and rig checks establish where contacts belong. Track overrides skip this comparison during rendering.

The delivery export measured −16.51 LUFS, −3.22 dBTP and −3.22 dBFS. All eleven waveform matches were at 0 ms offset. A deliberately delayed AAC copy measured +47 ms at every cue. See `out/ctf-delivery-qa.json` and `out/delivery-delay-test.json`. A generated integration fixture also checks a late track, levels alone and a mismatched timeline. All 381 library tests passed.

An old template export had 979 frames against the current 862-frame timeline. The new draft measured −16.99 LUFS and −3.08 dBTP. Frame QA correctly found four abrupt changes around two lightning strikes and three changes during the weather transition. In the latter, most geometry was missing on frames 648–650 and 652. Preserved this test case as `examples/template/out/rain-knows-missing.mp4` and `rain-knows-missing-qa.json`.

### Changing skies without missing frames

The template lost the street on the first frames where render tabs encountered a new panorama. Narrowing the reflection clipping plane to its own meshes did not fix it. Preparing the sky outside the draw did. `createSkyCache` converts the loaded panorama to a full-resolution cube before assigning the background, keyed by texture and version. Release it with the world. Each panorama uses one cube per renderer, so use a small set of skies. The lighting texture remains separate. `lightningAt` shares the CTF brightness curve with the template, including a 120 ms rise into the strike and a weaker second pulse. No frame QA thresholds or exemptions changed.

The seven template shots rebuilt in 73.3 s of rendering on the project RTX 4060 Laptop browser. The temporary browser path was removed after verification. Checked 862 frames automatically and inspected the two lightning strikes and frames 644–658 individually. The four sudden lightning changes, two weather cuts and one flicker are gone. The AAC stream hash is unchanged. Compare `examples/template/out/rain-knows-sky-comparison.mp4` at 10.81 s and see `rain-knows-sky-qa.json`. Both examples passed type and story checks. Reviewed the template opening still and the CTF storm and reveal stills. Staging passed for 144 and 382 samples respectively. Both full test runs passed all 383 tests without snapshot changes, and ten sky, reflection and effects tests passed on Three r128. Excluded only unrelated IK screenshot noise (68 dB PSNR).

Rebuilt all 2,290 CTF frames in 215.7 s of rendering (10.6 fps). The local `ctf-sky.mp4` is 1080 × 1920, 60 fps, 38.17 seconds. Reviewed 20 samples across all shots, listened to the complete soundtrack and ran QA twice. No picture or mix issues were flagged. All eleven music offsets were 0 ms. The AAC packets and all 456 Street Walk video packets match the delivery cut. See `ctf-sky-qa.json`, `ctf-sky-check.json` and `sky-hq-review.jpg` in `examples/ctf/out/`. The side-by-side `ctf-sky-comparison.mp4` uses the approved rain cut at left and the current mix throughout.

### Exposure review

The existing export scan covers cuts, flicker, black frames and freezes. The new checks in `src/cli/exposure.mjs` run on the same decoded 72 × 128 grayscale frames. A warning marks at least 250 ms of 10% near-white pixels, 70% near-black pixels or a 90th percentile below 30/255. The step check compares sustained levels on both sides of a median change of at least 42/255, excluding known cuts. These are review thresholds for the compressed export. They can miss a small blown highlight or flag an intentional fade. They do not measure scene radiance.

A 102-frame encoded fixture with white, midtone and dark sections flagged 30 bright frames at frame 0, the abrupt 95-level change at frame 72 and 30 dark frames at frame 72. An audio-only file was rejected. The camera and lighting cuts both had zero exposure warnings. Per-shot median changes were between 0 and 4 levels out of 255. The maximum near-white share was 0.41% on the lighting cut. See `examples/ctf/out/ctf-lighting-qa.json`. Auditioned the transition from the rank reveal through the end. The heartbeat and first downbeat remain separated by the short pause.

### Contact and camera review

Run `npm run collide -- --every 1` in each example. Review both `out/collide.json` and `out/motion.json`. The former groups staging failures by shot, person and frame range. The latter records the camera setups, worst errors, warnings and sample counts. Missing frame reports or browser errors fail staging. The template and CTF send the final posed transforms only during staging.

- `motionSample` measures the world position of the posed ankle against the terrain target on fully weighted stances. It checks grip or contact offsets on posed hands and measures configured joints relative to bind rotation. Mark hard cuts with an angle ID and supply a stable name for each actor. The CTF keyboard uses the same local contact point on the bottom of each block hand as the posing pass.
- `reviewMotion` sorts frames before comparing an ankle against its first position in each stance. The default drift limit is 0.055 studs. Vertical and horizontal target errors over 0.065 studs also fail. These checks require annotated targets and exclude swing, flight and partial blends. Rapier handles static intersections, supports and face visibility separately. Neither check measures individual cloth vertices.
- Two substantial reversals across three equal camera steps can signal jitter. The defaults flag 2° angular moves or 0.35-stud shifts. This can miss sustained one-way movement. Similar midpoint views, median lens angles and apparent head sizes across three setups give an advisory. Intentional returns and stylized joint angles need editorial judgment.
- `auditWeather` replays Rain and Snow from a translated lens at the same instant, sampling up to 128 positions per layer. Horizontal jumps by a whole tile width are valid for tiled precipitation. Local showers have no wrap allowance. The check restores the original camera and field even when replay throws. It tests particle geometry, independent of the screen-space wet lens.

| Full staging pass | Frames | Planted ankles | Slide comparisons | Hand contacts | Joint angles | Weather fields | Local showers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| CTF | 2,290 | 3,798 | 3,626 | 278 | 264,408 | 989 | 0 |
| Template | 862 | 200 | 189 | 0 | 19,360 | 404 | 188 |

Both projects passed with no warnings, no reported stance drift at five decimal places and less than 0.000004 studs of weather drift. The template has no key presses. The retained reports in each example's `out/` use the project name followed by `-motion-full.json` and `-staging-full.json`. The tests inject slow sliding, misplaced feet, an extreme elbow, missed hand targets, a shaking lens, repeated compositions, reordered logs, incomplete reports and two kinds of camera tracking. All 19 targeted motion, lens and caption tests also passed on Three r128.

### Delivery and comparison

From `examples/ctf`, run `npm run render -- --quality cinematic --hq --fresh` for a full rebuild. Run `node ../../src/cli/qa.mjs out/ctf-cinematic-hq.mp4` to enforce QA as a separate gate. Use `npm run render -- --quality cinematic --hq` for edits.

The template and CTF use time across cuts for breathing and loose accessories. The segment key now includes the start and end frames. A time shift invalidates later affected shots. Declaration files and CLI-only speech and review scripts stay out of the browser code hash. Build, renderer and capture settings remain in it. Complete hits with matching composition metadata reuse segments without browser startup. A missing segment, changed inputs, `--fresh` or `--only` takes the browser path. Use `--only` for previews of isolated changes because it can reuse prior shots even when their code changed.

The RTX 4060 Laptop ran the first fresh 15-shot pass in 263 s of drawing while the suites ran, 287 s total. The immediate repeat including QA took 5 s. The full MP4 hashes matched. The older Three.js run then exposed a stale world matrix in the accessory test and unsupported removal calls during teardown. The test now evaluates the initial world transform explicitly. Both `heroAura` and `subjectLights` remove their objects via the parent.

With both test suites idle, drawing the final 2,290 frames took 167.2 s (13.7 fps) and the entire export took 183 s. A warm export with QA took 4 s and matched the fresh file byte for byte. Final SHA-256 was `e5e2cf1c0e15333007b87ca265e0ae2d6f56917543a1ed19ed552cdf8140367f`. Separate fresh GPU renders can vary slightly. Comparing the two full passes gave 50.81 dB average PSNR. Frame-pure animation allows seeking and does not guarantee identical rasterization.

### Local review files

Open `examples/ctf/out/ctf-review.html` next to the media. The side-by-side comparison aligns frame numbers at 60 fps and plays the final mix. Switch to Original to hear the previous mix. The approved footage and the final film each have 2,290 frames. No audio, video, project-only assets or generated review pages are included in the library.

| File in examples/ctf/out | Review |
| --- | --- |
| `ctf-final.mp4` | H.264, 1080 × 1920, 60 fps, stereo AAC, 38.17 seconds |
| `ctf-final-comparison.mp4` | Approved rain cut on the left, final cut on the right |
| `ctf-final-review.jpg`, `ctf-final-highlights.jpg` | 36 frames across all 15 shots and six matched pairs |
| `ctf-final-qa.json`, `ctf-final-check.json` | Frame, exposure, loudness and cue checks, plus stream checks against the previous story checkpoint |
| `ctf-motion-full.json`, `ctf-staging-full.json` | Every-frame review of the motion and scene |

Inspected 36 final frames spanning all shots, compared matched scenes with the approved rain cut, and listened to the entire final soundtrack. Tested the local player's version switching and chapter seek in Edge at desktop width and checked the layout at 390 px. The opening now withholds the rank. At 13.5 s the plaza reflects the team lights through rain. The keyboard insert at 21.3 s exposes the hands, and the comment reveal leads to the rival's double take at 25.5 s. The selected B Street Walk keeps the slow gait, dip, smirk and finish. The last voice line clears the drop. The victory recording matches the retained source by SHA-256. The delivered mix measures −16.49 LUFS and −3.06 dBTP with zero measured offset at all eleven designated cues. Picture QA found no unexpected cuts, flicker, black frames, freezes or exposure flags.

All 405 tests passed on Node 24.9.0 with Three r184 and Node 22.17.1 with Three r128. Snapshot regeneration and README screenshots produced no changes. The browser build, package dry run, both project checks, TypeScript, the template s01 still and dense staging passed. The template's temporary browser path was removed. The remaining Node/Three combinations, including Node 20, are left for CI. This is a local delivery. No package release or media upload was made.
