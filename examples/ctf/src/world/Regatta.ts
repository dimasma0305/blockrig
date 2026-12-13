import * as THREE from "three";
import { rng } from "blockrig/video";
import type { Cast } from "../cast/characters";
import { WIN_BPM } from "../story";
import { AT } from "../cast/props";
import { strokeTime } from "../direction/performance";

// A sunset painted onto the camera rays. Reflect the same horizon off a scrolling river.
const fragmentShader = `
varying vec3 ray;
uniform float t;
float hash(vec2 p){
  vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
  n+=dot(n,n.yzx+33.33);
  return fract((n.x+n.y)*n.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float mist(vec2 p){
  float n=0.,s=.52;
  for(int i=0;i<5;i++){n+=noise(p)*s; p=p*2.1+13.;s*=.48;}
  return n;
}
vec3 sky(vec3 d){
  float x=atan(d.x,-d.z), y=d.y;
  float c=mist(vec2(x*4.+t*.09,y*12.));
  float dist=length(vec2(x+.10,y-.26));
  vec3 col=mix(vec3(2.1,.26,.06),vec3(.036,.002,.067),smoothstep(.0,.66,y+c*.29-.16));
  col+=vec3(2.,.07,.015)*smoothstep(.43,.72,c)*exp(-abs(y-.32)*6.);
  col+=vec3(1.4,.2,.02)*exp(-abs(dist-.206)*13.);
  col=mix(col,vec3(4.,1.24,.23)+y*vec3(.5,3.,1.),1.-smoothstep(.202,.206,dist));
  col*=1.-smoothstep(.57,.78,c)*.8;
  for(int i=0;i<3;i++){
    float k=float(i), h=(.21-k*.057)*mist(vec2(x*(5.+k*3.),7.+k*5.));
    col=mix(col,vec3(.52,.044,.068)*exp(-1.55*k),1.-smoothstep(h,h+.003,y));
  }
  return col;
}
void main(){
  vec3 d=normalize(ray);
  if(d.y>=-.003){gl_FragColor=vec4(sky(d),1.);return;}
  vec2 p=cameraPosition.xz+d.xz*((-1.36-cameraPosition.y)/min(-.001,d.y));
  vec2 q=p+vec2(0.,t*14.);
  float farField=smoothstep(18.,78.,length(p-cameraPosition.xz));
  float ripples=mix(mist(q*vec2(.74,3.2)+t*.66),.46,farField);
  float n=mix(noise(q*vec2(1.4,6.)-t),.5,farField);
  vec3 reflected=normalize(vec3(d.x+(n-.5)*.19,-d.y+(ripples-.5)*.73,d.z));
  vec3 col=sky(reflected)*(.17+.39*n)+vec3(.012,.006,.042);
  float x=abs(p.x), wake=abs(x-max(0.,(10.55-p.y)*.52));
  float hull=abs(x-min(2.22,(10.55-p.y)*.72));
  col*=1.-.7*exp(-hull*.95);
  col+=vec3(.44,2.,2.5)*exp(-hull*2.)*smoothstep(.21,.77,ripples);
  float foam=exp(-wake*.87)*smoothstep(.39,.78,ripples)*smoothstep(-21.,5.,p.y);
  col+=vec3(.28,1.4,1.8)*(foam*2.+.21*smoothstep(.64,.84,ripples));
  col+=vec3(2.,.54,.13)*pow(n,9.);
  gl_FragColor=vec4(col,1.);
}`;

// The hull travels with the camera. The water, ruined gates and spray move in the opposite direction.
export function regatta(cast: Cast) {
  const root = new THREE.Group(), shades = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: "#10162c", metalness: .36, roughness: .32 });
  const red = new THREE.MeshStandardMaterial({ color: "#e72c16", roughness: .38 });
  const gold = new THREE.MeshStandardMaterial({color: "#ffbd38", emissive: "#a53b03", metalness: .42});
  const neon = new THREE.MeshBasicMaterial({color: new THREE.Color(.12, 1.8, 2.3), toneMapped: false});
  const unit = new THREE.BoxGeometry();
  function box(parent: THREE.Group, mat: THREE.Material, w: number,h: number,d: number,x: number,y: number,z: number) {
    const mesh = new THREE.Mesh(unit, mat);
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d); parent.add(mesh);
    return mesh;
  }
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    depthTest:false, depthWrite:false, toneMapped:false, uniforms:{t:{value:0}},
    vertexShader:`varying vec3 ray;void main(){
      ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,0.,1.);
    }`, fragmentShader,
  }));
  backdrop.renderOrder=-9999; backdrop.frustumCulled=false; root.add(backdrop);

  // Use real depth at the waterline so the hull and each paddle can submerge.
  const river=new THREE.Mesh(new THREE.PlaneGeometry(450,450),new THREE.ShaderMaterial({
    uniforms:backdrop.material.uniforms, toneMapped:false, fragmentShader,
    vertexShader:`varying vec3 ray;void main(){
      vec4 at=modelMatrix*vec4(position,1.);
      ray=at.xyz-cameraPosition;
      gl_Position=projectionMatrix*viewMatrix*at;
    }`,
  }));
  river.rotation.x=-Math.PI/2;river.position.y=-1.36;root.add(river);
  river.userData.noCollide=backdrop.userData.noCollide=true;

  // FaceFrontAttachment follows the head throughout the routine.
  // https://create.roblox.com/docs/reference/engine/classes/Attachment
  cast.hero.rig.attachTo(shades, "FaceFrontAttachment", AT([0,.016,.112]));
  const glass = new THREE.ShaderMaterial({
    uniforms:{beat:{value:0}}, toneMapped:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float beat;void main(){
      float y=v.y, x=v.x+.42*y;
      float shine=abs(x-((beat-4.)*2.4-.29));
      vec3 c=vec3(.003,.005,.012)+vec3(.046,.014,.06)*y;
      c+=vec3(.45,.03,.01)*pow(y,6.)+vec3(.28,.65,.88)*exp(-abs(x-.49)*42.);
      c+=vec3(1.5,2.1,2.8)*(exp(-shine*27.)+.34*exp(-abs(shine-.14)*59.));
      gl_FragColor=vec4(c,1.);
    }`,
  });
  for(const s of [-1,1]){
    box(shades,navy,.628,.326,.087,s*.33,0,0).rotation.z=s*.068;
    box(shades,glass,.558,.258,.045,s*.33,0,-.054).rotation.z=s*.068;
    box(shades,gold,.075,.055,.07,s*.603,.090,-.065);
    box(shades,navy,.062,.075,.68,s*.641,.082,.31);
  }
  box(shades,navy,1.37,.063,.103,0,.145,0);
  box(shades,gold,.15,.038,.073,0,.053,0);

  box(root,navy,3.96,.2,38,0,-1.76,-15);
  box(root,navy,3.94,.21,4,0,-.11,5.42);
  const paddles: { group: THREE.Group; i: number; s: number }[]=[];
  for(let i=0;i<9;i++){
    box(root,red,4,.18,1.32,0,-.75,1.3-i*3.7);
    for(const s of [-1,1]){
      const g=new THREE.Group();g.userData.noCollide=true;root.add(g);
      box(g,gold,.103,4.2,.103,0,-1.25,0);
      box(g,navy,.23,1.5,.73,0,-3.06,0);
      box(g,neon,.25,.14,.74,0,-3.55,0);
      paddles.push({group:g,i,s});
    }
  }
  for(const s of [-1,1]){
    box(root,navy,.26,1.52,41.5,s*2,-.98,-13.25);
    box(root,gold,.31,.16,41.5,s*2,-.18,-13.25);
    box(root,neon,.1,.064,41.5,s*2.14,-.47,-13.25);
    for(let i=0;i<33;i++) box(root,red,.08,.52,.52,s*2.13,-.93,7-i*1.24).rotation.x=.785;
    for(const [mat,y,height] of [[navy,-.93,1.76],[gold,.01,.13],[red,-.39,.32],[neon,-.65,.054]] as const){
      const rail=box(root,mat,.28,height,3.54,s, y,8.84);
      rail.rotation.y=-s*.59;
    }
  }
  const prow=new THREE.BufferGeometry();
  prow.setAttribute("position",new THREE.Float32BufferAttribute([-2,0,7.36, 0,0,10.36, 2,0,7.36],3));
  prow.computeVertexNormals();root.add(new THREE.Mesh(prow,navy));
  box(root,navy,3.98,1.6,.27,0,-.85,7.31);
  for(const s of [-1,1]) box(root,gold,.082,.035,2.37,s*.65,.024,8.4).rotation.y=-s*.59;
  box(root,gold,.38,2.2,.4,0,-.76,10.32).rotation.x=.27;
  box(root,neon,.38,.38,.38,0,.42,10.66).rotation.z=.785;
  const gates=Array.from({length:8},(_,i)=>{
    const g=new THREE.Group();g.userData.noCollide=true;root.add(g);
    for(const s of [-1,1]){
      const x=s*(14+2*Math.cos(i*4)), height=9+5*Math.sin(i*3+s);
      box(g,navy,2.3,height+2,2.3,x,height/2-2,0);
      box(g,navy,3.2,.65,3.2,x,height-.85,0);
      box(g,gold,2.58,.22,2.58,x,height-1.54,0);
      box(g,red,2.42,.78,2.42,x,height-2.08,0);
    }
    return g;
  });
  const random=rng(16), helper=new THREE.Object3D();
  const spray=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),neon,430);
  spray.frustumCulled=false;root.add(spray);
  const drops=Array.from({length:spray.count},()=>[random(),random(),random(),random()]);
  const light=new THREE.PointLight(0xff7338,130,21);
  light.position.set(-3,5,2);root.add(light);
  return {root, update(b:number) {
    root.visible=shades.visible=b>=0 && b<7;
    if(!root.visible) return;
    glass.uniforms.beat.value=b;
    backdrop.material.uniforms.t.value=b*60/WIN_BPM;
    gates.forEach((g,i)=>g.position.z=24-(i*19+b*7.6)%152);
    for(const {group,i,s} of paddles){
      const a=strokeTime(b,i)*Math.PI*2;
      group.position.copy(cast.crowd[i].rig.jointPosition(s>0?"LeftHand":"RightHand"));
      group.rotation.set(-.46*Math.cos(a),0,s*(.48-.23*Math.sin(a)));
    }
    drops.forEach(([p,q,r,w],i)=>{
      const f=(p+b*(.9+r*.55))%1, s=i%2?1:-1;
      helper.position.set(s*(.68+f*(3.85+q*2.5)),-1.35+4*f*(1-f)*(.38+r*1.35),10.21-f*5.7-w*.36);
      helper.scale.setScalar((1-f)*(.016+.072*q));helper.scale.z*=2.8;
      helper.updateMatrix();spray.setMatrixAt(i,helper.matrix);
    });
    spray.instanceMatrix.needsUpdate=true;
  }, dispose(){
    shades.removeFromParent();
    for(const m of [navy,red,gold,neon,glass,backdrop.material])m.dispose();
    prow.dispose();river.geometry.dispose();river.material.dispose();
    unit.dispose();backdrop.geometry.dispose();spray.geometry.dispose();spray.dispose();
  }};
}
