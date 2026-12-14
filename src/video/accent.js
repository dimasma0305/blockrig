import {smooth} from "./motion.js";

// Story highlight keys omit spaces and punctuation, even for "last place".
// Return the last exact sequence of whole words, never a substring.
export function highlightRange(cap){
  const plain=s=>s.replace(/[^a-z0-9']/gi,"").toUpperCase();
  const phrase=plain(cap.highlight??"");
  if(!phrase) return;
  const words=cap.text.trim().split(/ +/).map(plain);
  for(let end=words.length-1;end>=0;end--){
    if(!words[end]) continue;
    let run="";
    for(let start=end;start>=0 && run.length<phrase.length;start--){
      run=words[start]+run;
      if(run===phrase) return [start,end];
    }
  }
}

// https://create.roblox.com/docs/reference/engine/classes/Camera#FieldOfView
/**
 * BlockRig extra. Frame a reveal on the last highlighted word in this shot.
 * Caption times are absolute, local and cue are seconds from the cut.
 * Ease in, hold through the syllable and release before the next shot.
 * Apply frame() before guardShot. It leaves camera positions and aims alone.
 */
export function shotAccent(shot,captions,local){
  let cue;

  for(const cap of captions){
    if(cap.shot!==shot.id || !cap.highlight) continue;
    const i=highlightRange(cap)?.[1]??-1;
    if(i<0) continue;
    const at=(cap.wordStarts?.[i]??cap.start)-shot.start;
    if(at>=0 && at<shot.dur && (cue===undefined || at>cue)) cue=at;
  }
  if(Number.isFinite(shot.voiceCue) && shot.voiceCue>=0 && shot.voiceCue<shot.dur) cue=shot.voiceCue;
  const d=cue===undefined ? Infinity : local-cue;
  const edge=Math.min(local,shot.dur-local);
  const weight=smooth((d+.32)/.32)*smooth((.54-d)/.43)*smooth(edge/.1);
  return {cue,weight,frame(cam,amount=1){
    if(!weight || !amount) return cam;
    return {...cam,fov:cam.fov*(1-.045*weight*Math.min(2,Math.max(0,amount)))};
  }};
}
