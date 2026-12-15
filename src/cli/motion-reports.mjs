import {reviewMotion} from "blockrig/video";

// Opt in by sending a sample on every staging frame. Legacy projects
// that only report Rapier issues do not produce motion reports.
export function motionReports(rows,fps){
  if(!rows.some(r=>r.motion)) return null;
  const result=reviewMotion(rows,{fps});
  const weather={fields:0,local:0,particles:0,maxDrift:0};
  const bodies={checked:0,contacts:0,fixed:0,unresolved:0,events:[]};
  for(const {frame,shot,body,weather:fields=[]} of [...rows].sort((a,b)=>a.frame-b.frame)){
    if(body){
      bodies.checked+=body.checked;
      bodies.contacts+=body.contacts.length;
      bodies.fixed+=body.fixed.length;
      bodies.unresolved+=body.issues.length;
      for(const hit of body.fixed)bodies.events.push({frame,shot,...hit});
      for(const hit of body.issues)result.issues.push({frame,shot,...hit});
    }
    for(const field of fields){
      weather.fields++;
      weather.local+=Number(field.local);
      weather.particles+=field.particles;
      weather.maxDrift=Math.max(weather.maxDrift,field.drift);
      for(const issue of field.issues) result.issues.push({frame,shot,...issue});
    }
  }
  result.issues.sort((a,b)=>a.frame-b.frame);
  return {...result,weather,bodies};
}
