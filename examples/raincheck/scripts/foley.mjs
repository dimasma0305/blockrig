export default function foley(T){
  const events=[];
  const cue=(shot,at,sound,gain,options={})=>events.push({shot,at,sound,gain,...options});
  for(const pan of [-.67,.67]) cue("boast",0,"rain",.105,{duration:T.TOTAL,pan,fade:.09});
  cue("boast",0,"city",.06,{duration:T.TOTAL,fade:.2});
  cue("boast",1.98,"wind",.21,{duration:2.08,fade:.29,pan:-.25});
  cue("gust",.03,"ruffle",.42);
  cue("gust",.38,"metal",.29);
  cue("gust",.41,"whoosh",.48,{pan:.4});
  cue("pop",.08,"click",.55);
  cue("pop",.19,"metal",.21);
  cue("pop",.51,"pop",.51);
  cue("pop",.62,"ding",.28,{pan:-.17});
  return {events};
}
