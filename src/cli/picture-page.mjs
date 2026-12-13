// A self-contained local report. All previews are siblings of the report.
// Keep story text out of scripts and escape it when used in markup.
const escape=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");

export function picturePage(report){
  const {choices,direction,reference,levels,quality,before,after}=report;
  const table=[
    ["CTF reference",reference],["Starting preview",levels.before],["Selected preview",levels.selected],
    ...(report.export?[["Export",report.export.levels]]:[]),
  ].map(([label,data])=>"<tr><th>"+label+"</th><td>"+data.median[1]+"</td><td>"+data.p90[1]+
    "</td><td>"+(100*data.white[1]).toFixed(1)+"%</td><td>"+(100*data.black[1]).toFixed(1)+"%</td></tr>").join("");
  let offset=0;
  const cards=choices.map((choice,i)=>{
    const s=direction.shots[choice.shot];
    const notes=direction.notes.filter(n=>n.shot===choice.shot).map(n=>escape(n.reason));
    const reason=choice.rollback?"Staging reverted the trial":s.locked?"Locked by the director":
      choice.accepted?"Lower loss and framing checks passed":choice.after.risks>choice.before.risks?"Higher framing risk":
      choice.after.visible<choice.before.visible?"Lost subject detail":choice.after.clip>choice.before.clip+.002?"More clipping":
      "No clear improvement";
    const n=choice.samples??1;
    const pics=before.slice(offset,offset+n).map((a,j)=>{
      const trial=after[offset+j];
      return '<div class="pair" '+(j===Math.floor(n/2)?"":"hidden")+'><img loading="lazy" alt="Original" src="'+escape(a.file)+
        '"><img loading="lazy" alt="Trial" src="'+escape(trial.file)+'"><small>Frame '+a.frame+'</small></div>';
    });
    offset+=n;
    return '<article><header><h2>'+escape(choice.shot)+'</h2><span class="'+(choice.accepted?"yes":"")+'">'+
      (choice.accepted?"Trial selected":"Original kept")+'</span></header><p>'+escape(s.authored?"Directed":s.style)+
      ' · Loss '+choice.before.loss.toFixed(3)+' → '+choice.after.loss.toFixed(3)+'</p>'+pics.join("")+
      '<input aria-label="Compare samples for shot '+(i+1)+'" type="range" min="0" max="'+(n-1)+'" value="'+Math.floor(n/2)+'">'+
      '<p>'+reason+'</p><small>'+notes.join(" · ")+'</small></article>';
  });
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BlockRig picture review</title>
<style>
*{box-sizing:border-box}body{margin:3% auto;padding:0 3%;max-width:1500px;background:#121518;color:#f5f8fa;font:16px/1.45 system-ui}
h1,h2,p{margin:0 0 .5rem}h1{font-size:clamp(1.6rem,4vw,3rem);letter-spacing:-.04em}
a,small{color:#a1c6dd}a{margin-right:1em}table{border-collapse:collapse;margin:1rem 0;font-size:clamp(.7rem,2vw,.92rem)}
th,td{border-bottom:1px solid #374049;padding:.4em .75em;text-align:right;font-variant-numeric:tabular-nums}
th:first-child{text-align:left}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:1rem;margin-top:1rem}
article{padding:1rem;background:#1b2025;border-radius:12px}header{display:flex;justify-content:space-between;align-items:baseline}
span{color:#b7c6d2}.yes{color:#76edc3}img{width:49.5%;border-radius:5px}img+img{margin-left:1%}input{width:100%;accent-color:#76edc3}p{color:#c5ced5}
</style>
<h1>Picture review</h1>
<p>${escape(quality)} · ${choices.filter(c=>c.accepted).length} revised shots out of ${choices.length} · ${before.length} paired samples</p>
<a href="report.json">Measurements</a><a href="plan.json">Applied plan</a>
<table><thead><tr><th>Picture</th><th>Midtone</th><th>90th percentile</th><th>White</th><th>Black</th></tr></thead><tbody>${table}</tbody></table>
<p>Median readings across sampled frames. Luma runs from 0 to 255. The last two columns show pixels near clipping.</p>
<p>Original on the left, trial on the right. Drag a slider to compare another moment. Lower loss means fewer measured issues.</p>
<main>${cards.join("")}</main>
<script>for(const slider of document.querySelectorAll("input")){
  slider.oninput=()=>slider.parentNode.querySelectorAll(".pair").forEach((p,i)=>p.hidden=i!==slider.valueAsNumber);
}</script></html>`;
}
