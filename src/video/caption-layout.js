import {highlightRange} from "./accent.js";
import {ZONES} from "./zones.js";

// https://create.roblox.com/docs/reference/engine/classes/TextLabel#TextBounds
// https://create.roblox.com/docs/reference/engine/classes/TextService#GetTextBoundsAsync
/**
 * BlockRig extra. Balance a short phrase over one or two lines. Supply
 * measure(text) in pixels at font size 100. Boxes include outline and
 * shadow in frame fractions. Keep a final stressed word for its spoken
 * onset with holdHighlight and createTimeline's captionWords option.
 */
export function captionLayout(caption,measure,{
  width=1080,height=1920,size=104*width/1080,top=ZONES.captions[0],
  speaker="",time=Infinity,holdHighlight=false,emphasis=false,
}={}){
  if(![width,height,size].every(v=>Number.isFinite(v)&&v>0) || !Number.isFinite(top) || !caption.text.trim())
    throw new RangeError("Expected caption text, a finite top and positive dimensions");
  const words=caption.text.trim().split(/\s+/);
  const plain=s=>s.replace(/[^A-Z0-9']/gi,"").toUpperCase();
  const delayed=holdHighlight && words.length>1 && caption.highlight &&
    plain(words.at(-1))===plain(caption.highlight) && time<caption.wordStarts?.[words.length-1];
  const units=text=>{
    const w=measure(text);
    if(!Number.isFinite(w) || w<=0) throw new RangeError("Expected a positive measured width");
    return w/100;
  };
  // Keep a shared size and baseline across a delayed reveal. Set the
  // right edge inside the button rail whenever the lines may reach it.
  const tag=speaker ? units(speaker)*.42+.36 : 0;
  const rows=words.length>1 ? 2 : 1;
  const maxSize=Math.min(size,(ZONES.bottom-ZONES.top)*height/(rows*1.05+(tag ? .82 : 0)+.36));
  const low=top+maxSize*(rows*1.05+(tag ? .82 : 0)+.36)/height>=ZONES.buttons.y[0];
  const right=low ? ZONES.buttons.x[0]-.018 : .944, left=.056;
  const cx=(left+right)/2, maxWidth=(right-left)*width;
  let lines=[words.join(" ")], span=units(lines[0]);
  if((span+.22)*maxSize>maxWidth*1.07){
    for(let i=1;i<words.length;i++){
      const pair=[words.slice(0,i).join(" "),words.slice(i).join(" ")];
      const w=Math.max(...pair.map(units));
      if(w<span){ lines=pair; span=w; }
    }
  }
  const px=Math.min(maxSize,maxWidth/(Math.max(span,tag)+.22));
  const h=px/height, step=h*1.05;
  const y=Math.max(ZONES.top+.1*h,Math.min(top,ZONES.bottom-(lines.length*1.05+(tag ? .82 : 0)+.22)*h));
  if(delayed){
    const last=lines.pop().split(" ");
    last.pop();
    if(last.length) lines.push(last.join(" "));
  }
  const boxes=[];
  const box=(w,t,b)=>{
    const half=(w+.22)*px/(2*width);
    boxes.push({left:cx-half,right:cx+half,top:t-.1*h,bottom:b+.2*h});
  };
  if(tag) box(tag,y,y+.82*h);
  const first=y+(tag ? .82*h : 0);
  lines.forEach((line,i)=>box(units(line),first+i*step,first+(i+1)*step));
  const result={lines,boxes,size:px,center:cx,top:y};
  // A short compression before the stress releases inside the measured boxes.
  if(emphasis){
    const range=highlightRange(caption);
    if(range) result.highlightRange=range;
    const i=range?.[1]??-1;
    const dt=time-(caption.wordStarts?.[i]??-Infinity);
    const dip=Math.max(0,1-Math.abs(dt)/(dt<0?.085:.155));
    result.scale=1-.068*dip*dip*(3-2*dip);
  }
  return result;
}
