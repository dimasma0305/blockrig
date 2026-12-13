// Local mix for Mustafa Saboori's Aura Farming, extended by INSVNIA.
// https://www.youtube.com/watch?v=Y2_gApid9L4
import fs from "node:fs";
import { encore, wake } from "../src/direction/cues.js";
import { execFileSync } from "node:child_process";
import { createTimeline, rng } from "blockrig/video";

const source = "out/amv/insvnia.webm";
if (!fs.existsSync(source)) process.exit(0);
const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const timingsFile = "assets/audio/timings.json", timings = json(timingsFile);
const { SHOTS, TOTAL } = createTimeline(json("src/generated/story.json"), timings);
const win = SHOTS.find(s => s.id === "s13"), dance = SHOTS.find(s => s.id === "s15");
const cue = timings.music.find(m => m.theme === "phonk-130" && m.from === win?.start);
if (!cue || !dance) process.exit(0);

// An instrumental extension has no new voice takes. Keep the final cue
// aligned with the compiled shot length even when using the existing takes.
const arena=SHOTS.find(s=>s.id==="s16"), home=SHOTS.find(s=>s.id==="s17");
if (cue === timings.music.at(-1)) {
  cue.to = TOTAL;
  timings.total = TOTAL;
}
const rate = 48000, solo = dance.start - cue.from;
const frames = Math.round(rate * (cue.to - cue.from)), drop = Math.round(solo * rate);
const offset = 17.30 - solo;
if (offset < 0) throw new Error("The buildup is longer than the selected recording");
const musicEnd = (home?.start ?? TOTAL) - cue.from;
const quiet = musicEnd-solo;
const bedroom = (SHOTS.find(s=>s.id==="s18")?.start ?? TOTAL)-dance.start;
const stage = (arena?.start ?? TOTAL)-dance.start;
const raw = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-ss", String(offset), "-i", source,
  "-t", String(musicEnd+.05), "-ac", "2", "-ar", String(rate), "-f", "f32le", "pipe:1"], { maxBuffer: 16e6 });
const input = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
if (input.length < Math.round(musicEnd*rate)*2) throw new Error("The clip does not cover the full dance");
const output = new Float32Array(frames * 2);
const ramp = t => Math.min(1, Math.max(0, t));
const beat = 60 / 110.5, tau = Math.PI * 2;
const random = rng(827), wind = [0, 0], rumble = [0, 0];
function thump(t) {
  if (t < 0 || t > 0.5) return 0;
  const phase = tau * (51 * t + 1.3 * (1 - Math.exp(-43 * t)));
  return ramp(t / .004) * Math.exp(-19 * t) * (Math.sin(phase) + .45 * Math.sin(2 * phase));
}
// A short metallic attack with a stereo tail. The upper partials die away first.
function chime(t, side) {
  if (t < 0 || t > 2.4) return 0;
  const p = tau * (415.3 + side * .65) * t;
  return ramp(t / .006) * Math.exp(-2.8 * t) * (Math.sin(p) * .55 +
    Math.sin(p * 2.01) + .65 * Math.sin(p * 3.98) * Math.exp(-6 * t));
}
// A widening wash of distant voices. Different pitches, envelopes and stereo
// positions for each shout, with the loudest response just after the catch.
const fans = rng(339);
const stands = new Float32Array(output.length);
if (dance.location==="street" && dance.dur > encore.start) {
  for (const beat of [encore.ear,encore.open,encore.leap,encore.catch,encore.fist,stage,stage+1.31,stage+3.55,stage+4.93]) {
    for(let n=0;n<54;n++){
      const start=drop+Math.round(rate*(beat+fans()*.48));
      const len=Math.round(rate*(.36+1.35*fans()));
      const pitch=256+fans()*330, pan=fans()*.9+.05, gain=.008+fans()*.009;
      let phase=fans()*tau;
      for(let k=0;k<len && start+k<frames;k++){
        const u=k/len;
        phase+=tau*pitch*(1+.19*Math.sin(4*u)+.022*Math.sin(45*u+n))/rate;
        const y=gain*ramp(u*7)*ramp((1-u)*2)*(Math.sin(phase)+.55*Math.sin(2*phase)+.22*Math.sin(3*phase));
        stands[(start+k)*2]+=y*pan;
        stands[(start+k)*2+1]+=y*(1-pan);
      }
    }
  }
}
// Short shutter pairs in the front rows, then a distant bed of applause.
const claps=rng(775);
function noise(at,level,pan,decay){
  const start=drop+Math.round(at*rate);
  let previous=0;
  for(let n=0;n<decay*rate*6 && start+n<frames;n++){
    const noise=2*claps()-1;
    const x=(noise-.6*previous)*level*Math.exp(-n/(decay*rate))*ramp(n/32);
    previous=noise;
    stands[2*(start+n)]+=x*(1-pan);
    stands[2*(start+n)+1]+=x*pan;
  }
}
for(const t of [8.37,9.5,10.15,11.14,11.34,11.56,11.91,12.23,12.59,12.82,13.04,14.36]){
  const pan=claps();
  noise(t,.25,pan,.009); noise(t+.055,.14,pan,.015);
}
for(let i=0;i<790;i++){
  const t=8.4+(quiet-8.4)*claps();
  noise(t,.047*ramp((t-8.4)/1.4)*ramp((quiet-t)/1.14),claps(),.023);
}
const notes=[[0,554.37],[.52,415.3],[1.08,329.63],[1.57,277.18],[2.62,207.65],[3.27,329.63],[4.18,277.18],[5.4,138.59]];
function night(t,side){
  if(t<0)return 0;
  let y=0;
  for(const [at,hz] of notes){
    const u=t-at-.023*side;
    if(u<0)continue;
    const a=tau*u*(hz+side*.32);
    y+=.164*ramp(u/.018)*Math.exp(-1.58*u)*(Math.sin(a)+.21*Math.sin(a*2.008)+.44*Math.sin(a*.5));
  }
  return y;
}
// The alarm interrupts the music box. The second hand keeps going during the phone insert.
function alarm(t,side){
  const since=t-wake.ring;
  if(since<0)return 0;
  let sound=0;
  if(since<1.48){
    const cycle=since%.59;
    const envelope=ramp(cycle/.022)*ramp((.34-cycle)/.13);
    sound+=.085*envelope*Math.sin(tau*133*since);
    for(const offset of [0,.14]){
      const u=cycle-offset;
      if(u<0 || u>.13)continue;
      const angle=tau*u*((offset?1175:880)+side*1.7);
      sound+=.147*ramp(u/.009)*ramp((.13-u)/.055)*(Math.sin(angle)+.22*Math.sin(2*angle));
    }
  }
  const tick=since-2;
  if(tick>=0)sound+=.18*Math.exp(-26*tick)*Math.sin(tau*1319*tick);
  const impact=t-wake.land;
  if(impact>0)sound+=.24*Math.exp(-15*impact)*Math.sin(tau*102*impact);
  return sound+.58*thump(impact);
}
let peak = 0;
const dreamTail=[0,0];
for (let i = 0; i < frames; i++) {
  const t = (i - drop) / rate;
  const back = t - beat * 7, gold = t - beat * 8;
  const hush = ramp((t + .63) / .12) * ramp(-t / .012);
  const recall = ramp((back + .04) / .07) * ramp(-gold / .012);
  const level = ramp(i / .45 / rate) * (.27 + .73 * ramp((t + .25) / .25)) * (1 - hush) * (1 - .88 * recall);
  const pause = ramp((t-encore.leap+.29)/.19)*ramp((encore.leap-t)/.018);
  const heart = .55 * thump(t + .465) + .38 * thump(t + .285) + .62 * thump(back);
  const impact = .38 * thump(t) + .32 * thump(t - 4 * beat) + .49 * thump(gold);
  const air = .6 * Math.exp(-14 * Math.abs(t - beat * 4)) + .83 * Math.exp(-21 * Math.abs(gold + .19))
    + .43 * Math.exp(-10 * Math.abs(t - beat * 10));
  for (let j = 2 * i; j < 2 * i + 2; j++) {
    const side = j % 2;
    wind[side] += .21 * (2 * random() - 1 - wind[side]);
    rumble[side] += .025 * (wind[side] - rumble[side]);
    const ring = .083 * chime(t - 3 * beat, side) + .11 * chime(gold, side) + .072 * chime(t - 12 * beat, side);
    const cheers = stands[j] + .33*thump(t-encore.leap) + .36*thump(t-encore.catch)
      + .07*chime(t-encore.fist,side);
    const whoosh = .65*Math.exp(-7*Math.abs(t-encore.leap-.09)) + .42*Math.exp(-10*Math.abs(t-encore.catch));
    const rest=t-quiet, arenaTime=t-stage;
    const swell=.38*Math.exp(-7*Math.abs(arenaTime))+.3*Math.exp(-4*Math.abs(rest+.16));
    const roar=.22*ramp((t-8.4)/1.6)*ramp((.75-rest)/1.1)*(1+.82*Math.exp(-2*Math.abs(t-encore.catch)));
    const morning=t-bedroom;
    const tail=rest<0 ? 0 : .076+.94*Math.exp(-(((morning-wake.sit-.11)/.12)**2))
      +1.38*Math.exp(-(((morning-wake.land)/.125)**2));
    const fx = heart + impact + ring + cheers + (air+whoosh+swell)*(wind[side] - rumble[side])
      + (roar+tail)*rumble[side]+.39*thump(arenaTime)+.21*thump(arenaTime-3.62)+night(rest,side)*ramp((wake.ring-morning)/.15)+alarm(morning,side);
    // Lose the bright top end as the mansion dissolves. Dry alarm on the cut.
    const dream=level*(1-.86*pause)*(input[j]??0)*ramp(-rest/.8)+fx;
    dreamTail[side]+=.055*(dream-dreamTail[side]);
    const veil=.94*ramp((morning+1.18)/.81)*ramp((wake.ring-morning)/.025);
    output[j] = (dream+veil*(dreamTail[side]-dream)) * ramp((frames - 1 - i) / (.64 * rate));
    peak = Math.max(peak, Math.abs(output[j]));
  }
}
if (!peak) throw new Error("Silent victory track");
for (let i = 0; i < output.length; i++) output[i] *= 0.94 / peak;
const file = "audio/eclipse.wav";
execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "f32le", "-ac", "2",
  "-ar", String(rate), "-i", "pipe:0", "-c:a", "pcm_s16le", "assets/" + file], { input: Buffer.from(output.buffer) });
cue.file = file;
// The show mixes its music bus at 0.13. Leave room for the voice and one-shots.
cue.gain = 5.35;
fs.writeFileSync(timingsFile, JSON.stringify(timings, null, 1));
console.log("CTF victory mix ready. Aura Farming drops at " + dance.start.toFixed(3) + " s.");
