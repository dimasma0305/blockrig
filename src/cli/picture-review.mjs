// BlockRig extra. Measure the decoded picture at a fixed phone-sized resolution.
// The input can be a rendered preview or an existing reference cut.
import {execFileSync} from "node:child_process";
import {exposureSample} from "./exposure.mjs";

const width=144,height=256, size=width*height;
const percentile=(a,p)=>[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*p)];
const round=n=>Math.round(n*1000)/1000;
const overlaps=(a,b)=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;

export function measurePicture(grey,{faces=[],captions=[],screen}={}){
  if(grey.length!==size) throw new RangeError("Expected one 144x256 luma frame");
  const exposure=exposureSample(grey);
  const region=(box,background=false)=>{
    let total=0,edges=0,n=0;
    const l=Math.max(1,Math.floor(box.left*width)), t=Math.max(1,Math.floor(box.top*height));
    const r=Math.min(width,Math.ceil(box.right*width)), b=Math.min(height,Math.ceil(box.bottom*height));
    for(let y=t;y<b;y++) for(let x=l;x<r;x++){
      if(background && [...faces,...captions].some(f=>x>=width*f.left&&x<width*f.right&&y>=height*f.top&&y<height*f.bottom)) continue;
      const i=y*width+x, a=grey[i];
      total+=a;
      edges+=Math.abs(a-grey[i-1])+Math.abs(a-grey[i-width]);
      n++;
    }
    return n ? {mean:round(total/n),detail:round(edges/(2*n))} : null;
  };
  const outside=region({left:0,right:1,top:0,bottom:1},true);
  return {...exposure,background:outside?.detail??0,screen:screen?region(screen):null,
    faces:faces.map(f=>({...f,...region(f),covered:captions.some(c=>overlaps(f,c))}))};
}

export function profile(samples){
  if(!samples.length) throw new Error("Cannot profile an empty preview");
  return Object.fromEntries(["median","white","black","background","p90"].map(key=>{
    const values=samples.map(s=>s[key]);
    return [key,[.1,.5,.9].map(p=>round(percentile(values,p)))];
  }));
}

export function decode(input,frames,meta=[],step=1){
  // The output cap is per requested frame. Never decode an entire feature at full size.
  const data=execFileSync("ffmpeg",["-nostdin","-v","error",...input,"-vf",
    (step>1?"select='not(mod(n,"+step+"))',":"")+"scale=144:256:flags=area,format=gray",
    "-fps_mode","passthrough","-frames:v",String(frames+1),"-f","rawvideo","pipe:1"],
    {maxBuffer:(frames+3)*size,timeout:240000});
  if(data.length!==frames*size) throw new Error("Preview frame count mismatch: "+data.length/size+" / "+frames);
  return Array.from({length:frames},(_,i)=>measurePicture(data.subarray(i*size,(i+1)*size),meta[i]));
}

export function benchmark(file,timeline){
  const stream=JSON.parse(execFileSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries",
    "stream=width,height,r_frame_rate,nb_frames","-of","json",file])).streams[0];
  const [n,d]=stream.r_frame_rate.split("/").map(Number);
  if(+stream.nb_frames!==timeline.TOTAL_FRAMES || n/d!==timeline.FPS || stream.width!==timeline.WIDTH || stream.height!==timeline.HEIGHT)
    throw new Error("Benchmark does not match the compiled timeline");
  const step=Math.max(1,Math.floor(timeline.FPS*.4));
  const samples=decode(["-i",file],Math.ceil(timeline.TOTAL_FRAMES/step),[],step);
  const shots=timeline.SHOTS.map(s=>{
    const values=samples.slice(Math.ceil(s.startFrame/step),Math.ceil(s.endFrame/step));
    return {id:s.id,frames:s.endFrame-s.startFrame,measurements:values.length,levels:values.length?profile(values):null};
  });
  return {stream,step,measurements:samples.length,levels:profile(samples),shots};
}
