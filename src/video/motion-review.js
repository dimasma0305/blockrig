// Offline staging diagnostics. Capture from the final scene pose and compare
// samples after rendering, since tabs can draw frames in any order.
// https://create.roblox.com/docs/reference/engine/classes/Motor6D#Transform
// https://create.roblox.com/docs/reference/engine/classes/IKControl#EndEffector
// https://create.roblox.com/docs/reference/engine/classes/Camera#CFrame
import * as THREE from "three";
import {cframeToMatrix} from "../cframe.js";
import {limbTargets, solveLimb} from "./limb.js";

const vec=()=>new THREE.Vector3();
const round=v=>Math.round(v*100000)/100000;
const array=v=>v.toArray().map(round);
const deg=180/Math.PI;
const rest=new WeakMap();
function bind(body){
  if(rest.has(body)) return rest.get(body);
  const world={},local={};
  for(const part of body.bind){
    const q=new THREE.Quaternion().setFromRotationMatrix(cframeToMatrix(part));
    world[part.name]=q;
    local[part.name]=part.parent ? world[part.parent].clone().invert().multiply(q) : q;
  }
  local.Neck=world[body.neck.parent].clone().invert();
  const result={world,local};
  rest.set(body,result);
  return result;
}

// Keep the actual reached point (even on a short reach). A correction which
// cannot keep that point or would clip the floor is rolled back.
function adjust(rig, side, hand, bone, rest, weight, constraint){
  const before=bone.quaternion.clone();
  const point=constraint?.offset;
  const grip=point && bone.localToWorld(point.clone());
  bone.quaternion.slerp(rest,weight);
  if(grip){
    const arm=rig.bones[side+"UpperArm"], elbow=rig.bones[side+"LowerArm"];
    const shoulderQ=arm.quaternion.clone(), elbowQ=elbow.quaternion.clone();
    const bend=elbow.getWorldPosition(vec()).sub(arm.getWorldPosition(vec()));
    solveLimb(arm,elbow,bone,grip,null,bend,point);
    const elbowAngle=bind(rig.body).local[elbow.name].angleTo(elbow.quaternion)*deg;
    if(elbowAngle<=limits[elbow.name] && bone.localToWorld(point.clone()).distanceTo(grip)<1e-4) return true;
    arm.quaternion.copy(shoulderQ);
    elbow.quaternion.copy(elbowQ);
  }else if(!hand){
    const contact=rig.object.userData.contact;
    const ground=constraint?.ground ?? (contact?.seated ? undefined : contact?.ground);
    if(ground===undefined) return true;
    const part=rig.body.parts.find(p=>p.bone===bone.name);
    const joint=rig.body.bind.find(b=>b.name===bone.name);
    const inverse=bind(rig.body).world[bone.name].clone().invert();
    let bottom=Infinity;
    for(const x of [-.5,.5]) for(const z of [-.5,.5]){
      const corner=vec().fromArray(part.center).sub(vec().fromArray(joint.pos))
        .add(new THREE.Vector3(x*part.size[0],-.5*part.size[1],z*part.size[2]));
      bottom=Math.min(bottom,bone.localToWorld(corner.applyQuaternion(inverse)).y);
    }
    if(bottom>=ground-.001) return true;
  }else return true;
  bone.quaternion.copy(before);
  rig.object.updateMatrixWorld(true);
  return false;
}

/**
 * BlockRig extra. Run once after posing, contact IK and visual refinement.
 * Like Motor6D.Transform, measure rotation relative to the joint's bind frame.
 * Limits are artistic tolerances in degrees. Keep explicit orientations and
 * stance locked. Use fix:false to inspect the incoming pose without editing it.
 * https://create.roblox.com/docs/reference/engine/classes/Motor6D#Transform
 * https://create.roblox.com/docs/reference/engine/classes/IKControl#EndEffector
 */
export function refineLimbs(people,{wrist=55,ankle=60,fix=true,locked}={}){
  if(![wrist,ankle].every(v=>Number.isFinite(v)&&v>=0&&v<=180))
    throw new RangeError("Expected wrist and ankle limits in degrees from 0 to 180");
  const rows=[];
  for(const {name:who,rig} of people){
    if(!rig.object.visible || rig.rigType!=="R15") continue;
    const {local}=bind(rig.body),targets=limbTargets(rig);
    rig.object.updateWorldMatrix(true,true);
    for(const side of ["Left","Right"]) for(const part of ["Hand","Foot"]){
      const what=side+part, hand=part==="Hand", limit=hand?wrist:ankle;
      const bone=rig.bones[what], rest=local[what], constraint=targets[what];
      const angle=()=>rest.angleTo(bone.quaternion)*deg;
      const before=angle();
      if(!Number.isFinite(before)) throw new RangeError("Invalid rotation for "+who+" "+what);
      let status="ok";
      if(before>limit+1e-5){
        if(constraint?.fixed || locked?.(who,what)) status="protected";
        else {
          // Fade to neutral before the shortest-arc axis flips at 180 degrees.
          const weight=Math.max(1-limit/before,Math.min(1,(before-120)/50));
          status=fix && adjust(rig,side,hand,bone,rest,weight,constraint)?"fixed":"review";
        }
      }
      const pos=rig.object.worldToLocal(bone.getWorldPosition(vec()));
      rows.push({who,what,status,before:round(before),after:round(angle()),pos:array(pos),rotation:array(bone.quaternion)});
    }
  }
  return rows;
}

// Broad animation review limits in degrees, independent of physics constraints.
const limits={Neck:100,UpperTorso:105,LeftLowerArm:168,RightLowerArm:168,
  LeftLowerLeg:165,RightLowerLeg:165,LeftFoot:110,RightFoot:110};

/** BlockRig extra. A JSON-safe sample of a fully posed scene. Supply an angle
 * ID at hard cuts, optional hand contacts in world studs and joint limits in
 * degrees. Foot targets come from walkCycle().plant with audit enabled. */
export function motionSample(camera,people,{hands=[],angle="",jointLimits=limits,limbs}={}){
  if(Object.values(jointLimits).some(limit=>!Number.isFinite(limit) || limit<0 || limit>180))
    throw new RangeError("Expected joint limits in degrees from 0 to 180");
  const feet=[],issues=[],names=new Map();
  let joints=0,extent=0;
  const pos=camera.getWorldPosition(vec()), rotation=camera.getWorldQuaternion(new THREE.Quaternion());
  const cameraView={pos:array(pos),rotation:array(rotation),fov:round(camera.fov)};
  if(![...cameraView.pos,...cameraView.rotation,camera.fov].every(Number.isFinite) || camera.fov<=0 || camera.fov>=180)
    throw new RangeError("Expected a finite perspective camera");
  for(const {rig,name} of people){
    if(!rig.object.visible) continue;
    names.set(name,rig);
    rig.object.updateWorldMatrix(true,true);
    const {local}=bind(rig.body);
    for(const [joint,limit] of Object.entries(jointLimits)){
      const bone=joint==="Neck" ? rig.neck : rig.bones[joint];
      if(!bone || !local[joint]) continue;
      joints++;
      const value=local[joint].angleTo(bone.quaternion)*deg;
      if(!Number.isFinite(value) || value>limit)
        issues.push({kind:"joint-extreme",who:name,what:joint,amount:round(value)});
    }
    const head=rig.neck.getWorldPosition(vec()), ndc=head.clone().project(camera);
    if(Math.abs(ndc.x)<=1 && Math.abs(ndc.y)<=1 && Math.abs(ndc.z)<=1){
      const depth=-head.applyMatrix4(camera.matrixWorldInverse).z;
      extent=Math.max(extent,1.2*rig.object.scale.y*camera.projectionMatrix.elements[5]/(2*depth));
    }
    for(const {joint,id,target} of rig.object.userData.contact?.plants??[]){
      const foot=rig.bones[joint].getWorldPosition(vec());
      if(![...foot.toArray(),...target.toArray()].every(Number.isFinite))
        throw new RangeError("Invalid stance for "+name+" "+joint);
      feet.push({who:name,what:joint,id,pos:array(foot),target:array(target)});
    }
  }
  for(const {who,side,target,contact,tolerance=.05} of hands){
    if(!Number.isFinite(tolerance) || tolerance<0) throw new RangeError("Expected a nonnegative contact tolerance");
    const rig=names.get(who), name=side+"Hand", bone=rig?.bones[name];
    if(!bone){
      issues.push({kind:"hand-miss",who,what:name});
      continue;
    }
    const restPoint=contact ? contact.clone().add(vec().fromArray(rig.partCFrame(name).pos))
      : vec().fromArray(rig.bodyAttachments[side+"GripAttachment"].pos);
    const joint=rig.body.bind.find(b=>b.name===name);
    const offset=restPoint.sub(vec().fromArray(joint.pos)).applyQuaternion(bind(rig.body).world[name].clone().invert());
    const distance=bone.localToWorld(offset).distanceTo(target);
    if(!Number.isFinite(distance) || distance>tolerance)
      issues.push({kind:"hand-miss",who,what:name,amount:round(distance)});
  }
  // A final body clearance pass may have moved the shoulder or hip since
  // refineLimbs. Measure the rendered position, keeping its bend diagnostics.
  const sampled=limbs?.map(row=>{
    const rig=names.get(row.who), bone=rig?.bones[row.what];
    return bone ? {...row,pos:array(rig.object.worldToLocal(bone.getWorldPosition(vec())))} : row;
  });
  return {angle,camera:cameraView,extent:round(extent),issues,feet,joints,hands:hands.length,...(limbs && {limbs:sampled})};
}

const rotation=v=>new THREE.Quaternion().fromArray(v).normalize();
const position=v=>vec().fromArray(v);
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];

/** BlockRig extra. Compare stance positions, review alternating lens jitter
 * and warn on three nearly identical setups. Limits are artistic tolerances
 * in studs and degrees. Each record is {frame,shot,motion:motionSample(...)}. */
export function reviewMotion(samples,{fps=60,slide=.055,gap=.065,shake=2}={}){
  if(![fps,slide,gap,shake].every(v=>Number.isFinite(v)&&v>0))
    throw new RangeError("Expected positive frame rate and review tolerances");
  const rows=[...samples].sort((a,b)=>a.frame-b.frame);
  const issues=[],warnings=[],takes=[];
  const limbs={checked:0,fixed:0,protected:0,review:0,events:[]};
  let joints=0,hands=0,feet=0,comparisons=0,maxSlide=0,maxGap=0,maxShake=0;
  for(const row of rows){
    const {frame,shot,motion:m}=row;
    if(!m) throw new Error("Missing motion sample at "+frame);
    const prev=takes.at(-1);
    if(!prev || prev[0].shot!==shot || prev[0].motion.angle!==m.angle) takes.push([]);
    takes.at(-1).push(row);
    joints+=m.joints;hands+=m.hands;feet+=m.feet.length;
    for(const issue of m.issues) issues.push({frame,shot,...issue});
    for(const {who,what,status,before,after} of m.limbs??[]){
      limbs.checked++;
      if(status==="ok") continue;
      limbs[status]++;
      limbs.events.push({frame,shot,who,what,status,before,after});
      if(status==="review") warnings.push({kind:"limb-bend",frame,shot,who,what,amount:after});
    }
  }
  const shots=[];
  for(const take of takes){
    const first=take[0],{shot,frame}=first,stances=new Map();
    for(const [i,row] of take.entries()){
      // Inspect local motion, independent of camera cuts and root travel.
      // Only compare dense samples. Sparse stills cannot establish a one-frame jump.
      const previous=take[i-1],dtSeconds=previous && (row.frame-previous.frame)/fps;
      if(dtSeconds>0 && dtSeconds<=1/24){
        for(const limb of row.motion.limbs??[]){
          const {who,what}=limb;
          const prev=previous.motion.limbs?.find(l=>l.who===who && l.what===what);
          if(!prev) continue;
          const degrees=rotation(prev.rotation).angleTo(rotation(limb.rotation))*deg;
          const studs=position(prev.pos).distanceTo(position(limb.pos));
          const warn=(kind,amount)=>warnings.push({kind,frame:row.frame,shot,who,what,amount:round(amount)});
          if(degrees>Math.max(35,2400*dtSeconds)) warn("limb-turn",degrees);
          if(studs>Math.max(.4,30*dtSeconds)) warn("limb-jump",studs);
        }
      }
      for(const {who,what,pos,id,target} of row.motion.feet){
        const p=position(pos),offset=p.clone().sub(position(target)),key=JSON.stringify([who,what,id]);
        const flag=(kind,amount)=>issues.push({frame:row.frame,shot,who,what,kind,amount:round(amount)});
        maxGap=Math.max(maxGap,Math.abs(offset.y));
        if(Math.abs(offset.y)>gap) flag(offset.y>0?"foot-float":"foot-clip",Math.abs(offset.y));
        if(Math.hypot(offset.x,offset.z)>gap) flag("foot-miss",Math.hypot(offset.x,offset.z));
        if(!stances.has(key)){stances.set(key,p);continue;}
        comparisons++;
        const a=stances.get(key),travel=Math.hypot(p.x-a.x,p.z-a.z);
        maxSlide=Math.max(maxSlide,travel);
        if(travel>slide) flag("foot-slide",travel);
      }
      if(i<3) continue;
      const window=take.slice(i-3,i+1);
      const dt=window[1].frame-window[0].frame;
      if(dt<=0 || dt/fps>.125 || window.some((s,k)=>k && s.frame-window[k-1].frame!==dt)) continue;
      // Two substantial direction reversals across three moves distinguish
      // vibration from a single impact or a steady fast tracking move.
      const cams=window.map(r=>r.motion.camera);
      const changes=cams.slice(1).map((b,k)=>{
        const a=cams[k],q=rotation(a.rotation).invert().multiply(rotation(b.rotation));
        return vec().set(q.x,q.y,q.z).multiplyScalar(Math.sign(q.w)*2*deg);
      });
      const reversal=list=>list.slice(1).every((v,k)=>v.dot(list[k])<-.6*v.length()*list[k].length());
      const travel=cams.slice(1).map((b,k)=>position(b.pos).sub(position(cams[k].pos)));
      const jitter=reversal(changes)?Math.min(...changes.map(v=>v.length())):0;
      const shift=reversal(travel)?Math.min(...travel.map(v=>v.length())):0;
      maxShake=Math.max(maxShake,jitter);
      if(jitter>shake || shift>.35) issues.push({kind:"camera-shake",frame:row.frame,shot,who:"camera",
        what:jitter>shake?"degrees":"studs",amount:round(jitter>shake?jitter:shift)});
    }
    const mid=take[Math.floor(take.length/2)].motion.camera;
    const current={shot,frame,angle:first.motion.angle,fov:median(take.map(r=>r.motion.camera.fov)),
      extent:median(take.map(r=>r.motion.extent)),pos:mid.pos,rotation:mid.rotation};
    const similar=s=>Math.abs(s.fov-current.fov)<4 && Math.abs(s.extent-current.extent)<.025 &&
      position(s.pos).distanceTo(position(mid.pos))<2 && rotation(s.rotation).angleTo(rotation(mid.rotation))*deg<8;
    if(shots.length>=2 && shots.slice(-2).every(similar))
      warnings.push({kind:"repeated-framing",shot,frame,who:"camera",what:"three similar angles"});
    shots.push(current);
  }
  return {frames:rows.length,joints,hands,feet,limbs,comparisons,maxSlide:round(maxSlide),maxGap:round(maxGap),maxShake:round(maxShake),shots,issues,warnings};
}
