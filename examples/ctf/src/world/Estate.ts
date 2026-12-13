import * as THREE from "three";
import {Plan,rect,rng,smooth,localReflection,V} from "blockrig/video";
import {pieces,crest,lit,finish,trophy} from "./ShowPieces";
import type {AssetLibrary} from "../kit";

export function estate(lib:AssetLibrary){
  const {root,box,add,model,panel,point,sky}=pieces(lib);
  const plan=new Plan();
  plan.place("villa",rect(0,-9,66,17));
  plan.place("pool",rect(0,16,16,21));
  plan.place("car",rect(14,12,11,8));
  sky();
  const stone=lib.pbr("concrete",{repeat:[7,3],color:"#f1e5cf"});
  const dark=finish("#192031"),metal=finish("#34505b",.69),gold=lit("#ffc66c",2.6);
  const deck=lib.pbr("concrete",{repeat:[18,16],color:"#c6bec4"});
  box(110,.5,100,0,-.26,10,deck);
  const glass=new THREE.MeshPhysicalMaterial({color:"#426078",transparent:true,opacity:.32,roughness:.17,metalness:.42});
  // Deep window bays with fins, lamps, furniture and lit soffits.
  const rand=rng(696);
  for(const side of [-1,1]){
    for(const level of [0,1]){
      const x=side*(level?15.6:17.6),y=level*9.3,z=side===-1?0:-4;
      box(24,9,1,x,y+4.5,z-11,stone);
      box(25,.96,15,x,y+9.1,z-4.9,stone);
      box(25,.11,.16,x,y+8.58,z+2.48,gold);
      box(24,.5,14,x,y+.26,z-4.8,dark);
      box(2,9,13,x+side*11.6,y+4.5,z-5.2,dark);
      for(let j=-2;j<=2;j++){
        const xx=x+4.3*j;
        box(4.3,8,.09,xx,y+4.5,z,glass);
        box(.19,8.2,.24,xx-2.15,y+4.5,z,metal);
        box(4,7.1,.1,xx,y+4,z-8.6,lit(rand()>.4?"#ffcf83":"#ffab59",.79));
        for(const dx of [-1.95,1.95]) box(.46,7.8,1.4,xx+dx,y+4.43,z-1.56,stone);
        if(j%2===0)model("plantSmall2",2.5,xx,y+.56,z-2.45);
        else box(3.64,1.84,2.1,xx,y+1.43,z-2.72,finish("#945639"),.23);
      }
      for(let j=0;j<9;j++)box(.28,9.6,.67,x+side*(7.4+j*.54),y+4.9,z+.62,dark);
      if(level){
        box(22,2.67,.15,x,y+1.75,z+1.92,glass);
        box(22,.13,.14,x,y+3.1,z+1.92,metal);
      }
    }
    for(let j=0;j<4;j++){
      const px=side*(j%2?18:23),pz=5+j*9;
      model("palm",15+rand()*6,px,0,pz,rand()*5);
      box(3.9,.38,3.9,px,.21,pz,dark,.18);
      box(3.94,.08,3.94,px,.29,pz,gold);
      if(j<2)point(px,2,pz,"#ffe18a",46,12);
    }
  }
  box(12,20,11,0,10,-6,dark);
  box(14,1.17,15,0,20.27,-4,stone);
  box(13,.13,.16,0,19.71,3.47,gold);
  for(const s of [-1,1]){
    for(const i of [0,1,2,3]){
      const x=s*(11.85+3.32*i);
      box(.92,.57,.92,x,.3,4.98,dark,.12);
      box(.59,.47,.59,x,.82,4.98,gold,.09);
    }
    for(const y of [4,13])box(.14,5,.15,s*18.4,y,s<0?1:-3,gold);
  }
  for(const sign of [-1,1]){
    box(.97,20,3,sign*5.4,10,.51,stone);
    box(.13,19.9,.14,sign*4.8,10,1.85,gold);
    box(3.93,8.8,.3,sign*2,5,.12,finish("#653d2b"));
    box(.16,4.4,.21,sign*.38,4.4,.42,gold);
    for(let j=0;j<7;j++)box(.08,8.4,.08,sign*(.87+.42*j),5,.29,metal);
  }
  panel(6.8,6.8,0,14.3,-.32,crest());
  for(let i=0;i<5;i++){
    box(13-i*.7,.23,5.32-i*.85,0,.12+i*.23,2.1-i*.38,stone);
    box(13-i*.7,.057,.08,0,.15+i*.23,4.78-i*.81,gold);
  }
  const pool=localReflection({width:15.9,height:20.8,resolution:512,blur:1.1});
  pool.mesh.rotation.x=-Math.PI/2;add(pool.mesh,0,.125,16);
  box(16,.1,21,0,.053,16,lit("#0089aa"));
  for(const s of [-1,1]){
    box(.12,.14,21,8*s,.12,16,lit("#6bfffe",2.4));
    for(let j=0;j<7;j++){
      const z=6.8+3.06*j;
      box(1.62,.31,2.46,9.65*s,.16,z,stone);
      box(1.62,.075,.28,9.65*s,.16,z+1.29,gold);
    }
    point(s*7.55,.84,12,"#36f0ff",43,10);
  }
  model("sport",3.54,14.6,.03,12,-1.03);
  point(13.2,4,12,"#fff6de",105,17);
  point(0,7,6,"#ffb762",185,20);
  return {root,update(_t:number){},dispose:()=>pool.dispose(),reflect(gl:THREE.WebGLRenderer,camera:THREE.PerspectiveCamera,t:number){
    pool.update(gl,camera,root.children.filter(o=>o!==pool.mesh),{strength:.84,ripple:.58,seconds:t});
  }};
}

export function suite(lib:AssetLibrary){
  const {root,box,add,point,model,sky}=pieces(lib);
  const plan=new Plan();
  plan.place("bed",rect(0,0,7.5,8.6));
  for(const sign of [-1,1])plan.place("nightstand"+sign,rect(sign*5.32,-2.4,2.46,2.6));
  sky();
  const dark=finish("#33293e"),brass=finish("#edbf73",.55,.22),strip=lit("#ffb557",1.7);
  const linen=lib.pbr("fabric",{color:"#e5ddf5",repeat:[4,5]});
  const quilt=lib.pbr("fabric",{color:"#366b8f",repeat:[5,4]});
  box(32,.4,26,0,-.21,4,dark);
  box(31,.44,.42,0,10,-5,dark);
  box(17,5.4,.62,0,2.7,-5,dark,.19);
  for(let i=-10;i<=10;i++){
    box(.76,4.22,.47,.78*i,3.1,-4.5,finish(i%2?"#4a3450":"#443454"),.09);
  }
  box(16.45,.09,.14,0,5.37,-4.63,strip);
  for(let i=-3;i<=3;i++)box(.14,8,.18,i*4.26,9.4,-5,dark);
  const rand=rng(74);
  for(let j=0;j<39;j++){
    const x=(rand()-.5)*100,y=rand()*18,z=-26-rand()*36;
    box(3.4,y,4,x,y/2,z,finish("#1a203a"));
    for(let k=0;k<8;k++)box(.46,.38,.1,x+rand()*2-1,rand()*y,z+2.09,lit(k%3?"#ffd790":"#99e9ff"));
  }
  box(7.58,1,8.55,0,.53,0,dark,.18);
  box(7.59,.084,8.56,0,.75,0,brass);
  const bed=box(7.34,.75,8.29,0,1.325,0,linen,.22);
  bed.name="mattress";
  const pillow=model("pillowLong",.59,0,1.68,-2.83);
  pillow.scale.set(4.4/pillow.userData.size.x,1,2.18/pillow.userData.size.z);
  const duvet=box(7.58,1.08,5.12,0,2.05,1.89,quilt,.36);
  duvet.userData.noCollide=true;
  const trim=box(7.61,.39,.91,0,2.46,-.34,linen,.17);
  trim.userData.noCollide=true;
  const bands=[0,1].map(i=>box(7.41,.025,.064,0,2.665,-.6+i*.18,brass));
  bands.forEach(s=>s.userData.noCollide=true);
  for(let i=0;i<11;i++){
    const fold=box(.08,.054,4.28,(i-5)*.63,2.58,2.07,quilt,.02);
    fold.userData.noCollide=true;
  }
  for(const s of [-1,1]){
    const stand=model("cabinetBedDrawer",1.94,s*5.29,0,-2.83);
    stand.scale.x=2.74/stand.userData.size.x;
  }
  model("lampRoundTable",2.64,-5.47,1.94,-2.8);
  add(trophy(),5.18,2.32,-2.81).rotation.y=-.26;
  model("plantSmall2",2.53,7,0,-3.6);
  const lamp=point(-4.38,4.08,-2.35,"#ffae62",42,14);
  const bedside=point(4.18,4.7,-1.1,"#ffd077",28,8);
  point(1.8,6.6,-.6,"#9bbffa",28,12);
  return {root,dispose(){},update(t:number){
    const dim=.96*smooth((t-2.13)/.65);
    lamp.intensity=54*(1-dim);bedside.intensity=28*(1-dim);
    strip.color.set("#ffb557").multiplyScalar(1.7*(1-dim));
    const rise=.044*Math.sin(t*3.74);
    trim.position.y=2.46+rise;
    bands.forEach(s=>s.position.y=2.665+rise);
  }};
}
