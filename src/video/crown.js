import * as THREE from "three";
import {clamp01, rng, smooth} from "./motion.js";

const turn = 2*Math.PI;

// Fold each point along the middle to give the two facets different reflections.
function coronet() {
  const vertices=[];
  const point=(a,r,h)=>[r*Math.sin(a),h,r*Math.cos(a)];
  const tri=(a,b,c)=>vertices.push(...a,...b,...c);
  for(let i=0;i<8;i++){
    const a=i*turn/8;
    const peak=point(a,.89,i%2 ? .48 : .64), ridge=point(a,.78,.08);
    for(const side of [-1,1]){
      const edge=a+side*turn/16;
      const valley=point(edge,.71,.165);
      const floor=point(edge,.68,0), base=point(a,.74,0);
      tri(peak,valley,ridge);
      tri(ridge,valley,floor);
      tri(ridge,floor,base);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * BlockRig extra. A suspended crown, cut stones, orbiting filaments and rising sparks.
 * Attach root to the scene and pass the head centre in world studs at each sample.
 * Art direction inspired by Beam.LightEmission and ParticleEmitter, not a simulation.
 * https://create.roblox.com/docs/reference/engine/classes/Beam#LightEmission
 * https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter
 */
export function victoryCrown({seed=41, color=0xffac16, jewel=0x00ffb2}={}) {
  const root=new THREE.Group(), crown=new THREE.Group();
  root.name="Victory crown";
  root.visible=false;
  root.userData.noCollide=true;
  root.add(crown);
  const gold=new THREE.MeshStandardMaterial({color,metalness:.72,roughness:.23,
    emissive:color,emissiveIntensity:.42,side:THREE.DoubleSide});
  const radiance=new THREE.MeshBasicMaterial({color:0xffdf80});
  const stone=new THREE.MeshStandardMaterial({color:jewel,emissive:jewel,emissiveIntensity:.72,roughness:.18});
  crown.add(new THREE.Mesh(coronet(),gold));
  const band=new THREE.Mesh(new THREE.TorusGeometry(.713,.045,6,32),radiance);
  band.rotation.x=Math.PI/2;
  crown.add(band);
  const oct=new THREE.OctahedronGeometry(1);
  const facets=new THREE.InstancedMesh(oct,stone,8), tips=new THREE.InstancedMesh(oct,radiance,8);
  const m=new THREE.Object3D();
  for(let i=0;i<8;i++){
    const a=i*turn/8;
    m.rotation.set(0,a,0);
    m.position.set(.796*Math.sin(a),.21,.796*Math.cos(a));
    m.scale.set(.077,.139,.056);
    m.updateMatrix();
    facets.setMatrixAt(i,m.matrix);
    m.position.set(.89*Math.sin(a),i%2?.49:.65,.89*Math.cos(a));
    m.scale.set(.043,.073,.043);
    m.updateMatrix();
    tips.setMatrixAt(i,m.matrix);
  }
  crown.add(facets,tips);
  const arcs=[0,1].map(i=>{
    const arc=new THREE.Mesh(new THREE.TorusGeometry(1,.007,5,56,.71*turn),radiance);
    arc.rotation.order="YXZ";
    root.add(arc);
    return arc;
  });
  const rand=rng(seed);
  const motes=Array.from({length:96},()=>({
    phase:rand(), angle:rand()*turn, speed:.13+rand()*.18, radius:1.43+rand()*1.56, size:.009+rand()**2*.028,
  }));
  const sparkle=new THREE.MeshBasicMaterial({color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  const sparks=new THREE.InstancedMesh(oct,sparkle,motes.length);
  sparks.frustumCulled=false;
  root.add(sparks);

  const eye=new THREE.Vector3(), ray=new THREE.Vector3();
  function update(seconds,{head,camera,strength=1,pulse=0}){
    const fade=clamp01(strength), hit=clamp01(pulse);
    root.visible=seconds>=0 && fade>0;
    if(!root.visible) return;
    root.position.copy(head);
    const t=seconds;
    crown.position.y=1.11+.065*Math.sin(3*t)+.095*hit;
    crown.rotation.set(.058*Math.sin(t*1.9),.51*t,.105+.06*Math.sin(2.1*t));
    crown.scale.setScalar(fade*(1+.068*hit));
    gold.emissiveIntensity=.56+.52*hit;
    radiance.color.setHex(0xffdf80).multiplyScalar(2.1+hit*2);
    arcs.forEach((arc,i)=>{
      arc.position.y=crown.position.y-.12-i*.085;
      arc.rotation.set(Math.PI/2+(i?-.135:.135),t*(i?-1.6:1.6)+i*Math.PI,0);
      arc.scale.setScalar((.95+i*.22+hit*.25)*fade);
    });
    sparkle.color.set(color).multiplyScalar(3+hit*3);
    if(camera) camera.getWorldPosition(eye).sub(head);
    motes.forEach((p,i)=>{
      const life=(p.phase+t*p.speed)%1, angle=p.angle+t*.52;
      const r=p.radius+.22*Math.sin(life*turn)+hit*.28;
      const size=p.size*smooth(life*6)*smooth((1-life)*5)*fade;
      m.position.set(r*Math.sin(angle),-4.6+life*7.4,r*Math.cos(angle));
      m.rotation.set(.25*Math.sin(angle),angle,-.25*Math.cos(angle));
      // Shrink sparks near the camera-to-face segment, without moving
      // their world trajectories as the lens orbits.
      let visibility=1;
      if(camera) {
        const along=clamp01(m.position.dot(eye)/(eye.lengthSq() || 1));
        const gap=ray.copy(eye).multiplyScalar(along).distanceTo(m.position);
        visibility=smooth((gap-.84)/.45);
      }
      m.scale.set(size,size*(2.3+hit*2),size).multiplyScalar(visibility);
      m.updateMatrix();
      sparks.setMatrixAt(i,m.matrix);
    });
    sparks.instanceMatrix.needsUpdate=true;
  }
  function dispose(){
    const geometries=new Set();
    root.traverse(o=>{
      if(o.geometry) geometries.add(o.geometry);
      if(o.isInstancedMesh) o.dispose?.();
    });
    for(const g of geometries) g.dispose();
    for(const material of [gold,radiance,stone,sparkle]) material.dispose();
  }
  return {root,update,dispose};
}
