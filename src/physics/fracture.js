// BlockRig extra. Brittle fracture along authored seams between rigid pieces.
// Estimate reaction force across a cut from the child subtree's change in
// momentum minus external impulses. Optionally estimate moment stress
// with an effective section modulus. Ignores contact friction and crack tips.
import {Vector3,Quaternion} from "three";

// Spin in the world frame, plus orbital angular momentum about the origin.
function angular(body,linear){
  const axes=new Quaternion().copy(body.rotation())
    .multiply(new Quaternion().copy(body.principalInertiaLocalFrame()));
  const spin=new Vector3().copy(body.angvel()).applyQuaternion(axes.clone().invert())
    .multiply(body.principalInertia()).applyQuaternion(axes);
  return spin.add(new Vector3().copy(body.worldCom()).cross(linear));
}

export function fractureMonitor(world,entries,links,gravity,hz){
  const broken=[],seams=[];
  const outgoing=new Map(),parents=new Set();
  for(const link of links){
    const {spec:s}=link;
    if(!outgoing.has(s.a))outgoing.set(s.a,[]);
    outgoing.get(s.a).push(link);
    if(s.breakStress==null)continue;
    if(s.type!=="WeldConstraint"||![s.area,s.breakStress].every(x=>Number.isFinite(x)&&x>0))
      throw new Error("Breakable welds require positive area and breakStress");
    if(s.sectionModulus!=null&&(!Number.isFinite(s.sectionModulus)||s.sectionModulus<=0))
      throw new RangeError("Expected positive section modulus");
    const report={a:s.a,b:s.b,peak:0,time:null};
    seams.push({...link,report});
  }
  if(!seams.length)return null;
  // Restrict breakable assemblies to oriented trees. Parallel load paths
  // require the individual constraint reactions, not a net force estimate.
  const children=new Set();
  function validate(id){
    if(!entries.get(id).body.isDynamic())throw new Error("A breakable seam needs dynamic children");
    if(children.has(id))return;
    children.add(id);
    for(const link of outgoing.get(id)??[])validate(link.spec.b);
  }
  for(const {spec} of seams)validate(spec.b);
  for(const {spec} of links)if(children.has(spec.b)){
    if(parents.has(spec.b))throw new Error("Ambiguous fracture load path");
    parents.add(spec.b);
  }
  for(const id of children){
    const seen=new Set();
    let key=id;
    while(children.has(key)){
      if(seen.has(key))throw new Error("Cyclic fracture load path");
      seen.add(key);
      key=links.find(l=>l.spec.b===key)?.spec.a;
    }
  }
  const initial=new Map(),spin=new Map();
  const moments=seams.some(({spec})=>spec.sectionModulus!=null);
  return {
    reports:seams.map(s=>s.report),
    begin(){
      for(const id of children){
        const body=entries.get(id).body;
        // Forces are persistent in Rapier, impulses are already in linvel.
        const predicted=new Vector3().copy(body.linvel()).multiplyScalar(body.mass());
        predicted.y-=gravity*body.mass()/hz;
        predicted.addScaledVector(body.userForce(),1/hz);
        if(moments)spin.set(id,angular(body,predicted).addScaledVector(body.userTorque(),1/hz));
        initial.set(id,predicted);
      }
    },
    moments,
    contact(a,b,normal,impulse,point){
      initial.get(a)?.addScaledVector(normal,-impulse);
      initial.get(b)?.addScaledVector(normal,impulse);
      if(moments&&point){
        const moment=new Vector3().copy(point).cross(normal);
        spin.get(a)?.addScaledVector(moment,-impulse);
        spin.get(b)?.addScaledVector(moment,impulse);
      }
    },
    end(time){
      const cache=new Map();
      function reaction(id){
        if(cache.has(id))return cache.get(id);
        const body=entries.get(id).body;
        const linear=new Vector3().copy(body.linvel()).multiplyScalar(body.mass());
        const moment=moments?angular(body,linear).sub(spin.get(id)):null;
        linear.sub(initial.get(id));
        for(const child of outgoing.get(id)??[])if(!child.released){
          const sub=reaction(child.spec.b);
          linear.add(sub.linear);
          if(moment)moment.add(sub.moment);
        }
        const result={linear,moment};
        cache.set(id,result);
        return result;
      }
      for(const {spec,report,joint} of seams){
        if(report.time!==null)continue;
        const {linear,moment}=reaction(spec.b);
        let stress=linear.length()*hz/spec.area;
        if(spec.sectionModulus!=null){
          const body=entries.get(spec.b).body;
          const pivot=new Vector3().copy(joint.anchor2()).applyQuaternion(new Quaternion().copy(body.rotation())).add(body.translation());
          stress+=moment.clone().sub(pivot.cross(linear)).length()*hz/spec.sectionModulus;
        }
        report.peak=Math.max(report.peak,stress);
        if(stress>spec.breakStress){
          report.time=time;
          broken.push(joint);
        }
      }
      for(const joint of broken){
        links.find(l=>l.joint===joint).released=true;
        world.removeImpulseJoint(joint,true);
      }
      broken.length=0;
    }
  };
}
