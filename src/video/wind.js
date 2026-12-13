import * as THREE from "three";
import { rng, clamp01 } from "./motion.js";

// https://create.roblox.com/docs/environment/global-wind
// https://create.roblox.com/docs/reference/engine/classes/Workspace#GlobalWind
// Workspace.GlobalWind supplies direction and strength. Roblox does not specify the exact
// response. These opt-in visual approximations treat horizontal speed as studs per second.
const airSpeed = w => Math.hypot(w.x,w.z);
const wrap = (x,size) => x - Math.floor(x/size + .5) * size;
function inverseFacing(object,out) {
  object.getWorldQuaternion(out).invert();
}

/** BlockRig extra. Capture the initial local matrices once. Grass rotates around each
 * instance's base. Use pivot "root" for a treeCanopy rooted at y=0. Wind is in world axes. */
export function windMotion(mesh,{seed = 1, flex = .26, pivot = "instance"} = {}) {
  const rand = rng(seed), rest = mesh.instanceMatrix.array.slice();
  const offsets = Array.from({length:mesh.count},()=>rand()*6.283185);
  const point = new THREE.Vector3(), axis = new THREE.Vector3(), inverse = new THREE.Quaternion();
  const pose = new THREE.Matrix4(), rotation = new THREE.Matrix4();
  return (seconds,wind) => {
    const speed = airSpeed(wind);
    if (!speed) {
      mesh.instanceMatrix.array.set(rest);
    } else {
      inverseFacing(mesh,inverse);
      axis.set(wind.z,0,-wind.x).normalize().applyQuaternion(inverse);
      const amount = flex * speed / (speed + 10);
      for (let i=0; i<mesh.count; i++) {
        pose.fromArray(rest,i*16);
        point.setFromMatrixPosition(pose).applyMatrix4(mesh.matrixWorld);
        const wave = .61 + .23*Math.sin(2.1*seconds - .19*point.x - .08*point.z)
          + .14*Math.sin(5.4*seconds + offsets[i]);
        rotation.makeRotationAxis(axis,amount*wave);
        if (pivot === "root") pose.premultiply(rotation);
        else {
          point.setFromMatrixPosition(pose);
          pose.premultiply(rotation).setPosition(point);
        }
        mesh.setMatrixAt(i, pose);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    // Recent Three versions cache instance bounds at first render, which may be any frame.
    if ("boundingSphere" in mesh) mesh.boundingSphere = mesh.boundingBox = null;
  };
}

/** BlockRig extra. Folded individual leaves on a treeCanopy. Update after the crown's motion. */
export function leafSpray(crown,{count = 144, seed = 1, size = .21} = {}) {
  const rand = rng(seed);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute([
    0,0,0, -.36,.43,0, 0,1,0, .36,.43,0, 0,.42,.16
  ],3));
  geo.setIndex([0,4,1, 1,4,2, 2,4,3, 3,4,0]);
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({
    color: "#ffffff", roughness: .77, side: THREE.DoubleSide,
  }),count);
  mesh.name = "Leaf tips";
  mesh.userData.noCollide = true;
  mesh.castShadow = mesh.receiveShadow = true;
  crown.add(mesh);
  const pose = new THREE.Matrix4(), tip = new THREE.Object3D();
  const tint = new THREE.Color(), air = new THREE.Vector3(), inverse = new THREE.Quaternion();
  // Dodecahedron faces are flat. Intersect each ray once in unit clump space,
  // then keep the base slightly below that face through every gust.
  const points = crown.geometry.attributes.position, idx = crown.geometry.index;
  const vertex = (v,i) => v.fromBufferAttribute(points,idx ? idx.getX(i) : i);
  const ray = new THREE.Ray(), a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), c0 = new THREE.Vector3();
  function anchor(direction) {
    ray.direction.copy(direction);
    const hit = new THREE.Vector3();
    for (let i=0;i<(idx?.count ?? points.count);i+=3) {
      if (ray.intersectTriangle(vertex(a0,i),vertex(b0,i+1),vertex(c0,i+2),false,hit))
        return hit.multiplyScalar(.994);
    }
    throw new Error("Expected a closed canopy around the origin");
  }
  const leaves = Array.from({length:count},(_,i) => {
    const index = i % crown.count;
    crown.getMatrixAt(index,pose);
    const center = new THREE.Vector3().setFromMatrixPosition(pose);
    const a = Math.atan2(center.x,center.z) + (rand()-.5)*1.85;
    const y = rand()*1.2-.48, r = Math.sqrt(1-y*y);
    // The first point sits just inside the clump, with a little variation in leaf length.
    const direction = new THREE.Vector3(Math.sin(a)*r,y,Math.cos(a)*r);
    const local = anchor(direction.applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().extractRotation(pose)).invert()));
    if (crown.instanceColor) crown.getColorAt(index,tint);
    else tint.set("#6a9947");
    mesh.setColorAt(i,tint.multiplyScalar(1.07 + rand()*.36));
    return {index, local, a, lean: Math.acos(y), roll: rand()*Math.PI, size: size*(.7+rand()*.7), phase: rand()*6.28};
  });
  function update(seconds,wind) {
    inverseFacing(crown,inverse);
    air.set(wind.x,0,wind.z).applyQuaternion(inverse);
    const amp = air.length() / (air.length()+7);
    air.normalize();
    for (let i=0;i<count;i++) {
      const leaf = leaves[i];
      crown.getMatrixAt(leaf.index,pose);
      tip.position.copy(leaf.local).applyMatrix4(pose);
      const flutter = Math.sin(9.4*seconds+leaf.phase) + .45*Math.sin(15*seconds+leaf.phase*3);
      const bend = Math.sin(leaf.a)*air.x + Math.cos(leaf.a)*air.z;
      tip.rotation.set(leaf.lean + amp*(.28*bend+.21*flutter), leaf.a, leaf.roll+.32*amp*flutter,"YXZ");
      tip.scale.setScalar(leaf.size); tip.updateMatrix();
      mesh.setMatrixAt(i,tip.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    // Recent Three versions cache instance bounds at first render, which may be any frame.
    if ("boundingSphere" in mesh) mesh.boundingSphere = mesh.boundingBox = null;
  }
  update(0,new THREE.Vector3());
  return { mesh, update, dispose() {
    crown.remove(mesh); mesh.dispose?.(); geo.dispose(); mesh.material.dispose();
  }};
}

/** BlockRig extra. Drift a cloud at constant wind in a centred horizontal rectangle.
 * For changing velocity supply the time-averaged wind since the start of the shot. */
export function driftCloud(cloud,{width=360,depth=360}={}) {
  if (!(width>0 && depth>0)) throw new RangeError("Invalid cloud bounds");
  const home = cloud.position.clone();
  return (seconds,wind) => cloud.position.set(wrap(home.x + seconds*wind.x,width),home.y,wrap(home.z + seconds*wind.z,depth));
}

/** BlockRig extra. A local volume of dust flecks, independent of camera motion. */
export function dustMotes({ width=24,height=10,depth=26,count=240,seed=1,color="#ffedbf",size=.042 }={}) {
  const rand = rng(seed), geo = new THREE.BufferGeometry();
  const rest = Array.from({length:count},()=>[width*(rand()-.5),height*(rand()-.5),depth*(rand()-.5),rand()*6.28]);
  const pos = new THREE.BufferAttribute(new Float32Array(count*3),3);
  geo.setAttribute("position",pos);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(width,height,depth)/2);
  const disc = new Uint8Array(16*16*4);
  for (let i=0;i<256;i++) {
    const r = Math.hypot((i%16)-7.5,(i>>4)-7.5)/8;
    disc.set([255,255,255,Math.round(255*clamp01(1-r*r)**2)],i*4);
  }
  const map = new THREE.DataTexture(disc,16,16,THREE.RGBAFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const mat = new THREE.PointsMaterial({map,color,size,transparent:true,depthWrite:false});
  const points = new THREE.Points(geo,mat);
  points.name = "Dust motes"; points.userData.noCollide = true;
  function update(seconds,wind,amount=1) {
    points.visible = amount>0;
    mat.opacity = .5 * clamp01(amount);
    for(let i=0;i<count;i++) {
      const [x,y,z,p] = rest[i];
      pos.setXYZ(i,wrap(x + wind.x*.16*seconds + .18*Math.sin(seconds+p),width),
        wrap(y-.11*seconds+.17*Math.cos(1.4*seconds+p),height),wrap(z+wind.z*.16*seconds,depth));
    }
    pos.needsUpdate = true;
  }
  update(0,new THREE.Vector3(),0);
  return {points,update,dispose(){points.parent?.remove(points);geo.dispose();mat.dispose();map.dispose();}};
}


/** BlockRig extra. Animate the clumps and individual leaves of treeCanopy instances together.
 * Call once after placing the trees and before installing cascaded shadows. */
export function treeWind(crowns, { seed = 1, count = 108 } = {}) {
  const kit = crowns.map((crown,i) => {
    const n = seed + 101*i;
    const bend = windMotion(crown,{seed:n,flex:.064,pivot:"root"});
    const leaves = leafSpray(crown,{seed:n,count});
    return {bend, leaves};
  });
  const calm = new THREE.Vector3();
  return {
    update(seconds, wind) {
      for (const {bend, leaves} of kit) {
        bend(seconds,wind);
        leaves.update(seconds,wind);
      }
    },
    dispose() {
      for (const {bend, leaves} of kit) {
        bend(0,calm);
        leaves.dispose();
      }
    },
  };
}

/** BlockRig extra. Scatter a caller's single-mesh plant at root positions in studs.
 * The source mesh's local +Y points up. Height is before seeded size variation.
 * The caller retains ownership of the original model and material. */
export function grassPatch(source, positions, { height = .45, seed = 1 } = {}) {
  if (!(height > 0 && Number.isFinite(height))) throw new RangeError("Invalid plant height");
  let plant;
  source.traverse(node => {
    if (!node.isMesh) return;
    if (plant) throw new Error("Supply a single plant mesh");
    plant = node;
  });
  if (!plant) throw new Error("Expected a plant mesh");
  const geo = plant.geometry.clone();
  geo.computeBoundingBox();
  const box = geo.boundingBox, center = box.getCenter(new THREE.Vector3());
  const scale = height/(box.max.y-box.min.y);
  if (!Number.isFinite(scale)) { geo.dispose(); throw new Error("Expected a vertical plant"); }
  geo.translate(-center.x,-box.min.y,-center.z);
  geo.scale(scale,scale,scale);
  const mesh = new THREE.InstancedMesh(geo,plant.material,positions.length);
  mesh.name = "Grass"; mesh.userData.noCollide = true;
  mesh.castShadow = mesh.receiveShadow = true;
  const rand = rng(seed), part = new THREE.Object3D(), tint = new THREE.Color();
  for (let i=0;i<positions.length;i++) {
    part.position.copy(positions[i]); part.rotation.y = rand()*Math.PI*2;
    part.scale.setScalar(.62+.74*rand()); part.updateMatrix();
    mesh.setMatrixAt(i,part.matrix);
    mesh.setColorAt(i,tint.setRGB(.65+.35*rand(),.73+.27*rand(),.4+.48*rand()));
  }
  const update = windMotion(mesh,{seed,flex:.52});
  return {mesh, update, dispose(){ mesh.parent?.remove(mesh);mesh.dispose?.();geo.dispose(); }};
}
