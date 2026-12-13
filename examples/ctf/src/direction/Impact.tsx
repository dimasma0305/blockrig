import * as THREE from "three";
import { AbsoluteFill } from "remotion";
import { rng, smooth } from "blockrig/video";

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
    mesh.visible = (b >= 2 && b < 4) || (b >= 8 && b < 10);
    if (!mesh.visible) return;
    const age = b % 2;
    mesh.position.copy(head.localToWorld(new THREE.Vector3(0.292, 0.43, -0.69)));
    material.uniforms.hot.value = b > 7 ? 1 : 0;
    material.uniforms.power.value = smooth(age / 0.22) * smooth((2 - age) / 0.6) * (0.39 + 2.45 * Math.exp(-6 * Math.abs(age - (b >= 8 ? 0.46 : 1))));
  }, dispose() { mesh.geometry.dispose(); material.dispose(); } };
}

// Brush lines shoot out from the cut. The field stays open over the eyes.
const rand = rng(43);
const streaks = Array.from({ length: 122 }, (_, i) => {
  const a = i * Math.PI * 2 / 122, dx = Math.cos(a), dy = Math.sin(a);
  const near = 245 + rand() * 660, w = 1 + 14 * rand() ** 4;
  return `M${dx * near} ${dy * near} L${1300 * dx + w * dy} ${1300 * dy - w * dx} L${1300 * dx - w * dy} ${1300 * dy + w * dx}Z`;
}).join("");

// Hand-cut lettering, narrow white faces and a deep red extrusion.
const letters = "M0 135L48 0H107L134 135H89L86 109H52L45 135ZM60 77H84L80 28Z " +
  "M139 0H185V96H213V0H259V109L234 135H162L139 111Z " +
  "M269 135V0H372L393 23V72L373 90L398 135H347L326 96H314V135ZM314 34V62H347V34Z " +
  "M400 135L448 0H507L534 135H489L486 109H452L445 135ZM460 77H484L480 28Z";
export function Impact({ beat }: { beat: number }) {
  if (beat >= 7 && beat < 8) {
    const t = beat - 7;
    const slash = smooth((t - 0.52) / 0.23);
    return <AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <rect width="1080" height="385" fill="#07050b"/>
        <rect y="1535" width="1080" height="385" fill="#07050b"/>
        <g transform={`translate(540 1394) rotate(-5) scale(${1.08 - 0.1 * t})`}>
          <text textAnchor="middle" fontFamily="Arial" fontWeight="900" fontSize="102" stroke="#13010a" strokeWidth="17" paintOrder="stroke" fill="#ff3549">#8,000,000,000</text>
          <path d="M-710 123L640 -240L-284 56L570 -137L-690 150Z" fill="#ff1126" transform={`translate(${-1400 * (1 - slash)} 0)`}/>
          <path d="M-710 123L640 -240L-280 38Z" fill="white" transform={`translate(${-1400 * (1 - slash)} 0)`}/>
        </g>
        <path d={streaks} fill="black" opacity={0.4} transform={`translate(540 920) scale(${1.3 - t * 0.32})`}/>
      </svg>
    </AbsoluteFill>;
  }
  const age = beat < 10 ? beat % 2 : beat - 10;
  const punch = Math.exp(-age * 4.1) + (beat >= 12 ? 0.6 * Math.exp(-(beat - 12) * 5) : 0);
  const seal = beat - 11.95;
  const hot = beat >= 8;
  const stroke = hot ? "#ff4014" : "#63dfff";
  const squash = 1 + 0.36 * Math.exp(-8 * Math.max(0, seal));
  return <AbsoluteFill>
    <svg viewBox="0 0 1080 1920" width="100%" height="100%">
      <defs>
        <linearGradient id="metal" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#ffdb6c"/><stop offset=".46" stopColor="#fffef9"/>
          <stop offset=".50" stopColor="#ffc33f"/><stop offset="1" stopColor="#fff8cb"/>
        </linearGradient>
      </defs>
      <path d={streaks} transform={`translate(540 912) rotate(${beat * 5}) scale(${1.24 - 0.36 * punch})`} opacity={0.04 + 0.69 * punch} fill={age < 0.09 ? "#110a29" : "#fff"} />
      {punch > 0.01 && <g transform={`translate(540 960) rotate(${hot ? -24 : 22})`}>
        <path d="M-970 -19L940 -78L-290 0L760 37L-960 24Z" fill={stroke} opacity={punch} transform={`translate(0 ${(age - 0.09) * 4600})`}/>
      </g>}
      {seal > 0 && <g transform={`translate(540 1410) rotate(-8) scale(${squash})`} opacity={smooth(seal / 0.13)}>
        <path fill="#ff340a" d="M-454 133L260 51L112 85L460 58L-74 137L-18 113Z"/>
        <g transform="skewX(-15) scale(1.29) translate(-267 -68)" strokeLinejoin="round" fillRule="evenodd">
          <path d={letters} transform="translate(0 11)" stroke="#1b060d" strokeWidth="18" fill="#210816"/>
          <path d={letters} stroke="#f5380b" strokeWidth="4" fill="url(#metal)"/>
        </g>
        <path d="M0 -154C-138 -270 -138 -44 0 -154C138 -270 138 -44 0 -154Z" fill="none" stroke="#480915" strokeWidth="31"/>
        <path d="M0 -154C-138 -270 -138 -44 0 -154C138 -270 138 -44 0 -154Z" fill="none" stroke="#ffdf64" strokeWidth="19"/>
        <path d="M-127 -159h32m-16 -16v32" stroke="white" strokeWidth="8"/>
      </g>}
    </svg>
  </AbsoluteFill>;
}
