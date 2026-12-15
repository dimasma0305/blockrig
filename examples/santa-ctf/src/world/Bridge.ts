import * as G from "three";
import {createPrecipitation,lightShaft,rng,V} from "blockrig/video";
import {batch} from "./Aurora";
import {group,box,orb,cyl,mat,glow} from "./Workshop";
import type {AssetLibrary} from "../kit";

export function bridge(lib:AssetLibrary){
  const root=new G.Group(),solids=group(root),r=rng(1212);
  const iron=mat("#384559",.38,.44), amber=glow("#ffb257",4.4);
  const deck=lib.pbr("planks",{repeat:[4,21],color:"#664b47"});
  box(solids,deck,0,-.23,0,9,.46,61).name="Deck";
  const rails=group(root);
  rails.name="Rail";
  const skyline=batch(root,new G.BoxGeometry(),mat("#182136"));
  const pane=new G.BoxGeometry();
  const lit=["#ffb568","#9dbbff","#ff5659"].map(c=>batch(root,pane,glow(c,2.52)));
  const pin=batch(root,new G.SphereGeometry(.085,8,5),amber);
  const bars=batch(rails,new G.BoxGeometry(),iron);
  for(let i=0;i<46;i++){
    const a=2*Math.PI*i/46,R=37+16*r(),x=R*Math.sin(a),z=R*Math.cos(a);
    const h=9+31*r(),w=4+4*r();
    skyline.add(x,h/2-6,z,w,h,6,a);
    for(let y=-3;y<h-7;y+=1.54){
      for(let dx=-w*.38;dx<w*.45;dx+=1.16){
        if(r()<.46)continue;
        lit[r()<.6?0:1].add(x+dx*Math.cos(a)-3*Math.sin(a),y,z-dx*Math.sin(a)-3*Math.cos(a),.67,.64,.1,a);
      }
    }
    lit[2].add(x,h-5.92,z,.28,.19,.28,a);
    for(let k=0;k<27;k++){
      const d=10+r()*26;
      lit[i%3].add(d*Math.sin(a),-4.8,d*Math.cos(a),r()*.91,.02,.038+r()*.12,a);
    }
  }
  box(root,mat("#071630",.18,.54),0,-4.96,0,110,.2,110);
  // Streetlight halation stays centered on the light in world space.
  const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
  const g=canvas.getContext("2d")!,grad=g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,"rgba(255,232,185,.95)");
  grad.addColorStop(.19,"rgba(255,166,110,.39)");
  grad.addColorStop(1,"rgba(220,81,55,0)");
  g.fillStyle=grad;g.fillRect(0,0,128,128);
  const haze=new G.SpriteMaterial({map:new G.CanvasTexture(canvas),transparent:true,
    depthWrite:false,blending:G.AdditiveBlending});
  for(const sign of [-1,1]){
    const x=4.23*sign;
    for(let z=-30;z<=30;z+=3)bars.add(x,1.35,z,.14,2.7,.14);
    for(const y of [.29,1.44,2.6])bars.add(x,y,0,.15,.115,60);
    for(let z=-30;z<=30;z+=.56)pin.add(x,2.7,z,1);
    for(let i=-27;i<=27;i+=9){
      const z=sign>0&&i===0?-3:i;
      cyl(rails,iron,x,4.12,z,.135,8.24,.086);
      box(root,iron,x-.55*sign,8.14,z,1.3,.13,.26);
      orb(root,amber,x-sign,7.94,z,.25);
      const halo=new G.Sprite(haze);
      halo.position.set(x-sign,7.94,z);halo.scale.setScalar(6.3);
      root.add(halo);
    }
  }
  for(const item of [bars,skyline,pin,...lit])item.finish();
  const snow=createPrecipitation({area:36,top:16,flakes:1450,drops:0,splashes:0});
  root.add(snow.root);
  const lamps=[[-3.23,0],[3.23,-3],[-3.23,-9],[3.23,9]].map(([x,z])=>{
    const beam=lightShaft({length:8,radius:2.34,color:"#ffb36e"});
    root.add(beam.root);
    return {beam,from:V(x,7.8,z),toward:V(x*.67,0,z)};
  });
  return {root,solids,rails,snow,update(t:number){
    for(const lamp of lamps)lamp.beam.update(lamp.from,lamp.toward,t,.26);
  },dispose(){
    snow.dispose();
    lamps.forEach(lamp=>lamp.beam.dispose());
  }};
}
