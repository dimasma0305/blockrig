// The punchline gets a single thump. Let the pauses on either side stay quiet.
export default function foley(T){
  const events=[];
  function cue(shot,at,sound,gain,pan=0){
    events.push({shot,at,sound,gain,space:"room",pan,seed:events.length+124});
  }
  function accent(id) {
    const caption=T.CAPTIONS.find(c=>c.shot===id);
    return Math.max(.01,(caption.wordStarts?.at(-1)??caption.start)-T.byId(id).start);
  }
  cue("wtf",accent("wtf"),"shield",.23);
  cue("list",.035,"paper",.22,-.35);
  cue("wish",.04,"cloth",.19);
  cue("stats",.24,"paper",.11,-.2);
  cue("team",.06,"cloth",.17);
  cue("me",.04,"cloth",.16,.22);
  cue("ara",.14,"chime",.19,-.12);
  cue("capture",.11,"cloth",.09);
  cue("punch",accent("punch"),"shield",.35);
  cue("win",.05,"key",.26);
  cue("win",.19,"chime",.41);
  cue("win",.24,"whoop",.16,.1);
  cue("stare",.74,"paper",.16,-.1);
  cue("spark",.64,"cloth",.19,-.28);
  cue("lap",0,"chime",.13);
  cue("flex",.08,"chime",.18,.23);
  for(let i=0;i<12;i++)cue("chase",i*30/133,"cloth",.07,i%2?.28:-.28);
  cue("lookback",.4,"cloth",.2);
  cue("waltz",1.74,"chime",.14,-.3);
  for(let i=0;i<8;i++)cue("dash",i*30/133,"step",.17,i%2?.35:-.35);
  cue("laugh",.41,"cloth",.17);
  cue("sway",.24,"cloth",.19,-.21);
  cue("rail",.22,"motor",.045,.36);
  cue("reach",.84,"cloth",.16,.2);
  cue("gone",.048,"room",.31);
  for(const at of [.02,.37,.93,1.28])cue("wake",at,"chime",.39,.39);
  cue("wake",.44,"cloth",.54);
  cue("wake",.66,"shield",.14);
  cue("alone",.02,"room",.46);
  cue("solo",.01,"motor",.17);
  cue("solo",.06,"chime",.33);
  return {events};
}
