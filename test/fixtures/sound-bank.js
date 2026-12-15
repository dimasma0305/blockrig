// Tiny offline test signals. Each named recording has a distinct waveform.
import {SFX} from "../../src/cli/sound-bank.mjs";
export function fixtureBank(){
  return new Map(Object.keys(SFX).map((name,id)=>{
    const x=Float32Array.from({length:5760},(_,i)=>.86*Math.cos(i*(.04+id*.017)));
    return [name,[x,x]];
  }));
}
