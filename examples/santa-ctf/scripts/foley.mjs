// Keep the dialogue clear and let the release into silence land before the alarm.
export default function foley(T){
  const events=[];
  function cue(shot,at,sound,gain,pan=0,options={}){
    events.push({shot,at,sound,gain,pan,seed:events.length+124,space:"room",send:.13,...options});
  }
  function accent(id) {
    const caption=T.CAPTIONS.find(c=>c.shot===id);
    return Math.max(.01,(caption.wordStarts?.at(-1)??caption.start)-T.byId(id).start);
  }
  const outdoors={space:"street",send:.08};
  cue("wtf",0,"room",.038,0,{duration:T.byId("spark").start,fade:.24,send:0});
  cue("wtf",accent("wtf"),"impact",.17);
  cue("list",.035,"card",.36,-.33);
  cue("wish",.04,"paper",.34,-.11);
  cue("stats",.24,"card",.18,-.23);
  cue("team",.06,"cloth",.085);
  cue("me",.042,"ruffle",.13,.21);
  cue("ara",.14,"magic",.095,-.12);
  cue("capture",.11,"cloth",.068);
  cue("punch",accent("punch"),"impact",.235);
  // The keycap bottoms out on the same frame as Kai's palm.
  cue("win",.14,"key",.51,.19);
  cue("win",.19,"chime",.195);
  cue("win",.29,"pop",.12,-.29);
  cue("stare",.74,"card",.22,-.12);
  cue("spark",.62,"ruffle",.093,-.28);
  cue("lap",0,"magic",.084);
  cue("dash",0,"city",.037,0,{...outdoors,duration:T.byId("chase").start-T.byId("dash").start,fade:.24});
  for(let i=0;i<8;i++)cue("dash",i*30/133,"step",i%2?.125:.115,i%2?.24:-.24,
    {...outdoors,material:"WoodPlanks",distance:1+i*.5});
  cue("laugh",.41,"cloth",.095,.17,outdoors);
  for(let i=0;i<6;i++)cue("chase",i*60/133,"step",.145,i%2?.25:-.25,
    {...outdoors,material:"Snow",duration:.36,fade:.03});
  cue("lookback",.37,"ruffle",.099,-.12,outdoors);
  cue("waltz",.12,"skate",.16,[-.42,.23],outdoors);
  cue("waltz",1.74,"skate",.14,[.38,-.21],outdoors);
  cue("duet",.06,"skate",.09,[.54,-.18],outdoors);
  cue("sway",.24,"cloth",.097,-.21,outdoors);
  cue("rail",.14,"city",.042,.15,{...outdoors,duration:1.56,fade:.2});
  cue("reach",.84,"ruffle",.088,.2,outdoors);
  cue("gone",.01,"wind",.064,0,{duration:.82,fade:.25,send:0});
  for(const at of [.02,.37,.93,1.28])cue("wake",at,"alarm",.115,.39,{duration:.24,send:.052});
  cue("wake",.44,"cloth",.185);
  cue("wake",.72,"ruffle",.098,-.18);
  cue("alone",0,"room",.042,0,{duration:T.TOTAL-T.byId("alone").start,fade:.2,send:0});
  cue("solo",.01,"vibrate",.137,.31,{duration:.34,fade:.025});
  cue("solo",.07,"ding",.17);
  return {events};
}
