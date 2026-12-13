import * as THREE from "three";
import {Plan,rect,rng,smooth,localReflection,V,appDevice,panel,text} from "blockrig/video";
import {wake} from "../direction/cues";
import {pieces,crest,lit,finish} from "./ShowPieces";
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
    // Cantilevered balcony rails in front of the upstairs window bays.
    const z=s<0?2.24:-1.76;
    box(22,.17,2.18,s*16.28,9.68,z-.94,stone);
    box(22,2.16,.095,s*16.28,10.85,z,glass);
    box(22,.095,.12,s*16.28,11.97,z,gold);
    for(let i=0;i<6;i++)box(.089,2.24,.11,s*(5.34+i*4.37),10.85,z,metal);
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
  const pool=localReflection({width:15.9,height:20.8,resolution:768,blur:.82});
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
    pool.update(gl,camera,root.children.filter(o=>o!==pool.mesh),{strength:.9,ripple:.46,seconds:t});
  }};
}

// A real-world reminder of the contest, in place of the dream trophy.
export const phoneAt=V(5.18,2.018,-2.84);
export function bedroom(lib:AssetLibrary){
  const {root,box,add,point,model}=pieces(lib);
  const plan=new Plan();
  plan.place("bed",rect(0,0,7.58,8.6));
  for(const sign of [-1,1])plan.place("nightstand"+sign,rect(sign*5.29,-2.83,2.74,2.6));
  const wood=finish("#ae734b"),trimWood=finish("#ffd795");
  const linen=lib.pbr("fabric",{color:"#f5e9d7",repeat:[4,5]});
  const quilt=lib.pbr("fabric",{color:"#315e98",repeat:[5,4]});
  box(24,.4,26,0,-.21,4,wood);
  box(24,15,.4,0,7.5,-5.14,lib.pbr("concrete",{color:"#73a6ad",repeat:[5,3]}));
  box(7.6,3.65,.42,0,1.83,-4.6,wood,.12);
  box(7.67,.19,.53,0,3.63,-4.59,trimWood,.07);
  const glow=lit("#fff2cb",1.9);
  box(5.38,5,.12,-3,7,-4.85,glow);
  for(const x of [-5.7,-3,-.3])box(.12,5.2,.26,x,7,-4.72,trimWood);
  for(let j=0;j<=10;j++)box(5.6,.095,.25,-3,4.5+.5*j,-4.63,trimWood).rotation.x=.28;
  for(const y of [5.95,8.35]){
    box(4.34,.13,.98,3.33,y,-4.35,wood,.03);
    if(y<7) model("radio",.97,3.53,y+.065,-4.36,-.15);
    else model("books",1.13,3.57,y+.065,-4.38);
    model(y<7?"herb":"plantSmall3",1.27,2,y+.065,-4.38);
  }
  // Stitch the same teal stripes into the headboard as the desk gear.
  for(const x of [-3.46,-3.21,3.21,3.46]) box(.098,2.97,.034,x,1.93,-4.364,finish("#24a797"));
  const sun=add(new THREE.DirectionalLight("#ffddaa",2.25),-7,8,-1);
  sun.castShadow=true;sun.shadow.normalBias=.035;
  root.add(new THREE.HemisphereLight("#fff6ec","#beacc5",1.72));
  point(-3,6,-3.76,"#ffe0ae",43,11);
  point(3,5.8,3.2,"#ffeacc",36,12);
  box(7.58,1,8.55,0,.53,0,wood,.18);
  box(7.59,.084,8.56,0,.75,0,trimWood);
  const bed=box(7.34,.75,8.29,0,1.325,0,linen,.22);
  bed.name="mattress";
  const pillow=model("pillowLong",.59,0,1.68,-2.83);
  pillow.scale.set(4.4/pillow.userData.size.x,1,2.18/pillow.userData.size.z);
  const duvet=box(7.58,1.08,5.12,0,2.05,1.89,quilt,.36);
  duvet.userData.noCollide=true;
  const trim=box(7.61,.39,.91,0,2.46,-.34,linen,.17);
  trim.userData.noCollide=true;
  const bands=[0,1].map(i=>box(7.41,.025,.064,0,2.665,-.6+i*.18,trimWood));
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
  const phone=add(appDevice("iphone",null,{color:"#14405a",px:96}),phoneAt.x,phoneAt.y,phoneAt.z);
  phone.rotation.x=-Math.PI/2;
  phone.screen.visible=false;
  const reminder=panel(.62,1.34,620,(g,w,h,key)=>{
    const sky=g.createLinearGradient(0,0,w,h);
    sky.addColorStop(0,"#133350");sky.addColorStop(.62,"#0c1531");sky.addColorStop(1,"#402854");
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    const white="#fffaf2",mint="#40ffd0";
    g.lineWidth=7;g.strokeStyle="#548396";
    g.beginPath();g.arc(w/2,265,135,0,Math.PI*2);g.stroke();
    text(g,"7:00",w/2,267,94,white);
    text(g,"WORLD CTF",w/2,550,86,mint,w-60);
    text(g,"STARTS IN",w/2,658,62,white);
    text(g,key,w/2,788,113,white,w-40);
    g.fillStyle=mint;g.beginPath();g.roundRect(75,1036,w-150,127,64);g.fill();
    text(g,"Dismiss",w/2,1103,60,"#082332");
    g.fillStyle=white;g.fillRect(208,h-41,204,9);
  });
  phone.add(reminder);
  return {root,dispose(){
    (reminder.material as THREE.MeshBasicMaterial).map?.dispose();
    (reminder.material as THREE.MeshBasicMaterial).dispose();
    reminder.geometry.dispose();
  },update(t:number){
    const age=Math.max(0,t-wake.ring);
    const seconds=3600-Math.floor(age);
    reminder.set(seconds===3600?"01:00:00":"00:59:"+seconds%60);
    const buzz=age<1.48 && age%.59<.33 ? Math.sin(age*102)*.019 : 0;
    phone.position.x=phoneAt.x+buzz;
    phone.rotation.z=.078+buzz*.65;
    const rise=.04*Math.cos(4*t)+.1*smooth((t-wake.sit)/.36)*(1-smooth((t-wake.flop)/.45));
    trim.position.y=2.46+rise;
    bands.forEach(s=>s.position.y=2.665+rise);
  }};
}
