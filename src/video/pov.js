import { Vector3 } from "three";

// https://create.roblox.com/docs/reference/engine/datatypes/CFrame
// https://create.roblox.com/docs/reference/engine/classes/Camera#FieldOfView
// https://create.roblox.com/docs/workspace/camera#camera-modes

/** BlockRig extra. The docs do not specify an eye midpoint for every head.
 * Use FaceCenterAttachment in the posed head's local studs, with an optional
 * correction for the artwork. The head matrix includes neck, scale and stage. */
export function eyePosition(rig, offset = new Vector3()) {
  const point = new Vector3().fromArray(rig.headAttachments.FaceCenterAttachment).add(offset);
  rig.head.updateWorldMatrix(true, false);
  return point.applyMatrix4(rig.head.matrixWorld);
}

/** BlockRig extra. Sample after posing. Follow the head's LookVector or aim at
 * a world point or a second rig's eyes. Horizon lock removes head roll only.
 * FOV in vertical degrees, roll in radians, near and focusDistance in studs.
 * faceY places the target at a fraction of frame height measured from the top. */
export function povCamera(rig, {
  offset, target, horizon = true, roll = 0, fov = 70, near = .05, focusDistance = 8, faceY = .5,
} = {}) {
  if (![fov, roll, near, focusDistance, faceY].every(Number.isFinite) || faceY < 0 || faceY > 1 ||
      near <= 0 || near >= 2000 || (target == null && focusDistance <= near))
    throw new RangeError("Invalid POV camera settings");
  fov = Math.min(120, Math.max(1, fov));
  const pos = eyePosition(rig, offset);
  const head = rig.head.matrixWorld;
  const aim = target == null
    ? pos.clone().addScaledVector(new Vector3(0, 0, -1).transformDirection(head), focusDistance)
    : target.isVector3 ? target.clone() : eyePosition(target);
  const direction = aim.clone().sub(pos);
  if (!Number.isFinite(direction.lengthSq()) || direction.lengthSq() < 1e-12)
    throw new RangeError("POV needs a finite target distinct from the eye position");
  direction.normalize();
  const up = new Vector3(0, 1, 0);
  if (!horizon) up.transformDirection(head);
  // At the poles a world-up lookAt has no unique roll. Preserve the viewer's
  // right axis instead of letting the renderer perturb the optical axis.
  if (Math.abs(direction.dot(up)) > .999999) {
    up.set(1, 0, 0).transformDirection(head).cross(direction);
    if (up.lengthSq() < 1e-10) up.set(0, 0, 1).cross(direction);
    if (up.lengthSq() < 1e-10) up.set(1, 0, 0).cross(direction);
    up.normalize();
  }
  if (faceY !== .5) {
    // Invert the perspective projection in the rolled image plane. Tilt about
    // camera right so changing the lens never translates the viewer's eyes.
    const tilt = Math.atan((2 * faceY - 1) * Math.tan(fov * Math.PI / 360));
    const right = direction.clone().cross(up).normalize().applyAxisAngle(direction, -roll);
    up.crossVectors(right, direction).applyAxisAngle(right, tilt);
    aim.sub(pos).applyAxisAngle(right, tilt).add(pos);
    roll = 0; // already included in the new up vector
  }
  return { pos, target: aim, up, roll, near, fov, shake: 0 };
}

/** BlockRig extra. Scope to one first-person render and call the returned
 * cleanup before the next view. Like CameraMode.LockFirstPerson, leave the
 * equipped Tool visible. Opt into visible arms/body with showBody.
 * Layer masks keep the skeleton, hidden face variants and shared materials intact. */
export function hideForPOV(rig, { showBody = false } = {}) {
  const saved = [];
  function visit(node) {
    if (node === rig.tool) return;
    if (node.isMesh || node.isLine || node.isPoints || node.isSprite) {
      saved.push([node, node.layers.mask]);
      node.layers.mask = 0;
    }
    for (const child of node.children) visit(child);
  }
  visit(showBody ? rig.head : rig.object);
  return () => {
    for (const [node, mask] of saved) node.layers.mask = mask;
    saved.length = 0;
  };
}
