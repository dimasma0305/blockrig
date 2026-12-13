import * as THREE from "three";
import { alphaTest } from "./face-samples.js";

// https://create.roblox.com/docs/reference/engine/classes/Camera#WorldToViewportPoint
// Project visible features toward the actual camera. Don't try to turn a profile
// or an intentional back view into a front view.
function sightLines({rig, center, size, band}, camera) {
  const head = rig.head.matrixWorld, eye = (band?.middle ?? .51) - .5;
  const viewer = camera.getWorldPosition(new THREE.Vector3());
  const front = new THREE.Vector3(0,0,-1).transformDirection(head);
  const parallel = camera.isOrthographicCamera;
  const back = camera.getWorldDirection(new THREE.Vector3()).negate();
  const toViewer = parallel ? back : viewer.clone().sub(center.clone().applyMatrix4(head)).normalize();
  if (front.dot(toViewer)<.35) return [];
  const lines = [];
  for (const [x,y] of [[-.23,eye],[-.15,eye],[.15,eye],[.23,eye],[-.06,-.19],[.06,-.19]]) {
    const local = new THREE.Vector3(x*size.x, y*size.y, -Math.sqrt(.25-x*x)*size.z).add(center);
    const point = local.applyMatrix4(head), projected = point.clone().project(camera);
    const inside = Math.max(Math.abs(projected.x),Math.abs(projected.y),Math.abs(projected.z))<=1;
    const direction = parallel ? back : viewer.clone().sub(point).normalize();
    const distance = parallel ? viewer.clone().sub(point).dot(back) : viewer.distanceTo(point);
    lines.push({point, direction, inside, distance});
  }
  return lines;
}

function obscured(items, lines) {
  const ray = new THREE.Raycaster();
  const visible = [...items].filter(m => m.visible).map(m => [m,alphaTest(m)]);
  let count = 0;
  for (const line of lines) {
    // Cast from the lens so single-sided triangles match the rendered face.
    if (line.distance<=.004) continue;
    ray.ray.origin.copy(line.point).addScaledVector(line.direction,line.distance);
    ray.ray.direction.copy(line.direction).negate();
    ray.far = line.distance-.004;
    for (const [mesh, opaque] of visible) {
      const hits = ray.intersectObject(mesh, false);
      if (hits.some(h => !opaque || !h.uv || opaque(h.uv.x,h.uv.y))) { count++; break; }
    }
  }
  return count;
}

// OBBs in each arm segment's own coordinates. Keep the deliberately joined
// shoulders out of the collision test. Distances are relative to head size.
function scoreArm(parts, lines, center, radius) {
  let penetration=0;
  const hidden = new Set(), ray = new THREE.Ray(), hit = new THREE.Vector3();
  for (const mesh of parts) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox, inv = mesh.matrixWorld.clone().invert();
    const nearest = center.clone().applyMatrix4(inv).clamp(box.min,box.max).applyMatrix4(mesh.matrixWorld);
    penetration = Math.max(penetration,1-nearest.distanceTo(center)/radius);
    for (const line of lines) {
      ray.origin.copy(line.point).applyMatrix4(inv);
      ray.direction.copy(line.direction).transformDirection(inv);
      if (ray.intersectBox(box,hit) && hit.applyMatrix4(mesh.matrixWorld).distanceTo(line.point)<line.distance) hidden.add(line);
    }
  }
  return { hidden:hidden.size, penetration, cost:hidden.size+penetration*5 };
}

/** BlockRig extra. Evaluate bounded shoulder and elbow alternatives against the
 * current pose only. The caller supplies a freshly sampled pose on every frame. */
export function refineArms(context, camera, { lockedArms = [], protectFace = true } = {}) {
  const {rig, size, center, apply, maxTurn, items} = context;
  rig.object.updateWorldMatrix(true,true);
  camera.updateWorldMatrix(true,false);
  const lines = sightLines(context,camera);
  const blocked = obscured(items,lines);
  const issues = [];
  if (blocked) issues.push("accessory over face");
  if (lines.some(l => !l.inside)) issues.push("face outside frame");
  const head = center.clone().applyMatrix4(rig.head.matrixWorld);
  const scale = rig.head.getWorldScale(new THREE.Vector3());
  const radius = Math.min(size.x*scale.x,size.y*scale.y,size.z*scale.z)*.48;
  const arms = [];
  for (const side of ["Left","Right"]) {
    const upper = side+"UpperArm", lower = side+"LowerArm";
    const segments = [upper,lower,side+"Hand", side+" Arm"].map(n=>rig.parts[n]).filter(m=>m?.visible);
    if (!segments.length || radius<=0) continue;
    const shoulder=rig.bones[upper], elbow=rig.bones[lower];
    const measure=()=>scoreArm(segments,protectFace ? lines : [],head,radius);
    const before=measure();
    let after=before, swing=0, bend=0;
    if (apply && before.cost>0 && shoulder && elbow && maxTurn>0 && !lockedArms.includes(side)) {
      const a=shoulder.quaternion.clone(), b=elbow.quaternion.clone();
      const pose = (s,e) => {
        shoulder.quaternion.copy(a); elbow.quaternion.copy(b);
        rig.nudgeJoint(upper,0,0,side==="Left" ? -s : s);
        rig.nudgeJoint(lower,e,0,0);
        shoulder.updateMatrixWorld(true);
      };
      // Limit how far even a completely hidden face can pull an arm away from
      // its keyed pose. Prefer the smallest successful adjustment.
      const limit = Math.min(maxTurn,Math.PI/4);
      for (let step=1; step<=8 && after.cost>0; step++) {
        const d=step*limit/8;
        for (const [s,e] of [[d,0],[0,-d],[d*.7,-d*.7],[d*.7,d*.7]]) {
          pose(s,e);
          const score=measure();
          if (score.cost+1e-6<after.cost) { after=score; swing=s; bend=e; }
          if (!after.cost) break;
        }
      }
      pose(swing,bend);
    }
    if (after.hidden) issues.push(side+" arm over face");
    if (after.penetration>.01) issues.push(side+" arm inside head");
    arms.push({side, before, after, swing, bend});
  }
  return { samples:lines.length, blocked, arms, issues };
}
