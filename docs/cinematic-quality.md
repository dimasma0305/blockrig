# BlockRig cinematic quality

CTF reference cut at 924081c, 1080 × 1920 at 60 fps, 2,290 frames. Preserve the Street Walk take and music. Files under the examples' out directories stay local. Mark entries complete after checking the implementation, tests and actual video.

## 1. Character performance

- [x] Terrain and turned paths, independent foot contact, scaled ankles, planted stance, airborne jog, acceleration, braking and weight transfer.
- [ ] Anticipation, follow-through, secondary movement of hair, clothing and accessories.
- [ ] Breathing, blinks, gaze ahead of head turns and reactions anticipating measured speech.
- [ ] Individual stride and posture, varied crowd attention and reactions.
- [ ] Hand and prop contact, typing, finger motion on rigs with articulating fingers.

### Foot placement evidence

- The child ankle was 0.21 studs above its sole while the old floor contact assumed 0.3 studs. The optional `walkCycle().plant` uses bind measurements, stance positions sampled on the route, and a two-link leg solve. `travelProgress` controls acceleration independently of stride.
- `test/locomotion.test.js` exercises scaled rigs, a curved ramp, a curb, jog flight, changing speed and reverse seeks. The template sidewalk walk, CTF pedestrians, pros, terminal approach and Street Walk use the helpers.
- Checked the template opening and CTF frames 85, 816, 1190 and 2108. CTF passed the 382-frame staging sample and an additional 456-frame ending check. Compared the whole ending against the original soundtrack in `examples/ctf/out/ctf-stride-comparison.mp4`. The comparison uses a half-resolution preview for the new take.
- Designed for upright, uniformly scaled rigs on walkable terrain. Supply a continuous path and reachable steps. Abrupt curb edges keep the sole level.

## 2. Camera and rendering

- [ ] Continuous paths, subject framing, lens selection, parallax, rack focus, handheld motion and physical impact shake.
- [ ] Camera clearance, whip pans, match cuts and timed speed ramps.
- [ ] Bounce approximation, contact shadows, occlusion, screen and local reflections, atmosphere and volumetric light.
- [ ] PBR surfaces, skin and foliage transmission approximation, exposure and grading.
- [ ] Draft, high, cinematic and ultra settings, GPU timings and renderer limits.

## 3. World and scale

- [ ] Human-relative measurements and validation, architectural and interior detail, edge bevels, material variation.
- [ ] Close-up devices and clothes, curbs, drains, street markings, animated windows, signs, pedestrians and traffic.
- [ ] Wind in grass, trees and individual leaves, moving clouds, airborne dust and aerial perspective.
- [ ] Shelter, character and prop impacts, wet glass, puddles and reflections. Retest world-space precipitation and local clouds.

## 4. Effects, sound and editing

- [ ] GPU particles, shield impact illumination, distortion and heat, shockwaves, persistent debris, trails and branching lightning.
- [ ] Detect beats and time footsteps, bass lighting, speed changes, tracking, impact frames, selective motion, wind, afterimages, speed lines and chromatic accents.
- [ ] Preserve the slow walk and smirk. Shape the drop with an anticipatory head dip, crowd attention and a sustained final pose.
- [ ] Emotional delivery, pauses and emphasis. Location ambience, surface steps, spatial sound, reverb, impacts, transitions, ducking and silence.
- [ ] Hook, foreshadowing, professional rivals' failed attempts, reactions, comedic timing, shot variety, transitions, readable captions and reveal.

## 5. Verification and performance

- [ ] Detect foot slide, floating, hand misses, extreme joints, body and camera intersections.
- [ ] Detect weather tracking, scale errors, missing shading and shadows, freezes, exposure changes and excessive shake.
- [ ] Check repetitive framing, captions over faces, clipping, loudness and beat drift.
- [ ] Benchmark render costs, compare at matching timestamps, inspect picture and listen to the final audio. Record tests, staging, render and limitations per phase.
