// https://create.roblox.com/docs/reference/engine/classes/Seat
// https://create.roblox.com/docs/reference/engine/classes/BasePart#Size
import * as THREE from "three";
import {cframeToMatrix} from "../cframe.js";

// World-space samples of the posed R15 part boxes, including heel corners.
// A knee and ankle can both be outside the seat while the back of a boot clips.
export function seatedLegs(rig){
  const result=[];
  if(rig.rigType!=="R15") return result;
  rig.object.updateWorldMatrix(true,true);
  for(const side of ["Left","Right"]) for(const part of ["LowerLeg","Foot"]){
    const joint=side+part, bone=rig.bones[joint];
    const {center,size}=rig.body.parts.find(p=>p.bone===joint);
    const bind=rig.body.bind.find(b=>b.name===joint);
    const transform=bone.matrixWorld.clone().multiply(cframeToMatrix(bind).invert());
    const point=(x,y,z)=>new THREE.Vector3(
      center[0]+x*size[0],center[1]+y*size[1],center[2]+z*size[2]
    ).applyMatrix4(transform);
    const points=[point(0,0,0),point(0,-.5,0)];
    for(const x of [-.5,.5]) for(const z of [-.5,.5]) for(const y of [-.5,.5])
      points.push(point(x,y,z));
    result.push({side,joint,points});
  }
  return result;
}

/**
 * BlockRig extra. After groundRig with ON_SEAT and before reaching for props,
 * slide an R15 rig toward a straight seat edge until shins and boots clear it.
 * edge is a world point on the lip, normal points outward horizontally.
 * Preserve hip support. A negative final gap needs a different pose.
 * Distances are world studs. Use fix:false to measure without moving.
 */
export function fitSeat(rig,{edge,normal,clearance=.04,fix=true}){
  const contact=rig.object.userData.contact;
  if(!contact?.seated || rig.rigType!=="R15") throw new Error("Expected a seated R15 rig");
  const n=new THREE.Vector3(normal.x,0,normal.z);
  if(![edge.x,edge.z,n.x,n.z,clearance].every(Number.isFinite)||!n.lengthSq()||clearance<0)
    throw new RangeError("Expected a seat edge, outward normal and nonnegative clearance");
  n.normalize();
  const distance=p=>(p.x-edge.x)*n.x+(p.z-edge.z)*n.z;
  const gap=Math.min(...seatedLegs(rig).flatMap(l=>l.points.map(distance)));
  const available=-distance(rig.jointPosition("LowerTorso"))-.08;
  const moved=fix ? Math.max(0,Math.min(clearance-gap,available)) : 0;
  if(moved>1e-8){
    const root=rig.object, target=root.getWorldPosition(new THREE.Vector3()).addScaledVector(n,moved);
    root.position.copy(root.parent ? root.parent.worldToLocal(target) : target);
    root.updateMatrixWorld(true);
    contact.x+=n.x*moved;
    contact.z+=n.z*moved;
  }
  return {gap:gap+moved,moved};
}
