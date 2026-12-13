// BlockRig extras for outdoor shots. The caller supplies three's CSM so importing blockrig/video stays
// safe on older three versions. Roblox's GlobalShadows and CastShadow are the closest equivalents.
// https://create.roblox.com/docs/reference/engine/classes/Lighting#GlobalShadows
// https://create.roblox.com/docs/reference/engine/classes/BasePart#CastShadow
import * as THREE from "three";
import { rng } from "./motion.js";

/** BlockRig extra. Extend a sun's shadows across the camera frustum. Call update after posing the
 * camera and lighting. Pass roots that React hasn't attached to the scene yet as extraRoots. */
export function createCascades(CSM, scene, camera, { maxFar = 240, cascades = 3, mapSize = 2048 } = {}) {
  const csm = new CSM({
    camera, parent: scene, maxFar, cascades, mode: "practical", shadowMapSize: mapSize,
    shadowBias: -0.0002, lightMargin: 250, lightIntensity: 0,
    lightDirection: new THREE.Vector3(-1, -1, -1).normalize(),
  });
  csm.fade = true;
  for (const l of csm.lights) { l.shadow.normalBias = 0.04; l.shadow.radius = 2; }
  // A character or prop can first appear on any frame in a parallel render.
  const prepared = new Set();
  const prepare = (obj) => {
    if (!obj.isMesh) return;
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (!m || prepared.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
      if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue;
      csm.setupMaterial(m);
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
      for (const l of csm.lights) { l.color.copy(sun.color); l.intensity = sun.intensity; }
      camera.updateMatrixWorld(true);
      csm.updateFrustums();
      csm.update();
    },
    dispose() {
      restore();
      csm.remove();
      csm.dispose();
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
