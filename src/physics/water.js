// BlockRig extra. Depth-averaged shallow water on a flat bed, with reflecting
// walls. This is a free-surface height field, not a volumetric spray solver.
// https://www.clawpack.org/riemann_book/html/Shallow_water.html
import {framePair} from "./playback.js";

const speed=(h,m,g)=>Math.abs(m/h)+Math.sqrt(g*h);
const positive=x=>Number.isFinite(x)&&x>0;

// Conservative local Lax-Friedrichs flux. Each interior face contributes
// equal and opposite changes to the cells on its two sides. At a boundary
// reflect the normal momentum to enforce zero mass flux.
function step(state,change,nx,nz,cell,gravity,limit){
  let max=0;
  for(let i=0;i<state.length;i+=3){
    const h=state[i];
    if(!positive(h))throw new Error("Water requires a wet bed throughout the shot");
    max=Math.max(max,speed(h,state[i+1],gravity),speed(h,state[i+2],gravity));
  }
  const dt=Math.min(limit,.4*cell/max);
  if(!positive(dt))throw new Error("Unstable water state");
  change.fill(0);
  function face(left,right,n){
    const l=left<0?right:left,r=right<0?left:right;
    const hl=state[l],hr=state[r];
    const ml=state[l+n]*(left<0?-1:1),mr=state[r+n]*(right<0?-1:1);
    const s=Math.max(speed(hl,ml,gravity),speed(hr,mr,gravity));
    const ul=ml/hl,ur=mr/hr;
    for(let k=0;k<3;k++){
      const a=k===n?ml:state[l+k], b=k===n?mr:state[r+k];
      const pressure=k===n?.5*gravity*(hl*hl+hr*hr):0;
      const flux=.5*dt/cell*(a*ul+b*ur+pressure-s*(b-a));
      if(left>=0)change[left+k]-=flux;
      if(right>=0)change[right+k]+=flux;
    }
  }
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const i=3*(x+z*nx);
    if(!x)face(-1,i,1);
    if(!z)face(-1,i,2);
    face(i,x+1<nx?i+3:-1,1);
    face(i,z+1<nz?i+3*nx:-1,2);
  }
  for(let i=0;i<state.length;i++)state[i]+=change[i];
  return dt;
}

// MUSCL with monotonized central slopes, a two-speed HLL flux and SSP RK2.
// Flat-bed, wet-domain adaptation of second-order central-upwind methods.
// https://people.tamu.edu/~gpetrova/KPSV.pdf
function limited(left,right){
  if(left*right<=0)return 0;
  return Math.sign(left)*Math.min(Math.abs(left),Math.abs(right),.25*Math.abs(left+right));
}
function highOrder(nx,nz,cell,g){
  const n=nx*nz*3;
  const slopes=new Float64Array(n),stage=new Float64Array(n),delta=new Float64Array(n);
  function flux(state){
    delta.fill(0);
    for(let axis=1;axis<=2;axis++){
      const count=axis===1?nx:nz,lanes=axis===1?nz:nx;
      const stride=axis===1?3:3*nx,across=axis===1?3*nx:3;
      for(let j=0;j<lanes;j++){
        const first=j*across,last=first+(count-1)*stride;
        for(let i=first;i<=last;i+=stride){
          for(let k=i;k<i+3;k++)slopes[k]=i===first||i===last?0:
            limited(state[k]-state[k-stride],state[k+stride]-state[k]);
        }
        for(let face=0;face<=count;face++){
          const l=first+Math.max(0,face-1)*stride,r=first+Math.min(count-1,face)*stride;
          const a=state[l]+slopes[l],b=state[r]-slopes[r];
          const ma=(state[l+axis]+slopes[l+axis])*(face===0?-1:1);
          const mb=(state[r+axis]-slopes[r+axis])*(face===count?-1:1);
          const u=ma/a,v=mb/b,ca=Math.sqrt(g*a),cb=Math.sqrt(g*b);
          const low=Math.min(0,u-ca,v-cb),high=Math.max(0,u+ca,v+cb);
          for(let k=0;k<3;k++){
            const left=k===axis?ma:state[l+k]+slopes[l+k],right=k===axis?mb:state[r+k]-slopes[r+k];
            const f=u*left+(k===axis?.5*g*a*a:0),h=v*right+(k===axis?.5*g*b*b:0);
            const amount=(high*f-low*h+low*high*(right-left))/(high-low);
            if(face>0)delta[l+k]-=amount;
            if(face<count)delta[r+k]+=amount;
          }
        }
      }
    }
  }
  return (state,limit)=>{
    let max=0;
    for(let i=0;i<n;i+=3){
      const h=state[i];
      max=Math.max(max,speed(h,state[i+1],g),speed(h,state[i+2],g));
    }
    let dt=Math.min(limit,.32*cell/max);
    // Retry at a smaller step rather than clamping a depth and losing mass.
    for(let attempt=0;attempt<12;attempt++,dt*=.5){
      flux(state);
      let ok=true;
      for(let i=0;i<n;i++){
        stage[i]=state[i]+dt/cell*delta[i];
        if(!Number.isFinite(stage[i])||i%3===0&&stage[i]<=0)ok=false;
      }
      if(!ok)continue;
      flux(stage);
      for(let i=0;i<n;i++){
        stage[i]=.5*(state[i]+stage[i]+dt/cell*delta[i]);
        if(!Number.isFinite(stage[i])||i%3===0&&stage[i]<=0)ok=false;
      }
      if(ok){state.set(stage);return dt;}
    }
    throw new Error("Unstable water state. Check wet depths and flow speed.");
  };
}

/** BlockRig extra. Bake conservative height and XZ momentum at regular
 * output times. origin is the world position of the first bed corner. */
export function bakeWater({grid,cell=1,origin=[0,0,0],duration,hz=30,gravity=196.2,density=1,initial,method="muscl"}){
  if(!["muscl","rusanov"].includes(method))throw new RangeError("Invalid water method");
  if(grid.length!==2||!grid.every(n=>Number.isSafeInteger(n)&&n>0)||origin.length!==3||
    !origin.every(Number.isFinite)||![cell,gravity,density,hz].every(positive)||
    !Number.isInteger(hz)||!Number.isFinite(duration)||duration<0)
    throw new RangeError("Invalid water domain");
  const [nx,nz]=grid,steps=Math.ceil(duration*hz);
  const state=new Float64Array(3*nx*nz),change=new Float64Array(state.length);
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const {depth:h,flow:[u,v]=[0,0]}=initial(origin[0]+(x+.5)*cell,origin[2]+(z+.5)*cell);
    if(!positive(h)||!Number.isFinite(h*u)||!Number.isFinite(h*v))throw new RangeError("Invalid water depth or flow");
    state.set([h,h*u,h*v],3*(x+nx*z));
  }
  const frames=[Array.from(state)];
  const advance=method==="muscl"?highOrder(nx,nz,cell,gravity):
    (state,limit)=>step(state,change,nx,nz,cell,gravity,limit);
  for(let i=1;i<=steps;i++){
    let remaining=1/hz;
    while(remaining>1e-12){
      const dt=advance(state,remaining);
      if(remaining-dt===remaining)throw new Error("Water time step underflow");
      remaining-=dt;
    }
    frames.push(Array.from(state));
  }
  return {grid:[...grid],origin:[...origin],cell,hz,steps,gravity,density,frames};
}

/** Bilinear XZ and linear time interpolation. Pressure is hydrostatic gauge
 * pressure at p, clamped to bed pressure below the floor. Outside returns null. */
export function sampleWater(w,t,p){
  const [nx,nz]=w.grid;
  const u=(p[0]-w.origin[0])/w.cell,v=(p[2]-w.origin[2])/w.cell;
  if(![u,v,p[1]].every(Number.isFinite))throw new RangeError("Invalid water sample");
  if(u<0||u>nx||v<0||v>nz)return null;
  const x=Math.max(0,Math.min(nx-1,u-.5)),z=Math.max(0,Math.min(nz-1,v-.5));
  const i=Math.floor(x),j=Math.floor(z),dx=x-i,dz=z-j;
  const [a,b,mix]=framePair(w,t);
  function at(k){
    const lerp=(r,s,h)=>r+(s-r)*h;
    function read(offset){
      return lerp(w.frames[a][offset+k],w.frames[b][offset+k],mix);
    }
    function row(y){
      const offset=3*(i+y*nx);
      return lerp(read(offset),read(i+1<nx?offset+3:offset),dx);
    }
    return lerp(row(j),row(Math.min(j+1,nz-1)),dz);
  }
  const depth=at(0),height=w.origin[1]+depth;
  return {height,depth,velocity:[at(1)/depth,0,at(2)/depth],
    pressure:w.density*w.gravity*Math.max(0,Math.min(depth,height-p[1]))};
}
