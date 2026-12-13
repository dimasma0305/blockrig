import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import * as film from "../src/video/index.js";

function fixture(){
  const camera = new THREE.PerspectiveCamera(52,9/16,.3,400);
  camera.position.set(1,4,9);
  camera.lookAt(0,1,0);
  camera.rotateZ(.16);
  const actor = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
  actor.position.set(2,1,-1);
  const planes = [new THREE.Plane()], original = {};
  const gl = {
    clippingPlanes:planes, target:original, autoClear:false, color:new THREE.Color(.5,.4,.3), alpha:.7,
    getRenderTarget(){return this.target;}, setRenderTarget(t){this.target=t;},
    getClearColor(c){return c.copy(this.color);},getClearAlpha(){return this.alpha;},
    setClearColor(c,a){this.color.set(c); this.alpha=a;},
    render(scene,cam){this.camera=cam; this.visible=scene.children.filter(c=>c.visible).length;},
  };
  return {camera,actor,gl,planes,original};
}

test("CTF rainy tile reflection uses the rolled camera mirrored across the actual tile plane", () => {
  const {camera,gl,actor} = fixture();
  const r=film.localReflection({width:20,height:20});
  r.mesh.rotation.x=-Math.PI/2; r.mesh.position.y=.02;
  r.update(gl,camera,[actor]);
  assert.ok(Math.abs(gl.camera.position.y+3.96)<1e-6);
  const real = new THREE.Vector3(.4,.02,-2).project(camera);
  const mirrored = new THREE.Vector3(.4,.02,-2).project(gl.camera);
  assert.ok(Math.abs(real.x+mirrored.x)<1e-6 && Math.abs(real.y-mirrored.y)<1e-6);
  assert.equal(gl.visible,1);
  actor.visible=false; r.update(gl,camera,[actor]); assert.equal(gl.visible,0);
  actor.visible=true; r.update(gl,camera,[actor]); assert.equal(gl.visible,1);
  assert.equal(actor.parent,null);
  r.update(gl,camera,[actor],{strength:0});
  assert.equal(r.mesh.visible,false);
  r.dispose();
});

test("CTF display reflection restores renderer state on errors and hides behind the screen", () => {
  const {camera,gl,actor,planes,original} = fixture();
  const r=film.localReflection({width:2,height:1.25});
  gl.render=()=>{throw Error("aborted pass");};
  assert.throws(()=>r.update(gl,camera,[actor]),/aborted pass/);
  assert.equal(gl.target,original); assert.equal(gl.clippingPlanes,planes);
  assert.equal(gl.autoClear,false); assert.equal(gl.alpha,.7);
  assert.deepEqual(gl.color,new THREE.Color(.5,.4,.3));
  camera.position.z=-3;
  r.update(gl,camera,[actor]);
  assert.equal(r.mesh.visible,false);
  r.dispose();
});
