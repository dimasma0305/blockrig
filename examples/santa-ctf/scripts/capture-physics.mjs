// Use the same performance and camera fitting as the final render. Only
// geometry data goes into the bake. Never keep simulation state between tabs.
import fs from "node:fs";
import {renderFrames,selectComposition} from "@remotion/renderer";
import {getBundle,withStory} from "../../../src/cli/bundle.mjs";
import {createTimeline} from "blockrig/video";
const browserExecutable=fs.existsSync(".browser-path")?fs.readFileSync(".browser-path","utf8").trim():null;
const inputProps=withStory({roblox:true,capture:true,physics:false,post:false,quality:"high"});
const T=createTimeline(inputProps.storyData.story,inputProps.storyData.timings);
const {serveUrl}=await getBundle();
const opts={serveUrl,browserExecutable,chromiumOptions:{gl:"angle"},inputProps};
const composition=await selectComposition({...opts,id:"Story"});
const first=T.byId("spark").startFrame,last=T.byId("gone").startFrame-1;
const frames=new Map(),errors=[];
const outputDir="out/physics-capture";
fs.mkdirSync(outputDir,{recursive:true});
await renderFrames({...opts,composition,outputDir,frameRange:[first,last],everyNthFrame:2,
  concurrency:4,imageFormat:"jpeg",jpegQuality:50,scale:.2,muted:true,timeoutInMilliseconds:180000,
  onFrameUpdate:n=>{if(n%100===0)console.log(n)},
  onBrowserLog(l){
    if(l.text.startsWith("PHYSICS ")){const r=JSON.parse(l.text.slice(8));frames.set(r.frame,r);}
    else if(l.type==="error")errors.push(l.text.slice(0,200));
  }});
const rows=[...frames.values()].sort((a,b)=>a.frame-b.frame);
if(errors.length||rows.length!==Math.ceil((last-first+1)/2)||rows.some((r,i)=>r.frame!==first+2*i))
  throw Error("Incomplete pose capture "+rows.length+" "+errors.join(", "));
fs.writeFileSync("out/physics-capture/poses.json",JSON.stringify({fps:T.FPS,first,last,rows}));
console.log("Captured",rows.length,"poses");
