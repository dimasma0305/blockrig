// BlockRig extra. Analytic two-link solve for upright R15 characters.
// https://create.roblox.com/docs/reference/engine/classes/IKControl
import * as THREE from "three";
import { solveRotation } from "../ik.js";

// Only the current pose owns these constraints. Keep render metadata off the skeleton.
const constraints = new WeakMap();
export const clearLimbs = rig => constraints.delete(rig);
export function limbTargets(rig) {
  if (!constraints.has(rig)) constraints.set(rig, {});
  return constraints.get(rig);
}

// r128 localToWorld reads the previous matrix after a joint or ancestor moves.
// Refresh only the chain up to this bone, including pre-render IK queries.
export function bonePoint(bone, offset) {
  if (!offset) return bone.getWorldPosition(new THREE.Vector3());
  bone.updateWorldMatrix(true, false);
  return offset.clone().applyMatrix4(bone.matrixWorld);
}
const rotation = bone => bone.getWorldQuaternion(new THREE.Quaternion());

function pointBone(bone, child, target, offset) {
  const origin = bonePoint(bone);
  const from = bonePoint(child, offset).sub(origin).normalize(), to = target.clone().sub(origin).normalize();
  solveRotation(bone, new THREE.Quaternion().setFromUnitVectors(from, to).multiply(rotation(bone)));
}

// Pole is a direction in world space. Keep the bend on its side of the target axis.
// A local end offset extends the second link through a passive wrist to the contact.
export function solveLimb(root, mid, end, target, orientation, pole, offset) {
  const a = bonePoint(root).distanceTo(bonePoint(mid)), b = bonePoint(mid).distanceTo(bonePoint(end, offset));
  const origin = bonePoint(root), axis = target.clone().sub(origin);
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
  pointBone(mid, end, target, offset);
  if (orientation) solveRotation(end, orientation);
}
