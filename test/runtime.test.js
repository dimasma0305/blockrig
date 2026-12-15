import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const pkg=dir=>JSON.parse(readFileSync(root+dir+"package.json","utf8"));

test("Bun defaults use the benchmarked local runtime and preserve Node outputs",()=>{
  const version=pkg("").devDependencies.bun;
  assert.match(version,/^\d+\.\d+\.\d+$/);
  for(const dir of ["examples/template/","examples/santa-ctf/"]){
    const project=pkg(dir);
    assert.equal(project.devDependencies.bun,version);
    assert.match(project.scripts.physics,/bun scripts\/physics\.mjs$/);
  }
  const result=execFileSync(process.execPath,["scripts/benchmark-runtimes.mjs","--verify"],
    {cwd:root,encoding:"utf8",timeout:120000});
  for(const name of ["Guide","Story","PhysicsLab"])assert.match(result,new RegExp(name+" [a-f0-9]{64}"));
});
