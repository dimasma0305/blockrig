// Personal space: people placed by a shot (walking side by side, standing in a group) never stand inside each other.
//
//   keepApart([hero, xor].map((q) => q.rig));          // after placing everyone, before the camera
//
// Each body is a circle on the floor as wide as its shoulders with the arms (a blocky Roblox body is ~4 studs across),
// times its scale. Overlapping pairs are pushed apart along the line between them, sharing the move; anyone seated (or
// in `fixed`) stays where they are and the other one moves. Deterministic: the same positions give the same result.
import * as THREE from "three";

/** Half a body's width on the floor: shoulders and arms (a rig's own body parts), times its scale. */
export function bodyRadius(rig) {
  const parts = rig?.body?.parts ?? [], by = (n) => parts.find((p) => p.bone === n)?.size;
  const torso = by("UpperTorso") ?? by("Torso"), arm = by("LeftUpperArm") ?? by("Left Arm"), arm2 = by("RightUpperArm") ?? by("Right Arm");
  const width = torso ? torso[0] + (arm ? arm[0] : 1) + (arm2 ? arm2[0] : 1) : 4;
  return (width / 2) * (rig?.object?.scale?.x ?? 1);
}

/**
 * Push overlapping people apart on the floor (x / z). Returns how far each rig moved (a Map), empty when nobody overlapped.
 * @param {any[]} rigs rigs (or `{ rig }`); hidden ones are skipped
 * @param {{ gap?: number, iterations?: number, fixed?: (rig: any) => boolean, radius?: (rig: any) => number }} [o]
 *   gap: room left between two bodies (studs); fixed: who must not move (default: anyone seated)
 */
export function keepApart(rigs, { gap = 0.2, iterations = 8, fixed = (r) => !!r.object?.userData?.contact?.seated, radius = bodyRadius } = {}) {
  const list = rigs.map((x) => x?.rig ?? x).filter((r) => r?.object?.visible !== false && r?.object);
  const moved = new Map(), d = new THREE.Vector2();
  for (let it = 0; it < iterations; it++) {
    let any = false;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], pa = a.object.position, pb = b.object.position;
      const need = radius(a) + radius(b) + gap;
      d.set(pb.x - pa.x, pb.z - pa.z);
      const dist = d.length();
      if (dist >= need) continue;
      if (dist < 1e-6) d.set(1, 0); else d.multiplyScalar(1 / dist); // on top of each other: apart along x
      const fa = fixed(a), fb = fixed(b);
      if (fa && fb) continue; // two seated people: their chairs decide
      const push = need - dist, ka = fa ? 0 : fb ? 1 : 0.5, kb = fb ? 0 : fa ? 1 : 0.5;
      pa.x -= d.x * push * ka; pa.z -= d.y * push * ka; pb.x += d.x * push * kb; pb.z += d.y * push * kb;
      for (const [r, k] of [[a, ka], [b, kb]]) if (k) moved.set(r, (moved.get(r) ?? 0) + push * k);
      any = true;
    }
    if (!any) break;
  }
  for (const r of moved.keys()) r.object.updateMatrixWorld(true);
  return moved;
}
