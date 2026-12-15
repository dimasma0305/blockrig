// BlockRig extra. Posed BasePart.Size boxes and BallSocketConstraint proxies.
// https://create.roblox.com/docs/reference/engine/classes/BasePart#Size
// https://create.roblox.com/docs/reference/engine/classes/BallSocketConstraint
import {Matrix4,Quaternion,Vector3} from "three";
import {cframeToMatrix} from "../cframe.js";
import {samplePhysics} from "./playback.js";

function descriptors(rig){
  const parts=rig.body.parts.map(({bone:name,size,center})=>{
    const bind=rig.body.bind.find(b=>b.name===name);
    const local=cframeToMatrix(bind).invert().multiply(new Matrix4().makeTranslation(...center));
    return {name,parent:bind.parent,bone:rig.bones[name],size,local};
  });
  const head=rig.headBounds();
  if(!head.isEmpty()){
    const c=head.getCenter(new Vector3());
    const local=rig.head.matrix.clone().multiply(new Matrix4().makeTranslation(c.x,c.y,c.z));
    parts.push({name:"Head",parent:rig.body.neck.parent,bone:rig.neck,size:head.getSize(new Vector3()).toArray(),local});
  }
  return parts;
}

/** Capture after posing, reaching, grounding and clearance. Return detached world data. */
export function captureBody(rig){
  rig.object.updateWorldMatrix(true,true);
  const out={};
  for(const {name,parent,bone,size,local} of descriptors(rig)){
    const m=bone.matrixWorld.clone().multiply(local);
    const p=new Vector3(),q=new Quaternion(),scale=new Vector3();
    m.decompose(p,q,scale);
    out[name]={p:p.toArray(),q:q.toArray(),size:scale.multiply(new Vector3().fromArray(size)).toArray(),
      pivot:bone.getWorldPosition(new Vector3()).toArray(),parent};
  }
  return out;
}

function anchor(frame,world){
  return new Vector3().fromArray(world).sub(new Vector3().fromArray(frame.p))
    .applyQuaternion(new Quaternion().fromArray(frame.q).invert()).toArray();
}

/** Drive a kinematic actor from sample(t), or release the initial pose as
 * a ragdoll. BlockRig extra limbLimits replaces R15 elbow/knee ball
 * sockets with hinges in the captured bend plane. */
export function physicsActor(id,sample,{ragdoll=false,group=1,density=1,limbLimits=false}={}){
  if(!Number.isInteger(group)||group<1||group>15)throw new RangeError("Actor group must be 1..15");
  let time=0,frame=sample(0);
  const at=t=>{
    if(time!==t){frame=sample(t);time=t;}
    return frame;
  };
  const bodies=[],joints=[];
  const bit=1<<group,groups=((bit<<16)|(0xffff^bit))>>>0;
  for(const [name,part] of Object.entries(frame)){
    const key=id+"."+name;
    // Animated proxies can overlap intentionally. A released ragdoll needs
    // non-neighbor self contacts so its wrists cannot pass through its trunk.
    const shape={id:key,size:part.size,density,groups:ragdoll?0xffffffff:groups,p:part.p,q:part.q};
    if(!ragdoll)shape.pose=t=>at(t)[name];
    bodies.push(shape);
    if(ragdoll && frame[part.parent]){
      const parent=frame[part.parent];
      const link={a:id+"."+part.parent,b:key,anchorA:anchor(parent,part.pivot),anchorB:anchor(part,part.pivot)};
      if(limbLimits&&/^(Left|Right)Lower(Arm|Leg)$/.test(name)){
        // The captured relative rotation is the zero of this hinge. Estimate
        // existing flexion by extracting the signed twist about local X.
        const q=new Quaternion().fromArray(parent.q).invert().multiply(new Quaternion().fromArray(part.q));
        const flex=2*Math.atan2(q.w<0?-q.x:q.x,Math.abs(q.w))*180/Math.PI;
        const [min,max]=name.endsWith("Leg")?[-140,0]:[0,140];
        joints.push({...link,type:"HingeConstraint",axis:[1,0,0],fromPose:true,
          limits:[Math.min(0,min-flex),Math.max(0,max-flex)]});
      }else joints.push({...link,type:"BallSocketConstraint"});
    }
  }
  return {bodies,joints};
}

/** Set a dedicated ragdoll rig from world transforms. Parents must be applied first.
 * Keep the actor's scale fixed from capture through playback. */
export function applyRagdoll(rig,id,clip,seconds){
  rig.object.updateWorldMatrix(true,true);
  const parts=descriptors(rig);
  const byName=new Map(parts.map(p=>[p.name,p]));
  function put(part){
    if(!byName.delete(part.name))return;
    if(byName.has(part.parent))put(byName.get(part.parent));
    const {p,q}=samplePhysics(clip,id+"."+part.name,seconds);
    const bone=part.bone;
    const world=new Matrix4().compose(new Vector3().fromArray(p),new Quaternion().fromArray(q),
      bone.getWorldScale(new Vector3())).multiply(part.local.invert());
    const local=bone.parent.matrixWorld.clone().invert().multiply(world);
    local.decompose(bone.position,bone.quaternion,bone.scale);
    bone.updateMatrixWorld(true);
  }
  for(const part of parts)put(part);
}
