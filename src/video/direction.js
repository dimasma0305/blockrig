// BlockRig extras. Direction is computed once from the measured timeline.
// Camera framing uses vertical degrees as in https://create.roblox.com/docs/reference/engine/classes/Camera
import {shotAccent} from "./accent.js";

const styles = {
  "cold-walk":        [43,-.24,.16,"determined","blink",.32],
  "superstar":        [57,-.18,.27,"grin","flare",.84],
  "aura-farming":     [40,-.26,.29,"smug","flare",1],
  "comic-failure":    [51,.09,-.16,"embarrassed","wipe",.68],
  "emotional-reveal": [38,.02,.15,"sad","dip",.11],
  "cinematic-victory":[52,-.15,-.22,"happy","flare",.6],
  "dream-sequence":   [46,.12,.08,"sleepy","blink",.06],
};
function styleFor(s,text){
  if(s.style && !Object.hasOwn(styles,s.style) && s.style!=="manual") throw new Error(s.id+": unknown style "+s.style);
  if(s.style && s.style!=="manual") return s.style;
  if(/dream|sleep|wake/.test(text)) return "dream-sequence";
  if(/concert|celebrity|superstar/.test(text)) return "superstar";
  if(/aura|pose drop/.test(text)||s.aura!=null) return "aura-farming";
  if(/walk|stride/.test(text)) return "cold-walk";
  if(/fail|embarrass|funny|trip\b/.test(text)) return "comic-failure";
  if(/win\b|victory|celebrat/.test(text)) return "cinematic-victory";
  if(/sad|cry|confess|reveal/.test(text)) return "emotional-reveal";
  return "story";
}

// Keep stage lighting at concerts, even in a nighttime setting. A wet
// exterior gets the cool palette before the generic victory or daylight look.
function shotFilm(shot,style){
  const stage=style==="superstar", aura=style==="aura-farming";
  const look=stage ? "stage" : /rain|storm/i.test(shot.weather??"") ? "storm"
    : aura || style==="cinematic-victory" ? "triumph"
    : shot.time==="night" ? "twilight"
    : style==="dream-sequence" || shot.location==="bedroom" ? "dawn" : "sunlight";
  return {look,crown:stage || aura};
}

/** BlockRig extra. Compile shot direction, music accents, continuity notes and sound cues.
 * Beat and energy times are relative to each music section. No changes to story or rig defaults. */
export function directStory(T,{sections=[],film=false}={}){
  const notes=[], events=[], transitions=[], delivery={}, shots=Object.create(null);
  let run=0;
  for(const [i,s] of T.SHOTS.entries()){
    const prev=T.SHOTS[i-1], text=[s.action,s.mood,s.emotion].join(" ").toLowerCase();
    const note=reason=>notes.push({shot:s.id,reason});
    const words=s.narration?.trim().split(/\s+/).length??0;
    if(words>=5 && words/(s.audioDuration||s.dur)>4.4) note("Fast narration");
    if(!i && s.dur>3 && !s.action) note("Long opening without an action");
    if(s.dur<.65 && words) note("Very short spoken cut");
    if(s.dur>4 && !words) note("Long silent hold");
    run=prev && s.camera && s.camera===prev.camera ? run+1 : 0;
    if(run===2) note("Three identical camera notes");
    if(prev && s.continuity!=="reset" && prev.location===s.location){
      for(const field of ["wardrobe","prop","time","weather"]){
        const end=v=>v?.split("->").pop().trim();
        if(prev[field] && s[field] && end(prev[field])!==s[field].split("->")[0].trim()) note("Check "+field+" across cut");
      }
    }
    const locked=String(s.locked)==="true" || s.style==="manual";
    const style=styleFor(s,text), authored=s.staging==="directed";
    const [fov,elevation,push,face,kind,power]=styles[style]??[48,.035,.065,/panic|shock/.test(text)?"shocked":"neutral",null,.12];
    const beats=[], drops=[];
    for(const m of sections){
      const here=t=>t>=s.start && t<s.end && t<m.end;
      for(const b of m.grid?.beats??[]){
        const t=m.start+(b.attack??b.time);
        if(here(t) && m.grid.coverage>=.4) beats.push(t-s.start);
      }
      for(const part of m.structure??[]){
        const t=m.start+part.time;
        if(part.kind==="drop" && here(t)) drops.push(t-s.start);
      }
    }
    const accent=shotAccent(s,T.CAPTIONS,0).cue;
    const cue=s.aura??s.voiceCue??drops.find(t=>t<s.dur-.14)??accent??beats.find(t=>t>.2 && t<s.dur*.65)??s.dur*.35;
    // Explicit POV notes take precedence over the speaker. The subject of
    // a reaction shot can be the listener rather than the camera wearer.
    const pov = /^POV(?:\s+(hero|sister))?(?:\s*->\s*(hero|sister))?(?:\s+(\+body))?$/i.exec(s.camera?.trim() ?? "");
    const viewer = pov?.[1]?.toLowerCase(), target = pov?.[2]?.toLowerCase();
    const inferred = s.speaker==="sister" || (s.faces?.sister && !s.faces.hero && !s.faces.me)?"sister":"hero";
    const lead = viewer ?? (target ? (target === "hero" ? "sister" : "hero") : inferred);
    if (target === lead) throw new Error(s.id + ": a POV camera cannot target itself");
    const pair=!!target || !!(s.faces?.sister && (s.faces.hero||s.faces.me)) || /both|together|two-shot/i.test(s.camera??"");
    const crowd=style==="superstar" || /crowd|fans|cheer/.test(text);
    const walk=s.location!=="bedroom" && !pair && (style==="cold-walk" || /\bwalk|stride/.test(text));
    // Use the same contact clock for feet and Foley, extending through the cut.
    const interval=beats.length>1 && beats[1]-beats[0]>.32 && beats[1]-beats[0]<.72 ? beats[1]-beats[0] : .48;
    const shutters=crowd ? (beats.length?beats:[cue,cue+.23]).filter(t=>t>=0 && t<s.dur) : [];
    const steps=[];
    if(walk) for(let t=beats.length?beats[0]%interval:0;t<s.dur+interval*2;t+=interval) steps.push(t);
    shots[s.id]={style,lead,pair,crowd,authored,locked,fov,elevation,push,face,power,beats,cue,steps,shutters,
      wide:/wide|establish/i.test(s.camera??""),close:/close|tight/i.test(s.camera??"")};
    if (pov) shots[s.id].pov = { target, showBody: !!pov[3] };
    if(locked) continue;
    if(film) shots[s.id].film=shotFilm(s,style);
    const emphasis=Object.fromEntries((s.captions??[]).filter(c=>c.highlight).map(c=>[c.highlight,style==="emotional-reveal"?-.9:.65+power*.6]));
    if(Object.keys(emphasis).length) delivery[s.id]={emphasis};
    if(authored) continue;
    if(kind && i && style!==shots[prev.id].style) transitions.push({to:s.id,kind,strength:.3+.32*power,before:.08,after:.15});
    const space=s.location==="bedroom"?"room":crowd?"plaza":"street";
    const add=(at,sound,gain,options={})=>{
      if(at>=0 && at<s.dur) events.push({shot:s.id,at,sound,gain,space,...options});
    };
    steps.forEach((t,j)=>add(t,"step",.14,{pan:j%2?.1:-.1,material:"Concrete",wet:Number(/rain|storm/.test(s.weather??""))}));
    if(crowd){
      add(cue,"whoop",.18,{pan:-.4});
      for(const [j,t] of shutters.entries()) add(t,"shutter",.075,{pan:j%2?.67:-.67});
    }
    if(/rain|storm/.test(s.weather??"") && space!=="room") add(0,"rain",.09,{duration:s.dur,fade:.12});
    if(space==="room") add(0,"room",.04,{duration:s.dur,fade:.1});
    if(style==="cinematic-victory") add(cue,"chime",.14);
    if(!walk && s.action) add(Math.max(0,cue-.13),"cloth",.054);
  }
  return {shots,transitions,events,delivery,notes};
}

/** BlockRig extra. Absolute-time beat decay and smooth dolly, safe for out-of-order renders. */
export function editAt(plan,local,duration){
  const p=Math.max(0,Math.min(1,local/duration));
  // A hard on-switch at a high energy cue looked like a cut in the preset reel.
  const fade=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
  const decay=t=>fade((local-t+.05)/.05)*Math.exp(-12*Math.max(0,local-t));
  const pulse=plan.locked?0:plan.power*Math.max(decay(plan.cue),...plan.beats.map(t=>.42*decay(t)));
  return {pulse,aura:plan.locked?0:fade((local-plan.cue)/.14),push:plan.locked?0:plan.push*p*p*(3-2*p)+pulse*.048};
}

/** BlockRig extra. Pick the closest fit in local studs, keeping the input order for ties.
 * https://create.roblox.com/docs/reference/engine/classes/Model#GetBoundingBox */
export function chooseDressing(choices,slot){
  let best,score=-1;
  for(const choice of choices){
    const ratios=["x","y","z"].map(axis=>choice.size[axis]/slot[axis]);
    if(!ratios.every(r=>r>0 && r<=1)) continue;
    const fit=ratios.reduce((a,b)=>a*b,1);
    if(fit>score){ best=choice; score=fit; }
  }
  return best;
}
