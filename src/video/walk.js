// Walking that goes around things: a path from A to B that keeps a character's body out of tables, chairs and walls
// (A* on a floor grid, then straightened), and where along it the character is at any moment, facing the way it walks.
//
//   const path = walkPath(from, to, { obstacles: [world.root, otherPeople], radius: 1.1 });
//   const { pos, heading } = walkAlong(path, p);                 // p 0..1 of the walk
//   place(me, pos.x, pos.z, heading);                            // heading: rotation.y for a rig facing +Z
//
// Obstacles are the solid boxes (solidBoxes) whose height crosses the body (from the shins to the head), so a rug or
// the floor never blocks and a table always does. The start and the end may touch furniture (a chair you sit down
// in): the path leaves and reaches them from the nearest open floor.
import * as THREE from "three";
import { solidBoxes } from "./obstacles.js";

/**
 * A path around obstacles: Vector3 points from `from` to `to` (the floor height interpolated between theirs).
 * @param {THREE.Vector3} from
 * @param {THREE.Vector3} to
 * @param {{ obstacles?: THREE.Object3D[], boxes?: any[], radius?: number, cell?: number, margin?: number, low?: number, high?: number, ignore?: THREE.Object3D[] }} [o]
 *   radius: half the body's width (studs); cell: the grid size; margin: how far around the straight line to search;
 *   low / high: the body's height band above the floor (what counts as in the way)
 */
export function walkPath(from, to, { obstacles = [], boxes = null, radius = 1.1, cell = 0.4, margin = 14, low = 0.5, high = 4.5, ignore = [] } = {}) {
  const floor = Math.min(from.y, to.y), mid = from.clone().add(to).multiplyScalar(0.5);
  const ign = new Set(ignore);
  const all = boxes ?? solidBoxes(obstacles, { center: mid, radius: from.distanceTo(to) / 2 + margin + 4, skip: (x) => ign.has(x) });
  const solid = all.filter((b) => b.box.max.y > floor + low && b.box.min.y < floor + high);
  // the grid: around the straight line, `margin` studs either way
  const x0 = Math.min(from.x, to.x) - margin, z0 = Math.min(from.z, to.z) - margin;
  const W = Math.ceil((Math.abs(from.x - to.x) + 2 * margin) / cell) + 1, H = Math.ceil((Math.abs(from.z - to.z) + 2 * margin) / cell) + 1;
  const blocked = new Uint8Array(W * H), p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const b of solid) {
    // the box's footprint, grown by the body's radius: a cell is blocked when its centre is within `radius` of it
    const ex = b.half.clone().addScalar(0); // half sizes in the box frame
    const i0 = Math.max(0, Math.floor((b.box.min.x - radius - x0) / cell)), i1 = Math.min(W - 1, Math.ceil((b.box.max.x + radius - x0) / cell));
    const j0 = Math.max(0, Math.floor((b.box.min.z - radius - z0) / cell)), j1 = Math.min(H - 1, Math.ceil((b.box.max.z + radius - z0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (blocked[j * W + i]) continue;
      p.set(x0 + i * cell, (b.box.min.y + b.box.max.y) / 2, z0 + j * cell).applyMatrix4(b.inverse);
      // distance from the cell centre to the box in its own frame (y ignored: the box crosses the body's height)
      q.set(Math.max(0, Math.abs(p.x) - ex.x), 0, Math.max(0, Math.abs(p.z) - ex.z));
      // back to world scale along x / z (the box frame may be scaled)
      const sx = new THREE.Vector3().setFromMatrixColumn(b.matrix, 0).length(), sz = new THREE.Vector3().setFromMatrixColumn(b.matrix, 2).length();
      if (Math.hypot(q.x * sx, q.z * sz) < radius) blocked[j * W + i] = 1;
    }
  }
  const idx = (v) => [Math.round((v.x - x0) / cell), Math.round((v.z - z0) / cell)];
  const free = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !blocked[j * W + i];
  // start and end may touch furniture: walk out from / into the nearest open cell
  const nearestFree = ([i, j]) => { if (free(i, j)) return [i, j]; for (let r = 1; r < Math.max(W, H); r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if ((Math.abs(di) === r || Math.abs(dj) === r) && free(i + di, j + dj)) return [i + di, j + dj]; return [i, j]; };
  const s = nearestFree(idx(from)), e = nearestFree(idx(to));
  // A* (8 neighbours, no cutting corners)
  const N = W * H, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), open = [], key = (i, j) => j * W + i;
  const h = (i, j) => Math.hypot(i - e[0], j - e[1]);
  g[key(...s)] = 0; open.push([h(...s), s[0], s[1]]);
  const closed = new Uint8Array(N);
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, i, j] = open.splice(bi, 1)[0], k0 = key(i, j);
    if (closed[k0]) continue; closed[k0] = 1;
    if (i === e[0] && j === e[1]) break;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nj = j + dj; if (!free(ni, nj)) continue;
      if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue;
      const k1 = key(ni, nj), ng = g[k0] + Math.hypot(di, dj);
      if (ng < g[k1]) { g[k1] = ng; came[k1] = k0; open.push([ng + h(ni, nj), ni, nj]); }
    }
  }
  const cells = [];
  for (let k = key(...e); k >= 0; k = came[k]) { cells.push([k % W, Math.floor(k / W)]); if (k === key(...s)) break; }
  cells.reverse();
  if (!cells.length || cells[0][0] !== s[0] || cells[0][1] !== s[1]) return [from.clone(), to.clone()]; // no way round: straight
  // straighten: keep a point only when the line past it would cross a blocked cell
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) + 1; for (let t = 0; t <= n; t++) { const i = Math.round(a[0] + ((b[0] - a[0]) * t) / n), j = Math.round(a[1] + ((b[1] - a[1]) * t) / n); if (!free(i, j)) return false; } return true; };
  const keep = [cells[0]];
  for (let k = 1; k < cells.length; k++) if (!clear(keep[keep.length - 1], cells[k])) keep.push(cells[k - 1]);
  keep.push(cells[cells.length - 1]);
  const pts = keep.map(([i, j]) => new THREE.Vector3(x0 + i * cell, 0, z0 + j * cell));
  pts[0] = from.clone(); pts[pts.length - 1] = to.clone();
  // drop points that ended up on top of each other; heights between the ends
  const out = pts.filter((v, k) => k === 0 || v.distanceTo(pts[k - 1]) > 1e-3);
  const total = out.reduce((a, v, k) => a + (k ? v.distanceTo(out[k - 1]) : 0), 0); let run = 0;
  out.forEach((v, k) => { if (k) run += v.distanceTo(out[k - 1]); v.y = from.y + (to.y - from.y) * (total ? run / total : 1); });
  return out;
}

/**
 * Where along a path a walker is at `t` (0..1 of its length): `{ pos, heading }`, heading as rotation.y for a rig that
 * faces +Z (atan2(dx, dz)), turning smoothly through corners (it looks `ahead` studs down the path).
 */
export function walkAlong(path, t, { ahead = 1.2 } = {}) {
  const lens = [0]; for (let k = 1; k < path.length; k++) lens.push(lens[k - 1] + path[k].distanceTo(path[k - 1]));
  const total = lens[lens.length - 1] || 1;
  const at = (d) => {
    d = Math.max(0, Math.min(total, d));
    let k = 1; while (k < path.length - 1 && lens[k] < d) k++;
    const seg = lens[k] - lens[k - 1] || 1;
    return path[k - 1].clone().lerp(path[k], (d - lens[k - 1]) / seg);
  };
  const d = Math.max(0, Math.min(1, t)) * total, pos = at(d);
  const a = at(Math.max(0, d - ahead * 0.25)), b = at(Math.min(total, d + ahead));
  const dir = b.sub(a);
  const heading = dir.lengthSq() > 1e-8 ? Math.atan2(dir.x, dir.z) : Math.atan2(path[path.length - 1].x - path[0].x, path[path.length - 1].z - path[0].z);
  return { pos, heading, length: total };
}
