// BlockRig extra. A beat-driven effect in world space, inspired by additive Beams and ParticleEmitters.
// https://create.roblox.com/docs/reference/engine/classes/Beam#LightEmission
// https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter
import * as THREE from "three";
import { rng, smooth } from "./motion.js";

const tau = 2 * Math.PI;
const fract = x => x - Math.floor(x);

/** BlockRig extra. A 3D halo, electric streams, expanding shockwaves and rising embers around a
 * character. Set root.position to the feet. Seek with elapsed seconds, or pass negative time to hide.
 * The face stays clear because the halo sits behind the actor and the front arcs stay low. */
export function heroAura({ color = "#00fbd0", accent = "#ffad24", height = 5, bpm = 150, seed = 1 } = {}) {
  const root = new THREE.Group(), halo = new THREE.Group(), random = rng(seed);
  root.name = "Hero aura";
  root.userData.noCollide = true;
  root.visible = false;
  root.scale.setScalar(height / 5);
  root.add(halo);
  const material = (tint, power) => new THREE.MeshBasicMaterial({
    color: new THREE.Color(tint).multiplyScalar(power), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const cold = material(color, 3), hot = material(accent, 3.8), fine = material(color, 1.3);
  const add = (parent, geometry, mat) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.renderOrder = 4;
    parent.add(mesh);
    return mesh;
  };
  // Broken orbital markings, held behind the shoulders. Local +Z looks towards the camera.
  const dial = new THREE.Group();
  dial.position.set(0, 3.8, -1.42);
  halo.add(dial);
  add(dial, new THREE.RingGeometry(2.14, 2.16, 96), fine);
  for (let i = 0; i < 3; i++) add(dial, new THREE.RingGeometry(2.22, 2.265, 32, 1, i * tau / 3, 1.56), hot);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), hot, 60);
  const p = new THREE.Object3D();
  for (let i = 0; i < ticks.count; i++) {
    const a = i * tau / ticks.count;
    p.rotation.set(0, 0, a);
    p.position.set(-Math.sin(a) * 2.35, Math.cos(a) * 2.35, 0);
    p.scale.set(0.023, i % 5 === 0 ? 0.21 : 0.07, 0.015);
    p.updateMatrix(); ticks.setMatrixAt(i, p.matrix);
  }
  dial.add(ticks);

  // A curved, backlit veil behind the actor. Two advected noise scales break up the
  // edge of the rising light without sliding it across the face as the camera orbits.
  const veil = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, energy: { value: 0 }, tint: { value: new THREE.Color(color) } },
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv;
      uniform float t, energy;
      uniform vec3 tint;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        vec2 p = vec2(vUv.x*15.0, vUv.y*3.8 - 2.1*t);
        p.x += (noise(p*.7)-.5)*2.5;
        float flow = noise(p)*.66 + noise(p*2.8)*.34;
        float y = vUv.y, x = abs(vUv.x * 2.0 - 1.0);
        float edge = smoothstep(0.0,.15,y) * (1.0-smoothstep(.69,.99,y)) * (1.0-smoothstep(.68,1.0,x));
        float light = smoothstep(.24+y*.35,.82,flow);
        gl_FragColor = vec4(tint * (.14 + 1.65*light*light), edge * energy);
      }`,
  });
  const curtain = add(halo, new THREE.CylinderGeometry(3.4, 2.45, 7.4, 32, 1, true, Math.PI / 2, Math.PI), veil);
  curtain.position.y = 3.65;

  const waves = [cold, hot].map(m => {
    const ring = add(root, new THREE.RingGeometry(0.98, 1, 96), m.clone());
    ring.rotation.x = -Math.PI / 2;
    return ring;
  });
  // One indexed mesh for all the tapered ribbons. Side streamers climb vertically while the
  // two near the feet spiral around the character and disappear behind the body.
  const strips = 8, segments = 40, geometry = new THREE.BufferGeometry(), indices = [];
  const positions = new THREE.BufferAttribute(new Float32Array(strips * (segments + 1) * 6), 3);
  for (let k = 0; k < strips; k++) for (let j = 0; j < segments; j++) {
    const i = (k * (segments + 1) + j) * 2;
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  geometry.setAttribute("position", positions); geometry.setIndex(indices);
  add(halo, geometry, cold).frustumCulled = false;
  const embers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), hot, 96);
  embers.frustumCulled = false; halo.add(embers);
  const seeds = Array.from({ length: embers.count }, () => ({
    a: random() * tau, r: 1.9 + random() * 1.7, speed: 0.28 + random() * 0.45, offset: random(), size: 0.014 + random() * 0.035,
  }));
  const eye = new THREE.Vector3();
  const glow = new THREE.PointLight(color, 0, 8, 2);
  glow.position.set(0, 2.4, -1.3); halo.add(glow);
  return {
    root,
    update(seconds, { position, camera, strength = 1, lift = 0 } = {}) {
      root.visible = seconds >= 0 && strength > 0;
      if (!root.visible) return;
      const beat = seconds * bpm / 60, pulse = Math.exp(-5 * fract(beat));
      const energy = strength * (0.68 + pulse * 0.32);
      if (position) root.position.copy(position);
      if (camera) camera.getWorldPosition(eye).sub(root.position);
      halo.rotation.y = camera ? Math.atan2(eye.x, eye.z) : 0;
      // In a floating pose the halo follows the shoulders and the shockwaves stay on the street.
      dial.position.y = 3.8 + lift * 5 / height;
      dial.rotation.z = 0.65 * seconds;
      dial.scale.setScalar(0.88 + 0.08 * smooth(seconds / 0.22) + 0.04 * pulse);
      cold.opacity = hot.opacity = energy;
      fine.opacity = energy * 0.7;
      veil.uniforms.t.value = seconds;
      veil.uniforms.energy.value = energy;
      glow.intensity = 21 * energy;
      waves.forEach((ring, i) => {
        const phase = fract(beat / 2 + 0.5 * i);
        ring.scale.setScalar(0.75 + 4.5 * Math.sqrt(phase));
        ring.position.y = 0.09 + phase * 0.25;
        ring.material.opacity = energy * (1 - phase) ** 2;
      });
      let index = 0;
      for (let k = 0; k < strips; k++) for (let j = 0; j <= segments; j++) {
        const u = j / segments, q = seeds[k], a = q.a + 3.2 * seconds + u * 4.2;
        const taper = Math.sin(Math.PI * u);
        const width = taper * (0.023 + 0.048 * pulse) * (k < 2 ? 1.3 : 0.7);
        if (k < 2) {
          const y = 0.14 + u * 1.32 + k * 0.65;
          for (const side of [-1, 1]) positions.setXYZ(index++, 2.33 * Math.cos(a), y + side * width, 2.33 * Math.sin(a));
        } else {
          const side = k % 2 ? 1 : -1;
          const curl = 0.28 * Math.sin(a + 4 * u) + 0.14 * Math.sin(2.5 * a + 15 * u);
          const bolt = 0.13 * Math.sin(12 * Math.sin(j * 1.71 + q.a) + 7 * seconds);
          const x = side * (1.62 + q.r * 0.17 + curl + bolt - 0.42 * u);
          const y = (3.1 + q.speed * 5) * u + 0.45 * Math.sin(a);
          const z = -0.35 - u * 0.85 + Math.cos(a + q.a) * 0.72;
          positions.setXYZ(index++, x - width, y, z);
          positions.setXYZ(index++, x + width, y, z);
        }
      }
      positions.needsUpdate = true;
      seeds.forEach((q, i) => {
        const f = fract(seconds * q.speed + q.offset), a = q.a + f * 1.2;
        // Thin out foreground sparks at head height, fading rather than popping.
        const face = smooth((Math.cos(a) - 0.45) * 3) * smooth((f - 0.37) * 6);
        const w = q.size * Math.sin(Math.PI * f) * (1 - face);
        p.position.set(q.r * Math.sin(a), 7 * f, q.r * Math.cos(a));
        p.scale.set(w, w * (2.2 + 3 * pulse), w);
        p.rotation.set(0.24 * Math.sin(a), a, 0.3 * Math.cos(a));
        p.updateMatrix(); embers.setMatrixAt(i, p.matrix);
      });
      embers.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      root.parent?.remove(root);
      root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
      for (const m of [cold, hot, fine, veil, ...waves.map(w => w.material)]) m.dispose();
      ticks.dispose?.(); embers.dispose?.();
    },
  };
}
