import * as THREE from "three";
import { rng, smooth } from "./motion.js";
import { effectMesh } from "./strike.js";

// https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter#Acceleration
// https://create.roblox.com/docs/reference/engine/classes/Trail#Lifetime
// Both endpoints are evaluated in camera space from the same constant-acceleration
// trajectory. A camera pan alone cannot stretch a resting spark.
const vertexShader=`
attribute vec3 velocity0, tint;
attribute vec2 launch;
uniform float age, life, size, trail;
uniform vec3 acceleration;
varying vec3 hue;
varying float fade, glyph;
varying vec2 coord;
vec3 atTime(float t){
  vec3 p=(velocity0+.5*acceleration*t)*t;
  return (modelViewMatrix*vec4(p,1.)).xyz;
}
void main(){
  float t=age-launch.x;
  fade=step(0.,t)*(1.-smoothstep(.15,1.,t/life));
  t=clamp(t,0.,life);
  vec3 head=atTime(t), tail=atTime(max(0.,t-trail));
  vec2 delta=head.xy-tail.xy;
  vec2 along=length(delta)>.0001 ? normalize(delta) : vec2(0.,1.);
  vec3 p=mix(tail,head,uv.y);
  p.xy+=mat2(along.y,-along.x,along.x,along.y)*position.xy*size*(.55+.45*fade);
  hue=tint; glyph=launch.y; coord=uv;
  gl_Position=projectionMatrix*vec4(p,1.);
}`;
const fragmentShader=`
uniform sampler2D atlas;
uniform bool useAtlas;
varying vec3 hue;
varying float fade,glyph;
varying vec2 coord;
void main(){
  if(fade<=0.) discard;
  float mask;
  if(useAtlas){
    vec2 tile=vec2(mod(glyph,16.),15.-floor(glyph/16.));
    mask=texture2D(atlas,(tile+coord)/16.).r;
  }else mask=1.-smoothstep(.08,.5,length(coord-.5));
  gl_FragColor=vec4(hue*2.1,mask*fade);
}`;

/** BlockRig extra. Seeded GPU quads in studs. Place the root at the burst point
 * and leave it stationary. Acceleration is in parent axes with an unrotated root.
 * Optional trail in seconds or a caller-owned 16 by 16 glyph atlas. */
export function particleBurst({count=64,seed=1,speed=8,up=0,spread=1,delay=.06,
  life=.6,size=.15,trail=0,colors=["#ffffff"],atlas=null,
  acceleration=new THREE.Vector3(0,-12,0)}={}) {
  if (!Number.isInteger(count)||count<1||!colors.length||!(spread>=0&&spread<=1)||
      !(speed>=0&&size>0&&delay>=0&&life>0&&trail>=0)||
      ![speed,up,life,delay,size,trail,...acceleration.toArray()].every(Number.isFinite))
    throw new RangeError("Invalid burst settings");
  const rand=rng(seed), g=new THREE.InstancedBufferGeometry();
  const base=new THREE.PlaneGeometry(1,1);
  g.setIndex(base.index);
  for(const k of ["position","uv"]) g.setAttribute(k,base.attributes[k]);
  g.instanceCount=count;
  const velocity=new Float32Array(count*3), tint=new Float32Array(count*3), launch=new Float32Array(count*2);
  const c=new THREE.Color();
  for(let i=0;i<count;i++){
    const a=rand()*Math.PI*2, y=1-rand()*(1-Math.cos(Math.PI*spread)), r=Math.sqrt(1-y*y);
    const v=speed*(.4+.8*rand());
    velocity.set([Math.cos(a)*v*r,y*v+up,Math.sin(a)*v*r],3*i);
    c.set(colors[i%colors.length]).toArray(tint,3*i);
    launch.set([i===0 ? 0 : rand()*delay,Math.floor(rand()*256)],2*i);
  }
  g.setAttribute("velocity0",new THREE.InstancedBufferAttribute(velocity,3));
  g.setAttribute("tint",new THREE.InstancedBufferAttribute(tint,3));
  g.setAttribute("launch",new THREE.InstancedBufferAttribute(launch,2));
  const mat=new THREE.ShaderMaterial({
    vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{age:{value:-1},life:{value:life},size:{value:size},trail:{value:trail},
      atlas:{value:atlas},useAtlas:{value:!!atlas},acceleration:{value:acceleration.clone()}},
  });
  const root=new THREE.Mesh(g,mat);
  return effectMesh(root,age=>{
    root.visible=age>=0 && age<life+delay;
    mat.uniforms.age.value=age;
  });
}

/** BlockRig extra. Instanced hexagonal chips with authored release positions
 * and velocities. Sample a parabola until the base reaches a level floor.
 * No simulation. Landed chips persist until the caller hides or rewinds them. */
export function shardFall(chips,{seed=1,gravity=36,ground=0,thickness=.045,
  radius=.36,color="#37d6c4"}={}) {
  if(!(gravity>0 && radius>0 && thickness>0) ||
     ![gravity,radius,ground,thickness].every(Number.isFinite)) throw new RangeError("Invalid shard settings");
  const rand=rng(seed), floor=ground+thickness/2;
  const data=chips.map(({position,velocity,time})=>{
    const p=position.clone(),v=velocity.clone();
    if(p.y<floor || ![time,...p.toArray(),...v.toArray()].every(Number.isFinite))
      throw new RangeError("Invalid fragment or release below floor");
    const end=(v.y+Math.sqrt(v.y*v.y+2*gravity*(p.y-floor)))/gravity;
    return {p,v,time,end,yaw:rand()*6.28,spin:rand()*12-6,r:radius*(.45+.8*rand())};
  });
  const mat=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.46,roughness:.32,metalness:.22});
  const mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,6),mat,data.length);
  mesh.receiveShadow=true;
  const o=new THREE.Object3D();
  return effectMesh(mesh,seconds=>{
    mesh.count=0;
    for(const {p,v,time,end,yaw,spin,r} of data){
      if(seconds<time) continue;
      const t=Math.min(seconds-time,end), amount=smooth((end-t)/.23);
      o.position.copy(p).addScaledVector(v,t);
      o.position.y=t===end ? floor : o.position.y-.5*gravity*t*t;
      o.rotation.set((yaw+spin*t)*amount,yaw+spin*t,Math.sin(t*7+yaw)*amount,"YXZ");
      o.scale.set(r,thickness,r);
      o.updateMatrix(); mesh.setMatrixAt(mesh.count++,o.matrix);
    }
    mesh.visible=mesh.count>0;
    mesh.instanceMatrix.needsUpdate=true;
  });
}
