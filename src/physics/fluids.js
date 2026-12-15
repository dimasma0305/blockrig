// BlockRig extra. Approximate aerodynamic loads and displaced fluid volume.
// https://create.roblox.com/docs/reference/engine/classes/Workspace#GlobalWind
// https://create.roblox.com/docs/reference/engine/classes/Workspace#AirDensity
import {Quaternion,Vector3} from "three";
import {sampleWater} from "./water.js";

function vec(value){
  if(value.length!==3||!value.every(Number.isFinite))throw new RangeError("Expected finite vector");
  return new Vector3().fromArray(value);
}

/** BlockRig extra. A repeatable field of smooth gusts in studs/s.
 * Amplitude is a speed, not Roblox's AirTurbulenceIntensity setting. */
export function windAt({wind=[0,0,0],gust=0,seed=0},t,[x,y,z]){
  const v=vec(wind);
  if(![gust,seed,x,y,z,t].every(Number.isFinite)||gust<0)throw new RangeError("Invalid wind");
  // Each Fourier mode has polarization perpendicular to its wave vector.
  // Advect the field with the mean wind. Smaller eddies lose amplitude.
  if(gust)for(let octave=0;octave<4;octave++){
    const k=.23*2**octave,a=gust*.41*2**(-octave/3);
    const u=k*(x-wind[0]*t),w=k*(z-wind[2]*t),h=k*(y-wind[1]*t);
    const phase=seed*(1+octave)+octave*2.4+t*(1.38+.7*octave);
    const side=a*Math.sin(w+.6*h+phase);
    const cross=a*Math.cos(u-.4*w-phase*1.19);
    const up=a*.32*Math.cos(h+.7*u+phase*.91);
    v.x+=side+.4*cross-up;
    v.y+=.7*up;
    v.z+=cross;
  }
  return v.toArray();
}

/** Build a PhysicsBody.loads callback for one or more local volume samples.
 * Each sample is a vertical displacement column of height draft. Lift is
 * perpendicular to relative flow along the projected local normal. Water
 * drives props one way. Props do not modify the baked height field. */
export function fluidLoads({probes,water,airDensity=0,...air}){
  if(!probes.length||!Number.isFinite(airDensity)||airDensity<0)throw new RangeError("Invalid fluid settings");
  const parts=probes.map(({offset=[0,0,0],sphereRadius,draft=1,volume=0,area=1,drag=1,lift=0,normal=[0,1,0]})=>{
    const axis=vec(normal);
    if(sphereRadius!=null){
      if(!Number.isFinite(sphereRadius)||sphereRadius<=0)throw new RangeError("Invalid sphere radius");
      draft=2*sphereRadius;
      area=Math.PI*sphereRadius**2;
      volume=4/3*area*sphereRadius;
    }
    if(![draft,volume,area,drag,lift].every(Number.isFinite)||draft<=0||volume<0||area<0||drag<0||!axis.lengthSq())
      throw new RangeError("Invalid fluid probe");
    return {local:vec(offset),axis:axis.normalize(),draft,volume,area,drag,lift,sphereRadius};
  });
  return (t,frame,properties,dt)=>{
    const q=new Quaternion().fromArray(frame.q);
    return parts.map(({local,axis,draft,volume,area,drag,lift,sphereRadius})=>{
      const p=local.clone().applyQuaternion(q).add(vec(frame.p)),point=p.toArray();
      const v=vec(frame.w).cross(p.clone().sub(vec(frame.com))).add(vec(frame.v));
      const fluid=water&&sampleWater(water,t,point);
      const fraction=fluid?Math.max(0,Math.min(1,.5+(fluid.height-p.y)/draft)):0;
      // Spherical cap volume divided by the whole sphere volume.
      const wet=sphereRadius?fraction*fraction*(3-2*fraction):fraction;
      const force=new Vector3(),resistance=new Vector3();
      let rate=0;
      function resist(flow,coefficient){
        rate+=coefficient;
        resistance.addScaledVector(flow,coefficient);
      }
      if(wet){
        force.y=water.density*water.gravity*volume*wet;
        const rel=vec(fluid.velocity).sub(v);
        resist(rel,.5*water.density*wet*area*drag*rel.length());
      }
      if(airDensity && wet<1){
        const flow=vec(windAt(air,t,point)).sub(v);
        const pressure=.5*airDensity*flow.lengthSq()*(1-wet)*area;
        resist(flow,.5*airDensity*flow.length()*(1-wet)*area*drag);
        flow.normalize();
        const normal=axis.clone().applyQuaternion(q);
        normal.addScaledVector(flow,-normal.dot(flow));
        if(normal.lengthSq()>1e-10)force.addScaledVector(normal.normalize(),pressure*lift);
      }
      // Integrate quadratic drag analytically for one centered sample in
      // constant flow. For mixed media freeze their relative weights per tick.
      const centered=parts.length===1&&p.distanceToSquared(vec(frame.com))<1e-10;
      const scale=centered&&dt&&properties?.mass?1/(1+dt*rate/properties.mass):1;
      return {force:force.addScaledVector(resistance,scale).toArray(),point};
    });
  };
}
