// blockrig/remotion/post: post effects for the final frame: ambient occlusion (N8AO: soft contact shadows where blocks
// meet the ground, in corners, under hair), bloom on bright things only (fire, lamps, neon), SMAA or MSAA, and ACES
// tone mapping with the renderer's exposure. Rendered from a priority-1 useFrame (usePost), so Remotion's
// frame-by-frame rendering and Studio's live preview both go through it. Every effect is a function of the frame (no
// temporal accumulation), so frames rendered in parallel tabs match. Peer dependencies: react, remotion,
// @react-three/fiber, postprocessing, n8ao. BlockRig extra.
//
//   const post = usePost(POST_DEFAULTS)       // inside the ThreeCanvas tree, once
//   post.set({ ao: 0 })                       // per shot, if a shot needs it different
//   post.focus(camTarget, camera)             // every frame: depth of field sharp on what the shot looks at
//
// The default look is cinematic (the user's reference short, 2026-11-30: warm sunlit air, soft background, a film
// grade): depth of field, a warm grade (lifted warm shadows, gentle S-curve, a little more saturation, teal deep shade,
// warm light) and a vignette. { dof: 0, grade: 0, vignette: 0 } is the old flat look.
//
// Fixes carried in: a NaN / Infinity pixel (some materials, the HDR sky's sun) used to spread through bloom's blur and
// black out whole daylight frames: every pixel is sanitised before the blurs, and bloom uses the Kawase blur. A tab's
// first effects render came out black while shaders compiled: the first frame renders twice.
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { filmSettings, airShader, printShader } from "./film.js";
import { impactSettings, impactShader } from "./impact.js";
import { EffectAttribute, EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, Effect, DepthOfFieldEffect, VignetteEffect } from "postprocessing";
import { N8AOPostPass } from "n8ao";
import { rackFocus, subjectFocus } from "../video/camera.js";

/** ao: occlusion strength (0 = off) and radius in studs; bloom over bloomThreshold (HDR); msaa samples (0 = SMAA);
 *  dof: depth-of-field bokeh size (0 = off); grade: the warm film grade (0 = off .. 1); vignette: its darkness (0 = off). */
export const POST_DEFAULTS = { ao: 1.8, aoRadius: 2.5, bloom: 0.6, bloomThreshold: 1.35, msaa: 0, dof: 3, grade: 1, vignette: 0 }; // (vignette 0: the videos draw their own 2D <Vignette>)

/** The warm film grade, after tone mapping: lifted warm shadows (no pure black), a gentle S-curve, +20% saturation,
 *  slightly teal deep shade and warm light. `amount` 0..1. */
// BlockRig extra. splitTone (0..1) cools low mids and warms upper mids. Fade out
// the tint at both endpoints so deep black and bright lettering remain neutral.
class GradeEffect extends Effect {
  constructor() {
    super("Grade", `uniform float amount;
    uniform float splitTone;
    ${printShader}
    void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
      vec3 c = inputColor.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 g = mix(vec3(l), c, 1.2);
      g = g * g * (3.0 - 2.0 * g) * 0.35 + g * 0.65;
      g = g * (1.0 - 0.035) + vec3(0.04, 0.028, 0.018);
      g *= mix(vec3(0.96, 1.0, 1.03), vec3(1.05, 1.0, 0.92), smoothstep(0.15, 0.8, l));
      vec3 base = mix(c, clamp(g, 0.0, 1.0), amount);
      float zone = smoothstep(0.0, 0.09, l) * (1.0 - smoothstep(0.58, 0.96, l));
      vec3 tint = mix(vec3(-0.016, 0.002, 0.027), vec3(0.027, -0.003, -0.022), smoothstep(0.09, 0.42, l));
      vec3 result = base + zone * tint * clamp(splitTone, 0.0, 1.0);
      outputColor = vec4(printPower > 0.0 ? printColour(result) : result, inputColor.a);
    }`, { uniforms: new Map([["amount", new THREE.Uniform(1)], ["splitTone", new THREE.Uniform(0)],
      ["printPower",new THREE.Uniform(0)],["printSaturation",new THREE.Uniform(1)],
      ["printKey",new THREE.Uniform(new THREE.Vector3())],["printShade",new THREE.Uniform(new THREE.Vector3())]]) });
  }
}

/** Keeps every pixel a finite colour in 0..64 before the blurs (NaN / Infinity become black). */
class SanitizeEffect extends Effect {
  constructor() {
    super("Sanitize", `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
      vec3 c = inputColor.rgb;
      bool bad = any(isnan(c)) || any(isinf(c));
      outputColor = vec4(bad ? vec3(0.0) : clamp(c, vec3(0.0), vec3(64.0)), bad ? 1.0 : inputColor.a);
    }`);
  }
}

export function createPost(gl, scene, camera, w, h, opts = POST_DEFAULTS) {
  const o = { ...POST_DEFAULTS, ...opts };
  const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: o.msaa });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, new SanitizeEffect()));
  const ao = new N8AOPostPass(scene, camera, w, h);
  Object.assign(ao.configuration, { aoRadius: o.aoRadius, distanceFalloff: 1.2, intensity: o.ao, halfRes: true, depthAwareUpsampling: true, color: new THREE.Color(0, 0, 0), aoSamples: 12, denoiseSamples: 8, denoiseRadius: 10 });
  ao.setQualityMode(o.aoQuality ?? "Medium");
  ao.configuration.halfRes = o.aoHalfRes ?? true;
  ao.enabled = o.ao > 0;
  composer.addPass(ao);
  composer.addPass(new EffectPass(camera, new SanitizeEffect()));
  // Depth-aware lighting in linear HDR, before defocus and bloom.
  const air = new Effect("Air", airShader, {
    attributes: EffectAttribute.CONVOLUTION | EffectAttribute.DEPTH,
    uniforms: new Map([
      ...["keyTint","shadeTint","airTint"].map(name=>[name,new THREE.Uniform(new THREE.Vector3())]),
      ...["rimPower","beamPower","hazeDensity"].map(name=>[name,new THREE.Uniform(0)]),
      ["eyeWorld",new THREE.Uniform(new THREE.Matrix4())],
      ["lensScale",new THREE.Uniform(new THREE.Vector2())],
      ["planes",new THREE.Uniform(new THREE.Vector2())],
    ]),
  });
  const airPass = new EffectPass(camera,air);
  airPass.enabled = false;
  composer.addPass(airPass);
  const bloom = new BloomEffect({ intensity: o.bloom, luminanceThreshold: o.bloomThreshold, luminanceSmoothing: 0.25, mipmapBlur: false });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  // depth of field: sharp on what the camera looks at (focus() per frame), soft before and behind it
  const dof = new DepthOfFieldEffect(camera, { focusDistance: 8, focusRange: 4, bokehScale: o.dof, resolutionScale: o.dofScale ?? 0.5 });
  const dofPass = new EffectPass(camera, dof); dofPass.enabled = o.dof > 0; composer.addPass(dofPass);
  // Sample the resolved picture after depth of field. Separate this convolution
  // from SMAA and leave its pass disabled outside the selected accents.
  const impact = new Effect("Impact",impactShader,{
    attributes:EffectAttribute.CONVOLUTION,
    uniforms:new Map([
      ["strikeCenter",new THREE.Uniform(new THREE.Vector2(.5,.5))],
      ["strikeAspect",new THREE.Uniform(w/h)],
      ...["strikeTime","streakPower","fringePower","punchPower","wavePower","waveRadius","heatPower"]
        .map(name=>[name,new THREE.Uniform(0)]),
    ]),
  });
  const impactPass=new EffectPass(camera,impact);
  impactPass.enabled=false;
  composer.addPass(impactPass);
  const grade = new GradeEffect(), vignette = new VignetteEffect({ offset: 0.3, darkness: o.vignette });
  grade.uniforms.get("amount").value = o.grade;
  grade.uniforms.get("splitTone").value = o.splitTone ?? 0;
  const effects = [bloom, tone, grade, vignette]; if (!o.msaa) effects.push(new SMAAEffect());
  composer.addPass(new EffectPass(camera, ...effects));
  composer.setSize(w, h, false);
  let cur = { ...o }, warm = false;
  return {
    composer,
    /** BlockRig extra. Select a palette per shot. Omit options to restore the original grade. */
    film(options) {
      const u=air.uniforms, g=grade.uniforms, v=options && filmSettings(options);
      airPass.enabled=!!v?.power && !!camera.isPerspectiveCamera;
      g.get("printPower").value=v?.power ?? 0;
      if (!v?.power) return;
      g.get("printSaturation").value=v.saturation;
      g.get("printKey").value.fromArray(v.key);
      g.get("printShade").value.fromArray(v.shade);
      u.get("keyTint").value.fromArray(v.key);
      u.get("shadeTint").value.fromArray(v.shade);
      u.get("airTint").value.fromArray(v.air);
      u.get("rimPower").value=v.rim;
      u.get("beamPower").value=v.shafts;
      u.get("hazeDensity").value=v.density;
    },
    /** BlockRig extra. Call with absolute seconds and strengths or no arguments to disable. */
    impact(options) {
      const v=impactSettings(options), u=impact.uniforms;
      impactPass.enabled=v.enabled;
      u.get("strikeCenter").value.fromArray(v.center);
      u.get("strikeTime").value=v.time;
      u.get("streakPower").value=v.lines;
      u.get("fringePower").value=v.fringe;
      u.get("punchPower").value=v.contrast;
      u.get("wavePower").value=v.ring;
      u.get("waveRadius").value=v.radius;
      u.get("heatPower").value=v.heat;
    },
    set(p) {
      cur = { ...cur, ...p };
      grade.uniforms.get("splitTone").value = cur.splitTone ?? 0;
      ao.enabled = cur.ao > 0; ao.configuration.intensity = cur.ao; ao.configuration.aoRadius = cur.aoRadius;
      bloom.intensity = cur.bloom; bloom.luminanceMaterial.threshold = cur.bloomThreshold;
      dofPass.enabled = cur.dof > 0; dof.bokehScale = cur.dof; grade.uniforms.get("amount").value = cur.grade; vignette.darkness = cur.vignette;
    },
    /** BlockRig extra. Focus on featured subjects or, for inserts, on the camera's aim point. */
    focus(target, cam = camera, subjects = [], pull) {
      // applyCamera can change the clip planes after the pass was built. Stale near/far
      // values reconstruct the wrong depth even when the focus distance itself is right.
      const coc = dof.cocMaterial;
      coc.copyCameraSettings(cam);
      Object.assign(coc, pull ? rackFocus(cam, pull.from, target, pull.progress, pull.range)
        : subjectFocus(cam, target, subjects));
    },
    /** `seconds`: the video time. N8AO seeds its noise from performance.now(); it gets the video time instead. */
    render(seconds = 0) {
      if (airPass.enabled) {
        camera.updateWorldMatrix(true,false);
        const u=air.uniforms, p=camera.projectionMatrix.elements;
        u.get("eyeWorld").value.copy(camera.matrixWorld);
        u.get("lensScale").value.set(1/p[0],1/p[5]);
        u.get("planes").value.set(camera.near,camera.far);
      }
      const tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping;
      const now = performance.now; performance.now = () => seconds * 1000;
      try { if (!warm) { composer.render(); warm = true; } composer.render(); } finally { performance.now = now; gl.toneMapping = tm; }
    },
    dispose() { composer.dispose(); },
  };
}

/** Render the scene through the post effects (a priority-1 useFrame replaces R3F's own render). */
export function usePost(o = POST_DEFAULTS, enabled = true) {
  const { gl, scene, camera } = useThree();
  // the video's own size, not the canvas's measured size (it can still be 0 on a tab's first frames)
  const { width, height, fps } = useVideoConfig(), frame = useCurrentFrame();
  const post = useMemo(() => (enabled ? createPost(gl, scene, camera, width, height, o) : null), [gl, scene, camera, width, height, enabled, o.msaa, o.aoQuality, o.aoHalfRes, o.dofScale]);
  useEffect(() => () => post?.dispose(), [post]);
  useFrame(() => { if (post) post.render(frame / fps); else gl.render(scene, camera); }, 1);
  return post;
}
