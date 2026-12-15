// BlockRig extra. Offline, distance-driven targets in the spirit of IKControl.Type = Transform.
// https://create.roblox.com/docs/reference/engine/classes/IKControl
// Roblox doesn't specify its solver. Use a two-link triangle and the travel direction as Pole.
import * as THREE from "three";
import { limbTargets, solveLimb } from "./limb.js";
import { cframeToMatrix } from "../cframe.js";
import { clamp01, smooth } from "./motion.js";
import { seatedLegs } from "./seat.js";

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

/**
 * Apply once after poseAt. Root travel is on XZ with an upright, uniformly scaled rig.
 * A contact samples the path at mid-stance, so a turn never rotates the planted foot
 * about the pelvis. No previous frame or retained IKControl is needed.
 */
export function plantFeet(rig, distance, stride, stance, jog, {
  ground = 0, path, weight = 1, audit = false, sway = jog ? .045 : .095, ankleRoll = false, shinClearance = false,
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
    // BlockRig extra. Roll off the toe, then bring the sole level as the leg
    // passes the body. Reserve space for the toe on short legs and deep shoes.
    let pitch = .18 * arc;
    if (ankleRoll && swing) {
      pitch += (jog ? 1.02 : .36) * smooth(swing / .31) * (1 - smooth((swing - .36) / .34));
      const foot = rig.body.parts.find(part => part.bone === side + "Foot");
      if (foot?.size) {
        const toe = (bind.pos[2] - foot.center[2] + foot.size[2] / 2) * scale;
        const clearance = sole * Math.cos(pitch) + toe * Math.sin(pitch);
        target.y = Math.max(target.y, heightAt(target.x, target.z) + clearance / normal.y);
      }
    }
    const orientation = new THREE.Quaternion().setFromUnitVectors(up, normal)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, heading + Math.PI))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), -pitch))
      .multiply(new THREE.Quaternion().setFromRotationMatrix(cframeToMatrix(bind)));
    const a = position(hip).distanceTo(position(knee)), b = position(knee).distanceTo(position(ankle));
    return { hip, knee, ankle, a, b, target, orientation, heading, floor, sole, p, pitch };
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
    solveLimb(l.hip, l.knee, l.ankle, l.target, l.orientation, forward(l.heading));
    limbTargets(rig)[l.ankle.name] = { fixed: l.p < stance, ground: heightAt(l.target.x, l.target.z) };
  }
  // BlockRig extra. A thick shin can reach below a flat sole at push-off.
  // On level ground raise both legs together, keeping the planted ankle's
  // horizontal mark. Pitch its shoe until the front edge touches the ground.
  if(shinClearance && blend===1 && typeof ground==="number"){
    const low=Math.min(...seatedLegs(rig).flatMap(l=>l.points.map(p=>p.y)));
    let lift=Math.max(0,ground-low);
    if(lift>1e-6){
      // Carry the toe angle into early swing instead of snapping back flat
      // when the foot leaves stance. Keep any larger authored swing pitch.
      if(support.p<stance || support.pitch<.8){
        const joint=rig.body.bind.find(b=>b.name===support.ankle.name);
        const foot=rig.body.parts.find(p=>p.bone===joint.name);
        const toe=(joint.pos[2]-foot.center[2]+foot.size[2]/2)*scale;
        const radius=Math.hypot(support.sole,toe);
        lift=Math.min(lift,radius-support.sole);
        const tilt=Math.asin(Math.min(1,(support.sole+lift)/radius))-Math.atan2(support.sole,toe);
        const axis=new THREE.Vector3(1,0,0).applyQuaternion(
          new THREE.Quaternion().setFromRotationMatrix(cframeToMatrix(joint)).invert());
        support.ankle.rotateOnAxis(axis,-Math.max(0,tilt-support.pitch));
        support.target.y+=lift;
      }
      root.position.y+=lift;
      root.updateMatrixWorld(true);
    }
  }
  root.userData.contact = { x: support.target.x, z: support.target.z, ground: groundY, seated: false };
  // Capture only fully weighted stance, excluding jog flight and blends.
  if(audit && blend>=.999){
    root.userData.contact.plants=legs.filter(l=>l.p<stance).map(l=>({
      joint:l.ankle.name,id:Math.round(2*(cycles-l.p)),target:l.target,
    }));
  }
}
