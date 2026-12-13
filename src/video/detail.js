import * as THREE from "three";
import { createCanvas } from "./boards.js";
import { clamp01 } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/BasePart#Size
// https://create.roblox.com/docs/reference/engine/classes/Part#Shape
/** BlockRig extra. A small edge radius inside the specified Size in studs.
 * Pure geometry for authored props. Roblox Block parts keep their normal sharp edges. */
export function beveledBox(width, height, depth, radius) {
  const size = [width, height, depth];
  if (!size.every(v => Number.isFinite(v) && v > 0) || !Number.isFinite(radius) ||
      radius < 0 || radius >= Math.min(...size) / 2) throw new RangeError("Invalid box size or bevel");
  if (!radius) return new THREE.BoxGeometry(...size);
  // Each face has a flat central quad and a border. The three faces at a corner
  // meet on a sphere around the inset box and share the same analytic normals.
  const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3);
  const { position, normal, uv } = g.attributes;
  const n = new THREE.Vector3(), p = new THREE.Vector3();
  const inset = size.map(x => x * .5 - radius);
  const edge = t => Math.abs(t) > .9 ? Math.sign(t) : 0;
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.set(edge(p.x), edge(p.y), edge(p.z)).normalize();
    p.set(Math.sign(p.x) * inset[0], Math.sign(p.y) * inset[1], Math.sign(p.z) * inset[2]);
    p.addScaledVector(n, radius);
    // Keep each original BoxGeometry face projection, including its orientation.
    const x = normal.getX(i), y = normal.getY(i), z = normal.getZ(i);
    const u = x ? -x * p.z / depth : (z || 1) * p.x / width;
    const v = y ? -y * p.z / depth : p.y / height;
    uv.setXY(i, .5 + u, .5 + v);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  Object.assign(g.parameters, { width, height, depth, radius });
  return g;
}

function dimension(n) {
  if (!Number.isInteger(n) || n < 1 || n > 64) throw new RangeError("Expected a count from 1 to 64");
  return n;
}

/** BlockRig extra. One bank of horizontal slats facing +Z. Openness is absolute, from 0 to 1. */
export function windowBlinds(width, height, { count = 10, color = "#d8d2bd" } = {}) {
  const pitch = height / dimension(count);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(width, pitch * .075, pitch * .99),
    new THREE.MeshStandardMaterial({ color, roughness: .43 }), count);
  mesh.name = "Window slats";
  mesh.castShadow = mesh.receiveShadow = true;
  const pose = new THREE.Matrix4();
  function set(openness) {
    pose.makeRotationX((1 - clamp01(openness)) * Math.PI * .5);
    for (let i = 0; i < count; i++) {
      pose.setPosition(0, height / 2 - pitch * (i + .5), 0);
      mesh.setMatrixAt(i, pose);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  set(.5);
  return { mesh, set, dispose() {
    mesh.parent?.remove(mesh);
    mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose?.();
  } };
}

// Pack the letters into a single map. Each moving quad samples the inside of
// its own cell, so lower mip levels don't pick up the neighbouring letter.
function keyLegends(labels, columns, rows, w, d, tint) {
  const px = 64, canvas = createCanvas(columns * px, rows * px);
  const ctx = canvas.getContext("2d"), count = rows * columns;
  ctx.font = "bold 40px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  const geo = new THREE.BufferGeometry(), indices = [];
  const pos = new THREE.BufferAttribute(new Float32Array(count * 12), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(count * 8), 2);
  for (let i = 0; i < count; i++) {
    const col = i % columns, row = Math.floor(i / columns), a = 4 * i;
    if (labels[i]) ctx.fillText(labels[i], (col+.5)*px, (row+.5)*px, px*.75);
    for (let j = 0; j < 4; j++) {
      const x = col - (columns - 1) / 2, z = row - (rows - 1) / 2;
      pos.setXYZ(a+j, x*w + (j%2-.5)*w*.58, 0, z*d + ((j>>1)-.5)*d*.61);
      uv.setXY(a+j, (col+.06+.88*(j%2))/columns, 1-(row+.06+.88*(j>>1))/rows);
    }
    indices.push(a,a+2,a+1, a+2,a+3,a+1);
  }
  geo.setAttribute("position", pos); geo.setAttribute("uv", uv); geo.setIndex(indices);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: tint, transparent: true, depthWrite: false }));
  mesh.name = "Key legends"; mesh.userData.noCollide = true;
  return mesh;
}

/** BlockRig extra. Keys in row order, centred on X/Z, bases at y=0 and the user at +Z.
 * Pitch and depth of travel are in studs. Supply labels to use the canvas factory. */
export function keyBank({ columns = 11, rows = 4, pitchX = .17, pitchZ = .14, gap = .025,
  thickness = .055, color = "#324559", active = "#15edd4", labels, ink = "#c6faf4" } = {}) {
  const count = dimension(rows) * dimension(columns);
  const w = pitchX - gap, d = pitchZ - gap;
  if (!(gap >= 0)) throw new RangeError("Invalid key gap");
  const geo = beveledBox(w, thickness, d, Math.min(w, thickness, d) * .21);
  const root = new THREE.Group();
  const caps = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .48 }), count);
  caps.castShadow = caps.receiveShadow = true;
  caps.name = "Keycaps";
  root.add(caps);
  const legends = labels ? keyLegends(labels, columns, rows, pitchX, pitchZ, ink) : null;
  if (legends) root.add(legends);
  const mat = new THREE.Matrix4(), travel = new Float32Array(count);
  const idle = new THREE.Color(color), down = new THREE.Color(active), tint = new THREE.Color();
  function press(keys = []) {
    travel.fill(0);
    for (const { key, depth } of keys) {
      if (Number.isInteger(key) && key >= 0 && key < count && Number.isFinite(depth))
        travel[key] = Math.max(travel[key], Math.min(depth, thickness * .9));
    }
    const pos = legends?.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const x = i % columns - (columns - 1) / 2, z = Math.floor(i / columns) - (rows - 1) / 2;
      caps.setMatrixAt(i, mat.makeTranslation(x * pitchX, thickness / 2 - travel[i], z * pitchZ));
      caps.setColorAt(i, tint.copy(idle).lerp(down, clamp01(travel[i] / (thickness * .55))));
      if (pos) for (let j = 0; j < 4; j++) pos.setY(i * 4 + j, thickness + .001 - travel[i]);
    }
    if (pos) pos.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = caps.instanceColor.needsUpdate = true;
  }
  press();
  return { root, caps, legends, press, dispose() {
    root.parent?.remove(root);
    caps.dispose?.(); geo.dispose(); caps.material.dispose();
    if (legends) { legends.geometry.dispose(); legends.material.map.dispose(); legends.material.dispose(); }
  } };
}
