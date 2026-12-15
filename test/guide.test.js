import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describeEntry, guide, inventory, workflows } from "../src/cli/guide.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const skills = path.join(root,"examples/template/.agents/skills");
const cli = path.join(root,"src/cli/index.js");

test("every workflow resolves by ID and leads to real skills and public features",()=>{
  const rows = inventory(), tasks = workflows(rows);
  assert.deepEqual(guide(["--all"]).entries, rows);
  assert.equal(guide(["--list"]).workflows.length,tasks.length);
  for (const task of tasks) {
    const {workflow} = guide([task.id]);
    assert.equal(workflow?.id,task.id);
    assert.ok(fs.existsSync(path.join(skills,task.stage,"SKILL.md")));
    assert.ok(task.phrases.length && task.phrases.every(Boolean),task.id);
    assert.ok(task.steps.length>=2 && task.check && task.steps.length<=4,task.id);
    for (const {group,name,reference} of task.features) {
      assert.ok(workflow.references.includes(reference));
      if (/^blockrig(\/\S+)?$/.test(group)) {
        assert.ok(workflow.imports.some(line=>line.endsWith('"'+group+'";') && line.split(/[ ,]/).includes(name)),name);
      }
    }
  }
});

test("a production symptom leads to one first workflow and a short list of alternatives",()=>{
  const cases = [
    ["3d anime girl","anime"],["VRM avatar","anime"],
    ["anime lacks emotion","anime"],["anime facial acting","anime"],
    ["faster rendering nvenc","export"],
    ["the hand or the head is flickering","flicker"],["hand flickering after talking","flicker"],
    ["rigid body physics","physics"],["ragdoll","physics"],
    ["cushion compression","physics"],["flowing water","fluids"],
    ["her feet inside the couch","seated"],["legs through sofa","seated"],
    ["automatically fix weird hand and foot movements","limbs"],["wrist snap","limbs"],
    ["broken wrist","hands"],["backwards foot","walk"],["folded mitten","hands"],["heel","walk"],
    ["replace generated sound effects","sfx"],["download sounds","sfx"],
    ["first-person camera","pov"],["the hand misses the keyboard","typing"],
    ["my captions cover the face","captions"],["camera clips through a wall","staging"],
    ["body parts clipping through objects","staging"],["characters clipping","staging"],
    ["feet sliding","walk"],["robotic voice","pitch"],["smooth high pitched voice","pitch"],
    ["Qwen3-TTS voice direction","speech"],["voice acting","speech"],["pull focus between subjects","focus"],
    ["more expressive voice model","speech"],["rising question","speech"],
    ["the music is too loud","mix"],["snowing","weather"],["light a dark scene","lighting"],
    ["render a preview","export"],["reflections on the ice","reflection"],
    ["cropped reflection","reflection"],["missing reflection in POV","reflection"]
  ];
  for (const [query,id] of cases) {
    const result = guide([query]);
    assert.equal(result.workflow?.id,id,query);
    assert.ok(result.related.length<=2 && !result.related.includes(id));
  }
  assert.equal(guide([]).workflow.id,"start");
  assert.equal(guide(["flibbertigibbet"]).matches.length,0);
  assert.ok(guide(["bounding box"]).matches[0].names.includes("auditAssets"));
});

test("exact lookups distinguish runtime exports, types, instance members and duplicate names",()=>{
  for (const item of inventory().filter(r=>/^blockrig(\/\S+)?$/.test(r.group))) {
    const result = describeEntry(item);
    assert.ok(result.statement.includes(item.name),item.name);
    assert.match(result.types,/:\d+$/,item.name);
    assert.ok(result.declaration.includes(item.name),item.name);
  }
  const pov = guide(["blockrig/video.povCamera"]).entries[0];
  assert.match(pov.statement,/import \{ povCamera \} from "blockrig\/video"/);
  assert.ok(pov.declaration.includes("faceY"));
  assert.match(pov.types,/video\/index\.d\.ts:\d+$/);
  assert.match(guide(["blockrig/video types.Shot"]).entries[0].statement,/import type/);
  assert.equal(guide(["Rig.addAccessory"]).entries[0].statement,undefined);
  assert.equal(guide(["blockrig CLI.guide"]).entries[0].group,"blockrig CLI");
  assert.deepEqual(guide(["parsePackRef"]).entries.map(e=>e.group),["blockrig/pack","blockrig/pack/cache"]);
  assert.equal(guide(["blockrig/pack.parsePackRef"]).entries.length,1);
  assert.ok(guide(["standee"]).entries[0].usage);
});

test("guide reads current shot notes, preserves lock context and never builds or fetches", t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"blockrig-guide-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const run = (args,code=0)=>{
    const r = spawnSync(process.execPath,[cli,"guide",...args,"--json"],{cwd:dir,encoding:"utf8"});
    assert.equal(r.status,code,r.stderr+r.stdout);
    return JSON.parse(r.stdout);
  };
  assert.ok(run(["--story"],1).error);
  fs.mkdirSync(path.join(dir,"docs"));
  const file = path.join(dir,"docs/story.md");
  const shot = "### win · room\n- action: She presses Enter on the laptop keyboard\n- camera: POV hero +body\n- locked: true\n";
  fs.writeFileSync(file,shot+"### wide · ice\n- action: They dance on the ice\n- staging: directed\n"+
    "### street · city\n- action: He walks down the street in time with the music\n- camera: Wide crane down\n");
  const {shots} = run(["--story"]);
  assert.deepEqual(shots.map(s=>s.id),["win","wide","street"]);
  assert.deepEqual(shots[2].topics.slice(0,2),["walk","beats"]);
  assert.deepEqual(shots[0].topics,["pov","typing","screens"]);
  assert.equal(shots[1].staging,"directed");
  assert.equal(run(["--shot","win"]).workflow.id,"pov");
  const override = run(["--shot","win","key press"]);
  assert.ok(override.shot.locked && override.related.includes("pov"));
  assert.equal(override.workflow.id,"typing");
  assert.match(run(["--shot","unknown"],1).error,/Unknown shot/);
  assert.ok(run(["--shot"],1).error);
  assert.ok(run(["--bogus"],1).error);
  assert.deepEqual(fs.readdirSync(dir),["docs"]);
  fs.writeFileSync(file,shot+shot);
  assert.match(run(["--story"],1).error,/Duplicate/);
});
