import * as THREE from "three";
import {appDevice, rng, smooth, V} from "blockrig/video";
import type {Person} from "../cast/characters";
import {encore as E,shutterTimes} from "../direction/cues";

export const phoneCut=(t:number)=>t>=E.wide && t<10.69;
export function devicePosition(fan:Person){
  return fan.rig.jointPosition("RightHand").add(V(0,.64,0));
}

// One live portrait camera for the handheld screens and the two stage walls.
// Isolate the performer on a second layer so the feed cannot see itself.
export function liveFeed(hero:Person){
  const target=new THREE.WebGLRenderTarget(216,384);
  const eye=new THREE.PerspectiveCamera(47,9/16,.05,80);
  eye.layers.set(8);
  hero.rig.object.traverse((o:THREE.Object3D)=>o.layers.enable(8));
  const fill=new THREE.HemisphereLight("#fff3e5","#b0b9f7",2.35);
  fill.layers.set(8);
  const screen=new THREE.MeshBasicMaterial({map:target.texture,toneMapped:false});
  const bg=new THREE.Color("#365891");
  function render(gl:THREE.WebGLRenderer,scene:THREE.Scene,focus:THREE.Vector3,arena:boolean){
    const prev=gl.getRenderTarget(),sky=scene.background,shadows=gl.shadowMap.autoUpdate;
    eye.position.copy(focus).add(V(.42,.15,arena?5.6:7.45));
    eye.lookAt(focus);
    try{
      scene.background=bg.set(arena?"#401877":"#537cb3");
      gl.shadowMap.autoUpdate=false;
      gl.setRenderTarget(target);
      gl.clear();
      gl.render(scene,eye);
    }finally{
      gl.setRenderTarget(prev);
      gl.shadowMap.autoUpdate=shadows;
      scene.background=sky;
    }
  }
  return {render,screen,fill,dispose(){target.dispose();screen.dispose();}};
}

function sparkle(){
  const el=document.createElement("canvas");el.width=el.height=128;
  const c=el.getContext("2d")!;
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [t,color] of [[0,"#ffffff"],[.065,"#ffffff"],[.17,"#cef6ffdd"],[.36,"#82bfff4d"],[1,"#599dff00"]] as const)g.addColorStop(t,color);
  c.fillStyle=g;c.fillRect(0,0,128,128);
  c.translate(64,64);
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/4); c.fillStyle="#f5ffffbe";
    c.beginPath();c.moveTo(-59,0);c.lineTo(0,-1.8);c.lineTo(59,0);c.lineTo(0,1.8);c.fill();
  }
  return new THREE.CanvasTexture(el);
}

export function filmFans(fans:Person[],screen:THREE.Material){
  const root=new THREE.Group(), star=sparkle();
  root.userData.noCollide=true;
  const flare=new THREE.SpriteMaterial({map:star,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const lens=new THREE.MeshStandardMaterial({color:"#162844",metalness:.44,roughness:.21});
  const dot=new THREE.MeshBasicMaterial({color:"#ff2244"});
  const white=new THREE.MeshBasicMaterial({color:"#fbffff"});
  const lamps=[0,1].map(()=>new THREE.PointLight("#cfedff",0,10,2));
  root.add(...lamps);
  const devices=fans.map((fan,i)=>{
    const phone=appDevice("iphone",null,{px:96,color:["#141a27","#a679cc","#65a5cb","#f4bc58"][i%4]});
    phone.screen.material=screen;
    const disc=(x:number,y:number,z:number,r:number,m:THREE.Material)=>{
      const a=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.019,16),m);
      a.rotation.x=Math.PI/2;a.position.set(x,y,z);phone.add(a);
    };
    disc(-.2,.52,.01,.048,dot);disc(0,-.51,.01,.092,white);disc(0,-.51,.025,.067,dot);
    for(const [x,y] of [[.21,.54],[.21,.39],[.074,.46]])disc(x,y,-.086,.065,lens);
    const flash=new THREE.Sprite(flare);
    flash.renderOrder=9;
    root.add(phone,flash);
    return {fan,phone,flash};
  });
  function update(t:number,target:THREE.Vector3,arena=false){
    root.visible=t>=0;
    if(!root.visible)return;
    for(const l of lamps)l.intensity=0;
    devices.forEach(({fan,phone,flash},i)=>{
      phone.position.copy(devicePosition(fan));
      phone.lookAt(phone.position.clone().multiplyScalar(2).sub(target));
      phone.rotateZ(.1*Math.sin(3.1*t+i));
      phone.visible=fan.rig.object.visible;
      // Independent local shutter glints. No full-screen pulses.
      const cue=shutterTimes(i,arena);
      const k=Math.max(...cue.map(at=>Math.exp(-(((t-at)/.083)**2))));
      flash.visible=k>.015 && phone.visible && (arena||!phoneCut(t));
      if(!flash.visible)return;
      flash.position.copy(phone.localToWorld(V(-.06,.55,-.15)));
      flash.scale.setScalar(3.6*Math.sqrt(k));
      const lamp=lamps[i%2];
      if(lamp.intensity<k*8){lamp.intensity=k*8;lamp.position.copy(flash.position);}
    });
  }
  return {root,update,dispose(){star.dispose();flare.dispose();}};
}

// The nearest ranks are the articulated cast. Further back, batch the seated
// and standing rows, with independently timed arm arcs and tiny phone lights.
export function audience(arena:boolean, face:Person["face"]){
  const root=new THREE.Group(),rand=rng(arena?143:266);
  root.userData.noCollide=true;
  const slots:number[][]=[];
  if(arena){
    for(let row=0;row<30;row++)for(let j=-22;j<=22;j++){
      const x=j*2.67+(row%2)*1.2;
      if(Math.abs(x)<6.5 && row<6)continue;
      slots.push([x,-2.1+Math.max(0,row-11)*.82,7.6+row*2.42]);
    }
    for(const side of [-1,1])for(let row=0;row<14;row++)for(let j=0;j<30;j++)
      slots.push([side*(62+row*2.32),row*1.19-1,1+j*2.7]);
  }else{
    for(const sign of [-1,1])for(const x of [7.62,10.12,12.64])for(let j=-6;j<=1;j++){
      if(x<9 && Math.abs(j)<=1) continue;
      slots.push([sign*x,.245,j*2.57]);
    }
    for(const z of [-7.12,-9.61,-12.1,-14.56])for(let j=-2;j<=2;j++){
      slots.push([2.64*j,0,z]);
    }
  }
  const pick=(colors:string[])=>colors[Math.floor(rand()*colors.length)];
  const people=slots.map(([x,y,z])=>({
    x:x+rand()*.25,y,z:z+rand()*.3,h:.85+rand()*.19,phase:rand()*6.28,
    face:pick(["#ba7859","#ffdebc","#f5bf93","#895642","#ffcdaf"]),
    hair:pick(["#22161e","#482931","#14182a","#bd872a","#272036","#eed6b3"]),
    shirt:pick(["#254275","#347583","#2a2c46","#7b245a","#8d3049","#ef9146","#406569","#463491"]),
    light:pick(["#a2f9ff","#fff6e7","#ff91de","#ffd38a"]),
  }));
  const cube=new THREE.BoxGeometry();
  const bodies=new THREE.InstancedMesh(cube,new THREE.MeshStandardMaterial({roughness:.82}),people.length*9);
  const lights=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({toneMapped:false}),people.length);
  bodies.frustumCulled=lights.frustumCulled=false;
  root.add(bodies,lights);
  // Decals on the Front face. Batch identical expressions across the stands.
  // https://create.roblox.com/docs/reference/engine/classes/Decal
  const images=["beaming","rosy","widegrin","freckles"].map(key=>face?.images[key])
    .filter((image):image is HTMLImageElement=>image instanceof HTMLImageElement);
  const plane=new THREE.PlaneGeometry(1,1);
  const expressions=images.map(image=>{
    const map=new THREE.Texture(image);
    map.colorSpace=THREE.SRGBColorSpace;
    map.needsUpdate=true;
    const mat=new THREE.MeshBasicMaterial({map,alphaTest:.35});
    const batch=new THREE.InstancedMesh(plane,mat,Math.ceil(people.length/images.length));
    batch.frustumCulled=false;
    root.add(batch);
    return batch;
  });
  const flashMat=new THREE.SpriteMaterial({map:sparkle(),depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,toneMapped:false});
  const flashes=arena ? [] : people.map(()=>{
    const flash=new THREE.Sprite(flashMat);
    flash.renderOrder=10;root.add(flash);return flash;
  });
  const obj=new THREE.Object3D(),color=new THREE.Color();
  const tilt=new THREE.Quaternion(),azimuth=new THREE.Quaternion(),axis=V(0,1,0),out=V(0,0,1);
  function update(t:number,z:number){
    root.visible=t>=0;
    if(t<0)return;
    root.position.z=z;
    let index=0;
    const initial=bodies.instanceColor===null;
    people.forEach((p,i)=>{
      const a=Math.atan2(-p.x,-p.z),c=Math.cos(a),s=Math.sin(a),b=Math.sin(t*7+p.phase);
      // The front row responds first. A wave travels up the stands on the call.
      const arrival=(arena ? 1.93 : E.leap)+Math.hypot(p.x,p.z)/33;
      const wave=Math.sin(Math.PI*smooth((t-arrival)/.64))**2;
      const hop=.19*Math.pow(Math.max(0,b),2)+.49*wave,y=p.y+hop,h=p.h;
      azimuth.setFromAxisAngle(axis,a);
      function part(x:number,dy:number,d:number,w:number,height:number,depth:number,tint:string,r=0){
        obj.position.set(p.x+(c*x+s*d)*h,y+dy*h,p.z+(c*d-s*x)*h);
        obj.quaternion.copy(azimuth).multiply(tilt.setFromAxisAngle(out,r));
        obj.scale.set(w*h,height*h,depth*h);obj.updateMatrix();
        bodies.setMatrixAt(index,obj.matrix);
        if(initial)bodies.setColorAt(index,color.set(tint));
        index++;
      }
      for(const sign of [-1,1])part(.44*sign,.91,0,.83,1.82,.85,"#172039");
      part(0,2.76,0,1.85,1.96,1,p.shirt);
      part(0,4.29,0,1.29,1.15,1.19,p.face);
      part(0,4.87,-.08,1.43,.57,1.39,p.hair);
      part(0,4.37,-.51,1.39,.79,.62,p.hair);
      if(expressions.length){
        const batch=expressions[i%expressions.length], slot=Math.floor(i/expressions.length);
        obj.position.set(p.x+s*.602*h,y+4.17*h,p.z+c*.602*h);
        obj.quaternion.copy(azimuth);
        obj.scale.set(1.17*h,.92*h,1);
        obj.updateMatrix();
        batch.setMatrixAt(slot,obj.matrix);
        batch.count=slot+1;
      }
      for(const sign of [-1,1]){
        const r=sign*(.31+.27*Math.sin(t*5.4+p.phase+sign)+.29*wave);
        const x=sign*1.07+Math.sin(r)*.76;
        part(x,4.03,.15,.64,1.91,.67,p.shirt,-r);
      }
      const reach=.31+.27*Math.sin(t*5.4+p.phase+1)+.29*wave;
      part(1.07+1.48*Math.sin(reach),4.03+1.18*Math.cos(reach),.19,.52,.84,.11,"#0c111f");
      const k=Math.pow(Math.max(0,Math.sin(t*8.1+p.phase*25)),14);
      if(!arena){
        const pulse=Math.pow(Math.max(0,Math.cos(t*6.3+23*p.phase)),14);
        flashes[i].visible=pulse>.02;
        flashes[i].position.copy(obj.position).add(V(s*.15,0,c*.15));
        const heroMoment=smooth((t-10.95)/.26)*(1-smooth((t-13.66)/.55));
        flashes[i].scale.setScalar((1.28+2.83*heroMoment)*Math.sqrt(pulse));
      }
      obj.scale.setScalar(.14+.25*k);
      obj.position.z+=.09;
      obj.updateMatrix();lights.setMatrixAt(i,obj.matrix);
      lights.setColorAt(i,color.set(p.light).multiplyScalar(.88+6*k));
    });
    for(const batch of expressions)batch.instanceMatrix.needsUpdate=true;
    bodies.instanceMatrix.needsUpdate=lights.instanceMatrix.needsUpdate=true;
    lights.instanceColor!.needsUpdate=true;
  }
  return {root,update,count:slots.length,dispose(){
    for(const batch of expressions){
      batch.material.map?.dispose();batch.material.dispose();batch.dispose();
    }
    plane.dispose();cube.dispose();bodies.dispose();lights.dispose();
    bodies.material.dispose();lights.material.dispose();flashMat.map?.dispose();flashMat.dispose();
  }};
}
