import * as THREE from "three";
import {Plan,rect,appDevice,panel,text} from "blockrig/video";
import type {AssetLibrary} from "../kit";
import {pieces,lit,finish} from "./ShowPieces";

// Same bedroom, looking back from the standing desk. The monitor faces +Z.
export const deskHeight=2.57;
export function entryDesk(lib:AssetLibrary){
  const {root,box,add,point,model}=pieces(lib);
  const plan=new Plan();
  plan.place("desk",rect(0,-2.08,8.8,2.64));
  plan.place("player",rect(0,0,4,1.2));
  const wood=finish("#b57e54"), oak=finish("#f7c185"),frame=finish("#172637",.43);
  const wall=lib.pbr("concrete",{color:"#85a9a8",repeat:[5,3]});
  box(26,.3,24,0,-.15,0,wood);
  for(const end of [-1,1])box(26,14,.4,0,7,9*end,wall);
  box(8.8,.23,2.64,0,deskHeight-.115,-2.08,wood,.06);
  for(const side of [-1,1]){
    box(.28,deskHeight-.23,2.38,side*4.1,(deskHeight-.23)/2,-2.08,frame,.04);
    box(5.4,6,.15,side*4.42,6.2,8.69,lit("#fff5ca",1.6));
    for(let j=0;j<=12;j++)box(5.56,.116,.24,side*4.42,3.2+.5*j,8.57,oak).rotation.x=.33;
    for(const dx of [-2.76,0,2.76])box(.12,6.16,.25,side*4.42+dx,6.2,8.52,wood);
  }
  box(4.8,.038,2.24,0,deskHeight+.019,-2,lib.pbr("fabric",{color:"#29425a",repeat:[3,2]}),.017);
  model("books",1.26,-3.21,deskHeight,-2.54);
  model("herb",1.5,3.37,deskHeight,-2.26);
  model("lampRoundTable",2.43,-2.9,deskHeight,-1.37);
  model("speakerSmall",.84,1.94,deskHeight+.038,-2.54,-.25);
  model("speakerSmall",.84,-1.94,deskHeight+.038,-2.54,.25);
  // A couple of scribbled reminders on the monitor rim, away from the keys.
  for(const s of [-1,1]){
    const note=box(.45,.012,.38,s*1.95,deskHeight+.047,-1.48,finish(s<0?"#fff399":"#66ddcf"),.005);
    note.rotation.y=s*.19;
    for(let j=0;j<3;j++)box(.21+.035*j,.005,.017,s*1.95,deskHeight+.055,-1.54+j*.063,frame);
  }
  model("bookcaseOpen",6.68,-3.65,0,-7.89);
  model("plantSmall2",3.32,2.33,0,-7.16);
  const machine=add(appDevice("laptop",null,{detailed:true,px:96,color:"#2e4356"}),0,deskHeight+.038,-1.89);
  machine.screen.visible=false;
  const display=panel(2.2,1.38,1100,(g,w,h,key)=>{
    const joined=key==="registered";
    const accent=joined?"#69ffbf":"#ffd06c";
    const bg=g.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,"#11395a");bg.addColorStop(1,"#0b1128");
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.fillStyle=accent;
    for(let j=0;j<3;j++)g.fillRect(w/2-74+55*j,80,37,37);
    text(g,"WORLD CTF",w/2,241,138,"#ffffff");
    text(g,joined?"YOU'RE IN!":"ENTER FINAL",w/2,457,119,accent,w*.9);
    g.fillRect(118,591,w-236,7);
  });
  machine.screen.parent!.add(display);
  const faceLight=point(0,4.14,-2.17,"#72d4ff",5,5);
  root.add(new THREE.HemisphereLight("#fff9e8","#b5adc8",1.47));
  const sun=add(new THREE.DirectionalLight("#fff1cc",2.08),-5,10,-5);
  sun.castShadow=true;sun.shadow.normalBias=.034;
  point(-2.55,4.9,-1.48,"#ffad58",18,6);
  point(3.17,6,2.13,"#fff1af",64,11);
  return {root,update(since:number){
    display.set(since>=0?"registered":"enter");
    faceLight.color.set(since>=0?"#57ffd1":"#92cfff");
    faceLight.intensity=5+10*Math.exp(-Math.abs(since)*7);
  },dispose(){
    const material=display.material as THREE.MeshBasicMaterial;
    material.map?.dispose();
    material.dispose();
    display.geometry.dispose();
  }};
}
