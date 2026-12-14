// Framing by where faces should land, not by hand-placed camera positions. Give the faces (head points) and the side
// to shoot from; frame() finds the camera distance and height so every face sits at the chosen height in the frame,
// inside the side margins (clear of the app buttons on the right), and out of the caption band. The camera looks
// level along the chosen direction (or tilted by `from`'s y), so a frame is a pure function of the subjects: it
// follows them as they move. Fixes the template's s01 / s07 (captions over faces) at the source. BlockRig extra.
//
//   applyCamera(camera, frame([head(hero), head(sister)], { from: V(-1, 0.1, 0), fov: 50 }), frameNumber)
//   frame([head(hero)], { from: V(0.3, 0.2, 1), faceY: 0.3, size: 0.16 })    // a close single
import * as THREE from "three";
import { ZONES, captionBand } from "./zones.js";
import { solidBoxes, segmentHits } from "./obstacles.js";

const DEFAULTS = {
  from: new THREE.Vector3(0, 0.15, 1), fov: 45, aspect: 9 / 16,
  /** where faces sit, as a fraction of the frame height from the top */
  faceY: 0.36,
  /** where faces may be across the frame (fractions from the left): clear of the edges and the app buttons */
  x: [0.1, ZONES.buttons.x[0] - 0.02],
  /** faces stay between these heights (from the top) */
  y: [ZONES.top + 0.05, ZONES.bottom - 0.04],
  /** bands faces must stay out of (from the top): the captions */
  avoid: [captionBand()],
  minDistance: 2.5, maxDistance: 400,
  /** how big a head is: the fraction of the frame height a 1.2-stud head covers (0.1 = a medium shot); the camera
   *  starts there and backs off only as far as the faces need to fit */
  size: 0.1,
  /** > 1 backs off further (a wider frame), e.g. 1.3 */
  wide: 1,
  /** studs either side of each face that must stay inside the margins too: shoulders and arms (a Roblox body is ~2
   *  studs wide; arms swing out further) */
  body: 1.6,
};

const tmp = new THREE.Vector3();
/** Where points land on screen from a camera at `pos` looking along `f` (unit) with world up: fractions from left / top. */
export function screenOf(points, pos, f, fov, aspect) {
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const tv = Math.tan(THREE.MathUtils.degToRad(fov) / 2), th = tv * aspect;
  return points.map((p) => { tmp.copy(p).sub(pos); const z = tmp.dot(f); return { x: (tmp.dot(r) / (z * th) + 1) / 2, y: (1 - tmp.dot(u) / (z * tv)) / 2, z }; });
}

/**
 * A Cam (`{ pos, target, fov, shake }`, for applyCamera) framing `faces` (Vector3 head points) from direction `from`
 * (from the subjects towards the camera). Returns also `distance` and `screen` (where each face lands).
 */
export function frame(faces, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const c = faces.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / faces.length);
  const dir = o.from.clone().normalize(), f = dir.clone().negate();
  const up = new THREE.Vector3(0, 1, 0);
  // camera position for distance D and height offset h (along world up)
  const posAt = (D, h) => c.clone().addScaledVector(dir, D).addScaledVector(up, h);
  const meanY = (D, h) => { const s = screenOf(faces, posAt(D, h), f, o.fov, o.aspect); return s.reduce((a, q) => a + q.y, 0) / s.length; };
  // the height that puts the faces' mean at faceY (raising the camera lowers the faces on screen): bisection
  const heightFor = (D) => { let lo = -D, hi = D; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (meanY(D, m) < o.faceY) lo = m; else hi = m; } return (lo + hi) / 2; };
  const right = new THREE.Vector3().crossVectors(f, up).normalize();
  const sides = faces.flatMap((p) => [p.clone().addScaledVector(right, o.body), p.clone().addScaledVector(right, -o.body)]);
  const ok = (D) => {
    const h = heightFor(D), pos = posAt(D, h), s = screenOf(faces, pos, f, o.fov, o.aspect);
    return s.every((q) => q.z > 0.5 && q.y >= o.y[0] && q.y <= o.y[1] && !o.avoid.some(([a, b]) => q.y >= a && q.y <= b))
      && screenOf([...faces, ...sides], pos, f, o.fov, o.aspect).every((q) => q.x >= o.x[0] && q.x <= o.x[1]);
  };
  // start at the distance that gives heads their size, back off until every face fits, then `wide`
  const tv = Math.tan(THREE.MathUtils.degToRad(o.fov) / 2);
  let D = Math.max(o.minDistance, 1.2 / (2 * tv * o.size));
  while (D < o.maxDistance && !ok(D)) D *= 1.04;
  const fits = D < o.maxDistance;
  D = Math.min(D, o.maxDistance) * Math.max(1, o.wide);
  const h = heightFor(D), pos = posAt(D, h);
  return { pos, target: pos.clone().addScaledVector(f, D), fov: o.fov, shake: 0, distance: D, screen: screenOf(faces, pos, f, o.fov, o.aspect), fits };
}

/**
 * Where a rig's face is and which way it looks: `{ name, head, forward }` for checkFraming (the head's centre and the
 * direction its face points, in world space).
 */
export function rigSubject(rig, name = rig?.object?.name ?? "") {
  const h = rig.head ?? rig.object.getObjectByName("Head");
  h.updateWorldMatrix(true, false);
  const head = new THREE.Box3().setFromObject(h).getCenter(new THREE.Vector3());
  if (!Number.isFinite(head.x) || head.lengthSq() === 0) h.getWorldPosition(head);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion())); // Roblox faces -Z
  return { name, head, forward, root: rig.object };
}

/**
 * Check a shot's framing before rendering: for each subject (rigSubject(rig), plus `speaking: true` for whoever talks
 * and `important: true` for anyone the shot is about), is the face on screen, in front of the camera, clear of the
 * captions, big enough, and turned towards the camera? Returns the problems as `{ name, problem, detail }`
 * (problem: "behind" | "offscreen" | "cut" | "captions" | "small" | "away" | "hidden"); an empty list is a clean shot. Pass
 * `occluders` (the world, other people) to catch a face hidden behind something.
 * @param {THREE.PerspectiveCamera} camera after applyCamera / updateMatrixWorld
 * @param {{ name: string, head: THREE.Vector3, forward?: THREE.Vector3, speaking?: boolean, important?: boolean }[]} subjects
 * @param {{ minSize?: number, away?: number, avoid?: [number, number][], margin?: number }} [o]
 *   minSize: the smallest a speaker's 1.2-stud head may be, as a fraction of the frame height (default 0.04);
 *   away: how far a face may turn from the camera before it is "away" (cosine, default -0.15: the back of the head);
 *   avoid: bands (fractions from the top) a speaker's face must stay out of (default: the caption band)
 */
export function checkFraming(camera, subjects, { minSize = 0.04, away = -0.15, avoid = [captionBand()], margin = 0.02, occluders = null } = {}) {
  camera.updateMatrixWorld(); const issues = [], pos = camera.getWorldPosition(new THREE.Vector3());
  // what can stand between the camera and a face (a laptop lid, an arm, the other person): solid boxes near the faces
  const near = subjects.filter((s) => s.speaking || s.important);
  const boxes = occluders && near.length ? solidBoxes(occluders, { center: near[0].head, radius: pos.distanceTo(near[0].head) + 4 }) : null;
  const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), look = camera.getWorldDirection(new THREE.Vector3());
  for (const s of subjects) {
    if (!s.speaking && !s.important) continue;
    const p = s.head.clone().project(camera), z = s.head.clone().sub(pos).dot(look);
    const x = (p.x + 1) / 2, y = (1 - p.y) / 2, size = z > 0 ? 1.2 / (2 * z * tv) : 0;
    if (z <= 0) { issues.push({ name: s.name, problem: "behind", detail: "the face is behind the camera" }); continue; }
    if (x < -margin || x > 1 + margin || y < -margin || y > 1 + margin) { issues.push({ name: s.name, problem: "offscreen", detail: `the face lands at ${x.toFixed(2)}, ${y.toFixed(2)} (outside the frame)` }); continue; }
    // the head cut by the frame's edge (its middle inside, its top or side outside): found 2026-12-04, a walk up to
    // the camera left only hair and a shoulder in the frame
    { const hy = size / 2, hx = hy / (camera.aspect || 9 / 16); if (y - hy < -margin || x - hx < -margin || x + hx > 1 + margin) issues.push({ name: s.name, problem: "cut", detail: `the head runs off the frame's edge (face at ${x.toFixed(2)}, ${y.toFixed(2)}, ${(size * 100).toFixed(0)}% of the height)` }); }
    if (s.speaking && size < minSize) issues.push({ name: s.name, problem: "small", detail: `the head is ${(size * 100).toFixed(1)}% of the frame height (want ${(minSize * 100).toFixed(0)}%+)` });
    if (s.speaking) for (const [a, b] of avoid) if (y > a && y < b) issues.push({ name: s.name, problem: "captions", detail: `the face (at ${y.toFixed(2)} from the top) is under the captions (${a.toFixed(2)}-${b.toFixed(2)})` });
    if (s.forward) { const toCam = pos.clone().sub(s.head).normalize(), d = s.forward.clone().normalize().dot(toCam); if (d < away) issues.push({ name: s.name, problem: "away", detail: `the face turns away from the camera (${Math.round((Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI)} degrees)` }); }
    if (boxes) { const hit = segmentHits(boxes, pos, s.head, s.root ? new Set([s.root]) : null, 0.05, 0.35); if (hit) issues.push({ name: s.name, problem: "hidden", detail: `the face is hidden by ${hit.owner?.name || "something"}` }); }
  }
  return issues;
}

/** BlockRig extra. Project featured heads to normalized preview bounds, after applyCamera.
 * https://create.roblox.com/docs/reference/engine/classes/Camera#FieldOfView
 * The camera's projection matrix incorporates vertical FOV, aspect and zoom.
 * The default review radius approximates half the height of a classic head. */
export function reviewFaces(camera, subjects, radius = .66) {
  const m = camera.projectionMatrix.elements;
  return subjects.flatMap(({name, head}) => {
    const eye = head.clone().applyMatrix4(camera.matrixWorldInverse);
    const depth = -eye.z;
    if (depth <= camera.near || depth > camera.far) return [];
    const center = eye.applyMatrix4(camera.projectionMatrix);
    const x = (1 + center.x) / 2, y = (1 - center.y) / 2;
    const w = radius * m[0] / (2 * depth), h = radius * m[5] / (2 * depth);
    return [{ name, left:x-w, right:x+w, top:y-h, bottom:y+h }];
  });
}
