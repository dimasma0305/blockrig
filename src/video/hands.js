import * as THREE from "three";
import { cframeToMatrix } from "../cframe.js";
import { smooth } from "./motion.js";
import { solveLimb } from "./limb.js";

/**
 * BlockRig extra. After posing, place the named hand's GripAttachment at target.
 * orientation is the hand part's world quaternion, defaulting to the stage.
 * contact overrides the grip with a point in the hand part's local space.
 * Returns remaining contact error in studs, including out-of-reach targets.
 * https://create.roblox.com/docs/reference/engine/classes/IKControl
 */
export function reachHand(rig, side, target, { orientation, pole, contact } = {}) {
  const hand = side + "Hand", grip = rig.bodyAttachments[side + "GripAttachment"];
  if (rig.rigType !== "R15" || !grip || grip.part !== hand) throw new Error("Expected an R15 hand and grip");
  const bind = rig.body.bind.find(b => b.name === hand);
  const facing = rig.stage.getWorldQuaternion(new THREE.Quaternion());
  const q = orientation ?? facing;
  const point = contact ? contact.clone().add(new THREE.Vector3().fromArray(rig.partCFrame(hand).pos))
    : new THREE.Vector3().fromArray(grip.pos);
  const attached = point.sub(new THREE.Vector3().fromArray(bind.pos));
  attached.multiplyScalar(rig.object.scale.y).applyQuaternion(q);
  const wrist = target.clone().sub(attached);
  const arm = rig.bones[side + "UpperArm"], elbow = rig.bones[side + "LowerArm"], end = rig.bones[hand];
  const bend = pole ? pole.clone().sub(arm.getWorldPosition(new THREE.Vector3()))
    : new THREE.Vector3(side === "Left" ? -.6 : .6, -.8, .7).applyQuaternion(facing);
  const frame = q.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(cframeToMatrix(bind)));
  solveLimb(arm, elbow, end, wrist, frame, bend);
  return end.getWorldPosition(new THREE.Vector3()).distanceTo(wrist);
}

/**
 * BlockRig extra. One ordered track per hand. Sample after posing to get the
 * world contact and key depression in studs. Optional finger bones curl about
 * local X relative to their captured rest pose. Standard R15 hands are rigid.
 * https://create.roblox.com/docs/reference/engine/classes/Bone
 */
export function createKeyTrack(presses, keyPosition, { travel = .022, lift = .15, finger = [], curl = .36 } = {}) {
  if (!presses.length || presses.some(({ at }, i) => !Number.isFinite(at) || (i && presses[i-1].at >= at)))
    throw new RangeError("Expected one or more presses in time order");
  const rest = finger.map(b => b.quaternion.clone());
  const axis = new THREE.Vector3(1, 0, 0);
  return t => {
    let i = 0;
    while (i + 1 < presses.length && t >= presses[i + 1].at) i++;
    const a = presses[i], b = presses[i+1] ?? a;
    const active = Math.abs(t - a.at) <= Math.abs(t - b.at) ? a : b;
    const dt = Math.abs(t - active.at);
    const duration = a === b || t < a.at ? .28 : b.at - a.at;
    const progress = smooth(((t - a.at) / duration - .22) / .56);
    const down = 1 - smooth(dt / Math.min(.06, duration * .22));
    const depth = travel * down;
    const target = keyPosition(a.key).clone().lerp(keyPosition(b.key), progress);
    target.y += lift * smooth((dt - Math.min(.06, duration * .22)) / Math.min(.07, duration * .26)) - depth;
    for (const [j, bone] of finger.entries()) {
      bone.quaternion.copy(rest[j]).multiply(new THREE.Quaternion().setFromAxisAngle(axis, curl * down));
      bone.updateMatrixWorld(true);
    }
    return { key: active.key, depth, target };
  };
}
