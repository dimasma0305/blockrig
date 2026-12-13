// Shot-local seconds and camera-relative stereo placement for Everybody Plays CTF.
import {stepTimes,walkAlong} from "blockrig/video";
import {shutterTimes,wake,encore,enterAt,approach,approachProgress,arrivals,contacts,handCues,stepDelay,formation,jumpStart,flight} from "../src/direction/cues.js";

export default function foley(T,timings){
  const events=[],quiet=[];
  const shot=id=>T.byId(id), words=id=>timings.clips[id]?.words??[];
  const cue=(id,at,sound,gain,opts={})=>{
    if(at<shot(id).dur) events.push({shot:id,at,sound,gain,...opts});
  };
  const hush=(id,from,to,fade)=>{
    const s=shot(id);
    if(from>=0 && from>=s.audioDuration && to>from && to<=s.dur) quiet.push({from:s.start+from,to:s.start+to,fade});
  };
  cue("s01",.08,"motor",.112,{duration:2.01,pan:[.46,.04],distance:[8,26],space:"street"});
  cue("s02",.66,"paper",.122,{space:"room",pan:-.36});
  // Leave the hesitation before "last" exposed.
  const pause=words("s04").at(-1)?.start??1.1;
  if(pause>.38) quiet.push({from:shot("s04").start+pause-.28,to:shot("s04").start+pause-.065,fade:.06});
  // Wide storm, then a much narrower near field at the laptop.
  for(const pan of [-.77,.77]){
    const duration=shot("s10").start-shot("s05").start+.23;
    cue("s05",0,"rain",.087,{duration,pan,fade:.38});
    cue("s10",0,"rain",.045,{duration:shot("s11").start-shot("s10").start,pan:pan*.52,fade:.31});
    cue("s12",0,"rain",.058,{duration:1.04,pan,fade:.26});
  }
  cue("s05",.4,"thunder",.26,{space:"plaza",distance:10,pan:-.43});
  // The tall and standard blocky R15 team members alternate in the line.
  for(let i=0;i<4;i++){
    const stride=3.2*(i%2?1:1.08);
    const [,plant]=stepTimes(.6,t=>formation(t)*3/stride);
    cue("s06",plant+i*stepDelay,"step",.166,{material:"Concrete",wet:.72,pan:(i-1.5)*.4,distance:6,space:"plaza"});
  }
  arrivals.forEach(([t,,azimuth],i)=>{
    const accent=[2,7,11,14].includes(i);
    const pan=.23+azimuth;
    cue("s07",t,"shield",accent ? .32 : .116,{pan,distance:9,space:"plaza",send:accent ? .38 : .21});
    if(i===2 || i===7) cue("s07",t,"thunder",.168,{pan:-.46,space:"plaza",distance:12});
  });
  cue("s08",.05,"thunder",.17,{space:"plaza",pan:.3,distance:11});
  const dur=shot("s09").dur, length=walkAlong(approach,1).length;
  // The hero has a 5.4-stud jog stride. The camera descends through the approach.
  stepTimes(dur,t=>approachProgress(t/dur)*length/5.4).slice(1).forEach((t,i)=>{
    cue("s09",t,"step",.206,{material:"Concrete",wet:.86,space:"plaza",pan:i%2?-.16:.16,distance:13-7*t/dur});
  });
  for(const {presses} of handCues(words("s10"))) for(const {key,at} of presses)
    cue("s10",at,"key",.118+(key%4)*.009,{key,pan:(key%11-5)*.082,space:"plaza",send:.115});
  hush("s11",.02,.225,.074);
  const payoff=words("s13").at(-1)?.start??.41;
  cue("s13",jumpStart(payoff)+.25+flight,"step",.244,{material:"Concrete",wet:.15,space:"plaza"});
  // Spread the crowd over both sides and break off before the music drops.
  for(let i=0;i<18;i++){
    const t=.049+i*.103+.031*Math.sin(7*i);
    cue("s14",t,"key",.081,{pan:i%2?-.63:.61,distance:7+(i%5),space:"street"});
  }
  const last=shot("s14");
  if(last.dur-last.audioDuration>.28) hush("s14",last.dur-.165,last.dur-.046,.046);
  if(shot("s15").location==="street") contacts.forEach((t,i)=>{
    cue("s15",t,"step",(i===0||i===6) ? .173 : .106,{material:"Asphalt",space:"street",pan:i%2?-.14:.14,distance:4,send:.135});
  });
  // The same two notes bookend the loop and foreshadow the alarm.
  cue("s01",.018,"chime",.065,{distance:6,space:"street"});
  for(const [id,t,pan] of [["s02",.51,-.35],["s03",.41,.34],["s04",pause-.055,0],
    ["s09",.17,.32],["s10",.92,-.11],["s13",.21,-.07],["s15",encore.ear-.45,.26],
    ["s15",encore.leap-.14,-.12],["s18",wake.sit,-.34],["s19",.31,.22],["s20",.15,-.12]])
    cue(id,Math.max(0,t),"cloth",.079,{pan,seed:Math.round(t*100)+36});
  for(const arena of [false,true]){
    const id=arena?"s16":"s15",space=arena?"plaza":"street";
    for(const i of [0,1,2,5,7,9]){
      const sign=i%2?1:-1;
      for(const t of shutterTimes(i,arena)){
        cue(id,t,"shutter",i<2?.104:.061,{pan:sign*.68,distance:4+i,space,seed:i+21});
      }
    }
    for(const [j,t] of (arena?[.31,1.96,2.17,3.81,4.35]:[8.72,9.61,11.29,12.93,13.54,14.31]).entries()){
      const side=j%2 ? .74 : -.78;
      cue(id,t,"whoop",.052,{pan:[side,side*.7],space,send:.46,distance:7+j,seed:j+52});
    }
  }
  cue("s18",0,"room",.039,{duration:shot("s21").end-shot("s18").start,fade:.22});
  cue("s18",wake.ring,"chime",.088,{pan:.41,space:"room"});
  cue("s21",Math.max(0,shot("s21").dur-.49),"chime",.049,{pan:-.16,fade:.12});
  cue("s20",enterAt(words("s20")),"key",.26,{space:"room",pan:.14});
  return {events,quiet};
}
