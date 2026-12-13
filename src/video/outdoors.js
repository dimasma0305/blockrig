// BlockRig extras for outdoor shots. The caller supplies three's CSM so importing blockrig/video stays
// safe on older three versions. Roblox's GlobalShadows and CastShadow are the closest equivalents.
// https://create.roblox.com/docs/reference/engine/classes/Lighting#GlobalShadows
// https://create.roblox.com/docs/reference/engine/classes/BasePart#CastShadow
import * as THREE from "three";
import { rng } from "./motion.js";

// Per-material optical approximation. Green dominance separates the leaves from a trunk
// baked into the same mesh. Ignore dark facial markings and cool clothing on shared skin maps.
function wrapLight(shader, role, direction, energy) {
  const hook = "#include <lights_fragment_end>";
  if (!shader.fragmentShader.includes(hook)) return;
  Object.assign(shader.uniforms, { brSun: direction, brEnergy: energy });
  const response = role === "leaf" ? `
    float brLeaf = smoothstep(0.005, 0.075, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
    totalEmissiveRadiance += brEnergy * diffuseColor.rgb * vec3(0.38, 0.23, 0.08)
      * brLeaf * (0.32 + 0.68 * brEdge) * brBack;` : `
    float brSkin = smoothstep(0.02, 0.16, diffuseColor.r - diffuseColor.b);
    totalEmissiveRadiance += brEnergy * diffuseColor.rgb * vec3(0.098, 0.051, 0.033)
      * brSkin * (0.25 + 0.75 * brEdge) * brBack;`;
  shader.fragmentShader = "uniform vec3 brSun, brEnergy;\n" + shader.fragmentShader.replace(hook, `${hook}
    float brBack = 1.0 - smoothstep(-0.65, 0.52, dot(normal, mat3(viewMatrix) * brSun));
    float brEdge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    ${response}`);
}

/** BlockRig extra. Extend a sun's shadows across the camera frustum. Call update after posing the
 * camera and lighting. Pass roots that React hasn't attached to the scene yet as extraRoots. */
export function createCascades(CSM, scene, camera, { maxFar = 240, cascades = 3, mapSize = 2048, transmission } = {}) {
  const csm = new CSM({
    camera, parent: scene, maxFar, cascades, mode: "practical", shadowMapSize: mapSize,
    shadowBias: -0.0002, lightMargin: 250, lightIntensity: 0,
    lightDirection: new THREE.Vector3(-1, -1, -1).normalize(),
  });
  csm.fade = true;
  for (const l of csm.lights) { l.shadow.normalBias = 0.04; l.shadow.radius = 2; }
  // A character or prop can first appear on any frame in a parallel render.
  const prepared = new Set(), roles = new WeakMap(), restoreHooks = [];
  const direction = { value: new THREE.Vector3() }, energy = { value: new THREE.Color() };
  function mark(obj, role) {
    if (!obj.isMesh) return;
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (m?.isMeshStandardMaterial) roles.set(m, role);
    }
  }
  for (const tree of transmission?.foliage ?? []) tree.traverse(obj => mark(obj, "leaf"));
  for (const mesh of transmission?.skin ?? []) if (mesh) mark(mesh, "skin");
  const prepare = (obj) => {
    if (!obj.isMesh) return;
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (!m || prepared.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
      const role = roles.get(m), original = m.onBeforeCompile;
      if (!role && original !== THREE.Material.prototype.onBeforeCompile) continue;
      const cache = m.customProgramCacheKey, key = role && cache.call(m);
      csm.setupMaterial(m);
      if (role) {
        const cascade = m.onBeforeCompile;
        m.onBeforeCompile = function(shader, renderer) {
          original.call(this, shader, renderer);
          if (cascade !== original) cascade.call(this, shader, renderer);
          wrapLight(shader, role, direction, energy);
        };
        m.customProgramCacheKey = () => key + ":blockrig:" + role;
        restoreHooks.push(() => { m.onBeforeCompile = original; m.customProgramCacheKey = cache; });
      }
      m.needsUpdate = true;
      prepared.add(m);
    }
  };
  let source, visible, castShadow;
  function restore() {
    if (source) { source.visible = visible; source.castShadow = castShadow; }
  }
  return {
    csm,
    update(sun, extraRoots = []) {
      if (source !== sun) {
        restore();
        source = sun; visible = sun.visible; castShadow = sun.castShadow;
      }
      scene.traverse(prepare);
      for (const root of extraRoots) if (!root.parent) root.traverse(prepare);
      sun.visible = sun.castShadow = false;
      csm.lightDirection.subVectors(sun.target.position, sun.position).normalize();
      direction.value.copy(csm.lightDirection).negate();
      energy.value.copy(sun.color).multiplyScalar(visible ? sun.intensity : 0);
      for (const l of csm.lights) { l.color.copy(sun.color); l.intensity = sun.intensity; }
      camera.updateMatrixWorld(true);
      csm.updateFrustums();
      csm.update();
    },
    dispose() {
      restore();
      csm.remove();
      csm.dispose();
      for (const reset of restoreHooks) reset();
      restoreHooks.length = 0;
      for (const m of prepared) m.needsUpdate = true;
      prepared.clear();
    },
  };
}

/**
 * BlockRig extra. A layered tree crown for a low-poly tree rooted at y=0. All clumps share one draw
 * call. The outer shell sees more sky than the lower branches. Heights and radius are in studs.
 */
export function treeCanopy({ height = 10, base = height * 0.4, radius = height * 0.24,
  shade = "#175542", sunlit = "#92c84c", seed = 1 } = {}) {
  const rand = rng(seed), dark = new THREE.Color(shade), light = new THREE.Color(sunlit);
  const crown = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true }), 36);
  crown.name = "Tree canopy";
  crown.userData.noCollide = true;
  crown.castShadow = crown.receiveShadow = true;
  const part = new THREE.Object3D(), depth = height - base, phase = rand() * Math.PI * 2;
  for (let i = 0; i < crown.count; i++) {
    const h = (i + 0.5) / crown.count, a = phase + i * 2.4 + rand() * 0.38;
    const scale = 0.38 + rand() * 0.28, r = (1 - scale * 0.72) * Math.sqrt(1 - h * h) * radius;
    part.position.set(Math.sin(a) * r, base + depth * (0.13 + h * 0.72), Math.cos(a) * r);
    part.scale.set(radius * scale, depth * scale * 0.37, radius * scale);
    part.rotation.set(rand() * 0.4, a, rand() * 0.44 - 0.22);
    part.updateMatrix();
    crown.setMatrixAt(i, part.matrix);
    crown.setColorAt(i, dark.clone().lerp(light, Math.min(1, h * 0.72 + 0.28 * rand())));
  }
  return crown;
}
