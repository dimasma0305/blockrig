// https://create.roblox.com/docs/reference/engine/classes/ColorCorrectionEffect
// https://github.com/pmndrs/postprocessing/wiki/Custom-Effects
// BlockRig extra. Local shock and heat distortion, peripheral color separation,
// tapered speed lines and a short contrast accent. No history or composer clock.
const clamp=x=>Math.min(1,Math.max(0,x));
export function impactSettings({time=0,center=[.5,.5],lines=0,fringe=0,contrast=0,
  ring=0,radius=0,heat=0}={}) {
  if (![time,center[0],center[1],lines,fringe,contrast,ring,radius,heat].every(Number.isFinite))
    throw new RangeError("Expected finite impact settings");
  return {enabled:Math.max(lines,fringe,contrast,ring,heat)>0,
    center:[center[0],center[1]], time, lines:clamp(lines), fringe:clamp(fringe),
    contrast:clamp(contrast), ring:clamp(ring), radius:Math.max(0,radius), heat:clamp(heat)};
}

export const impactShader = `
  uniform vec2 strikeCenter;
  uniform float strikeAspect, strikeTime, streakPower, fringePower, punchPower;
  uniform float wavePower, waveRadius, heatPower;
  float stripeHash(float p){
    return fract(sin(p*74.713+15.97)*831.39);
  }
  float streaks(vec2 pt, float r, float phase){
    // A line travels away from the action. Its angular position stays fixed.
    float u=atan(pt.y,pt.x)*28.64789 + 90. + phase;
    float id=floor(u);
    float seed=stripeHash(id+8.);
    float t=fract(strikeTime*(1.6+seed)+stripeHash(id));
    float d=abs(fract(u)-.5);
    float len=mix(.075,.22,seed);
    float tip=.7*t-.09;
    float along=(r-tip)/len;
    float width=.035+.12*clamp(along,0.,1.);
    float stroke=1.-smoothstep(.0,width,d);
    return stroke*smoothstep(.0,.18,along)*(1.-smoothstep(.4,1.,along))*
           smoothstep(.0,.23,t)*(1.-smoothstep(.78,1.,t));
  }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
    vec2 scaleXY=vec2(strikeAspect,1.);
    vec2 d=(uv-strikeCenter)*scaleXY;
    float r=length(d);
    vec2 outward=d/max(.0001,r)/scaleXY;
    float ringD=(r-waveRadius)*31.;
    vec2 bend=outward*wavePower*.013*ringD*exp(-ringD*ringD);
    vec2 heatWave=vec2(sin(d.y*175.+strikeTime*14.+sin(d.x*38.)),
                       cos(d.x*70.+d.y*124.+strikeTime*12.));
    bend += heatPower*.004*heatWave*(1.-smoothstep(.02,.16,r))/scaleXY;
    vec2 p=uv+bend;
    vec2 edge=abs(uv*2.-1.);
    float outer=smoothstep(.44,1.,max(edge.x,edge.y));
    vec3 c=inputColor.rgb;
    if(wavePower>0.||heatPower>0.) c=texture2D(inputBuffer,p).rgb;
    if(fringePower>0.){
      vec2 shift=outward*(fringePower*.0035*outer);
      c.r=texture2D(inputBuffer,p+shift).r;
      c.b=texture2D(inputBuffer,p-shift).b;
    }
    if(streakPower>0. && outer>0. && r>.001){
      float v=streaks(d,r,0.)+.5*streaks(d,r,32.37);
      c+=vec3(1.,.85,.62)*v*streakPower*outer*.87;
    }
    c=max(vec3(0.), c+(c-.14)*punchPower*.46);
    outputColor=vec4(c,inputColor.a);
  }`;
