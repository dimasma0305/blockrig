// BlockRig extra. Offline approximation using a caller-supplied Rapier 3D world.
// https://create.roblox.com/docs/reference/engine/classes/Workspace#Gravity
// https://create.roblox.com/docs/physics/assemblies
// https://create.roblox.com/docs/reference/engine/datatypes/PhysicalProperties
// https://rapier.rs/docs/user_guides/javascript/rigid_bodies/
import {Vector3,Quaternion} from "three";
import {createSurface} from "./soft.js";
import {fractureMonitor} from "./fracture.js";

const zero=[0,0,0], identity=[0,0,0,1];
function tuple(a,n){
  if(!Array.isArray(a)||a.length!==n||!a.every(Number.isFinite)) throw new RangeError("Expected "+n+" finite components");
  return a;
}
const vec=a=>new Vector3().fromArray(tuple(a,3));
const xyz=v=>tuple([v.x,v.y,v.z],3);
function rotation(q=identity){
  const r=new Quaternion().fromArray(tuple(q,4));
  if(r.lengthSq()<1e-12)throw new RangeError("Zero rotation");
  return r.normalize();
}
function positive(n,name,min=0,max=Infinity){
  if(!Number.isFinite(n)||n<min||n>max)throw new RangeError("Invalid "+name);
  return n;
}

function createBody(R,world,spec){
  const {id,pose,anchored=false,velocity=zero,angularVelocity=zero}=spec;
  if(!id||typeof id!=="string"||anchored&&pose)throw new Error("Expected named body with one motion mode");
  const start=pose?pose(0):spec;
  const desc=anchored?R.RigidBodyDesc.fixed():pose?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic();
  desc.setTranslation(...tuple(start.p??zero,3)).setRotation(rotation(start.q))
    .setLinvel(...tuple(velocity,3)).setAngvel(vec(angularVelocity)).setCcdEnabled(spec.ccd??true);
  const body=world.createRigidBody(desc);
  const shapes=spec.parts??[spec];
  if(!shapes.length)throw new Error("Empty assembly "+id);
  const colliders=shapes.map(shape=>{
    const {size,radius,offset=zero,orientation,density=1,mass,elasticity=0,friction=.5,staticFriction=friction}=shape;
    if(!!size===(radius!=null))throw new Error("Set exactly one size or radius on "+id);
    const d=size?R.ColliderDesc.cuboid(...tuple(size,3).map(s=>positive(s,"size",1e-6)/2)):
      R.ColliderDesc.ball(positive(radius,"radius",1e-6));
    d.setTranslation(...tuple(offset,3)).setRotation(rotation(orientation))
      .setFriction(positive(staticFriction,"static friction",positive(friction,"friction")))
      .setRestitution(positive(elasticity,"elasticity",0,1));
    if(mass!=null)d.setMass(positive(mass,"mass",1e-8));
    else d.setDensity(positive(density,"density",1e-8));
    if(spec.groups!=null)d.setCollisionGroups(spec.groups);
    const collider=world.createCollider(d,body);
    return {collider,friction,staticFriction};
  });
  return {body,spec,colliders};
}

// https://create.roblox.com/docs/physics/mechanical-constraints
// The anchors are local attachment positions. The hinge axis is local to
// both bodies. Preserve initial relative orientation on a weld.
function connect(R,world,entries,s){
  const a=entries.get(s.a)?.body,b=entries.get(s.b)?.body;
  if(!a||!b||a===b)throw new Error("Invalid joint endpoints "+s.a+" / "+s.b);
  const u=vec(s.anchorA??zero),v=vec(s.anchorB??zero),J=R.JointData;
  let data;
  switch(s.type){
    case "WeldConstraint":{
      const rel=new Quaternion().copy(b.rotation()).invert().multiply(new Quaternion().copy(a.rotation()));
      data=J.fixed(u,rotation(),v,rel);
      break;
    }
    case "HingeConstraint":{
      const axis=vec(s.axis??[1,0,0]);
      if(axis.lengthSq()<1e-10)throw new RangeError("Zero hinge axis");
      data=J.revolute(u,v,axis.normalize());
      break;
    }
    case "BallSocketConstraint":data=J.spherical(u,v);break;
    case "SpringConstraint":data=J.spring(positive(s.freeLength,"free length"),positive(s.stiffness,"stiffness"),positive(s.damping,"damping"),u,v);break;
    case "RopeConstraint":data=J.rope(positive(s.length,"rope length",1e-6),u,v);break;
    default:throw new Error("Unknown constraint "+s.type);
  }
  const joint=world.createImpulseJoint(data,a,b,true);
  if(s.type==="HingeConstraint"&&s.fromPose){
    const frame=new Quaternion().copy(b.rotation()).invert()
      .multiply(new Quaternion().copy(a.rotation())).multiply(new Quaternion().copy(joint.frameX1()));
    joint.setFrameX2(frame);
  }
  joint.setContactsEnabled(s.collide??false);
  if(s.limits){
    const [lo,hi]=tuple(s.limits,2);
    if(s.type!=="HingeConstraint"||lo>hi)throw new Error("Invalid hinge limits");
    joint.setLimits(lo*Math.PI/180,hi*Math.PI/180);
  }
  return joint;
}

function read(body,prev,hz){
  if(!body.isEnabled())throw new Error("Solver disabled a body. Check the joint frames and loads.");
  const p=xyz(body.translation()),r=body.rotation(),v=xyz(body.linvel());
  return {p,q:tuple([r.x,r.y,r.z,r.w],4),v,w:xyz(body.angvel()),
    a:prev?v.map((x,i)=>(x-prev.v[i])*hz):[0,0,0],com:xyz(body.worldCom())};
}

// Use post-solve point velocities to select grip for the next tick. Rapier
// combines coefficients by averaging. This is an approximation of dry friction,
// not Roblox's material weighting. A rolling contact has near-zero slip.
function contacts(world,owners,time,events,fracture){
  const slip=new Set();
  for(const [handle,{collider:c,spec}] of owners){
    world.contactPairsWith(c,d=>{
      if(handle>=d.handle||!owners.has(d.handle))return;
      const other=owners.get(d.handle);
      world.contactPair(c,d,(m,flipped)=>{
        let impulse=0;
        for(let i=0;i<m.numContacts();i++)impulse+=m.contactImpulse(i);
        if(impulse<=0)return;
        const point=m.numSolverContacts()?m.solverContactPoint(0):null;
        if(fracture?.moments){
          const first=flipped?d:c;
          for(let i=0;i<m.numContacts();i++){
            const local=m.localContactPoint1(i);
            const at=local?new Vector3().copy(local).applyQuaternion(new Quaternion().copy(first.rotation()))
              .add(first.translation()):point;
            fracture.contact(spec.id,other.spec.id,m.normal(),(flipped?-1:1)*m.contactImpulse(i),at);
          }
        }else fracture?.contact(spec.id,other.spec.id,m.normal(),flipped?-impulse:impulse);
        if(point){
          const normal=m.normal();
          const relative=new Vector3().copy(c.parent().velocityAtPoint(point)).sub(d.parent().velocityAtPoint(point));
          relative.addScaledVector(normal,-relative.dot(normal));
          if(relative.length()>.025){slip.add(handle);slip.add(d.handle);}
        }
        events.push({time,a:spec.id,b:other.spec.id,impulse,...(point&&{point:xyz(point)})});
      });
    });
  }
  for(const [handle,{collider,friction,staticFriction}] of owners){
    if(friction!==staticFriction)collider.setFriction(slip.has(handle)?friction:staticFriction);
  }
}

function push(body,{impulse,point,angularImpulse,force,torque}){
  const at=point&&vec(point);
  if(impulse)at?body.applyImpulseAtPoint(vec(impulse),at,true):body.applyImpulse(vec(impulse),true);
  if(angularImpulse)body.applyTorqueImpulse(vec(angularImpulse),true);
  if(force)at?body.addForceAtPoint(vec(force),at,true):body.addForce(vec(force),true);
  if(torque)body.addTorque(vec(torque),true);
}

/**
 * BlockRig extra. Bake a JSON-safe motion clip in studs and seconds. Call
 * once in production tooling with initialized Rapier, never per rendered frame.
 * pose(t) is a kinematic driver. loads(t,state) supplies world-space forces
 * for this tick only. Impulses take effect on the first tick at or after time.
 */
export function bakePhysics(R,{duration,hz=120,gravity=196.2,bodies=[],joints=[],impulses=[],soft=[],quality=joints.length?"high":"standard"}){
  if(!["standard","high"].includes(quality))throw new RangeError("Invalid physics quality");
  if(!Number.isSafeInteger(hz)||hz<1||hz>2000)throw new RangeError("Invalid simulation frequency");
  const steps=Math.ceil(positive(duration,"duration")*hz);
  const world=new R.World(new Vector3(0,-positive(gravity,"gravity"),0));
  const entries=new Map(),owners=new Map(),events=[],schedule=new Map();
  const tracks=Object.create(null),properties=Object.create(null);
  try{
    world.timestep=1/hz;
    if(quality==="high"){
      world.numSolverIterations=8;
      world.numInternalPgsIterations=2;
      world.maxCcdSubsteps=4;
    }
    for(const spec of bodies){
      if(entries.has(spec.id))throw new Error("Duplicate body "+spec.id);
      const entry=createBody(R,world,spec),{body}=entry;
      entries.set(spec.id,entry);
      for(const info of entry.colliders)owners.set(info.collider.handle,{...info,spec});
      tracks[spec.id]=[read(body,null,hz)];
      properties[spec.id]={mass:body.mass(),inertia:xyz(body.principalInertia()),center:xyz(body.localCom())};
    }
    const surfaces=Object.create(null);
    const deformations=soft.map(s=>{
      if(!s.id||surfaces[s.id]||entries.has(s.id))throw new Error("Missing or duplicate surface ID");
      const driver=createSurface(R,world,s);
      surfaces[s.id]=driver.track;
      return driver;
    });
    const links=joints.map(spec=>({spec,joint:connect(R,world,entries,spec)}));
    const fracture=fractureMonitor(world,entries,links,gravity,hz);
    for(const input of impulses){
      const e=entries.get(input.id);
      if(!e?.body.isDynamic())throw new Error("Impulse needs a dynamic body "+input.id);
      const tick=Math.ceil(positive(input.time,"impulse time")*hz);
      if(tick>=steps)throw new RangeError("Impulse outside simulated interval");
      if(!schedule.has(tick))schedule.set(tick,[]);
      schedule.get(tick).push(input);
    }
    for(let i=0;i<steps;i++){
      const time=(i+1)/hz;
      for(const d of deformations)d.advance(i/hz,time);
      for(const [id,{body,spec}] of entries){
        if(spec.pose){
          const target=spec.pose(time);
          body.setNextKinematicTranslation(vec(target.p));
          body.setNextKinematicRotation(rotation(target.q));
        }else if(spec.loads&&body.isDynamic()){
          body.resetForces(true);
          body.resetTorques(true);
          const loads=spec.loads(i/hz,tracks[id][i],properties[id],1/hz);
          for(const load of Array.isArray(loads)?loads:[loads])if(load)push(body,load);
        }
      }
      for(const input of schedule.get(i)??[])push(entries.get(input.id).body,input);
      fracture?.begin();
      world.step();
      for(const d of deformations)d.record();
      contacts(world,owners,time,events,fracture);
      fracture?.end(time);
      for(const [id,{body}] of entries)tracks[id].push(read(body,tracks[id][i],hz));
    }
    return {hz,steps,tracks,properties,events,surfaces,seams:fracture?.reports??[]};
  }finally{
    world.free();
  }
}
