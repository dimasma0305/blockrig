import * as THREE from "three";
import {lightShaft, Plan, rect, V, rng, smooth, particleBurst} from "blockrig/video";
import type {AssetLibrary} from "../kit";
import {audience} from "./Fans";
import {pieces,crest,lit,finish} from "./ShowPieces";

export function stadium(lib:AssetLibrary,feed:THREE.Material,face:Parameters<typeof audience>[1]){
  const {root,add,box,point,panel,model}=pieces(lib);
  const plan=new Plan();
  plan.place("stage",rect(0,-8,54,14));
  plan.place("runway",rect(0,6.5,8.2,14.95));
  plan.place("pit",rect(0,44,120,58));
  const rig=finish("#161528",.46),black=finish("#070910");
  const ice=lit("#20edff",3.2),heat=lit("#ff298a",3.4),white=lit("#ffefb7",3.4);
  const floor=lib.pbr("concrete",{color:"#635887",repeat:[7,10],roughness:.36});
  box(54,2,14,0,-1,-8,floor);
  box(8.2,2,15,0,-1,6.5,floor);
  box(200,.5,130,0,-2.35,43,black);
  box(54,24,1,0,10,-14,black);
  box(54,.24,1,0,-.16,-1,ice);
  for(const sign of [-1,1]){
    const neon=sign===1?ice:heat;
    box(.17,.05,15,4*sign,.025,6.5,neon);
    box(.075,.05,15,3.63*sign,.025,6.5,white);
    const x=10.4*sign;
    box(8.01,14.15,.8,x,8.5,-9,rig);
    panel(7.65,13.6,x,8.5,-8.57,feed);
    for(const dx of [-3.96,3.96])box(.18,14.2,.16,x+dx,8.5,-8.5,neon);
    for(const y of [1.43,15.54])box(8,.16,.16,x,y,-8.5,white);
    for(let i=0;i<3;i++){
      model("speaker",3.1,sign*15.87,.05+i*3.1,-5.86,-sign*.25);
      box(.3,21,.3,sign*(18+i*2.5),10,-10,i%2?heat:ice);
    }
    for(let k=0;k<10;k++){
      const mast=sign*(27+k*4.1);
      box(.17,18,.17,mast,7,-3,rig);
      for(let j=0;j<5;j++)box(.24,.42,.22,mast,10+j*1.32,-2.85,j%3?neon:white);
    }
  }
  for(const y of [4,10,18,25]){
    box(187,1,1,0,y,86,rig);
    box(187,.18,.1,0,y+.48,85.3,y<15?ice:heat);
  }
  const field=audience(true,face); root.add(field.root);
  const palace=add(new THREE.Group(),0,8.58,-9.04);
  palace.userData.noCollide=true;
  for(let i=0;i<6;i++){
    const circle=new THREE.Mesh(new THREE.TorusGeometry(4.26+i*.39,.077,6,96,Math.PI*1.7),[ice,white,heat][i%3]);
    circle.position.z=i*.023;palace.add(circle);
  }
  panel(7.15,7.15,0,8.45,-8.64,crest());
  const rand=rng(535);
  const bars=Array.from({length:63},(_,i)=>{
    const x=(i-31)*.72;
    const mesh=box(.45,1,.25,x,0,-10.8,i%9===0?white:Math.sin(i*.42)>0?heat:ice);
    mesh.userData.noCollide=true;
    return {mesh,phase:rand()*6.28};
  });
  const truss=box(56,.34,.5,0,17.2,-7,rig);
  truss.userData.noCollide=true;
  // Fly a second lighting bar and diagonal braces over the video walls.
  box(56,.22,.43,0,18.45,-7,rig);
  for(let i=0;i<28;i++){
    const bar=box(.12,2.36,.19,-27+2*i,17.83,-7,rig);
    bar.rotation.z=i%2 ? 1.01 : -1.01;
    if(i%2)box(1.06,.26,.44,-27+2*i,16.86,-6.9,i%4===1?heat:ice);
  }
  const shafts=Array.from({length:10},(_,i)=>{
    const x=(i-4.5)*5.7;
    const light=lightShaft({length:44,radius:2.9,color:i%2?"#ba5eff":"#64dcff"});
    root.add(light.root);
    const source=V(x,16.8,-6.8);
    box(.78,.41,.72,x,16.86,-6.8,rig);
    box(.52,.12,.5,x,16.59,-6.8,white);
    return {source,light};
  });
  const key=add(new THREE.DirectionalLight("#fff3df",2.12),4,9,11);
  key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.04;
  Object.assign(key.shadow.camera,{left:-10,right:10,bottom:-10,top:10});
  key.shadow.camera.updateProjectionMatrix();
  root.add(new THREE.HemisphereLight("#eeeaff","#d792db",.72));
  const pink=point(4,5,3,"#ff257c",98,22);
  const blue=point(-4,4,6,"#2edcff",92,20);
  // Stage jets expand in world space, moving independently of the edits.
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext("2d")!, gradient=ctx.createRadialGradient(48,48,0,48,48,48);
  gradient.addColorStop(0,"#fff");gradient.addColorStop(.46,"#ffffff72");gradient.addColorStop(1,"#ffffff00");
  ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
  const vapour=new THREE.CanvasTexture(canvas);
  const jets=Array.from({length:36},(_,i)=>{
    const side=i%2 ? 1 : -1, m=new THREE.SpriteMaterial({map:vapour,depthWrite:false,
      color:side>0?"#adf1ff":"#ffa4ee",transparent:true,blending:THREE.AdditiveBlending});
    const sprite=add(new THREE.Sprite(m),side*5.35,0,-2.2);
    return {sprite,side,phase:rand(),drift:rand()*2-1};
  });
  const spark=[-1,1].flatMap(s=>[0,1].map(i=>{
    const burst=particleBurst({count:380,speed:9,up:12,life:1.66,size:.12,trail:.095,
      seed:669+i+3*s,delay:.55,acceleration:V(0,-20,0),spread:.12,colors:["#ff923a","#fff3c8","#ffd73a"]});
    add(burst.root,s*(i?3.76:5.3),0,i?8:-2);
    return {burst,i};
  }));
  return {root,update(t:number){
    field.update(t,0);
    const b=(t-.27)*Math.PI*2*110.5/60, hit=Math.pow(.5+.5*Math.cos(b),4);
    pink.intensity=65+76*hit;blue.intensity=88+51*(1-hit);
    for(const {mesh,phase} of bars){
      mesh.scale.y=1.16+1.96*(.5+.5*Math.cos(b+phase))+.83*hit;
      mesh.position.y=mesh.scale.y*.5;
    }
    palace.children.forEach((c,i)=>{c.rotation.z=i*1.9+t*(i%2?1:-1)*.83;});
    shafts.forEach(({light,source},i)=>{
      const aim=V(-source.x*.48+12*Math.sin(1.6*t+i),-1,16+9*Math.sin(i+t));
      const converge=smooth((t-3.3)/.31)*(1-smooth((t-3.74)/.88));
      aim.lerp(V(0,2,5.8),converge*.83);
      light.update(source,aim,t,.61+.38*hit+.31*converge);
    });
    for(const {sprite,side,phase,drift} of jets){
      const age=t-(t>=3.52?3.52:0)-phase*.61;
      const p=smooth(age/2.26);
      sprite.visible=age>0 && p<1;
      sprite.position.set(side*(5.35+drift*2.8*p),.25+11.9*p,-2.2+drift*p);
      sprite.scale.setScalar(1.15+5.2*p);
      sprite.material.opacity=.19*Math.sin(Math.PI*p);
    }
    for(const {burst,i} of spark)burst.update((t<3.4?t:t-3.55)-i*.14);
  },dispose(){
    vapour.dispose();
    jets.forEach(({sprite})=>sprite.material.dispose());
    field.dispose();
    shafts.forEach(s=>s.light.dispose());
    spark.forEach(s=>s.burst.dispose());
  }};
}
