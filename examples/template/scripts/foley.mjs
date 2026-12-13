// The Rain Knows. Timings follow the measured shots, even after re-voicing.
import {openingContacts} from "../src/direction/cues.js";
export default function foley(T,_input,automatic){
  const {events}=automatic();
  if(!["s01","s02","s03","s04","s05","s06","s07"].every(id=>T.SHOTS.some(s=>s.id===id && s.staging==="directed")))
    return events.length?{events}:null;
  const shot=id=>T.byId(id);
  const cue=(id,at,sound,gain,opts={})=>events.push({shot:id,at,sound,gain,...opts});
  const intro=shot("s01");
  openingContacts(intro.dur).filter(t=>t<intro.dur).forEach((at,i)=>{
    cue("s01",at,"step",.165,{material:"Concrete",pan:i%2 ? .11 : -.11,distance:20-15*at/intro.dur,space:"street"});
  });
  cue("s01",0,"motor",.092,{pan:[-.15,-.82],distance:[16,6],duration:Math.min(2.7,intro.dur)});
  const shrug=shot("s03");
  const denial=T.CAPTIONS.find(c=>c.shot===shrug.id && /(^| )not( |[!?.]|$)/i.test(c.text));
  cue("s03",Math.max(0,(denial ? denial.start-shrug.start : .27)-.12),"cloth",.077,{space:"room",pan:-.2});
  cue("s02",0,"room",.042,{duration:shot("s04").start-shot("s02").start,fade:.2});
  const strikes=shot("s04").weather?.split("lightning ")[1]?.trim().split(/\s+/).map(Number) ?? [];
  for(const [i,at] of strikes.entries()) cue("s04",at,"thunder",i ? .3 : .46,{pan:i ? .39 : -.42,space:"street",send:.41});
  for(const pan of [-.71,.71]){
    cue("s04",0,"rain",.133,{duration:shot("s06").start-shot("s04").start+shot("s06").dur*.75,pan,fade:.36});
  }
  // The last small shower hangs over the sister on camera left.
  cue("s07",0,"rain",.086,{duration:shot("s07").dur,pan:-.56,fade:.24,space:"street",send:.12});
  return {events};
}
