import * as THREE from "three";
import { cframeToMatrix } from "../cframe.js";

// https://create.roblox.com/docs/reference/engine/classes/BasePart#CastShadow
// https://create.roblox.com/docs/reference/engine/classes/Lighting#GlobalShadows
// Roblox does not specify a contact kernel. This supplement to the shadow map
// follows the actual sole in the moving joint frame on both R6 and R15.
function soles(rig) {
  return ["Left", "Right"].map(side => {
    const name = side + (rig.rigType === "R6" ? " Leg" : "Foot");
    const bind = rig.body.bind.find(b => b.name === name);
    const part = rig.body.parts.find(p => p.bone === name);
    const [width,height,depth] = part.size;
    const fromBind = cframeToMatrix(bind).invert();
    const sole = new THREE.Vector3().fromArray(part.center);
    sole.y -= height/2;
    return {bone:rig.bones[name], sole:sole.applyMatrix4(fromBind), width, depth,
      right:new THREE.Vector3(1,0,0).transformDirection(fromBind)};
  });
}

/**
 * BlockRig extra. One soft occlusion patch per shoe in a single draw call.
 * Add root at world origin and update after posing. Ground defaults to the
 * recorded standing contact. Supply a height function in studs on slopes.
 * For uniform actor scales and continuous walkable surfaces.
 */
export function contactShadows(rigs) {
  const cast = rigs.map(rig => ({object:rig.object, feet:soles(rig)}));
  const capacity = Math.max(1,cast.length*2);
  const geometry = new THREE.PlaneGeometry(1,1);
  const strength = new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
  geometry.setAttribute("strength",strength);
  const material = new THREE.ShaderMaterial({
    vertexShader: `attribute float strength;
      varying float weight;
      varying vec2 xy;
      void main(){
        xy = uv * 2.0 - 1.0;
        weight = strength;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.0);
      }`,
    fragmentShader: `varying float weight;
      varying vec2 xy;
      void main(){
        vec2 d = abs(xy);
        float r = length(d*d);
        float core = 1.0-smoothstep(.045,.32,r);
        float penumbra = 1.0-smoothstep(0.0,1.0,dot(d,d));
        gl_FragColor = vec4(0.,0.,0.,weight*(.68*core+.32*penumbra));
      }`,
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
  });
  const root = new THREE.InstancedMesh(geometry,material,capacity);
  root.count=0;
  root.name="Shoe contact";
  root.userData.noCollide=true;
  root.frustumCulled=false;
  root.renderOrder=1;
  const m = new THREE.Matrix4(), point = new THREE.Vector3(), normal = new THREE.Vector3();
  const right = new THREE.Vector3(), across = new THREE.Vector3();
  return {
    root,
    update({ground,opacity=.58}={}) {
      let count=0;
      for (const {object,feet} of cast) {
        const support=object.userData.contact;
        if (!object.visible || support?.seated) continue;
        object.updateWorldMatrix(true,true);
        for (const foot of feet) {
          const world=foot.bone.matrixWorld;
          point.copy(foot.sole).applyMatrix4(world);
          const {x,y,z}=point, scale=right.setFromMatrixColumn(world,0).length();
          const terrain=typeof ground === "function";
          const floor=terrain ? ground(x,z) : ground ?? support?.ground;
          if (!Number.isFinite(floor) || scale<=0) continue;
          const lift=Math.max(0,(y-floor)/scale);
          if (lift>=1.7 || y<floor-.5*scale) continue;
          normal.set(0,1,0);
          if (terrain) {
            const h=.07*scale;
            normal.set(ground(x-h,z)-ground(x+h,z),2*h,ground(x,z-h)-ground(x,z+h)).normalize();
            if (!(normal.y>.65)) normal.set(0,1,0);
          }
          right.copy(foot.right).transformDirection(world).projectOnPlane(normal);
          if (right.lengthSq()<1e-6) right.set(1,0,0).projectOnPlane(normal);
          right.normalize();
          across.crossVectors(normal,right);
          const spread=scale*(2.42+lift*1.8);
          m.makeBasis(right.multiplyScalar(foot.width*spread),across.multiplyScalar(foot.depth*spread),normal);
          m.setPosition(x,floor+.008,z);
          root.setMatrixAt(count,m);
          strength.setX(count++,Math.min(1,Math.max(0,opacity))*Math.exp(-lift*3));
        }
      }
      root.count=count;
      strength.needsUpdate=root.instanceMatrix.needsUpdate=true;
    },
    dispose(){ root.parent?.remove(root); root.dispose?.(); geometry.dispose(); material.dispose(); },
  };
}
