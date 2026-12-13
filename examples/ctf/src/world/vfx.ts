// Shaders and effects for the neon world. Every effect is a pure function of time (uniform uTime or values set
// from the current frame), so Remotion can render any frame on its own.
import * as THREE from "three";

// ---- the firewall dome: hex grid + fresnel rim + scan band + impact ripples + shatter dissolve ----
export function domeMaterial(colour = "#19e3c4") {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(colour) }, uHit: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, -99)) }, uShatter: { value: 0 }, uFlicker: { value: 0 }, uAlarm: { value: 0 } },
    vertexShader: `varying vec3 vPos; varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
      void main(){ vPos = position; vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform vec4 uHit[8]; uniform float uShatter; uniform float uFlicker; uniform float uAlarm;
      varying vec3 vPos; varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
      vec2 hexCell(vec2 p){ vec2 r = vec2(1.0, 1.7320508); vec2 h = r*0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h; return dot(a,a) < dot(b,b) ? p - a : p - b; }
      float hexEdge(vec2 p){ vec2 r = vec2(1.0, 1.7320508); vec2 h = r*0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h; vec2 g = dot(a,a) < dot(b,b) ? a : b;
        g = abs(g); return max(dot(g, normalize(vec2(1.0,1.7320508))), g.x); }
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vPos); vec2 sph = vec2(atan(d.x, d.z) * 4.0, d.y * 7.0) * 1.8;
        vec2 cell = hexCell(sph); float e = hexEdge(sph);
        float edge = smoothstep(0.40, 0.47, e);
        float fres = pow(1.0 - abs(dot(normalize(vNormal), vView)), 2.5);
        float scan = 1.0 - smoothstep(0.0, 0.048, abs(fract(d.y * 1.5 - uTime * 0.35) - 0.5));
        float ripple = 0.0;
        for (int i = 0; i < 8; i++) { float age = uTime - uHit[i].w; if (age < 0.0 || age > 1.2) continue;
          float dist = distance(vWorld, uHit[i].xyz); float ring = 1.0 - smoothstep(0.05, .60, abs(dist - age * 22.0));
          float core = (1.0 - smoothstep(.15, 2.7, dist))*exp(-age*11.);
          ripple = max(ripple, ring * (1.0 - smoothstep(.08,.59,age)) + core * 1.8); }
        float gone = step(rnd(cell), uShatter);
        if (gone > 0.5) discard;
        float cellGlow = 0.10 + 0.25 * rnd(cell + floor(uTime * 3.0)) * uFlicker;
        vec3 col = mix(uColor, vec3(1.0, 0.15, 0.3), uAlarm);
        float a = edge * 0.55 + fres * 0.9 + scan * 0.25 + cellGlow * 0.4 + ripple * .97;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

// ---- hologram panel: a canvas texture with scanlines, flicker, glitch slices and an edge glow ----
export function hologramMaterial(map: THREE.Texture, colour = "#19e3c4") {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uMap: { value: map }, uColor: { value: new THREE.Color(colour) }, uGlitch: { value: 0 }, uOpacity: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform sampler2D uMap; uniform vec3 uColor; uniform float uGlitch; uniform float uOpacity; varying vec2 vUv;
      float rnd(float x){ return fract(sin(x * 91.7) * 43758.5453); }
      void main(){
        vec2 uv = vUv; float band = floor(uv.y * 24.0 + floor(uTime * 12.0));
        uv.x += (rnd(band) - 0.5) * 0.08 * uGlitch * step(0.7, rnd(band + 3.0));
        vec4 t = texture2D(uMap, uv);
        float r = texture2D(uMap, uv + vec2(0.004 * (1.0 + uGlitch * 4.0), 0.0)).r, b = texture2D(uMap, uv - vec2(0.004 * (1.0 + uGlitch * 4.0), 0.0)).b;
        vec3 c = vec3(r, t.g, b);
        float scan = 0.75 + 0.25 * sin(vUv.y * 420.0 - uTime * 30.0);
        float flick = 0.88 + 0.12 * step(0.5, rnd(floor(uTime * 20.0)));
        float edge = smoothstep(0.03, 0.0, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        vec3 col = c * scan * flick + uColor * (edge * 0.9 + 0.06);
        float a = max(max(c.r, c.g), c.b) * scan + edge * 0.8 + 0.05;
        gl_FragColor = vec4(col, clamp(a, 0.94, 1.0) * uOpacity);
      }`,
  });
}

// ---- glyph atlas for the victory confetti ----
export function glyphAtlas() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d")!;
  const glyphs = "01{}[]<>/$#%&*=+;:!?ABCDEFabcdef0x7F3A9CE2D4B8".split("");
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512); g.font = "bold 26px Consolas, monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
  for (let i = 0; i < 256; i++) g.fillText(glyphs[i % glyphs.length], (i % 16) * 32 + 16, Math.floor(i / 16) * 32 + 17);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; return t;
}
// ---- packet beam: a thin cylinder from A to B with dashes running along it ----
export function beam(colour: string, radius = 0.25) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(colour) }, uOn: { value: 0 }, uTail: { value: 0 }, uRainbow: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform float uOn; uniform float uTail; uniform float uRainbow; varying vec2 vUv;
      vec3 hsv(float h){ return clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0, 0.0, 1.0); }
      void main(){
        float along = vUv.y; float dash = 1.0 - smoothstep(0.0, 0.35, abs(fract(along * 10.0 - uTime * 6.0) - 0.5));
        float core = 1.0 - abs(vUv.x - 0.5) * 2.0;
        vec3 col = mix(uColor, hsv(fract(along * 2.0 - uTime)), uRainbow);
        float reach = step(along, uOn)*smoothstep(uTail-.02,uTail+.02,along);
        float a = (0.45 * core + dash * 0.9) * reach;
        gl_FragColor = vec4(col * a * 1.6, a);
      }`,
  });
  const g = new THREE.CylinderGeometry(radius, radius, 1, 10, 1, true); g.translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  const up = new THREE.Vector3(0, 1, 0);
  mesh.userData.aim = (a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a), len = d.length(); mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(up, d.normalize()); mesh.scale.set(1, len, 1); };
  return mesh;
}

// ---- soft glow sprite (fake bloom around neon sources) ----
let glowTex: THREE.Texture | null = null;
export function glow(colour: string, size: number, opacity = 0.8) {
  if (!glowTex) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.set(size, size, 1); return s;
}

/** set uTime on every shader material under a root */
export function tick(root: THREE.Object3D, time: number) {
  root.traverse((o: any) => { const m = o.material; if (m && m.uniforms && m.uniforms.uTime) m.uniforms.uTime.value = time; });
}
