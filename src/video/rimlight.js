// Light the people the shot is about, the way a film crew does: a soft key light from beside the camera on their
// faces, and a coloured rim light behind them that outlines their heads and shoulders against the background.
// Without it, night shots were dark blobs: black coats on dark roofs, faces in shadow, the frame read only through
// its captions (found 2026-12-04, examples/sekai: "what would improve the quality by a huge gap"). The lights follow
// the camera and the subjects every frame (frame-pure), cast no shadows (cheap) and only reach a few studs past the
// subjects. BlockRig extra.
//
//   const lights = subjectLights(scene);                                         // once
//   lights.update(camera, subjects.map((s) => s.head), { night: true, rim: "#00e5ea" }); // every frame, after applyCamera
import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);

/** Day and night strengths: by day the sun is the key, these only lift the faces a little and add a thin rim. */
export const SUBJECT_LIGHT = {
  day: { key: 0.55, rim: 1.2, fill: 0.15 },
  night: { key: 6, rim: 14, fill: 1.2 },
};

/**
 * Adds a key, a rim and a fill light to `scene`; `update` aims them at this frame's subjects.
 * @param {THREE.Scene | THREE.Object3D} scene
 * @param {{ keyColour?: THREE.ColorRepresentation, rimColour?: THREE.ColorRepresentation }} [o]
 */
export function subjectLights(scene, { keyColour = "#fff1e0", rimColour = "#8fd8ff" } = {}) {
  const mk = (c) => { const l = new THREE.SpotLight(c, 0, 0, 0.6, 0.85, 0); l.castShadow = false; l.userData.shared = true; l.userData.noCollide = true; scene.add(l, l.target); return l; };
  const key = mk(keyColour), rim = mk(rimColour), fill = mk("#b8c6ff");
  const group = { key, rim, fill };
  const baseKey = key.color.clone(), baseRim = rim.color.clone();
  return {
    ...group,
    /**
     * @param {THREE.Camera} camera after applyCamera
     * @param {THREE.Vector3[]} heads the faces the shot is about (none: the lights go off)
     * @param {{ night?: boolean, strength?: number, rim?: THREE.ColorRepresentation, key?: THREE.ColorRepresentation, side?: number }} [o]
     *   strength scales all three (0 = off); side: +1 key from the camera's right, -1 left
     */
    update(camera, heads, { night = false, strength = 1, rim: rimC, key: keyC, side = 1 } = {}) {
      const on = heads.filter(Boolean);
      key.color.set(keyC ?? baseKey);
      rim.color.set(rimC ?? baseRim);
      for (const l of [key, rim, fill]) l.intensity = 0;
      if (!on.length || strength <= 0) return;
      const c = on.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / on.length);
      const spread = Math.max(0.8, ...on.map((p) => p.distanceTo(c)));
      const camPos = camera.getWorldPosition(new THREE.Vector3());
      const toCam = camPos.clone().sub(c).setY(0); if (toCam.lengthSq() < 1e-6) toCam.set(0, 0, 1); toCam.normalize();
      const S = night ? SUBJECT_LIGHT.night : SUBJECT_LIGHT.day, dist = 7 + spread * 1.5;
      const place = (l, dir, up, k) => {
        l.position.copy(c).addScaledVector(dir, dist).addScaledVector(UP, up * dist);
        l.target.position.copy(c).add(new THREE.Vector3(0, -0.6, 0)); l.target.updateMatrixWorld();
        l.angle = Math.min(1.2, Math.atan((spread + 2.2) / dist) * 1.15); l.distance = dist * 1.8; l.intensity = k * strength;
      };
      // key: 35 degrees off the camera, above the eyes; fill: the other side, low and weak; rim: behind, high
      place(key, toCam.clone().applyAxisAngle(UP, 0.6 * side), 0.45, S.key);
      place(fill, toCam.clone().applyAxisAngle(UP, -0.9 * side), 0.1, S.fill);
      place(rim, toCam.clone().negate().applyAxisAngle(UP, 0.5 * side), 0.7, S.rim);
    },
    dispose() { for (const l of [key, rim, fill]) { l.parent?.remove(l); l.target.parent?.remove(l.target); l.dispose?.(); } },
  };
}
