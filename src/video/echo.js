import * as THREE from "three";
import { clamp01 } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/Highlight#DepthMode
// https://create.roblox.com/docs/reference/engine/classes/Trail#Lifetime
// BlockRig extra. Re-evaluate earlier poses analytically. Unlike a ribbon Trail,
// a sample holds the actual transforms of the actor's rigid parts and accessories.
const vertexShader = `
  uniform float depthBias;
  varying float edge;
  void main(){
    vec4 mv = modelViewMatrix*vec4(position,1.);
    edge = 1.-abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
    gl_Position = projectionMatrix*mv;
    // A dipped helmet can sit closer to the camera than the live face. Bias
    // only the depth test, retaining the original projected silhouette.
    if (depthBias>0. && gl_Position.w>0.){
      mv.z-=depthBias;
      vec4 behind=projectionMatrix*mv;
      gl_Position.z=gl_Position.w*(behind.z/behind.w);
    }
  }`;
const fragmentShader = `
  varying float edge;
  uniform vec3 tint;
  uniform float strength;
  void main(){
    float v=.15+.85*edge*edge;
    gl_FragColor=vec4(tint*1.4,v*strength);
  }`;

/** BlockRig extra. Add root at world identity. The callback must pose the source at
 * absolute seconds, including its position. With nonzero strength the last callback
 * restores the current pose, even after an error. Only visible rigid meshes with
 * normals are sampled. Source geometry stays with the caller. Set depthBias
 * in studs to tuck bowed or rotating poses behind the live actor. */
export function poseEcho(source,{ spacing=.09, depthBias=0, colors=["#66efff","#ffae4f"] }={}) {
  if (!(Number.isFinite(spacing) && spacing>0 && Number.isFinite(depthBias) && depthBias>=0 && colors.length>0))
    throw new RangeError("Expected positive spacing, nonnegative depth bias and at least one echo color");
  const root=new THREE.Group();
  root.name="Pose echoes"; root.userData.noCollide=true;
  const layers=colors.map((color,i)=>{
    const material=new THREE.ShaderMaterial({
      vertexShader,fragmentShader,transparent:true,blending:THREE.AdditiveBlending,
      uniforms:{depthBias:{value:depthBias},tint:{value:new THREE.Color(color)},strength:{value:0}},
      depthWrite:false,depthTest:true,
    });
    const group=new THREE.Group(), copies=new Map();
    root.add(group);
    function capture(strength) {
      group.visible=true;
      material.uniforms.strength.value=clamp01(strength)/(i+1);
      for(const mesh of copies.values()) mesh.visible=false;
      source.updateWorldMatrix(true,true);
      source.traverseVisible(node=>{
        const m=node.material;
        if (!node.isMesh || node.isSkinnedMesh || node.isInstancedMesh ||
            node.morphTargetInfluences || !node.geometry.attributes.normal ||
            !m?.visible || !m.colorWrite || m.side===THREE.BackSide || m.opacity<.5) return;
        let copy=copies.get(node);
        if (!copy) {
          copy=new THREE.Mesh(node.geometry,material);
          copy.matrixAutoUpdate=false; copy.renderOrder=12;
          copies.set(node,copy); group.add(copy);
        }
        copy.visible=true; copy.geometry=node.geometry;
        copy.matrix.copy(node.matrixWorld);
        copy.matrixWorldNeedsUpdate=true;
      });
    }
    return {group,material,copies,capture};
  });
  root.visible=false;
  return {root,update(seconds,strength,pose) {
    root.visible=false;
    if (!(strength>0 && seconds>=spacing)) return;
    try {
      layers.forEach(({group,capture},i)=>{
        const t=seconds-spacing*(i+1);
        group.visible=false;
        if(t<0) return;
        pose(t);
        capture(strength);
      });
    } finally {
      pose(seconds);
      source.updateWorldMatrix(true,true);
    }
    root.visible=true;
  },dispose(){
    root.parent?.remove(root);
    for (const {group,material,copies} of layers) {
      group.clear(); copies.clear(); material.dispose();
    }
  }};
}
