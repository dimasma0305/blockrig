// BlockRig extra. Read the same inventory the skills use, without loading the renderer,
// importing the video's code, generating story data or running a production command.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { LIB_SRC, TEMPLATE } from "./project.mjs";
import { parseStory } from "../video/story.js";

const home = path.join(TEMPLATE, ".agents/skills/blockrig-api");
const read = file => fs.readFileSync(path.join(home, file), "utf8").replaceAll("\r\n", "\n");
const plain = text => text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const has = (text, phrase) => (" " + text + " ").includes(" " + phrase + " ");
const location = file => path.relative(process.cwd(), file).split(path.sep).join("/");
const usage = "blockrig guide [goal or API | --shot ID [goal] | --story | --list | --all] [--json]";

export function inventory() {
  const rows = [];
  for (const file of fs.readdirSync(path.join(home,"references")).sort()) {
    if (!file.endsWith(".md")) continue;
    const ref = "references/" + file;
    let group;
    for (const [index,line] of read(ref).split("\n").entries()) {
      const heading = line.match(/^## `([^`]+)`$/);
      if (heading) group = heading[1];
      if (!line.startsWith("| `")) continue;
      const match = line.match(/^\| (`[^`]+`(?:, `[^`]+`)*) \| (.+) \|$/);
      if (!match || !group) throw Error("Invalid guide row in " + ref + " at line " + (index+1));
      for (const name of match[1].replaceAll("`","").split(", ")) {
        rows.push({group,name,usage:match[2],reference:ref,line:index+1});
      }
    }
  }
  return rows;
}

function exact(rows, name) {
  const key = name.toLowerCase();
  const matches = rows.filter(row=>[row.name,row.group+"."+row.name].some(s=>s.toLowerCase()===key));
  const sameCase = matches.filter(row=>row.name===name || row.group+"."+row.name===name);
  return sameCase.length ? sameCase : matches;
}

// Workflows can refer to a bare name only when its owning module is unambiguous.
export function workflows(rows) {
  const result = [];
  for (const section of read("workflows.md").split(/^## /m).slice(1)) {
    const [stage,...tasks] = section.split(/^### /m);
    for (const task of tasks) {
      const [title,keywords,...body] = task.trim().split("\n");
      const [id,goal] = title.split(" — ");
      const steps = body.filter(s=>/^\d+\. /.test(s)).map(s=>s.replace(/^\d+\. /,""));
      const check = body.find(s=>s.startsWith("Verify "))?.slice(7);
      if (!goal || !keywords?.startsWith("Match ") || !steps.length || !check || result.some(w=>w.id===id))
        throw Error("Invalid guide workflow " + title);
      const names = new Set(Array.from(task.matchAll(/`([^`]+)`/g),m=>m[1]));
      const features = [...names].map(name=>{
        const entries = exact(rows,name);
        if (entries.length!==1) throw Error(id+" needs one inventory match for "+name);
        return entries[0];
      });
      result.push({stage:stage.trim(),id,goal,phrases:keywords.slice(6).split(", ").map(plain),steps,check,features});
    }
  }
  return result;
}

function rank(tasks, text) {
  const query = plain(text);
  return tasks.map(task=>{
    const hits = task.phrases.filter(p=>has(query,p));
    // Prefer specific phrases over a generic word such as camera. Break ties by
    // the order in the request, then by the production order in the skill.
    const first = Math.min(...hits.map(p=>(" "+query+" ").indexOf(" "+p+" ")));
    const score = task.id===query ? 100 : Math.max(0,...hits.map(p=>p.split(" ").length*4)) +
      Math.min(3,hits.length) + (hits.length ? .5/(first+1) : 0);
    return {task,score};
  }).filter(r=>r.score).sort((a,b)=>b.score-a.score).map(r=>r.task);
}

function describe(task) {
  const {id,stage,goal,steps,check,features} = task;
  const imports = new Map();
  for (const {group,name} of features) {
    if (!/^blockrig(\/\S+)?$/.test(group)) continue;
    if (!imports.has(group)) imports.set(group,[]);
    imports.get(group).push(name);
  }
  return {id,stage,goal,steps,check,
    imports:[...imports].map(([group,names])=>'import { '+names.join(", ")+' } from "' +group+'";'),
    references:[...new Set(features.map(f=>f.reference))]};
}

function readShots() {
  const file = "docs/story.md";
  if (!fs.existsSync(file)) throw Error("Run inside a video folder containing docs/story.md");
  const {shots,errors} = parseStory(fs.readFileSync(file,"utf8"));
  if (errors.length) throw Error(errors.join("\n"));
  if (!shots.length) throw Error("No shots in docs/story.md");
  if (new Set(shots.map(s=>s.id)).size!==shots.length) throw Error("Duplicate shot IDs in docs/story.md");
  return shots;
}

function context(shot,tasks) {
  const {id,camera="",action="",prop="",weather="",staging="",style=""} = shot;
  const locked = String(shot.locked)==="true" || style==="manual";
  const pov = /^POV\b/i.test(camera);
  // Ignore wardrobe words in actions like "brushes her hat" unless the prop is explicit.
  const hints = rank(tasks,[action,prop,camera,weather].join(" "))
    .filter(t=>t.id!=="cast" || prop || /dress|wear|outfit|wardrobe/i.test(action))
    .map(t=>t.id);
  if (hints.includes("beats") && hints.includes("walk")) hints.unshift("walk","beats");
  if (pov) hints.unshift("pov");
  if (!hints.length) hints.push(shot.speaker?"expression":"frame");
  return {id,action,camera,locked,staging,topics:[...new Set(hints)].slice(0,3)};
}

// Exact lookups also point to the installed types. The declarations remain authoritative.
export function describeEntry(row) {
  const {group,name} = row;
  const pkg = JSON.parse(fs.readFileSync(path.join(LIB_SRC,"../package.json"),"utf8"));
  const module = group.replace(/ types$/,"");
  const target = pkg.exports["."+module.slice("blockrig".length)];
  if (!/^blockrig(\/\S+)?$/.test(module) || !target?.types) return row;
  const file = path.join(LIB_SRC,"..",target.types);
  const lines = fs.readFileSync(file,"utf8").split(/\r?\n/);
  const i = lines.findIndex(line=>line.match(/^export (?:declare )?(?:const |class |function |type |interface |\{ )(\w+)/)?.[1]===name);
  const statement = "import "+(group.endsWith(" types")?"type ":"")+'{ '+name+' } from "' +module+'";';
  // Include a short declaration preview. For large interfaces point to the
  // source rather than printing every property in a single response.
  const preview = [];
  if (i>=0) for (const line of lines.slice(i,i+7)) {
    if (preview.length && /^(export |\/\*)/.test(line)) break;
    preview.push(line.trimEnd());
    if (/^[^\s].*[;}]$/.test(line.trimEnd())) break;
  }
  const declaration = preview.join("\n").slice(0,700);
  return {...row,statement,types:location(file)+(i>=0?":"+ (i+1):""),
    declaration:declaration && (/[;}]$/.test(declaration) ? declaration : declaration+" …")};
}

function search(rows,query) {
  const words = plain(query).split(" ").filter(w=>w.length>2 && !["how","the","and","for","use","can","with","from"].includes(w));
  if (!words.length) return [];
  const results = rows.map(row=>{
    const label = plain(row.name), description = plain(row.usage);
    const phrase = words.join(" ");
    const score = words.reduce((n,w)=>n+(has(label,w)?3:has(description,w)?2:0),0);
    return {row,score:score+(has(label,phrase)?6:has(description,phrase)?4:0)};
  }).filter(hit=>hit.score).sort((a,b)=>b.score-a.score);
  const seen = new Set(), hits = [];
  for (const {row} of results) {
    const key = row.reference+":"+row.line;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({group:row.group,reference:row.reference,line:row.line,usage:row.usage,
      names:rows.filter(r=>r.reference===row.reference && r.line===row.line).map(r=>r.name)});
    if (hits.length===3) break;
  }
  return hits;
}

export function guide(args) {
  let mode, shotId;
  const words = [];
  for (let i=0;i<args.length;i++) {
    const arg = args[i];
    if (arg==="--json") continue;
    if (!arg.startsWith("-")) { words.push(arg); continue; }
    if (mode || !["--shot","--story","--list","--all","--help"].includes(arg)) throw Error(usage);
    mode = arg;
    if (mode==="--shot") {
      shotId = args[++i];
      if (!shotId || shotId.startsWith("-")) throw Error("Expected --shot ID");
    }
  }
  const query = words.join(" ").trim();
  if (mode && mode!=="--shot" && query) throw Error(usage);
  const rows = inventory(), tasks = workflows(rows);
  const base = {guide:location(home)};
  if (mode==="--all") return {...base,entries:rows};
  if (mode==="--list") return {...base,workflows:tasks.map(({stage,id,goal})=>({stage,id,goal}))};
  if (mode==="--story") return {...base,shots:readShots().map(s=>context(s,tasks))};
  let shot;
  if (shotId) {
    const shots = readShots(), match = shots.find(s=>s.id===shotId);
    if (!match) throw Error("Unknown shot "+shotId+". Run blockrig guide --story for IDs.");
    shot = context(match,tasks);
  }
  if (!query && !shot) return {...base,usage,workflow:describe(tasks.find(t=>t.id==="start"))};
  const found = query ? exact(rows,query) : [];
  const topics = shot?.topics.map(id=>tasks.find(t=>t.id===id)) ?? [];
  const matches = query ? rank(tasks,query) : topics;
  const related = tasks.filter(t=>t.features.some(f=>found.includes(f)));
  // A shared utility can participate in many unrelated tasks. Do not pick the
  // first such workflow just because it appears earlier in the Markdown.
  const primary = matches.find(t=>t.id===query) ?? (found.length && related.length
    ? related.find(t=>matches.includes(t)) ?? (related.length===1?related[0]:undefined)
    : matches[0]);
  const result = {...base,shot};
  if (found.length) result.entries = found.map(describeEntry);
  if (primary) {
    result.workflow = describe(primary);
    result.related = [...new Set([...related,...matches,...topics])].filter(t=>t!==primary).slice(0,2).map(t=>t.id);
  } else if (found.length) {
    result.related = related.slice(0,3).map(t=>t.id);
  } else {
    result.matches = search(rows,query);
    if (!result.matches.length) result.message = "No match. Try blockrig guide --list or an exact public name.";
  }
  return result;
}

function format(result) {
  const lines = [];
  const {shot,workflow:w} = result;
  if (result.usage) lines.push(result.usage);
  if (result.workflows) return result.workflows.map(t=>[t.stage,t.id,t.goal].join(" / ")).join("\n");
  const summary = s=>s.id+(s.locked?" [locked]":s.staging==="directed"?" [directed]":"")+"  "+s.topics.join(", ");
  if (result.shots) return ["Shot suggestions from docs/story.md. Run blockrig guide --shot ID for details.",...result.shots.map(summary)].join("\n");
  if (shot) {
    lines.push(summary(shot),[shot.action,shot.camera].filter(Boolean).join(" / "));
    if (shot.locked || shot.staging==="directed") lines.push("Preserve authored direction and timing. Review existing work before changing this shot.");
  }
  if (result.message) lines.push(result.message);
  for (const row of result.entries ?? result.matches ?? []) {
    lines.push(row.group+" · "+(row.name ?? row.names.join(", ")),row.usage);
    if (row.statement) lines.push(row.statement);
    if (row.declaration) lines.push(row.declaration);
    if (row.types) lines.push(row.types);
    lines.push(row.reference+":"+row.line);
  }
  if (w) {
    lines.push(w.goal+"  ["+w.stage+"]",...w.steps.map((s,i)=>(i+1)+". "+s),"Verify\n"+w.check);
    if (!result.entries) lines.push(...w.imports);
    lines.push(...w.references);
  }
  if (result.related?.length) lines.push("Related workflows  "+result.related.join(", "));
  lines.push("Guide folder  "+result.guide);
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), json = args.includes("--json");
  try {
    const output = guide(args);
    console.log(json ? JSON.stringify(output) : format(output));
  } catch (error) {
    if (json) console.log(JSON.stringify({error:error.message}));
    else console.error(error.message);
    process.exitCode = 1;
  }
}
