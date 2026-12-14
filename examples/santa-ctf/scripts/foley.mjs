// The dinner lid and laptop change state on shot-local beats.
export default function foley(T){
  const events=[];
  function cue(shot,at,sound,gain,pan=0){
    events.push({shot,at,sound,gain,space:"room",pan,seed:events.length+124});
  }
  cue("list",.035,"paper",.2,-.35);
  cue("wish",.06,"chime",.12);
  cue("stats",.24,"paper",.11,-.2);
  cue("me",.04,"cloth",.23,.22);
  cue("ask",.03,"cloth",.1,-.24);
  for(let i=0;i<9;i++)cue("night",.06+i*.18,"key",.078,.34);
  cue("dinner",.24,"paper",.14,-.3);
  cue("dinner",1.18,"key",.16,.12);
  cue("flag",.06,"cloth",.2);
  cue("flag",.39,"chime",.27);
  cue("win",.05,"key",.23);
  cue("win",.19,"chime",.29);
  cue("thanks",.05,"paper",.11);
  return {events};
}
