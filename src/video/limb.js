// BlockRig extra. Analytic two-link solve for upright R15 characters.
// https://create.roblox.com/docs/reference/engine/classes/IKControl
import * as THREE from "three";
import { solveRotation } from "../ik.js";

const position = bone => bone.getWorldPosition(new THREE.Vector3());
const rotation = bone => bone.getWorldQuaternion(new THREE.Quaternion());

function pointBone(bone, child, target) {
  const origin = position(bone);
  const from = position(child).sub(origin).normalize(), to = target.clone().sub(origin).normalize();
  solveRotation(bone, new THREE.Quaternion().setFromUnitVectors(from, to).multiply(rotation(bone)));
}

// Pole is a direction in world space. Keep the bend on its side of the target axis.
export function solveLimb(root, mid, end, target, orientation, pole) {
  const a = position(root).distanceTo(position(mid)), b = position(mid).distanceTo(position(end));
  const origin = position(root), axis = target.clone().sub(origin);
  const distance = Math.max(Math.abs(a - b) + 1e-6, Math.min(axis.length(), a + b - 1e-6));
  if (axis.lengthSq() < 1e-12) axis.set(0, -1, 0);
  axis.normalize();
  const along = (a*a - b*b + distance*distance) / (2 * distance);
  pole.addScaledVector(axis, -pole.dot(axis));
  if (pole.lengthSq() < 1e-10) pole.crossVectors(axis, new THREE.Vector3(1, 0, 0));
  if (pole.lengthSq() < 1e-10) pole.crossVectors(axis, new THREE.Vector3(0, 1, 0));
  pole.normalize();
  const pivot = origin.addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, a*a - along*along)));
  pointBone(root, mid, pivot);
  pointBone(mid, end, target);
  solveRotation(end, orientation);
}
