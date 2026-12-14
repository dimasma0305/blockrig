import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera,Vector3} from "three";
import {createTimeline,directStory,victoryCrown} from "blockrig/video";
import {filmSettings} from "../src/remotion/film.js";

test("CTF daylight, storm, victory and stage get distinct film settings without changing locked inserts",()=>{
  const T=createTimeline({fps:60,width:1080,height:1920,shots:[
    {},{weather:"rain"},{style:"aura-farming"},{style:"superstar",time:"night"},
    {style:"dream-sequence",time:"night"},{location:"bedroom"},
    {style:"aura-farming",locked:"true"},{style:"manual"},
  ].map((s,i)=>({id:"s"+i,minSeconds:2,location:"street",...s}))});
  assert.ok(Object.values(directStory(T).shots).every(s=>!("film" in s)));
  const plans=Object.values(directStory(T,{film:true}).shots);
  assert.deepEqual(plans.map(s=>s.film?.look),
    ["sunlight","storm","triumph","stage","twilight","dawn",undefined,undefined]);
  assert.deepEqual(plans.filter(s=>s.film?.crown).map(s=>s.style),["aura-farming","superstar"]);
  for(const shot of plans.filter(s=>s.film)){
    const normal=filmSettings(shot.film), hit=filmSettings({...shot.film,pulse:1});
    assert.ok(hit.rim>normal.rim && hit.shafts>=normal.shafts);
    assert.deepEqual(hit,filmSettings({...shot.film,pulse:5}));
    const off=filmSettings({...shot.film,strength:0,pulse:1});
    assert.equal(off.power+off.density+off.rim+off.shafts,0);
  }
  const storm=filmSettings({look:"storm"});
  assert.ok(storm.key[2]>storm.key[0]);
  storm.key[0]=100;
  assert.ok(filmSettings({look:"storm"}).key[0]<1);
  assert.throws(()=>filmSettings({look:"constructor"}),RangeError);
  assert.throws(()=>filmSettings({strength:NaN}),TypeError);
});

test("CTF crown follows the head in studs and seeks to an identical beat after a cut",()=>{
  const crown=victoryCrown(), {root}=crown, head=new Vector3(401,5,2);
  const sample=(t,pulse)=>{
    crown.update(t,{head,pulse});
    root.updateMatrixWorld(true);
    const state=[];
    root.traverse(obj=>{
      state.push(...obj.matrixWorld.elements);
      if(obj.instanceMatrix) state.push(...obj.instanceMatrix.array);
    });
    return state;
  };
  assert.equal(root.visible,false);
  const first=sample(2.46,.8);
  assert.deepEqual(root.position.toArray(),[401,5,2]);
  assert.ok(first.every(Number.isFinite));
  assert.notDeepEqual(first,sample(2.46,0));
  sample(3,.1);
  sample(-1,0);
  assert.equal(root.visible,false);
  assert.deepEqual(first,sample(2.46,.8));
  crown.update(0,{head,strength:0});
  assert.equal(root.visible,false);
  const resources=new Set();
  root.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}});
  let disposals=0;
  for(const item of resources)item.addEventListener("dispose",()=>disposals++);
  crown.dispose();
  assert.ok(disposals>0);
  assert.equal(disposals,resources.size);
});

test("CTF street walk sparks clear the eyes during a low camera move without tracking the lens",()=>{
  const crown=victoryCrown(),camera=new PerspectiveCamera(),head=new Vector3(0,5,0);
  crown.update(2,{head});
  const sparks=crown.root.children.find(o=>o.isInstancedMesh);
  const positions=sparks.instanceMatrix.array.slice();
  // Sight directly through one spark, then look from the opposite side.
  const index=Array.from({length:sparks.count},(_,i)=>16*i).find(i=>
    Math.abs(positions[i+13])<1 && Math.abs(positions[i+5])>.001);
  assert.notEqual(index,undefined);
  const offset=new Vector3().fromArray(positions,index+12).multiplyScalar(3);
  camera.position.copy(head).add(offset);
  crown.update(2,{head,camera});
  const matrix=sparks.instanceMatrix.array;
  assert.equal(Math.abs(matrix[index+5]),0);
  for(let i=0;i<matrix.length;i+=16)
    assert.deepEqual(matrix.slice(i+12,i+15),positions.slice(i+12,i+15));
  camera.position.copy(head).sub(offset);
  crown.update(2,{head,camera});
  assert.equal(matrix[index+5],positions[index+5]);
  crown.dispose();
});
