import * as THREE from "three";
import { clamp01, rng, smooth } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/Lighting
/** BlockRig extra. Seekable lightning brightness for scene lights and overlays.
 * Strike times and the sample time are seconds from the same origin. */
export function lightningAt(strikes, local) {
  let f = 0;
  for (const s of strikes) {
    const d = local - s;
    // Ease into the bolt and let a smaller echo light the rain. An instant white overlay read as a cut.
    if (d < -0.12 || d > 0.9) continue;
    const rise = Math.max(0, 1 + d / 0.12);
    const bolt = d < 0 ? rise * rise * (3 - 2 * rise) : Math.exp(-d * 8);
    const echo = Math.exp(-(((d - 0.17) / 0.055) ** 2));
    f = Math.max(f, 0.55 * bolt + 0.14 * echo);
  }
  return f;
}

// https://create.roblox.com/docs/reference/engine/classes/Beam#Attachment1
/** BlockRig extra. Each cue specifies arrival time in seconds. Drive the head
 * and tail of a visible path with fractions along Attachment0 -> Attachment1.
 * The original index gives each event a stable effect slot across seeks. */
export function strikeTrack(events,{travel=.15,tail=.24,life=1.2}={}) {
  if (![travel,tail,life].every(t=>Number.isFinite(t)&&t>0) || tail>life ||
      events.some(e=>!Number.isFinite(e.time))) throw new RangeError("Invalid strike timing");
  const cues=events.map((event,index)=>({event,index})).sort((a,b)=>a.event.time-b.event.time);
  return seconds=>{
    const active=[];
    for(const cue of cues){
      // A whole-frame hit can be a few ulps early after subtracting shot.start.
      const delta=seconds-cue.event.time;
      const age=Math.abs(delta)<1e-9 ? 0 : delta;
      if(age < -travel) break;
      if(age<life) active.push({...cue,age,head:clamp01(1+age/travel),tail:clamp01(age/tail)});
    }
    return active;
  };
}

/** BlockRig extra. Project a local wave to post.impact() coordinates. Supply a
 * world-space contact, updated camera matrices and elapsed seconds. Speed in studs/s. */
export function shockAt(camera,point,age,{speed=22,life=.31,strength=1}={}) {
  if (!(age>=0 && age<life && strength>0)) return;
  const p=point.clone().applyMatrix4(camera.matrixWorldInverse);
  if (-p.z<camera.near || -p.z>camera.far) return;
  const edge=p.clone(); edge.y+=speed*age;
  p.applyMatrix4(camera.projectionMatrix);
  edge.applyMatrix4(camera.projectionMatrix);
  const power=clamp01(strength)*(1-smooth(age/life));
  return {time:age,center:[.5+.5*p.x,.5+.5*p.y],radius:Math.abs(edge.y-p.y)*.5,
    ring:power,heat:.65*power*power};
}

export function effectMesh(root,update) {
  root.frustumCulled=false;
  root.userData.noCollide=true;
  root.visible=false;
  return {root,update,dispose(){
    root.parent?.remove(root);
    root.dispose?.();
    root.geometry.dispose();
    root.material.dispose();
  }};
}

// https://create.roblox.com/docs/reference/engine/classes/Beam#Width0
// https://create.roblox.com/docs/reference/engine/classes/PointLight#Range
/** BlockRig extra. A seeded set of tapered segments and branches between fixed
 * points in the parent's space. The optional point light flashes at the tip.
 * Light intensity uses the host renderer's units. Call update with age in seconds. */
export function forkedBolt(from,to,{segments=32,branches=6,seed=1,width=.09,
  color="#abdfff",intensity=0,range=16}={}) {
  if (!Number.isInteger(segments)||segments<4||!Number.isInteger(branches)||branches<0||
      !(width>0 && from.distanceToSquared(to)>0)) throw new RangeError("Invalid forked bolt");
  const rand=rng(seed), lines=[];
  const axis=to.clone().sub(from).normalize();
  const cross=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)<.9
    ? new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize();
  const side=new THREE.Vector3().crossVectors(axis,cross);
  function path(a,b,n,w){
    // Subdivide so nearby elbows share the larger bends of the channel.
    const points=[a];
    points[n]=b;
    function split(lo,hi,spread){
      if(hi-lo<2) return;
      const mid=Math.floor((lo+hi)/2);
      points[mid]=points[lo].clone().lerp(points[hi],(mid-lo)/(hi-lo))
        .addScaledVector(side,spread*(rand()-.5)).addScaledVector(cross,spread*(rand()-.5));
      split(lo,mid,spread*.62);
      split(mid,hi,spread*.62);
    }
    split(0,n,a.distanceTo(b)*.18);
    for(let i=1;i<=n;i++) lines.push([points[i-1],points[i],w*(1-.57*i/n)]);
    return points;
  }
  const spine=path(from,to,segments,width);
  for(let i=0;i<branches;i++){
    const at=spine[1+Math.floor(rand()*(segments-2))];
    const reach=from.distanceTo(to)*(.09+.15*rand()), angle=rand()*Math.PI*2;
    const tip=at.clone().addScaledVector(axis,reach)
      .addScaledVector(side,Math.cos(angle)*reach).addScaledVector(cross,Math.sin(angle)*reach);
    path(at,tip,Math.max(3,Math.floor(segments/4)),width*.5);
  }
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  mat.color.multiplyScalar(3);
  const mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.75,1,1,5),mat,lines.length);
  const up=new THREE.Vector3(0,1,0), o=new THREE.Object3D();
  lines.forEach(([a,b,w],i)=>{
    o.position.copy(a).lerp(b,.5);
    o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
    o.scale.set(w,a.distanceTo(b),w);
    o.updateMatrix(); mesh.setMatrixAt(i,o.matrix);
  });
  const light=intensity>0 ? new THREE.PointLight(color,0,range,2) : null;
  if(light){light.position.copy(to);mesh.add(light);}
  return effectMesh(mesh,age=>{
    if(Math.abs(age)<1e-9) age=0;
    mesh.visible=age>=0 && age<.42;
    const power=mesh.visible ? Math.exp(-age*14)+.36*Math.exp(-Math.pow((age-.11)/.027,2)):0;
    mat.opacity=clamp01(power);
    if(light) light.intensity=intensity*power;
  });
}
