// BlockRig extra. Absolute-time playback without a solver or shared playhead.
import {Quaternion, Vector3} from "three";

const lerp = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*t);

export function framePair(clip,seconds) {
  if(!Number.isFinite(seconds)) throw new RangeError("Expected time in seconds");
  const u=Math.max(0,Math.min(clip.steps,seconds*clip.hz));
  const i=Math.floor(u);
  return [i,Math.min(i+1,clip.steps),u-i];
}

/** Sample a world transform and motion in studs, seconds and radians.
 * Returned arrays are independent of the bake even at exact frame times. */
export function samplePhysics(clip,id,seconds) {
  const track=Object.hasOwn(clip.tracks,id) && clip.tracks[id];
  if(!track) throw new Error("Missing physics track "+id);
  const [i,j,t]=framePair(clip,seconds), a=track[i], b=track[j];
  const q=new Quaternion().fromArray(a.q).slerp(new Quaternion().fromArray(b.q),t).normalize();
  return {p:lerp(a.p,b.p,t),q:q.toArray(),v:lerp(a.v,b.v,t),w:lerp(a.w,b.w,t),
    a:lerp(a.a,b.a,t),com:lerp(a.com,b.com,t)};
}

/** Bind independent Object3D props, including those under transformed stage groups.
 * Bind children after parents. Parent scale must be uniform for rigid rotation. */
export function applyPhysics(clip,seconds,bindings) {
  for(const [id,o] of Object.entries(bindings)){
    const {p,q}=samplePhysics(clip,id,seconds);
    o.position.fromArray(p);
    o.quaternion.fromArray(q);
    if(o.parent){
      const scale=o.parent.getWorldScale(new Vector3());
      if(scale.x<=0 || Math.max(Math.abs(scale.y-scale.x),Math.abs(scale.z-scale.x))>1e-5)
        throw new RangeError("Rigid playback requires a positive uniform parent scale");
      o.parent.worldToLocal(o.position);
      o.quaternion.premultiply(o.parent.getWorldQuaternion(new Quaternion()).invert());
    }
    o.updateMatrixWorld(true);
  }
}
