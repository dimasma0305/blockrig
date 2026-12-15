import type {AnimeActor} from "blockrig/anime";
import {T,voiceData} from "./story";
export const ramp=(t:number,a:number,b:number)=>{const p=Math.max(0,Math.min(1,(t-a)/(b-a)));return p*p*(3-2*p)};
export const pulse=(t:number,c:number,w:number)=>Math.exp(-(((t-c)/w)**2));
const hold=(t:number,a:number,b:number,c:number,d:number)=>ramp(t,a,b)-ramp(t,c,d);

// Resolve Mina's VRoid channels once. The actor takes care of resetting previous overrides.
export function performanceFor(actor:AnimeActor){
  const channels=new Map<string,string>();
  for(const name of actor.morphNames){
    const key=name.split("Fcl_")[1];
    if(key)channels.set(key,name);
  }
  for(const key of ["EYE_Joy","EYE_Surprised","BRW_Sorrow","MTH_A"]){
    if(!channels.has(key))throw Error("Check Mina's face rig, missing "+key);
  }
  const start=(id:string)=>T.byId(id)!.start;
  const word=(id:string,part:string,approx:number)=>{
    const clip=voiceData.clips[id];
    return start(id)+(clip?.words?.find(w=>w.word.toLowerCase().includes(part))?.start??approx);
  };
  const boast=word("boast","wind",.58), gust=start("gust"), shock=start("shock");
  const spare=start("spare"), promise=word("spare","spare",1.48), pop=start("pop");
  const palm=start("palm"), hand=word("palm","hand",1);
  return (t:number)=>{
    const {shot,local}=T.shotAt(t);
    const b=t-boast,d=t-gust,s=t-shock,f=t-spare,w=t-pop,h=t-hand;
    const clip=voiceData.clips[shot.id], i=Math.round(local*T.FPS), sample=(k:number)=>clip?.mouth?.[k]??0;
    const open=Math.min(1,.16*sample(i-1)+.71*sample(i)+.33*sample(i+1));
    const wind=hold(d,.02,.41,.65,1.28), jolt=pulse(d,.46,.119);
    const recoil=pulse(s,.09,.128)+pulse(w,.68,.101);
    const track=hold(t,gust+.37,gust+.75,shock+.28,shock+.53);
    const shockFace=hold(t,gust+.54,gust+.72,spare-.27,spare+.025);
    const glance=hold(t,pop-.44,pop-.16,palm+.07,palm+.32);
    const stare=hold(t,pop+.46,pop+.63,palm+.19,palm+.34);
    const cheer=hold(t,boast-.2,boast+.03,boast+.43,boast+.63);
    const bluff=hold(t,spare-.05,spare+.15,promise-.24,promise-.05);
    const wink=hold(t,promise-.1,promise+.04,promise+.37,promise+.5);
    const proud=hold(t,-.3,-.1,gust-.28,gust+.02);
    const confident=hold(t,spare-.035,spare+.1,pop+.34,pop+.53);
    const doubt=hold(t,pop+.66,pop+.84,palm+.1,palm+.24);
    const dismay=ramp(t,palm+.11,palm+.39);
    const whine=ramp(h,-.085,.105), slump=ramp(h,.29,.62);
    const squeeze=hold(d,.12,.28,.42,.55)+pulse(w,.39,.066)+pulse(f,-.02,.072)+pulse(h,-.125,.061);
    const happy=cheer+.92*bluff;
    const eyesWide=Math.min(1,shockFace+.88*stare+.84*whine*(1-slump));
    const droop=Math.min(1,dismay*(1-.9*whine)+slump);
    const shut=Math.min(1,squeeze);
    const morphs:Record<string,number>={};
    function set(key:string,v:number){
      const channel=channels.get(key);
      if(channel && v>0)morphs[channel]=v;
    }
    set("BRW_Joy",happy);
    set("BRW_Fun",.82*(proud+confident)*(1-happy));
    set("BRW_Surprised",shockFace+.63*stare);
    set("BRW_Sorrow",dismay+.42*doubt);
    set("BRW_Angry",.81*squeeze);
    set("EYE_Joy",happy*(1-shut));
    set("EYE_Joy_L",wink*(1-shut));
    set("EYE_Close",shut);
    set("EYE_Surprised",eyesWide*(1-shut));
    set("EYE_Sorrow",.84*droop*(1-shut));
    set("EYE_Natural",.22*proud*(1-cheer));
    const smile=Math.min(1,proud+confident)*(1-shut);
    set("MTH_Fun",smile*(.73-.49*open));
    set("MTH_Joy",.27*happy*(1-open));
    set("MTH_Up",.62*smile);
    set("MTH_Down",.55*dismay);
    set("MTH_Sorrow",(.6*dismay+.17*doubt)*(1-open));
    const gasp=.91*shockFace+.48*stare+.65*recoil;
    set("MTH_Surprised",Math.min(1,gasp)*(.94-.68*open));
    set("MTH_Angry",.56*squeeze);
    const round=shot.id==="shock"||shot.id==="palm"&&h<-.14;
    set("MTH_A",open*(round?.32:.94));
    set("MTH_O",open*(round?.76:.03));
    set("MTH_I",.19*open*smile);
    return {morphs,wind,jolt,recoil,track,shockFace,glance,stare,cheer,bluff,wink,proud,confident,dismay,whine,slump,
      nod:pulse(b,.09,.12)+pulse(f,.21,.128)+pulse(t,promise+.05,.127),
      tremble:.023*Math.sin(47*t)*(dismay+shockFace*.57),hand,palm};
  };
}
