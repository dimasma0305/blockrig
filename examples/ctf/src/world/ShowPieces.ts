import * as THREE from "three";
import {beveledBox,rng,V} from "blockrig/video";
import type {AssetLibrary} from "../kit";

export const lit=(color:string,power=1)=>new THREE.MeshBasicMaterial({
  color:new THREE.Color(color).multiplyScalar(power),toneMapped:false});
export const finish=(color:string,metalness=.13,roughness=.47)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
export function pieces(lib:AssetLibrary){
  const root=new THREE.Group();
  function add<T extends THREE.Object3D>(obj:T,x:number,y:number,z:number){
    obj.position.set(x,y,z);root.add(obj);return obj;
  }
  function box(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material,r=0){
    const mesh=add(new THREE.Mesh(r?beveledBox(w,h,d,r):new THREE.BoxGeometry(w,h,d),m),x,y,z);
    mesh.receiveShadow=true;mesh.castShadow=!(m instanceof THREE.MeshBasicMaterial);return mesh;
  }
  function model(name:string,height:number,x:number,y:number,z:number,angle=0){
    const o=add(lib.model(name,{height,shadows:true}),x,y,z);o.rotation.y=angle;return o;
  }
  function panel(w:number,h:number,x:number,y:number,z:number,m:THREE.Material){
    const plane=add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),m),x,y,z);
    plane.userData.noCollide=true;
    return plane;
  }
  function point(x:number,y:number,z:number,tint:string,strength:number,range:number){
    return add(new THREE.PointLight(tint,strength,range,2),x,y,z);
  }
  function sky(){
    const rand=rng(651),stars=[];
    for(let i=0;i<1400;i++){
      const theta=rand()*Math.PI*2;
      stars.push(146*Math.sin(theta),1+rand()*96,146*Math.cos(theta));
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(stars,3));
    const points=add(new THREE.Points(geo,new THREE.PointsMaterial({size:.22,color:"#d9ebff"})),0,0,0);
    points.userData.noCollide=true;
    const moon=add(new THREE.Mesh(new THREE.SphereGeometry(8,40,20),lit("#fff9e1",2)),-29,47,-113);
    moon.userData.noCollide=true;
    const rim=add(new THREE.DirectionalLight("#adc9ff",1.65),-13,24,-8);
    rim.castShadow=true;rim.shadow.mapSize.set(1536,1536);
    Object.assign(rim.shadow.camera,{left:-29,right:29,top:29,bottom:-29,near:.3,far:95});
    rim.shadow.camera.updateProjectionMatrix();rim.shadow.normalBias=.045;
    root.add(new THREE.HemisphereLight("#bad8ff","#8a7086",.78));
  }
  return {root,add,box,model,panel,point,sky};
}

export function crest(){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
  const g=canvas.getContext("2d")!;
  g.fillStyle="#ffdc79";g.shadowBlur=12;g.shadowColor="#ff9d28";
  g.beginPath();g.moveTo(125,148);g.lineTo(90,43);g.lineTo(190,103);
  g.lineTo(256,13);g.lineTo(322,103);g.lineTo(422,43);g.lineTo(387,148);g.fill();
  g.font="1000 343px Arial";g.textAlign="center";g.fillText("1",256,463);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});
}

export function trophy(){
  const root=new THREE.Group(),gold=finish("#ffc961",.75,.22);
  const cup=new THREE.Mesh(new THREE.LatheGeometry([[.32,0],[.32,.11],[.15,.17],[.075,.39],[.12,.54],[.31,.62],[.45,.8],[.48,1.19],[.41,1.19],[.38,.85],[0,.68]].map(([x,y])=>new THREE.Vector2(x,y)),32),gold);
  root.add(cup);
  for(const s of [-1,1]){
    const handle=new THREE.Mesh(new THREE.TorusGeometry(.24,.043,8,26),gold);
    handle.position.set(.46*s,.92,0);root.add(handle);
  }
  const base=new THREE.Mesh(beveledBox(.92,.38,.8,.04),finish("#14192a"));
  base.position.set(0,-.19,0);root.add(base);
  const medal=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36),crest());
  medal.position.copy(V(0,-.18,.409));root.add(medal);
  return root;
}
