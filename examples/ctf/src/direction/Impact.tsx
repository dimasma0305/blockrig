import * as THREE from "three";
import { smooth } from "blockrig/video";

// A flare at the R15 face plate, projected from the head each frame. Z testing lets a hand cover it.
export function eyeFlare() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { power: { value: 0 }, hot: { value: 0 } },
    vertexShader: `varying vec2 p;
      void main(){
        p=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=vec2(p.x,p.y+p.x*.06);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `varying vec2 p; uniform float power,hot;
      void main(){
        vec3 tint=mix(vec3(.02,.6,1.),vec3(1.,.08,.012),hot);
        float v=exp(-length(p)*11.)*2.5+exp(-abs(p.y)*125.-abs(p.x)*1.8)*3.;
        v+=exp(-abs(p.x+p.y*.42)*160.-abs(p.y)*13.)*3.;
        gl_FragColor=vec4(power*(v*tint+vec3(4.)*exp(-length(p)*45.)),1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), material);
  mesh.renderOrder = 25;
  return { mesh, update(head: THREE.Group, b: number) {
    mesh.visible = b >= 7.81 && b < 9.6;
    if (!mesh.visible) return;
    const age = b - 7.81;
    mesh.position.copy(head.localToWorld(new THREE.Vector3(0.292, 0.43, -0.69)));
    material.uniforms.hot.value = 1;
    material.uniforms.power.value = smooth(age / .13) * smooth((1.79 - age) / .8) * (.45 + 1.7 * Math.exp(-8 * Math.abs(age - .18)));
  }, dispose() { mesh.geometry.dispose(); material.dispose(); } };
}
