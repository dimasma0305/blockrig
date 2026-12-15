// BlockRig extra. A fixed-topology deformable world-space render surface.
// Rapier 0.21 cloth/cuboid generators include the boundary nodes in each count.
import {BufferAttribute,Vector3} from "three";
import {framePair} from "./playback.js";
import {windAt} from "./fluids.js";

function vector(v){
  if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw new RangeError("Expected finite soft-body vector");
  return new Vector3().fromArray(v);
}
function vertices(body){
  const values=Array.from(body.meshVertices(0));
  if(!values.length||!values.every(Number.isFinite))throw new Error("Invalid deformable surface");
  return values;
}
// Integrate two-sided normal pressure on the deformed triangles. Split
// the resultant equally at the vertices to preserve its moment about the centroid.
function clothPressure(body,air){
  const {density,drag=1}=air;
  if(![density,drag].every(n=>Number.isFinite(n)&&n>=0))throw new RangeError("Invalid cloth air");
  const triangles=body.boundary();
  if(!triangles.length)throw new Error("Cloth surface requires triangles");
  const forces=Array.from({length:body.numParticles()},()=>new Vector3());
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),p=new Vector3(),wind=new Vector3();
  return (t,x,v)=>{
    for(const f of forces)f.set(0,0,0);
    for(let i=0;i<triangles.length;i+=3){
      const j=triangles[i],k=triangles[i+1],l=triangles[i+2];
      a.fromArray(x,3*j);b.fromArray(x,3*k);c.fromArray(x,3*l);
      p.copy(a).add(b).add(c).multiplyScalar(1/3);
      const normal=b.sub(a).cross(c.sub(a)),area=normal.length()*.5;
      if(area<1e-12)continue;
      normal.normalize();
      wind.fromArray(windAt(air,t,p.toArray()));
      for(const index of [j,k,l])wind.addScaledVector(a.fromArray(v,3*index),-1/3);
      const speed=wind.dot(normal);
      normal.multiplyScalar(density*drag*area*speed*Math.abs(speed)/6);
      forces[j].add(normal);forces[k].add(normal);forces[l].add(normal);
    }
    return forces;
  };
}
export function createSurface(R,world,s){
  const {kind,grid,mass=1,frequency=16,damping=.6,drag=.4,radius=.02}=s;
  if(!R.SoftBodyDesc)throw new Error("Deformable surfaces require Rapier with SoftBodyDesc");
  if(!["cloth","cushion"].includes(kind)||grid.length!==(kind==="cloth"?2:3)||
    !grid.every(n=>Number.isInteger(n)&&n>=2)||!Number.isSafeInteger(grid.reduce((a,b)=>a*b))||
    grid.reduce((a,b)=>a*b)>100000)throw new RangeError("Invalid soft-body grid");
  if(![mass,frequency,damping,drag,radius].every(n=>Number.isFinite(n)&&n>=0)||!mass||!frequency)
    throw new RangeError("Invalid soft-body material");
  const p=vector(s.p),D=R.SoftBodyDesc;
  let desc;
  if(kind==="cloth"){
    const u=vector(s.u),v=vector(s.v);
    if(!new Vector3().crossVectors(u,v).lengthSq())throw new RangeError("Degenerate cloth");
    desc=D.cloth(p,u.divideScalar(grid[0]-1),v.divideScalar(grid[1]-1),...grid);
  }else{
    const size=vector(s.size);
    if(Math.min(...size.toArray())<=0)throw new RangeError("Invalid cushion size");
    desc=D.cuboid(p,size.multiplyScalar(.5),...grid).setVolumePreservation(true);
  }
  desc.setMass(mass).setSoftness(frequency,damping).setLinearDamping(drag).setParticleRadius(radius);
  if(s.model && s.model!=="constraints"){
    if(kind!=="cushion"||!["neoHookean","corotational"].includes(s.model))
      throw new RangeError("FEM requires a volumetric cushion");
    const mat=R.SoftBodyMaterial.uniform(frequency,damping);
    mat.youngModulus=s.youngModulus??2500;
    mat.poissonRatio=s.poissonRatio??.32;
    mat.elasticDampingRatio=damping;
    if(!Number.isFinite(mat.youngModulus)||mat.youngModulus<=0||
      !(mat.poissonRatio>-.99&&mat.poissonRatio<.5))throw new RangeError("Invalid elastic material");
    desc.setMaterial(mat).setCellModel(s.model==="neoHookean"?R.SoftBodyCellModel.NeoHookean:
      R.SoftBodyCellModel.Corotational).setSolver(R.SoftBodySolver.Fem);
  }
  if(kind==="cloth")desc.setSelfContacts(s.selfContacts??true);
  const body=world.createSoftBody(desc);
  const count=body.numParticles(),pins=new Map();
  for(let i=0;i<count;i++){
    const rest=new Vector3().copy(body.particlePosition(i)).toArray();
    if(s.pin?.(rest,i)){
      pins.set(i,rest);
      body.setParticlePinned(i,true);
    }
  }
  const track={indices:Array.from(body.meshIndices(0)),frames:[vertices(body)]};
  const pressure=kind==="cloth"&&s.air?clothPressure(body,s.air):null;
  return {
    track,
    advance(t,next){
      if(s.target)for(const [i,rest] of pins)body.setParticleKinematicTarget(i,vector(s.target(next,rest,i)));
      if(!s.force&&!pressure)return;
      body.resetForces(true);
      const x=body.particlePositions(),v=body.particleVelocities();
      const air=pressure?.(t,x,v);
      for(let i=0;i<count;i++){
        if(pins.has(i))continue;
        const load=s.force?.(t,Array.from(x.subarray(3*i,3*i+3)),Array.from(v.subarray(3*i,3*i+3)),i);
        if(load||air)body.addParticleForce(i,(load?vector(load):new Vector3()).add(air?.[i]??new Vector3()),true);
      }
    },
    record(){track.frames.push(vertices(body));}
  };
}

/** BlockRig extra. Update a dedicated world-space BufferGeometry at any time.
 * Keep its mesh at the world origin, unscaled and unrotated. */
export function applySurface(clip,id,seconds,geometry){
  if(!Object.hasOwn(clip.surfaces,id))throw new Error("Missing surface "+id);
  const {indices,frames}=clip.surfaces[id];
  const [a,b,t]=framePair(clip,seconds),x=frames[a],y=frames[b];
  let position=geometry.getAttribute("position");
  if(!position||position.itemSize!==3||position.count!==x.length/3){
    position=new BufferAttribute(new Float32Array(x.length),3);
    geometry.setAttribute("position",position);
    geometry.deleteAttribute("normal");
  }
  if(!geometry.index||geometry.index.count!==indices.length||
    indices.some((v,i)=>geometry.index.getX(i)!==v))geometry.setIndex(indices);
  for(let i=0;i<x.length;i++)position.array[i]=x[i]+(y[i]-x[i])*t;
  position.needsUpdate=true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
