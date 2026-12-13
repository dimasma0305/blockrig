// BlockRig extra. A stylised cosmic backdrop for the isolated subject of a transformation shot.
// Closest Roblox concepts: https://create.roblox.com/docs/reference/engine/classes/Sky
// and https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter
import * as THREE from "three";
import { clamp01, rng } from "./motion.js";

// The accretion disk is drawn in the sky pass. Dust, fragments and wings have real parallax.
const sky = `
varying vec2 uv0;
uniform float time, aspect, angle, surge, fire, size, halo, lightning, wave;
uniform vec2 offset;
float hash(vec2 p) {
  vec3 p3 = fract(p.xyx * vec3(.1031,.11369,.13787));
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float clouds(vec2 p) {
  float f=0., w=.54;
  for(int i=0;i<5;i++){ f+=noise(p)*w; p=mat2(1.78,1.13,-1.13,1.78)*p+9.2; w*=.51; }
  return f;
}
float stars(vec2 p,float s) {
  p*=s;
  float n=hash(floor(p));
  vec2 v=fract(p)-.15-.7*vec2(fract(n*120.),fract(n*381.));
  float r=length(v);
  return smoothstep(.89,1.,n)*(.8+.2*sin(time*4.+n*77.))*(1.-smoothstep(.0,.09,r));
}
void main() {
  vec2 p=(uv0-.5)*vec2(aspect,1.);
  p.y-=.085;
  float c=cos(angle),s=sin(angle);
  p=mat2(c,s,-s,c)*p/size;
  float r=max(.001,length(p));
  vec2 d=p/r;
  vec2 q=p*(1.-.021/(r*r+.012))+offset;
  float gas=clouds(q*5.1+vec2(.04*time,1.3));
  float dust=clouds(q*11.+gas);
  vec3 mid=mix(vec3(.28,.032,.97),vec3(1.,.036,.012),fire);
  vec3 edge=mix(vec3(.04,.66,1.),vec3(1.,.42,.026),fire);
  vec3 col=vec3(.002,.002,.013)+mid*pow(gas,4.)*(.18+1.6*dust);
  col+=vec3(.68,.83,1.)*(stars(q,59.)+stars(q+2.6,117.)*.56+stars(q,190.)*.25);
  float a=atan(d.y,d.x);
  vec2 spin=vec2(cos(a+time*.47),sin(a+time*.47));
  float n=clouds(spin*4.+d*1.8+vec2(0.,r*7.));
  float horizon=.159+.004*n;
  float ring=abs(r-horizon);
  float outer=smoothstep(horizon-.002,horizon+.003,r);
  col*=.035+.965*outer;
  col+=mid*exp(-ring*18.)*(.5+3.*n)*outer;
  col+=edge*(.4+surge)*exp(-ring*55.)*(.2+n*3.);
  col+=vec3(2.8)*exp(-ring*450.);
  float corona=pow(max(.0,noise(spin*54.+n+time*.4)),5.);
  col+=edge*corona*exp(-ring*13.)*outer;
  // Displaced, ribbon-thin gas lanes bend up and around the black centre.
  float y=p.y+.05*exp(-p.x*p.x*62.)-.015;
  float band=abs(y);
  float lanes=clouds(vec2(p.x*3.-time*.51, y*135.+dust*2.));
  float light=.75+3.*lanes*lanes;
  col+=mid*exp(-band*33.)*light*.35;
  col+=edge*exp(-band*114.)*light*1.3+vec3(2.)*exp(-band*520.);
  float rush=pow(hash(floor(d*245.)),12.)*smoothstep(.14,.5,r);
  col+=edge*rush*(surge*.65+.05);
  // Each spoke has a split, tapered point. The two inscribed bands turn independently.
  if (halo>0.) {
    float scale=.78+.22*halo;
    float h=r/scale;
    float theta=a-angle+time*.12;
    float arc=abs(fract(theta*1.909859+.5)-.5);
    float small=abs(fract((a+time*.12)*7.639437+.5)-.5);
    float ray=max(0.,1.-arc*4.6);
    float longRay=max(0.,1.-arc*18.);
    float outerRadius=.224+ray*ray*.069+longRay*.092;
    float blade=smoothstep(.207,.216,h)*(1.-smoothstep(outerRadius,outerRadius+.0015,h));
    float cuts=abs(h-.19)+arc*.064;
    float glyph=exp(-abs(cuts-.013)*860.)+exp(-cuts*420.);
    float rails=exp(-abs(h-.174)*1100.)+exp(-abs(h-.207)*860.)+exp(-abs(h-.212)*1300.);
    float ticks=smoothstep(.214,.219,h)*(1.-smoothstep(.23,.265,h))*exp(-small*14.);
    float light=rails+glyph+ticks+blade*(.08+.6*ray+1.8*longRay);
    col=mix(col,col*.12,halo*smoothstep(.16,.176,h)*(1.-smoothstep(.215,.224,h)));
    col+=halo*(vec3(2.7,1.32,.21)*light+vec3(1.,.24,.014)*exp(-abs(h-.212)*44.)*.55);
  }
  // Wind the bolts around the dark centre. Keep the forks outside the face.
  if (lightning>0. && r>.126) {
    vec2 path=vec2(r*8.,floor(time*16.)*.71);
    float bend=clouds(path)*.54+noise(path*6.)*.085;
    float phase=a*1.2732395+bend+time*.25;
    float mainArc=abs(fract(phase)-.5)*r;
    float fork=abs(fract(phase+noise(path*3.)*.13+max(.0,r-.23)*1.5)-.5)*r;
    float bolt=exp(-mainArc*660.)*4.+exp(-mainArc*85.)*.77;
    bolt+=smoothstep(.2,.27,r)*exp(-fork*850.)*1.6;
    col+=lightning*smoothstep(.126,.19,r)*bolt*(edge+vec3(.42));
  }
  if (wave>0. && wave<1.) {
    float front=abs(r-.09-.57*wave+.013*(dust-.5));
    col+=(edge+vec3(.38))*(exp(-front*430.)*3.+exp(-front*57.))*(1.-wave);
  }
  gl_FragColor=vec4(col,1.);
}`;

// Curved, folded crystal vanes. Each ridge and edge is split to catch light independently.
function feathers() {
  const vertices = [], tones = [], indices = [];
  const point = (x,y,z,tone) => { vertices.push(x,y,z); tones.push(tone); };
  for (let layer=0;layer<2;layer++) {
    for(let i=0;i<19;i++) {
      const u=i/18, k=(1-layer*.31)*(1-.055*(i%3));
      const x=.5+1.6*Math.sin(u*2.3), y=.22+.82*Math.cos(u*2.9);
      const endX=k*(6.65-3.1*u+.94*Math.sin(3.14*u));
      const endY=k*(4.7-8.4*u+1.35*u*u);
      const start=vertices.length/3;
      for(let j=0;j<=12;j++) {
        const t=j/12, bow=Math.sin(t*Math.PI);
        const w=(.11+.33*bow)*(1-t*t)*k;
        const xx=x+(endX-x)*t-.54*bow;
        const yy=y+(endY-y)*t+bow*(.91-u*1.6);
        const z=layer*.34-.56*t-.89*bow+.035*i;
        point(xx,yy+w,z,.96);
        point(xx,yy+w*.83,z,.12);
        point(xx,yy,z+w*.8,.32+.28*t);
        point(xx,yy-w,z,.04);
        if(j===0) continue;
        const a=start+j*4;
        for(let n=a;n<a+3;n++) indices.push(n-4,n-3,n,n,n-3,n+1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute("tone",new THREE.Float32BufferAttribute(tones,1));
  g.setIndex(indices);
  return g;
}

/** BlockRig extra. An eclipse backdrop, perspective debris and wings. Anchor at the shoulders,
 * Supply spread, fire, halo and lightning intensity in [0,1], yaw and roll in radians.
 * Animate wave from 0 to 1 for a shock front (both endpoints are clear). Hide with negative seconds. */
export function eclipseAura({ bpm = 130, seed = 27 } = {}) {
  const root = new THREE.Group(), random = rng(seed);
  root.name = "Eclipse";
  root.userData.noCollide = true;
  const u = { time: {value:0}, aspect: {value:1}, angle: {value:0}, surge: {value:0},
    halo: {value:0}, lightning: {value:0}, wave: {value:0}, fire: {value:0}, size: {value:1}, offset: {value:new THREE.Vector2()} };
  const space = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms:u, depthWrite:false, depthTest:false, toneMapped:false,
    vertexShader:`varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:sky,
  }));
  space.renderOrder = -9999;
  space.frustumCulled = false;
  root.add(space);
  const geometry = feathers(), material = new THREE.ShaderMaterial({
    uniforms:u, side:THREE.DoubleSide, toneMapped:false,
    vertexShader:`attribute float tone; varying float v; varying vec3 p;
      void main(){v=tone;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float v; varying vec3 p; uniform float time,fire,surge;
      void main(){
        float t=length(p.xy);
        vec3 base=mix(vec3(.075,.02,.47),vec3(.55,.02,.005),fire);
        vec3 tip=mix(vec3(.1,.94,1.),vec3(1.,.6,.07),fire);
        float sweep=pow(.5+.5*cos(t*1.9-time*6.),5.);
        vec3 c=base*v*v*(.36+sweep)+tip*pow(v,6.)*(1.+surge*2.);
        c+=tip*(.24+v*2.)*smoothstep(3.2,6.,t);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const wings = [-1,1].map(side => {
    const mesh = new THREE.Mesh(geometry,material);
    root.add(mesh);
    return { mesh, side };
  });
  const chips = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.9),
    new THREE.MeshStandardMaterial({flatShading:true, roughness:.32, metalness:.35}), 135);
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({toneMapped:false}), 330);
  const helper = new THREE.Object3D();
  const elements = [chips,sparks].map(mesh => {
    mesh.frustumCulled = false;
    root.add(mesh);
    return Array.from({length:mesh.count}, () => ({
      a:random()*6.283, r:3.4+random()*11, phase:random(), velocity:.28+random()*.7, width:random()**3,
    }));
  });
  const ice = new THREE.Color(.075,.72,1.8), gold = new THREE.Color(2,.42,.015);
  const rear = new THREE.PointLight(0xffffff,90,20), front = new THREE.PointLight(0xffffff,22,14);
  root.add(rear,front);
  const origin = new THREE.Vector3();
  return {
    root,
    update(seconds, camera, {position=origin,spread=1,fire=0,halo=0,lightning=0,wave=0,yaw=0,roll=0}={}) {
      root.visible = seconds >= 0;
      if (!root.visible) return;
      root.position.copy(position);
      const beat=seconds*bpm/60, pulse=Math.exp(-5*(beat%1)), hot=clamp01(fire), open=clamp01(spread);
      const angle=Math.atan2(camera.position.x-position.x,camera.position.z-position.z);
      u.halo.value=clamp01(halo);
      u.lightning.value=clamp01(lightning);
      u.wave.value=clamp01(wave);
      u.time.value=seconds; u.fire.value=hot; u.surge.value=pulse; u.aspect.value=camera.aspect;
      u.offset.value.set(angle*.25,camera.position.y*.025);
      u.angle.value=.28+roll+.24*Math.sin(seconds*1.4);
      u.size.value=.91+.13*pulse+.055*Math.sin(beat*1.57);
      for (const {mesh,side} of wings) {
        mesh.position.set(side*.24,-.32,-.67);
        mesh.rotation.set(.04,yaw+side*(.22+.88*(1-open)),side*(.08*Math.sin(3*seconds)-.55*(1-open)),"YXZ");
        mesh.scale.set(side*open,open,open);
        mesh.visible=open>.002;
      }
      rear.color.copy(ice).lerp(gold,hot);
      rear.position.set(-2,2,-3.5);
      rear.intensity=62+80*pulse+145*u.lightning.value;
      front.position.set(3,-1,2.4);
      front.color.setRGB(.35,.14,.9).lerp(gold,hot);
      front.intensity=13+14*pulse;
      sparks.material.color.copy(rear.color).multiplyScalar(2.8);
      chips.material.color.copy(rear.color).multiplyScalar(.155);
      chips.material.emissive.copy(rear.color).multiplyScalar(.022);
      [chips,sparks].forEach((mesh,k) => {
        elements[k].forEach((item,i) => {
          const f=(item.phase+seconds*item.velocity*(k ? .58 : .21))%1;
          const a=item.a+seconds*item.velocity*.55, x=Math.cos(a)*item.r, z=Math.sin(a)*item.r;
          const y=(f-.5)*19+.26*x;
          // Feather out elements near the line of sight to keep the eyes clear.
          const dx=x*Math.cos(angle)-z*Math.sin(angle);
          const clear=x*Math.sin(angle)+z*Math.cos(angle)>-1 ? clamp01((Math.abs(dx)-1.85)/1.6) : 1;
          const w=(k ? .009+.023*item.width : .07+.54*item.width)*Math.sin(Math.PI*f)*clear;
          helper.position.set(x,y,z);
          helper.scale.set(w,w*(k ? 2+12*pulse : 1.45),w*.68);
          helper.rotation.set(k ? .15 : 2*a,k ? a : 3*f,k ? -.25 : a+f);
          helper.updateMatrix();
          mesh.setMatrixAt(i,helper.matrix);
        });
        mesh.instanceMatrix.needsUpdate=true;
      });
    },
    dispose() {
      if (root.parent) root.parent.remove(root);
      for (const m of [space,chips,sparks,wings[0].mesh]) {
        m.geometry.dispose(); m.material.dispose(); m.dispose?.();
      }
    },
  };
}
