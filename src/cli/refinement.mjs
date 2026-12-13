// BlockRig extra. The archived director's cut supplies a range, never a target grade.
import fs from "node:fs";
export const reference=JSON.parse(fs.readFileSync(new URL("./ctf-reference.json",import.meta.url)));
const {levels}=reference;
const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
const dim=s=>/night|storm|dusk/.test([s.time,s.weather,s.light].join(" "));
const usable=f=>f.mean!=null && f.bottom-f.top>.043;
const cropped=f=>f.left<0 || f.right>1 || f.top<0 || f.bottom>1;

export function ratePictures(samples,s){
  const faces=samples.flatMap(m=>m.faces);
  const risks=faces.filter(f=>f.covered||cropped(f)).length;
  const loss=mean(samples.map(m=>{
    const shadows=dim(s)?0:Math.max(0,levels.median[0]-m.median)/30;
    const clipping=Math.max(0,m.white-levels.white[2])*14+m.black*7;
    const busy=Math.max(0,m.background-levels.background[2])*.05;
    return shadows+clipping+busy+mean(m.faces.filter(usable).map(f=>
      Math.max(0,(dim(s)?55:80)-f.mean)/50+Math.max(0,f.mean-210)/60+
      Math.max(0,m.background+1-f.detail)/14));
  }));
  return {loss:loss+risks,risks,faces:faces.length,visible:faces.filter(usable).length,
    clip:mean(samples.map(m=>m.white+m.black))};
}

// One alternative per shot. No state flows from a frame to the next.
export function suggest(samples,s,plan){
  if(plan.locked||!samples.length) return {};
  const faces=samples.flatMap(m=>m.faces), visible=faces.filter(usable);
  const mid=mean(samples.map(m=>m.median)), white=mean(samples.map(m=>m.white));
  const ev=white>levels.white[2]?-.17:mid<levels.median[0]&&!dim(s)?.21:0;
  const fill=visible.length && mean(visible.map(f=>f.mean))<100?1.2:1;
  const softness=visible.some(f=>f.detail<mean(samples.map(m=>m.background))+2)?4:3;
  const clipped=faces.some(cropped);
  const fix={ev,fill,softness,gloss:white>levels.white[2]?.78:1,
    zoom:clipped?1.055:plan.wide?1:.97,yaw:clipped?0:.025*(s.seed%2?1:-1)};
  if(faces.some(f=>f.covered)) fix.top=.73;
  return fix;
}

export function decide(before,after,s,fix){
  const a=ratePictures(before,s), b=ratePictures(after,s);
  const accepted=!!before.length && before.length===after.length && Object.keys(fix).length>0 &&
    b.loss+.012<a.loss && b.risks<=a.risks && b.visible>=a.visible && b.faces===a.faces && b.clip<=a.clip+.002;
  return {before:a,after:b,accepted,fix};
}
