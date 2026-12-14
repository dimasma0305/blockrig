// BlockRig extra. Named palettes for dramatic changes of scene. Radiance is linear.
// https://create.roblox.com/docs/reference/engine/classes/ColorCorrectionEffect
// https://create.roblox.com/docs/reference/engine/classes/SunRaysEffect
// These are artistic settings. Roblox does not specify the shaders or their order.
const profiles = {
  //                 key tint          shade tint         air tint         rim   shafts  density  saturation
  sunlight: [[1,.72,.35],    [.19,.51,1],    [.68,.84,1],      .42, .17, .0026, 1.28],
  storm:    [[.08,.82,1],    [.32,.22,1],    [.08,.39,.96],    .63, .07, .0044, 1.38],
  triumph:  [[1,.53,.08],    [.03,.84,.86],  [1,.59,.32],      .94, .25, .0040, 1.34],
  stage:    [[1,.16,.53],    [.08,.64,1],    [.27,.10,.88],    .72, .06, .0018, 1.29],
  twilight: [[1,.49,.18],    [.16,.31,1],    [.25,.28,.88],    .32, .00, .0014, 1.27],
  dawn:     [[1,.65,.26],    [.19,.49,.84],  [1,.64,.35],      .32, .14, .0021, 1.18],
};

/** Resolve immutable inputs for the two passes. No state from the previous shot. */
export function filmSettings({look="sunlight",strength=1,pulse=0}={}){
  if(!Object.hasOwn(profiles,look)) throw new RangeError("Unknown film look "+look);
  if(!Number.isFinite(strength)||!Number.isFinite(pulse)) throw new TypeError("Invalid film strength");
  const [key,shade,air,rim,shafts,density,saturation]=profiles[look];
  const power=Math.max(0,Math.min(1,strength)), hit=Math.max(0,Math.min(1,pulse));
  return {key:[...key],shade:[...shade],air:[...air],power,saturation,
    rim:power*rim*(1+hit*.55),shafts:power*shafts*(1+.24*hit),density:power*density};
}

// Camera depth is positive along the view axis. Reconstruct each ray in world
// space so shafts stay in the set when the lens tilts, rolls or moves.
// https://create.roblox.com/docs/reference/engine/classes/Camera#FieldOfView
export const airShader = `
uniform vec3 keyTint, shadeTint, airTint;
uniform float rimPower, beamPower, hazeDensity;
uniform mat4 eyeWorld;
uniform vec2 lensScale, planes;
float eyeDepth(float d) {
  return planes.x * planes.y / mix(planes.y, planes.x, d);
}
float lip(vec2 p, float z) {
  float dz=eyeDepth(readDepth(clamp(p,vec2(.001),vec2(.999))))-z;
  return smoothstep(.26+z*.025,1.0+z*.10,dz);
}
float edgeLight(vec2 p, vec2 delta, float z) {
  return .56*lip(p+delta,z)+.29*lip(p+delta*2.3,z)+.15*lip(p+delta*5.0,z);
}
// Integrate a band-limited pattern of gaps in the canopy along the camera ray.
// An analytic line integral of cos avoids ray-march banding on moving shots.
float band(float origin,float span,float freq) {
  float halfPhase=.5*freq*span;
  float k=abs(halfPhase)<.001?1.0:sin(halfPhase)/halfPhase;
  return cos(origin*freq+halfPhase)*k;
}
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float z=eyeDepth(depth);
  vec3 ray=mat3(eyeWorld)*vec3((2.0*uv-1.0)*lensScale,-1.0);
  float distanceToPoint=z*length(ray);
  vec3 c=inputColor.rgb;
  float groundMask=1.0-smoothstep(150.,330.,z);
  float haze=1.-exp(-hazeDensity*max(distanceToPoint-6.,0.));
  c=mix(c,airTint*.36,haze*.69*groundMask);

  // Directional edge lighting on the near side of real depth discontinuities.
  vec2 stepUV=vec2(.0018,.00105);
  float primary=edgeLight(uv,stepUV*vec2(-1.,.84),z);
  float secondary=edgeLight(uv,stepUV*vec2(1.,.36),z);
  float back=1.-smoothstep(14.,42.,z);
  c+=rimPower*back*(keyTint*primary+shadeTint*secondary*.66);

  if(beamPower>0.0) {
    vec3 cut=vec3(.78,-.54,.32);
    float path=min(z,35.);
    float origin=dot(eyeWorld[3].xyz,cut);
    float span=path*dot(ray,cut);
    float bands=.51+.25*band(origin,span,1.7)+.16*band(origin+1.2,span,4.1)+.08*band(origin,span,9.);
    float shaft=pow(max(bands,0.),3.)*smoothstep(1.,19.,path);
    c+=keyTint*beamPower*shaft*2.2;
  }
  outputColor=vec4(c,inputColor.a);
}`;

// After tone mapping. Keep clipped whites, signage and the darkest ink neutral.
// A curved toe keeps detail in dark clothes. The colour split fades near skin tones.
export const printShader = `
uniform float printPower, printSaturation;
uniform vec3 printKey, printShade;
vec3 printColour(vec3 rgb) {
  vec3 c=clamp(rgb,vec3(0.),vec3(1.));
  float y=dot(c,vec3(.2126,.7152,.0722));
  float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
  float skin=smoothstep(.015,.14,c.r-c.b)*smoothstep(.0,.07,c.g-c.b)*(1.-smoothstep(.26,.52,chroma));
  vec3 ink=mix(vec3(y),c,mix(printSaturation,1.04,skin));
  ink=max(vec3(0.),ink);
  ink=ink*(1.17-.17*ink);
  ink*=mix(.56,1.0,smoothstep(.0,.26,y));
  float high=smoothstep(.06,.68,y);
  vec3 tone=mix(printShade,printKey,high);
  vec3 shift=tone-dot(tone,vec3(.2126,.7152,.0722));
  float zone=smoothstep(.001,.09,y)*(1.-smoothstep(.54,.96,y));
  ink+=shift*zone*(.071+.062*high)*(1.-.8*skin);
  ink+=.004*printShade*(1.-smoothstep(.0,.05,y));
  return mix(rgb,clamp(ink,vec3(0.),vec3(1.)),printPower);
}`;
