import * as THREE from "three";
import { clamp01 } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/SurfaceAppearance#RoughnessMap
// Roblox does not specify animated water films. This optional layer approximates
// reflected light and a dark meniscus, without a screen-space refraction pass.
const fragmentShader = `
  varying vec2 panel;
  uniform float seconds, wetness, border, seed;
  uniform vec2 size;
  float noiseAt(vec2 p){
    vec3 v = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973) + seed);
    v += dot(v, v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  // Drop centres are stable in pane coordinates. A few stretch, slip and leave
  // a glint behind them, fading out before a new bead forms in the same cell.
  vec2 bead(vec2 p, float drift){
    vec2 cell = floor(p);
    float k = noiseAt(cell);
    float phase = fract(seconds*(.13+.08*k)+k*17.);
    float slide = drift * step(.65,k);
    vec2 q = fract(p)-.5;
    q.x -= .53*(noiseAt(cell+7.)-.5);
    q.y -= mix(.48*(noiseAt(cell-3.)-.5), .29-.62*smoothstep(.3,.88,phase),slide);
    q *= vec2(1.,1.+2.25*drift);
    float radius = .052+.103*k;
    float trail = (1.-smoothstep(.0,radius*.42,abs(q.x))) * step(0.,q.y)
      * (1.-smoothstep(.06,.49,q.y)) * slide;
    vec2 d = q/radius;
    float visible = mix(1.,smoothstep(.01,.17,phase)*(1.-smoothstep(.83,.99,phase)),slide);
    float drop = (1.-smoothstep(.73,1.,length(d)))*visible;
    float spec = 1.-smoothstep(.05,.49,length(d-vec2(-.25,.38)));
    return vec2(drop*(.22+.72*spec)+trail*visible*.11, spec+.23*max(0.,1.-abs(d.y+.65)));
  }
  void main(){
    vec2 p = panel*size;
    vec2 edge = min(panel,1.-panel)*size;
    float wet = wetness;
    if (border>0.) wet *= 1.-smoothstep(.1*border,border,min(edge.x,edge.y));
    vec2 a = bead(p*vec2(8.,2.45),1.);
    vec2 b = bead(p*16.+2.7,0.);
    vec2 light = a.x>b.x*.58 ? a : b*vec2(.58,1.);
    if (light.x*wet < .005) discard;
    gl_FragColor=vec4(mix(vec3(.025,.055,.075),vec3(.73,.91,1.),min(1.,light.y)), light.x*wet);
  }`;

/** BlockRig extra. Local +Z faces the viewer. Attach just above the glass.
 * A positive border (studs) keeps the middle of a screen clear for text. */
export function wetGlass({width,height,border=0,seed=1}={}) {
  if (![width,height,border,seed].every(Number.isFinite) || width<=0 || height<=0 || border<0)
    throw new RangeError("Expected positive pane size and nonnegative border");
  const uniforms = { seconds:{ value:0 }, wetness:{ value:0 }, size:{ value:new THREE.Vector2(width,height) },
    seed:{ value:seed*.037 }, border:{ value:border } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`varying vec2 panel;
      void main(){ panel=uv; gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader,
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
  mesh.name="Rain on glass"; mesh.visible=false; mesh.userData.noCollide=true;
  return { mesh, update(seconds,wetness) {
    mesh.visible=wetness>0;
    uniforms.seconds.value=seconds;
    uniforms.wetness.value=clamp01(wetness);
  }, dispose() {
    mesh.parent?.remove(mesh); mesh.geometry.dispose(); material.dispose();
  }};
}
