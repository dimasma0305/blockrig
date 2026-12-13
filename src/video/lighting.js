// Time of day for story shorts: a gradient sky dome with sun glow and stars, a sun with soft shadows, sky fill and a
// lightning flash light. Presets are named per shot in the shot list ("time: dusk") and can be blended.
// BlockRig extra: these are film looks, not Roblox's `Lighting` service.
//
// The look: a strong warm afternoon sun low enough for long crisp shadows, a deep blue sky, little flat fill so
// shadows keep their depth, and ACES Filmic for saturated, contrasty colour. Real-world light balance: the sun is
// several times brighter than the sky light that fills the shade. In three.js the fill (environment map, hemisphere
// light, characters' own glow) is NOT blocked by objects, so it lights shadows almost as much as open ground: keep
// it low. `env` scales scene.environmentIntensity, `fill` the hemisphere light, `avatar` the characters' self-light.
import * as THREE from "three";

export const LOOK = { toneMapping: THREE.ACESFilmicToneMapping, exposure: 0.9, shadowMap: THREE.PCFShadowMap, env: 0.3, fill: 0.3, avatar: 0.05, sun: 1.6 };

// https://create.roblox.com/docs/reference/engine/classes/Lighting#GlobalShadows
// https://create.roblox.com/docs/reference/engine/classes/DepthOfFieldEffect
// Roblox does not specify WebGL sample counts or buffer sizes. Keep artistic
// parameters independent of the renderer budget, including on draft previews.
const quality = new Map([
  ["draft",     [2, 1024, "Performance", true, .25]],
  ["high",      [3, 2048, "Medium",      true, .5]],
  ["cinematic", [3, 3072, "Medium",     false, .75]],
  ["ultra",     [4, 3072, "Ultra",      false, 1]],
]);

/** BlockRig extra. Per-render options for createCascades and usePost.
 * Choose once before building the world. Omit for the original high preset. */
export function renderQuality(level = "high") {
  if (!quality.has(level)) throw new RangeError("Expected draft, high, cinematic or ultra");
  const [cascades, mapSize, aoQuality, aoHalfRes, dofScale] = quality.get(level);
  return { shadows: {cascades, mapSize}, post: {aoQuality, aoHalfRes, dofScale} };
}

/** Tone mapping, exposure and shadow type of the look. Logs the GPU once per tab (headless Chrome can fall back to a
 *  slow integrated GPU) and reports a lost WebGL context. */
export function applyLook(gl) {
  gl.toneMapping = LOOK.toneMapping; gl.toneMappingExposure = LOOK.exposure; gl.shadowMap.type = LOOK.shadowMap;
  const w = globalThis;
  if (!w.__lossWatched && gl.domElement?.addEventListener) { w.__lossWatched = true; gl.domElement.addEventListener("webglcontextlost", () => console.error("WEBGL CONTEXT LOST in this tab")); }
  if (!w.__gpuLogged && gl.getContext) { w.__gpuLogged = true; const c = gl.getContext(), d = c.getExtension("WEBGL_debug_renderer_info"); console.log("GPU " + (d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER))); }
}

/** Roblox lights avatars with strong ambient light, so faces and clothes stay readable in shade: a little of each
 *  material's own colour and texture as self-light. Call it on every character once it is dressed. */
export function avatarAmbient(obj, amount = LOOK.avatar) {
  const done = new Set();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || done.has(m) || !m.isMeshStandardMaterial || m.side === THREE.BackSide) continue; // BackSide: outlines
      done.add(m); m.emissive.copy(m.color).multiplyScalar(amount); if (m.map) m.emissiveMap = m.map; m.needsUpdate = true;
    }
  });
}

export const TIMES = {
  day:    { top: "#2f6fd6", horizon: "#a9d2ff", ground: "#6d7f5a", sun: "#ffe2b5", sunIntensity: 4.4, sunDir: [0.65, 0.55, 0.5], fill: 0.6, exposure: 1.0, stars: 0 },
  golden: { top: "#4a72c4", horizon: "#ffc38a", ground: "#7a6a4a", sun: "#ffbf7a", sunIntensity: 4.0, sunDir: [0.8, 0.32, 0.3], fill: 0.55, exposure: 1.05, stars: 0 },
  dusk:   { top: "#26305e", horizon: "#e8875f", ground: "#3d3a44", sun: "#ff9e6e", sunIntensity: 1.6, sunDir: [0.85, 0.15, 0.2], fill: 0.7, exposure: 1.15, stars: 0.3 },
  night:  { top: "#060a1e", horizon: "#1c2850", ground: "#14161e", sun: "#a9b8ff", sunIntensity: 0.6, sunDir: [-0.4, 0.8, 0.3], fill: 0.45, exposure: 1.25, stars: 1 },
  storm:  { top: "#2b313d", horizon: "#56606e", ground: "#2e3238", sun: "#cfd8e6", sunIntensity: 0.9, sunDir: [0.3, 0.9, 0.2], fill: 0.9, exposure: 1.1, stars: 0 },
};
/** A time of day by name (case-insensitive); unknown names give "day". */
export const daylight = (name) => TIMES[(name ?? "day").toLowerCase()] ?? TIMES.day;

/** Blend two times of day (a sunset across a shot). */
export function mixDaylight(a, b, t) {
  // the ends are exact (no float round trip); in between, three.js mixes in its working colour space
  const c = (x, y) => (t <= 0 ? x : t >= 1 ? y : "#" + new THREE.Color(x).lerp(new THREE.Color(y), t).getHexString());
  const n = (x, y) => x + (y - x) * t;
  return { top: c(a.top, b.top), horizon: c(a.horizon, b.horizon), ground: c(a.ground, b.ground), sun: c(a.sun, b.sun), sunIntensity: n(a.sunIntensity, b.sunIntensity),
    sunDir: [n(a.sunDir[0], b.sunDir[0]), n(a.sunDir[1], b.sunDir[1]), n(a.sunDir[2], b.sunDir[2])], fill: n(a.fill, b.fill), exposure: n(a.exposure, b.exposure), stars: n(a.stars, b.stars) };
}

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`;
const SKY_FS = `
uniform vec3 uTop, uHorizon, uGround, uSun, uSunDir; uniform float uStars, uFlash, uOvercast;
varying vec3 vDir;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
void main(){
  float y = vDir.y;
  vec3 c = y > 0.0 ? mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.55)) : mix(uHorizon, uGround, clamp(-y * 6.0, 0.0, 1.0));
  float s = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
  c += uSun * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.25) * (1.0 - uOvercast);
  vec3 g = floor(vDir * 420.0);
  float star = step(0.9975, h(g)) * smoothstep(0.05, 0.4, y) * uStars * (1.0 - uOvercast);
  c += vec3(star);
  c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * 0.8 + 0.1, uOvercast * 0.7);
  c += vec3(0.75, 0.8, 1.0) * uFlash;
  gl_FragColor = vec4(c, 1.0);
}`;

/**
 * Sky, sun, fill and flash in one group. `update({ time, overcast, flash, focus })` every frame: a time of day
 * (TIMES / mixDaylight), overcast 0..1, lightning flash 0..1, and the point the shadows should cover.
 */
export function createLighting({ shadowSize = 40, shadowMap = 4096, sky: showSky = true } = {}) {
  const root = new THREE.Group(); root.name = "Lighting";
  const uniforms = { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uStars: { value: 0 }, uFlash: { value: 0 }, uOvercast: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.name = "sky"; sky.renderOrder = -1; sky.frustumCulled = false; sky.visible = showSky; sky.userData.noCollide = true; root.add(sky); // off when an HDRI is the sky
  const hemi = new THREE.HemisphereLight("#ffffff", "#444444", 1); root.add(hemi);
  const sun = new THREE.DirectionalLight("#ffffff", 3);
  sun.castShadow = true; sun.shadow.mapSize.set(shadowMap, shadowMap); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5; sun.shadow.blurSamples = 12; // soft edges (PCF)
  Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 300 });
  root.add(sun, sun.target);
  const flash = new THREE.DirectionalLight("#dfe6ff", 0); flash.position.set(-20, 60, 10); root.add(flash);
  const focus0 = new THREE.Vector3(), white = new THREE.Color("#ffffff");
  return {
    root, sun, hemi, sky,
    update({ time, overcast = 0, flash: f = 0, focus = focus0, bounce }) {
      uniforms.uTop.value.set(time.top); uniforms.uHorizon.value.set(time.horizon); uniforms.uGround.value.set(time.ground); uniforms.uSun.value.set(time.sun);
      uniforms.uSunDir.value.set(...time.sunDir).normalize(); uniforms.uStars.value = time.stars; uniforms.uFlash.value = f * 0.9; uniforms.uOvercast.value = overcast;
      sky.position.copy(focus);
      hemi.color.set(time.top).lerp(white, 0.5); hemi.groundColor.set(time.ground); hemi.intensity = time.fill * LOOK.fill * (1 + 0.3 * overcast);
      sun.color.set(time.sun); sun.intensity = time.sunIntensity * LOOK.sun * (1 - 0.65 * overcast);
      sun.position.copy(focus).addScaledVector(uniforms.uSunDir.value, 120); sun.target.position.copy(focus); sun.target.updateMatrixWorld();
      // BlockRig extra. Approximate the first diffuse reflection from a
      // horizontal receiver. Ground radiance scales with sun incidence and
      // albedo. Rebuild from this frame's light, without accumulating energy.
      // https://create.roblox.com/docs/reference/engine/classes/Lighting#EnvironmentDiffuseScale
      if (bounce && hemi.intensity > 0) {
        const flux = Math.max(0, uniforms.uSunDir.value.y) * sun.intensity * (bounce.strength ?? .3);
        const reflected = new THREE.Color(bounce.color).multiply(sun.color);
        hemi.groundColor.add(reflected.multiplyScalar(flux / (Math.PI * hemi.intensity)));
      }
      flash.intensity = f * 7;
    },
  };
}

/** The cinematic air (the user's reference short, 2026-11-30): a warm haze, so the background falls off softly behind
 *  the actors. Indoor places want more than outdoor ones. Call it every frame after the world's own fog, if any. */
export const HAZE = { indoor: { color: "#8a6c4e", density: 0.012 }, dim: { color: "#4a3a2e", density: 0.01 }, outdoor: { color: "#f0b980", density: 0.008 } };
export function applyHaze(scene, { color, density } = HAZE.indoor) {
  // a thicker fog already there (rain, fog, a storm: the weather) wins
  if (scene.fog instanceof THREE.FogExp2 && scene.fog.density > density) return;
  if (!(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2(color, density);
  scene.fog.color.set(color); scene.fog.density = density;
}

/**
 * Warm light through a high window: a shadow-casting spot from `from` onto `to` (soft shadow edges), and additive
 * shafts of light in the air along it (crossed gradient strips, brightest at the window, fading before the floor).
 * Returns the group (add it to the scene; hide it with the place it lights). Browser only (the shafts' gradient is a canvas).
 */
export function sunbeam(from, to, { color = "#ffc27a", intensity = 550, angle = 0.42, shafts = [[-1.5, 0, 0], [1.2, 0, 1.5], [3.6, 0, -1]], opacity = 0.4 } = {}) {
  const g = new THREE.Group(); g.userData.noCollide = true;
  const s = new THREE.SpotLight(color, intensity, 80, angle, 0.7, 1.4); s.position.copy(from); s.target.position.copy(to);
  s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.radius = 6; s.shadow.camera.near = 4; s.shadow.camera.far = 70;
  g.add(s, s.target);
  if (typeof document === "undefined") return g;
  const c = document.createElement("canvas"); c.width = 64; c.height = 256; const x = c.getContext("2d");
  const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, "rgba(255,255,255,0.9)"); v.addColorStop(0.55, "rgba(255,255,255,0.35)"); v.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = v; x.fillRect(0, 0, 64, 256);
  x.globalCompositeOperation = "destination-in"; const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(0,0,0,0)"); h.addColorStop(0.5, "rgba(0,0,0,1)"); h.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = h; x.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c), len = from.distanceTo(to), dir = to.clone().sub(from).normalize();
  shafts.forEach((o, i) => {
    const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: opacity * (1 - i * 0.2), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (const turn of [0, Math.PI / 2]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(3 + i, len), m); b.castShadow = b.receiveShadow = false;
      b.position.copy(from).addScaledVector(dir, len / 2).add(new THREE.Vector3(...o));
      b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); b.rotateY(turn); g.add(b);
    }
  });
  return g;
}

// https://create.roblox.com/docs/reference/engine/classes/Sky
// https://threejs.org/docs/pages/WebGLCubeRenderTarget.html#method:fromEquirectangularTexture
/** BlockRig extra. Prepare a six-face sky from a loaded panorama before the
 * main draw. Converting inside a scene render can leave objects missing for
 * one frame per tab during a sky change. One cache per renderer. The caller
 * owns the input textures and calls dispose() when the world is retired. */
export function createSkyCache(renderer) {
  const entries=new Map();
  return {
    get(source){
      const height=source.image?.height;
      if(!Number.isInteger(height) || height<1) throw new Error("Sky needs a loaded panorama");
      const prior=entries.get(source);
      if(prior && prior.version===source.version) return prior.target.texture;
      const target=new THREE.WebGLCubeRenderTarget(height);
      try{target.fromEquirectangularTexture(renderer,source);}
      catch(error){target.dispose();throw error;}
      prior?.target.dispose();
      entries.set(source,{target,version:source.version});
      return target.texture;
    },
    dispose(){
      for(const entry of entries.values()) entry.target.dispose();
      entries.clear();
    },
  };
}
