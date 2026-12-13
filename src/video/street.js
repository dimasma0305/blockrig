import * as THREE from "three";
import { beveledBox } from "./detail.js";
import { rng } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/BasePart#Size
/** BlockRig extra. Instanced edge stones, recessed drain grilles and paint. Centre the root
 * on the surface of a straight street parallel to Z. All dimensions and crossing Z in studs.
 * This is a visual layer. Keep the sidewalk surface and staging collisions in the set. */
export function streetTrim({ width = 12, length = 150, rise = .25, crossing, paint = true, seed = 1 } = {}) {
  if (![width,length,rise].every(Number.isFinite) || width < 4 || length < 12 || rise <= 0)
    throw new RangeError("Invalid road dimensions");
  if (crossing != null && (!Number.isFinite(crossing) || Math.abs(crossing) + 5 > length/2))
    throw new RangeError("Crossing must fit on the road");
  const root = new THREE.Group(), rand = rng(seed), m = new THREE.Matrix4();
  root.name = "Street trim";
  root.userData.noCollide = true;
  const half = width/2;
  const concrete = new THREE.MeshStandardMaterial({ color: "#cec9bc", roughness: .91 });
  const iron = new THREE.MeshStandardMaterial({ color: "#576071", metalness: .68, roughness: .47 });
  const stripe = new THREE.MeshStandardMaterial({ color: "#fffdf1", roughness: .84 });
  const parts = [];
  const tint = new THREE.Color();
  function repeat(name, dimensions, radius, mat, points, base = "#ffffff") {
    if (!points.length) return;
    const mesh = new THREE.InstancedMesh(beveledBox(...dimensions,radius), mat, points.length);
    mesh.name = name; mesh.receiveShadow = true; mesh.castShadow = mat === concrete;
    points.forEach(([x,y,z], i) => {
      mesh.setMatrixAt(i, m.makeTranslation(x,y,z));
      mesh.setColorAt(i, tint.set(base).multiplyScalar(.74 + .26*rand()));
    });
    root.add(mesh); parts.push(mesh);
  }
  const stones = [], drains = [], ribs = [], sides = [];
  const n = Math.ceil(length / 3.2), pitch = length/n;
  for (const side of [-1,1]) {
    for (let i = 0; i < n; i++) {
      const z = (i - (n-1)/2) * pitch;
      stones.push([side*half, rise/2, z]);
      if (i % 6 === 2 && (crossing == null || Math.abs(z-crossing)>5)) {
        const x = side*(half-.62);
        drains.push([x,.012,z]);
        for (let j=-5; j<=5; j++) ribs.push([x,.026,z+j*.145]);
      } else if (paint && (crossing == null || Math.abs(z-crossing)>5)) {
        sides.push([side*(half-.42),.005,z]);
      }
    }
  }
  repeat("Curb", [.34,rise,pitch-.02], Math.min(.031,rise*.23), concrete, stones);
  repeat("Drain", [.84,.022,1.67], .008, iron, drains, "#434953");
  repeat("Grille", [.78,.019,.063], .007, iron, ribs);
  repeat("Edge", [.105,.008,pitch-.018], 0, stripe, sides);
  if (paint) {
    const dashes = [];
    for (let z=0; z<length/2-1.4; z+=6) {
      for (const pos of (z === 0 ? [0] : [z,-z]))
        if (crossing == null || Math.abs(pos-crossing)>5.6) dashes.push([0,.006,pos]);
    }
    repeat("Centre line", [.21,.011,2.6], 0, stripe, dashes, "#ffd166");
  }
  if (crossing != null) {
    const bands = [], count = Math.floor((width-1)/1.1);
    for (let i = 0; i < count; i++) bands.push([(i-(count-1)/2)*1.1,.006,crossing]);
    repeat("Crossing", [.62,.011,6.2], 0, stripe, bands, "#cfcac3");
    repeat("Stop line", [width*.42,.011,.26], 0, stripe,
      [[width*.24,.006,crossing+4],[-width*.24,.006,crossing-4]]);
  }
  return { root, dispose() {
    root.parent?.remove(root);
    for (const part of parts) { part.geometry.dispose(); part.dispose?.(); }
    concrete.dispose(); iron.dispose(); stripe.dispose();
  }};
}

// https://create.roblox.com/docs/reference/engine/datatypes/CFrame
/** BlockRig extra. One straight background pass at constant speed (studs per second).
 * Model faces +Z, wheels roll around local +X. If omitted, radius is half the first wheel's height. Use positions in the parent's space.
 * Place the ends out of view or on cuts. Call with absolute seconds, even on reverse seeks. */
export function vehiclePass(model, { start, end, speed, at = 0, wheels = [], radius }) {
  if (typeof wheels === "function") {
    const match = wheels;
    wheels = [];
    model.traverse(part => { if (match(part)) wheels.push(part); });
    if (!wheels.length) throw new RangeError("No wheel matched the selector");
  }
  if (radius == null) {
    model.updateWorldMatrix(true, true);
    radius = wheels.length ? new THREE.Box3().setFromObject(wheels[0]).getSize(new THREE.Vector3()).y /
      (2 * (model.parent?.getWorldScale(new THREE.Vector3()).y ?? 1)) : 1;
  }
  const a = start.clone(), delta = end.clone().sub(a), length = delta.length();
  if (![length, speed, radius].every(n => Number.isFinite(n) && n > 0) ||
      !Number.isFinite(at) || delta.y !== 0) throw new RangeError("Expected a level route with positive speed and radius");
  const axis = new THREE.Vector3(1,0,0), heading = Math.atan2(delta.x,delta.z);
  const rotation = new THREE.Quaternion();
  const wheelPoses = wheels.map(wheel => [wheel, wheel.quaternion.clone()]);
  return seconds => {
    const travel = (seconds - at) * speed;
    const distance = Math.max(0,Math.min(length,travel));
    model.visible = travel >= 0 && travel <= length;
    model.position.copy(a).addScaledVector(delta,distance/length);
    model.rotation.set(0,heading,0);
    for (const [wheel,rest] of wheelPoses) wheel.quaternion.copy(rest).multiply(
      rotation.setFromAxisAngle(axis,distance/radius));
  };
}

/** BlockRig extra. Move a walker's starting coordinate the least possible distance so the
 * entire signed travel fits between occupied intervals. Include personal space in each
 * interval. Touching an endpoint is allowed. Units are studs along a straight lane. */
export function laneStart(preferred, travel, occupied) {
  if (![preferred, travel].every(Number.isFinite)) throw new RangeError("Invalid walk");
  const blocked = occupied.map(([a,b]) => {
    if (!(Number.isFinite(a) && Number.isFinite(b) && a <= b)) throw new RangeError("Invalid occupied interval");
    return [a-Math.max(0,travel), b-Math.min(0,travel)];
  }).sort(([a],[b]) => a-b);
  let lo, hi;
  for (const [a,b] of blocked) {
    if (lo == null || a >= hi) {
      if (lo != null && preferred > lo && preferred < hi) break;
      lo = a; hi = b;
    } else hi = Math.max(hi,b);
  }
  if (lo == null || preferred <= lo || preferred >= hi) return preferred;
  return preferred - lo <= hi - preferred ? lo : hi;
}
