import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import * as film from "../src/video/index.js";

const { V, cameraPath, matchCut, cameraKick, whipPan, guardCamera, applyCamera } = film;
const cam = { pos: V(0, 0, 10), target: V(0, 0, 0), shake: 0, fov: 50 };
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-6, a + " vs " + b);

test("CTF crane keeps moving through the middle key and fits a vertical span with Camera.FieldOfView", () => {
  const keys = [0, .4, 2].map((t,i) => ({t, pos: V(i,5-i,10-i), target: V(0,i,0), span: 8}));
  const at = t => cameraPath(keys,t);
  const mid = at(.4), d = mid.pos.distanceTo(mid.target);
  close(2*d*Math.tan(mid.fov*Math.PI/360), 8);
  const speed = dt => (at(.4+dt).pos.x-mid.pos.x)/dt;
  assert.ok(speed(-1e-5) > .5 && Math.abs(speed(-1e-5)-speed(1e-5)) < .001);
  assert.deepEqual(at(-1),at(0));
  assert.deepEqual(at(10),at(2));
  assert.throws(() => cameraPath(keys.reverse(), 1), RangeError);
  assert.throws(() => cameraPath([{...cam,t:0,span:1}], 0), RangeError);
  assert.throws(() => cameraPath([{...cam,t:0,target:cam.pos}], 0), RangeError);
});

test("CTF face stays on the same mark across a rolled close-up and a low angle cut", () => {
  const head = V(1,2,0);
  for (const c of [cam,{...cam,pos: V(2,-4,6),fov:65,roll:-.15}]) {
    const lens = new THREE.PerspectiveCamera(45,9/16);
    applyCamera(lens,matchCut(c,head,{x:.38,y:.31}),0);
    lens.updateMatrixWorld(true);
    const p = head.clone().project(lens);
    close((1+p.x)/2,.38); close((1-p.y)/2,.31);
  }
  assert.throws(() => matchCut(cam,V(1,0,11)), RangeError);
  assert.deepEqual(cam.pos,V(0,0,10));
});

test("CTF strike kicks along the local lens, rebounds and stops between impacts", () => {
  const side = {...cam,pos:V(10,0,0)};
  const at = t => cameraKick(side,t,{duration:.2,amount:.25});
  assert.deepEqual(at(-.1),side);
  assert.ok(at(.035).pos.x>10 && at(.13).pos.x<10);
  assert.deepEqual(at(.2),side);
  assert.deepEqual(at(.035),at(.035));
  assert.throws(() => cameraKick(cam,0,{duration:0}),RangeError);
});

test("CTF whip travels in the same direction on both sides of the cut", () => {
  const at = (side,t) => whipPan(cam,side,t,{angle:.3,duration:.12});
  assert.deepEqual(at("out",.2),cam);
  assert.ok(at("out",.01).target.x>0 && at("in",.01).target.x<0);
  close(at("out",.01).target.x,-at("in",.01).target.x);
  close(at("in",.04).target.distanceTo(cam.pos),10);
  assert.throws(() => whipPan(cam,"left",0), RangeError);
});

test("CTF wide tracking lens can graze a post while the centre ray stays clear", () => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(.1,2,.2));
  post.position.set(.19,0,9.7);
  const view = {...cam,fov:90}, solids = [post];
  assert.equal(guardCamera(view,{solids}),view);
  const safe = guardCamera(view,{solids,protectLens:true});
  assert.ok(safe.pos.z < 9.6);
});

test("CTF guardShot revisits the crowd crossing when the chase asks for denser samples", () => {
  const seen = new Set();
  const sample = p => { seen.add(p); return {cam}; };
  film.guardShot("run",0,sample,{samples:2});
  assert.equal(seen.has(.25),false);
  film.guardShot("run",0,sample,{samples:4});
  assert.equal(seen.has(.25),true);
});

test("CTF reaction insert: camera corrections stop at the reverse angle, even on a reverse seek",()=>{
  const seen=[];
  const sample=q=>{seen.push(q);return {cam};};
  const take=p=>film.guardShot("reverse-angle",p,sample,{samples:4,cuts:[.4,.91]});
  take(.4);
  assert.ok(seen.every(q=>q>=.4 && q<.91));
  assert.equal(seen.at(-1),.4);
  seen.length=0;
  take(.37);
  assert.ok(seen.every(q=>q>=0 && q<.4));
  assert.equal(seen.at(-1),.37);
  take(.91);
  assert.equal(seen.at(-1),.91);
  assert.throws(()=>film.guardShot("bad-angle",.4,sample,{cuts:[.5,.4]}),RangeError);
});
