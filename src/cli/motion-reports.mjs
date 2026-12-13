import {reviewMotion} from "blockrig/video";

// Opt in by sending a sample on every staging frame. Legacy projects
// that only report Rapier issues do not produce motion reports.
export function motionReports(rows,fps){
  if(!rows.some(r=>r.motion)) return null;
  const result=reviewMotion(rows,{fps});
  const weather={fields:0,local:0,particles:0,maxDrift:0};
  for(const {frame,shot,weather:fields=[]} of [...rows].sort((a,b)=>a.frame-b.frame)){
    for(const field of fields){
      weather.fields++;
      weather.local+=Number(field.local);
      weather.particles+=field.particles;
      weather.maxDrift=Math.max(weather.maxDrift,field.drift);
      for(const issue of field.issues) result.issues.push({frame,shot,...issue});
    }
  }
  result.issues.sort((a,b)=>a.frame-b.frame);
  return {...result,weather};
}
