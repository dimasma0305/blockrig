import {test} from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createSkyCache} from "../src/video/index.js";

test("Template Sky: storm to golden hour prepares each cube before drawing people, even on backward seeks",()=>{
  const renderer={}, sky=new THREE.Texture({height:256}), storm=new THREE.Texture({height:512});
  let generated=0,released=0;
  const proto=THREE.WebGLCubeRenderTarget.prototype, convert=proto.fromEquirectangularTexture;
  proto.fromEquirectangularTexture=function(gl,source){
    assert.equal(gl,renderer);
    assert.equal(this.height,source.image.height);
    this.addEventListener("dispose",()=>released++);
    generated++;
    return this;
  };
  try{
    const cache=createSkyCache(renderer);
    const a=cache.get(storm), b=cache.get(sky);
    assert.ok(a.isCubeTexture && b.isCubeTexture && a!==b);
    assert.equal(cache.get(storm),a);
    assert.equal(generated,2);
    sky.needsUpdate=true;
    assert.notEqual(cache.get(sky),b);
    assert.equal(released,1);
    assert.throws(()=>cache.get(new THREE.Texture()),/loaded/);
    cache.dispose();
    cache.dispose();
    assert.equal(released,3);
    assert.notEqual(cache.get(storm),a);
    cache.dispose();
  }finally{proto.fromEquirectangularTexture=convert;}
});
