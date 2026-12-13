import * as THREE from "three";
import { rng, smooth } from "blockrig/video";
import type { Rig } from "blockrig";
import { steps } from "../cast/clips";
import { WIN_BPM } from "../story";

// The sky and river share a world-space horizon. Each footfall leaves a ring at the
// planted ankle while the camera travels, even when frames are rendered out of order.
const fragmentShader = `
varying vec3 ray;
uniform float t, beat, stride, heroZ;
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
  float x=atan(d.x,-d.z), y=max(.0,d.y);
  vec2 uv=vec2(x-.055,y-.26);
  float r=length(uv);
  float m=mist(vec2(x*2.5+t*.041,y*10.2));
  float n=mist(uv*25.+vec2(m*2.,0.));
  vec3 haze=vec3(1.,.018,.024);
  vec3 col=mix(vec3(.28,.022,.047),vec3(.003,.004,.019),smoothstep(.03,.49,y));
  col+=vec3(.035,.036,.077)*m*m;
  col+=haze*(.06+1.7*exp(-abs(r-.209)*17.))*(.25+1.75*m*m);
  col=mix(col,vec3(2.4,.06,.031)*(.22+1.7*n*n),1.-smoothstep(.206,.208,r));
  col+=vec3(2.9,.65,.28)*exp(-abs(r-.207)*540.);
  col*=1.-.86*smoothstep(.53,.72,m+n*.07);
  col+=vec3(.15,.3,.5)*pow(m,7.);
  for(int i=0;i<3;i++){
    float k=float(i), h=(.21-k*.057)*mist(vec2(x*(5.+k*3.),7.+k*5.));
    col=mix(col,vec3(.15,.014,.046)*exp(-1.35*k),1.-smoothstep(h,h+.004,y));
  }
  col+=vec3(.19,.013,.017)*exp(-y*30.);
  return col;
}
void main(){
  vec3 d=normalize(ray);
  if(d.y>=-.002){gl_FragColor=vec4(sky(d),1.);return;}
  vec2 p=cameraPosition.xz+d.xz*(-cameraPosition.y/d.y);
  float nearMask=1.-smoothstep(10.,49.,length(p-cameraPosition.xz));
  vec2 q=p*vec2(.64,1.84)+vec2(.16*t,.27*t);
  float v=(mist(q)-.48)*nearMask, h=(noise(q*3.)-.5)*nearMask;
  float rings=0.;
  for(int i=0;i<6;i++){
    float k=float(i);
    float age=(beat-(k==5.? 9.:1.5*k))*.543;
    vec2 delta=p-vec2(mod(k,2.)>.5?-.51:.51,(k*.5+.25)*stride);
    float front=length(delta)-age*2.8;
    rings+=step(0.,age)*exp(-age*1.72-abs(front)*4.)*(.5+.5*cos(36.*front));
  }
  float shock=abs(length(p-vec2(0.,heroZ))-(beat-8.)*5.);
  rings+=exp(-shock*5.)*step(8.,beat);
  vec3 reflected=normalize(vec3(d.x+.12*v,-d.y+.23*v+.036*h+.09*rings,d.z));
  vec3 col=sky(reflected)*(.37+.34*v)+vec3(.004,.004,.013);
  // The hero casts a long broken reflection toward the lens.
  vec2 dir=normalize(cameraPosition.xz-vec2(0.,heroZ));
  vec2 diff=p-vec2(0.,heroZ);
  float along=dot(diff,dir), lateral=abs(dot(diff,vec2(dir.y,-dir.x))+v*.74);
  col*=1.-.91*(1.-smoothstep(.48,1.65,lateral))*smoothstep(-1.4,.1,along)*(1.-smoothstep(.0,6.,along));
  col+=vec3(3.7,.45,.29)*rings+vec3(.37,.45,.73)*smoothstep(.2,.43,v+.24*h);
  gl_FragColor=vec4(col,1.);
}`;

export function stillwater(rig: Rig) {
  const root = new THREE.Group(), random = rng(98);
  const uniforms = {t:{value:0}, beat:{value:0}, stride:{value:steps.stride(rig)}, heroZ:{value:0}};
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false, toneMapped:false,
    vertexShader:`varying vec3 ray;void main(){
      ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,0.,1.);
    }`, fragmentShader,
  }));
  sky.renderOrder=-9999; sky.frustumCulled=false; sky.userData.noCollide=true;
  const water=new THREE.Mesh(new THREE.PlaneGeometry(550,550),new THREE.ShaderMaterial({
    uniforms, toneMapped:false, fragmentShader,
    vertexShader:`varying vec3 ray;void main(){
      vec4 at=modelMatrix*vec4(position,1.);
      ray=at.xyz-cameraPosition;
      gl_Position=projectionMatrix*viewMatrix*at;
    }`,
  }));
  water.rotation.x=-Math.PI/2;
  water.name="River";
  // Shader surfaces are skipped by the staging probe. Put a thin slab just below y=0.
  water.userData.colliders = [{name:"River", size:[550,550,.1], matrix:new THREE.Matrix4().makeTranslation(0,0,-.05)}];
  root.add(sky,water);
  const stone=new THREE.MeshStandardMaterial({ color: "#252336", roughness:.52 });
  const ember=new THREE.MeshBasicMaterial({color:new THREE.Color(3,.07,.019),toneMapped:false});
  const cube=new THREE.BoxGeometry();
  for(let i=0;i<22;i++){
    const a=i*2.4, radius=17+random()*35, height=3+random()*13;
    const g=new THREE.Group();
    g.position.set(radius*Math.sin(a),0,radius*Math.cos(a));
    g.rotation.z=(random()-.5)*.37;root.add(g);
    for(const [scale,y,h,mat] of [[1.7,0,height,stone],[2.1, height-.8,.4,stone],[1.78,height-1.45,.065,ember]] as const){
      const m=new THREE.Mesh(cube,mat);
      m.scale.set(scale,h,scale);m.position.y=y+h/2;g.add(m);
    }
  }
  // A folded strip with a travelling wave. The root stays on the neck and the tip
  // lags the head, so the fabric continues moving after the actor stops.
  const red=new THREE.MeshStandardMaterial({color:"#bc0b1c",emissive:"#560009",roughness:.81,side:THREE.DoubleSide});
  const wrap=new THREE.Mesh(new THREE.BoxGeometry(1.56,.31,1.34),red);
  root.add(wrap);wrap.userData.noCollide=true;
  const tails=[0,1].map(k=>{
    const g=new THREE.PlaneGeometry(1,1,44,3);
    const mesh=new THREE.Mesh(g,red);mesh.frustumCulled=false;mesh.userData.noCollide=true;
    root.add(mesh);return {g,k};
  });
  const back=new THREE.PointLight(0xff1409,163,24);
  const edge=new THREE.PointLight(0xff241b,52,7);
  const blue=new THREE.PointLight(0x61bfff,38,12);
  const ash=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),ember,410);
  ash.frustumCulled=false;root.add(back,blue,edge,ash);
  const motes=Array.from({length:ash.count},()=>[random(),random(),random(),random()]);
  const helper=new THREE.Object3D();
  return {root,update(b:number) {
    const t=b*60/WIN_BPM, neck=rig.jointPosition("Neck"), z=rig.object.position.z;
    uniforms.t.value=t;uniforms.beat.value=b;uniforms.heroZ.value=z;
    edge.position.set(-1,.87,z-2.3);
    back.position.set(-1.9,5.3,z-3);blue.position.set(3.5,4.4,z+1.2);
    wrap.position.copy(neck);wrap.position.y-=.19;wrap.rotation.z=-.14;
    const gust=smooth((b-7.64)/.67);
    for(const {g,k} of tails) {
      const pos=g.attributes.position;
      for(let i=0;i<pos.count;i++){
        const u=i%45/44, v=Math.floor(i/45)/3-.5, phase=7*u-3.76*t+k;
        const h=u*(k?3.32:4.15), w=(k?.29:.47)*(1-u*.55);
        pos.setXYZ(i,neck.x-.39-h*(1.19+.26*gust)+u*.29*Math.cos(phase),
          neck.y-.22+h*(.19+.11*gust-.18*k+.23*Math.sin(phase))+v*w+.12*Math.sin(phase*2)*u,
          neck.z-.48-h*(.72-.32*gust+.12*Math.cos(phase))-.1*Math.sin(v*6+phase));
      }
      pos.needsUpdate=true;g.computeVertexNormals();
    }
    motes.forEach(([p,q,r,w],i)=>{
      const f=(p+t*(.078+r*.11)+gust*.15)%1;
      const x=(q-.5)*25-3*f, y=f*12, depth=w*22-10;
      const size=(.009+.029*r)*Math.sin(Math.PI*f)*smooth((Math.hypot(x,depth-z)-1.7)/1.7);
      helper.position.set(x,y,depth);helper.scale.set(size,size*(1+4*r),size);
      helper.rotation.set(t*.56,q*6,.48+r);helper.updateMatrix();ash.setMatrixAt(i,helper.matrix);
    });
    ash.instanceMatrix.needsUpdate=true;
  },dispose(){
    for(const m of [sky,water,ash]){m.geometry.dispose();m.material.dispose();}
    for(const {g} of tails)g.dispose();
    ash.dispose();stone.dispose();cube.dispose();wrap.geometry.dispose();red.dispose();
  }};
}
