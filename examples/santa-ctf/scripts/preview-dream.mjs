// Private playback only. YouTube serves the Short in its own normal player.
// The local movie follows that clock. Nothing is recorded, uploaded or muxed.
import {chromium} from "playwright-core";
import {existsSync,readFileSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";
import assert from "node:assert/strict";

const check=process.argv.includes("--check");
const cue=JSON.parse(readFileSync("out/shorts-music.json","utf8"));
const {start,stop,reference,preview:{from,offset:initial,fadeOut}}=cue;
assert.equal(reference,"https://www.youtube.com/shorts/WVKFdpq5w28");
assert.ok(existsSync("out/santa-ctf-cinematic-hq-film.mp4"),"Render the film before previewing");
const browsers=[];
async function open(x,width,height){
  const args=["--window-position="+x+",0","--window-size="+width+","+height];
  const browser=await chromium.launch({channel:"chrome",headless:check,args});
  browsers.push(browser);
  return browser.newPage({viewport:check?{width,height}:null});
}

async function preview(){
  const left=await open(0,640,900);
  const size=await left.evaluate(()=>[screen.availWidth,screen.availHeight]);
  const width=Math.max(460,Math.min(640,Math.floor(size[0]*.43)));
  if(!check){
    const session=await left.context().newCDPSession(left);
    const {windowId}=await session.send("Browser.getWindowForTarget");
    await session.send("Browser.setWindowBounds",{windowId,bounds:{width,height:size[1],left:0,top:0}});
  }
  await left.goto(new URL("./preview-dream.html",import.meta.url).href,{waitUntil:"domcontentloaded"});
  const right=await open(width,check?870:Math.max(480,size[0]-width),check?760:size[1]);
  await right.goto(reference,{waitUntil:"domcontentloaded",timeout:45000});
  await left.waitForFunction(()=>document.querySelector("video").readyState>=1);
  const song=right.locator("video:visible").first();
  await song.waitFor({timeout:25000});
  await right.waitForFunction(()=>Number.isFinite(document.querySelector("video")?.duration),null,{timeout:25000});
  // Preload the pickup while the local film is still paused.
  await song.evaluate((v,at)=>{
    v.pause();
    v.volume=.001;
    v.addEventListener("play",()=>{if(!v.previewActive)v.pause()});
    v.currentTime=at;
  },initial);
  await right.waitForFunction(()=>{
    const v=document.querySelector("video");
    return v.paused&&!v.seeking&&v.readyState>=3;
  },null,{timeout:15000});
  await left.evaluate(sheet=>window.prepare(sheet),cue);
  await left.bringToFront();
  console.log("Ready. Use Play dream or Full film in the BlockRig window.");
  if(check){
    await left.click("#full");
    await left.waitForFunction(()=>window.snapshot().time>.2&&window.snapshot().time<1);
    assert.ok(await song.evaluate(v=>v.paused),"The intro should play without the Short");
    await left.click("#dream");
  }
  let paired=false,lastOffset=-1,lastSerial=-1,attempt=0,lastLog=-5;
  let samples=0,finished=false,seekTest=false;
  const errors=[];
  const levels=[];
  const until=Date.now()+(check?68000:2*3600000);
  while(!left.isClosed()&&!right.isClosed()&&Date.now()<until){
    const {time,play,offset,serial}=await left.evaluate(()=>window.snapshot());
    if(play&&time>=from&&time<stop){
      const sync=!paired||offset!==lastOffset||serial!==lastSerial;
      const status=await song.evaluate((v,{sync,at,offset,rise,length,fall})=>{
        if(sync){
          v.previewActive=true;
          if(Math.abs(v.currentTime-at)>.05)v.currentTime=at;
          v.play().catch(()=>{});
        }
        const t=v.currentTime-offset;
        // Ease into the first kick and leave the empty rink silent.
        const u=Math.max(0,Math.min(1,t/rise,(length-t)/fall));
        const gain=Math.max(.001,.65*u*u*(3-2*u));
        if(Math.abs(v.volume-gain)>.0001)v.volume=gain;
        return {clock:v.currentTime,paused:v.paused,ready:v.readyState,muted:v.muted,volume:v.volume};
      },{sync,at:time-from+offset,offset,rise:start-from,length:stop-from,fall:fadeOut});
      if(sync)attempt=Date.now();
      paired=true;lastOffset=offset;lastSerial=serial;
      const ahead=from+status.clock-offset;
      const buffering=status.paused||status.ready<3;
      const message=buffering?(Date.now()-attempt>1700?
        "Press Play in the YouTube window to continue.":"Waiting for the Short…"):
        status.muted?"Unmute the YouTube window to hear Metric.":"Playing together · Pause or scrub using the animation.";
      await left.evaluate(update=>window.follow(update),{time:buffering?time:ahead,buffering,message});
      if(check&&!buffering&&!status.muted){
        if(Math.abs(time-ahead)>.045&&errors.length%6===0)console.log("Drift",time,Math.round((time-ahead)*1000));
        errors.push(Math.abs(time-ahead));
        levels.push([time,status.volume]);
        samples++;
      }
      if(check&&time>lastLog+5){console.log("Film",time,"Short",status.clock,"Muted",status.muted);lastLog=time}
    }else if(paired){
      await song.evaluate(v=>{v.previewActive=false;v.pause()});
      paired=false;
      finished=time>=stop;
      await left.evaluate(message=>window.follow({message,buffering:false}),
        finished?"The music stops here. Listen for the alarm.":"Paused · Resume on the animation.");
    }
    if(check&&!seekTest&&time>start+1&&samples>20){
      await left.locator("video").evaluate(v=>v.pause());
      seekTest=true;
    }else if(check&&seekTest&&!play&&!paired){
      assert.ok(await song.evaluate(v=>v.paused),"Pausing the film should pause the music");
      await left.locator("video").evaluate((v,at)=>{v.currentTime=at;return v.play()},start+3);
    }
    if(check&&finished&&time>stop+4){
      assert.ok(await song.evaluate(v=>v.paused));
      assert.ok(samples>50,"Too few matching playback samples");
      const p95=errors.sort((a,b)=>a-b)[Math.floor(.95*errors.length)];
      const volumeAt=t=>levels.find(([time])=>time>=t)?.[1];
      console.log("95th percentile drift",Math.round(p95*1000),"ms. Levels",
        [from+.1,start,start+5,stop-.6,stop-.15].map(volumeAt));
      assert.ok(p95<.065,"Music drifted away from the picture");
      assert.ok(volumeAt(from+.1)<.15 && volumeAt(start)>.6,"Missed the pickup");
      assert.ok(volumeAt(stop-.6)<.4 && volumeAt(stop-.15)<.08,"Music cut off abruptly");
      console.log("Passed",samples,"matching samples, music stopped before wake-up");
      return;
    }
    await wait(paired||play?25:100);
  }
  if(check)throw Error("Playback did not reach the ending");
}
try{
  await preview();
}catch(error){
  if(check||!String(error).includes("has been closed"))throw error;
}finally{
  await Promise.allSettled(browsers.map(b=>b.close()));
}
