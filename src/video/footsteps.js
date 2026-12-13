// BlockRig extra. Offline, distance-driven targets in the spirit of IKControl.Type = Transform.
// https://create.roblox.com/docs/reference/engine/classes/IKControl
// Roblox doesn't specify its solver. Use a two-link triangle and the travel direction as Pole.
import * as THREE from "three";
import { solveRotation } from "../ik.js";
import { cframeToMatrix } from "../cframe.js";
import { clamp01, smooth } from "./motion.js";

const up = new THREE.Vector3(0, 1, 0);

// Align to a continuous grade. Ignore abrupt edges (a curb is not a ramp).
function normalAt(ground, x, z, y, radius) {
  const dx = ground(x + radius, z) - y, nx = y - ground(x - radius, z);
  const dz = ground(x, z + radius) - y, nz = y - ground(x, z - radius);
  if (Math.abs(dx - nx) + Math.abs(dz - nz) > radius * .2) return up;
  const normal = new THREE.Vector3(-dx - nx, 2 * radius, -dz - nz).normalize();
  return normal.y < .8 ? up : normal;
}

const forward = yaw => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const position = bone => bone.getWorldPosition(new THREE.Vector3());
const rotation = bone => bone.getWorldQuaternion(new THREE.Quaternion());

function pointBone(bone, child, target) {
  const origin = position(bone);
  const from = position(child).sub(origin).normalize(), to = target.clone().sub(origin).normalize();
  solveRotation(bone, new THREE.Quaternion().setFromUnitVectors(from, to).multiply(rotation(bone)));
}

function bend({ hip, knee, ankle, a, b, target, orientation, heading }) {
  const origin = position(hip), axis = target.clone().sub(origin);
  const distance = Math.max(Math.abs(a - b) + 1e-6, Math.min(axis.length(), a + b - 1e-6));
  axis.normalize();
  const along = (a*a - b*b + distance*distance) / (2 * distance);
  const pole = forward(heading);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const pivot = origin.addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, a*a - along*along)));
  pointBone(hip, knee, pivot);
  pointBone(knee, ankle, target);
  solveRotation(ankle, orientation);
}

/**
 * Apply once after poseAt. Root travel is on XZ with an upright, uniformly scaled rig.
 * A contact samples the path at mid-stance, so a turn never rotates the planted foot
 * about the pelvis. No previous frame or retained IKControl is needed.
 */
export function plantFeet(rig, distance, stride, stance, jog, {
  ground = 0, path, weight = 1, sway = jog ? .045 : .095,
} = {}) {
  const blend = clamp01(weight);
  if (!blend) return;
  const root = rig.object, scale = root.scale.y, yaw = root.rotation.y;
  const cycles = distance / stride, phase = cycles - Math.floor(cycles);
  const heightAt = typeof ground === "function" ? ground : () => ground;
  const sample = path ?? (d => ({ pos: root.position.clone().addScaledVector(forward(yaw), d - distance), heading: yaw }));
  const leg = stride / (jog ? 5.4 : 3.2);
  const offset = rig.rootOffset;
  // Left in Roblox (-X) becomes +X on the stage. Transfer weight at mid-stance.
  const shift = sway * leg * Math.cos(2 * Math.PI * (phase - stance / 2));
  rig.setRootOffset(offset[0] - shift * blend, offset[1], offset[2]);
  root.updateMatrixWorld(true);
  const legs = ["Left", "Right"].map((side, i) => {
    const hip = rig.bones[side + "UpperLeg"], knee = rig.bones[side + "LowerLeg"], ankle = rig.bones[side + "Foot"];
    const bind = rig.body.bind.find(b => b.name === side + "Foot");
    const sole = (bind.pos[1] - rig.body.floor) * scale;
    const p = (phase + i / 2) % 1, swing = clamp01((p - stance) / (1 - stance));
    const u = smooth(swing), arc = Math.sin(Math.PI * swing);
    const at = d => {
      const { pos, heading } = sample(d);
      const x = pos.x - bind.pos[0] * scale * Math.cos(heading);
      const z = pos.z + bind.pos[0] * scale * Math.sin(heading);
      const floor = heightAt(x, z);
      const normal = typeof ground === "function" ? normalAt(heightAt, x, z, floor, .22 * leg) : up;
      // Vertical separation yielding the requested perpendicular sole distance.
      return { pos: new THREE.Vector3(x, floor + sole / normal.y, z), heading, normal, floor };
    };
    const contact = distance + (stance / 2 - p) * stride;
    const from = at(contact), to = swing ? at(contact + stride) : from;
    const delta = to.heading - from.heading;
    const heading = from.heading + u * Math.atan2(Math.sin(delta), Math.cos(delta));
    const target = from.pos.clone().lerp(to.pos, u);
    const floor = from.floor + (to.floor - from.floor) * u;
    const normal = from.normal.clone().lerp(to.normal, u).normalize();
    // Pre-lift on steps and clear raised ground between contacts.
    target.y += arc * leg * (jog ? .62 : .28);
    if (swing) target.y = Math.max(target.y, heightAt(target.x, target.z) + sole);
    const orientation = new THREE.Quaternion().setFromUnitVectors(up, normal)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, heading + Math.PI))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), -.18 * arc))
      .multiply(new THREE.Quaternion().setFromRotationMatrix(cframeToMatrix(bind)));
    const a = position(hip).distanceTo(position(knee)), b = position(knee).distanceTo(position(ankle));
    return { hip, knee, ankle, a, b, target, orientation, heading, floor, sole, p };
  });

  // Lower the pelvis just enough for the more extended leg. Preserve the flight
  // between jog contacts and leave a small bend at full extension.
  const rise = jog ? 1.39 - .07 * Math.cos(4 * Math.PI * (phase - stance/2))
    : 1.485 + .16 * Math.sin(2 * Math.PI * phase) ** 2;
  let dy = Infinity;
  for (const l of legs) {
    const h = position(l.hip), t = l.target;
    const reach = Math.sqrt(Math.max(0, ((l.a + l.b) * .998) ** 2 - (h.x-t.x)**2 - (h.z-t.z)**2));
    dy = Math.min(dy, t.y + reach - h.y, l.floor + l.sole + rise * leg - h.y);
  }
  const support = legs[0].p < .5 ? legs[0] : legs[1];
  const groundY = support.floor;
  root.position.y += dy * blend;
  root.updateMatrixWorld(true);
  for (const l of legs) {
    if (blend < 1) {
      l.target.lerp(position(l.ankle), 1 - blend);
      l.orientation.slerp(rotation(l.ankle), 1 - blend);
    }
    bend(l);
  }
  root.userData.contact = { x: support.target.x, z: support.target.z, ground: groundY, seated: false };
}
