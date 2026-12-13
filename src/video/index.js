// blockrig/video: the parts every Roblox-style story short needs besides its characters, tested once here instead
// of copied into every video. Framework-free (three.js only): React, Remotion, post-processing and Rapier stay the
// video's own dependencies, passed in where needed. Everything is frame-pure (a frame is a function of its time),
// so Remotion can render frames in any order and in parallel tabs.
export { rng, clamp01, smooth, easeInOut, easeOut, lerp, travelProgress } from "./motion.js";
export { createPrecipitation } from "./precipitation.js";
export { createTimeline, speakersOf, seedOf, shotClock } from "./timeline.js";
export { V, move, pushIn, orbit, orbitPath, cameraPath, matchCut, cameraKick, whipPan, follow, lowAngle, topDown, overShoulder, tracking, drift, dutch, applyCamera, shakeOffset, subjectFocus, rackFocus } from "./camera.js";
export { guardCamera, guardShot } from "./guard.js";
export { shotChoice, withChoices, resolveChoices } from "./choice.js";
export { screenShot, screenRect } from "./screenshot.js";
export { nameTag, placeTag, tagPop } from "./nametag.js";
export { pendulum, releaseArc, hangFrom, chaseCam, ropeCam, speedRamp, fovPunch, impactShake } from "./action.js";
export { frame, screenOf, checkFraming, rigSubject } from "./frame.js";
export { poseAt, groundRig, FEET, KNEEL, SEAT, ON_SEAT } from "./pose.js";
export { surfaces, placeOn } from "./place.js";
export { screenSurface, fitToScreen } from "./screens.js";
export { humanScale, robloxProp, decalPoster } from "./props.js";
export { shoot, planShot, planShots, scoreShot, shotIssues, cameraIntent, SHOT_TYPES } from "./shoot.js";
export { solidBoxes, segmentHits } from "./obstacles.js";
export { walkCycle } from "./gait.js";
export { createKeyTrack, reachHand } from "./hands.js";
export { walkPath, walkAlong } from "./walk.js";
export { keepApart, bodyRadius } from "./space.js";
export { surfaceOf, restOn } from "./surfaces.js";
export { lightShaft } from "./shaft.js";
export { localReflection } from "./reflection.js";
export { contactShadows } from "./contact.js";
export { LOOK, renderQuality, applyLook, avatarAmbient, TIMES, daylight, mixDaylight, createLighting, HAZE, applyHaze, sunbeam } from "./lighting.js";
export { paintedMouth, paintedFace, fitEyewear, faceState, MOUTH_SIZE } from "./mouth.js";
export { liveFace, mouthSet, gazeToward, MOUTH_FALLBACK } from "./face.js";
export { buildRobloxMap, partGeometry, facePlane, materialLook, swallowingUnions, trimUnion } from "./robloxMap.js";
export { createProbe, loadRapier } from "./collide.js";
export { panel, fill, text, coverFit, pic, videoCard, browserWindow, banner, poster, standee, setCanvasFactory, createCanvas, BOARD_FONT } from "./boards.js";
export { loadImage, loadImages } from "./images.js";
export { Plan, polygon, rect, circle, points, inside, intersects } from "./plan.js";
export { layer, groundConflicts, checkGround, LAYER_STEP } from "./ground.js";
export { lightsByLocation } from "./lights.js";
export { parseStory, parseAudio, checkStory, compileStory, WEATHER_NAMES, LIGHT_PRESET_NAMES } from "./story.js";
export { CHARACTER_PRESETS, presetGroups, castPreset, parseCast, checkCast } from "./cast.js";
export { ZONES, captionBand } from "./zones.js";
export { drawApp, appScreen, APPS, windowFrame, FONTS as UI_FONTS, REPORT_STATUS, appDevice, holdDevice, useDevice, appScreenOn, DEVICES } from "./ui/index.js";
export { auraDance } from "./auraDance.js";
export { eclipseAura } from "./eclipse.js";
export { heroAura } from "./aura.js";
export { exposureMultiplier, tileRelief, wetSurface } from "./finishes.js";
export { createCascades, treeCanopy } from "./outdoors.js";
export { subjectLights, SUBJECT_LIGHT } from "./rimlight.js";
export { lookAt, talkBeats, actingBeat, followThrough } from "./acting.js";
