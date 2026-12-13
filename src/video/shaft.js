import * as THREE from "three";

// https://create.roblox.com/docs/reference/engine/classes/Atmosphere#Haze
// https://create.roblox.com/docs/reference/engine/classes/SpotLight
// BlockRig extra. A shaft scatters light toward the eye in hazy air.
// Emission from the lamp and illumination of surfaces remain independent.
const vertexShader = `
  varying vec3 exitPoint, eye;
  void main(){
    exitPoint = position;
    mat3 basis = mat3(modelViewMatrix);
    vec3 scale2 = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    eye = (-modelViewMatrix[3].xyz * basis) / scale2;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;
const fragmentShader = `
  varying vec3 exitPoint, eye;
  uniform float radius, reach, seconds, intensity;
  uniform vec3 tint;
  float widthAt(float y){ return radius * mix(.035,1.,y/reach); }
  void main(){
    vec3 ray = eye - exitPoint;
    // The frustum is convex. Starting on its back wall, find the other
    // boundary on the way to the eye, including either end cap.
    float lo = 0., hi = 1.;
    for(int j=0; j<12; j++){
      float t = (lo + hi) * .5;
      vec3 p = exitPoint + ray*t;
      float r = widthAt(p.y);
      if(p.y>=0. && p.y<=reach && dot(p.xz,p.xz)<=r*r) lo=t;
      else hi=t;
    }
    float density = 0.;
    for(int j=0; j<10; j++){
      vec3 p = exitPoint + ray*lo*(float(j)+.5)*.1;
      float r = widthAt(p.y);
      float falloff = max(0.,1.-dot(p.xz,p.xz)/(r*r));
      float veil = .85+.15*sin(p.y*1.6 + p.z*2.2 + sin(p.x*3.1-seconds*.65) + seconds*.47);
      density += falloff*falloff*veil*(1.-smoothstep(.06,1.,p.y/reach));
    }
    float scatter = 1.-exp(-density*lo*length(ray)*.1/radius);
    gl_FragColor = vec4(tint*intensity*scatter,1.);
  }`;

/**
 * BlockRig extra. Ray-march the air inside a capped spotlight beam. Local +Y
 * runs from the emitter along the beam. Depth-test at the back surface, so
 * opaque objects intersecting the volume can cut off the entire ray.
 */
export function lightShaft({length=30,radius=4,color="#c9e7ff"}={}) {
  if (![length,radius].every(Number.isFinite) || length<=0 || radius<=0)
    throw new RangeError("Expected a positive beam length and radius");
  const uniforms = {radius:{value:radius},reach:{value:length},tint:{value:new THREE.Color(color)},
    intensity:{value:0},seconds:{value:0}};
  const geometry = new THREE.CylinderGeometry(radius,radius*.035,length,32).translate(0,length/2,0);
  const material = new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const root = new THREE.Mesh(geometry,material);
  root.name="Light shaft"; root.userData.noCollide=true; root.visible=false;
  const up = new THREE.Vector3(0,1,0), axis = new THREE.Vector3();
  return {
    root,
    update(from,toward,seconds,intensity=.22) {
      axis.subVectors(toward,from);
      root.position.copy(from);
      root.visible=intensity>0 && axis.lengthSq()>1e-10;
      root.quaternion.setFromUnitVectors(up,root.visible ? axis.normalize() : up);
      uniforms.seconds.value=seconds;
      uniforms.intensity.value=root.visible ? intensity : 0;
    },
    dispose(){root.parent?.remove(root);geometry.dispose();material.dispose();},
  };
}
