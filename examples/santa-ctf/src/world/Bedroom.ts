import * as G from "three";
import {dustMotes,lightShaft,rng,V} from "blockrig/video";
import type {AssetLibrary} from "../kit";
import {box,group,orb,cyl,mat,glow,panel,label,cord} from "./Workshop";

export const top=1.52,bedX=-.96,tableX=4.55;
const blue="#203956",edge="#2f567b";

export function bedroom(lib:AssetLibrary){
  const root=new G.Group(),solids=group(root),oak=lib.pbr("planks",{repeat:[3,2],color:"#97684f"});
  const linen=lib.pbr("fabric",{repeat:[3,3],color:"#dce4ee"});
  const fabric=lib.pbr("fabric",{repeat:[3,3],color:blue});
  const wall=mat("#465876"),brass=mat("#edb872",.32,.57);
  box(solids,oak,0,-.1,0,22,.2,21);
  box(solids,wall,0,5,-5,22,12,.22);
  box(solids,wall,8,5,0,.2,12,19);
  // Low walnut frame, fluted headboard, two cotton pillows and a folded check duvet.
  box(solids,oak,0,.72,0,6.8,.84,8.28,.12);
  box(solids,linen,0,top-.29,0,6.64,.58,8.14,.19).name="CotTop";
  box(root,oak,0,1.94,-4.16,6.99,3.7,.5,.17);
  for(let i=-6;i<=6;i++)box(root,"#5e3737",i*.5,2.61,-3.869,.44,2.08,.14,.05);
  box(root,brass,0,3.72,-3.86,6.84,.05,.1);
  for(const side of [-1,1]){
    const pillow=group(root,side*1.49,top+.13,-2.62);
    pillow.name="Pillow";
    pillow.rotation.y=side*.09;
    pillow.rotation.x=.13;
    box(pillow,linen,0,0,0,2.91,.54,2.04,.245);
    box(pillow,"#b9c9db",0,0,0,2.94,.054,2.07,.024);
  }
  const cover=group(root,0,top+.51,2.17);
  cover.name="Blanket";
  box(cover,fabric,0,0,0,6.98,1.12,4.54,.28);
  box(cover,edge,0,.45,.07,6.98,.41,.74,.16);
  for(let j=0;j<7;j++){
    box(cover,edge,0,.563,.53+.226*j,6.55,.012,.026);
    box(cover,edge,-2.94+j*.96,.564,1.23,.054,.01,1.56);
  }
  box(cover,"#97bebe",0,.655,.17,6.68,.025,.045);
  for(const x of [-3.31,3.31])box(cover,fabric,x,-.44,0,.4,1.64,4.41,.18);

  // Cold window light between the curtains. The few remaining lights are still on.
  const window=group(root,2.5,6.07,-4.74);
  panel(window,0,0,0,6.5,4.1,g=>{
    const sky=g.createLinearGradient(0,0,0,650);
    sky.addColorStop(0,"#729bdf");sky.addColorStop(.61,"#ffd2ad");sky.addColorStop(1,"#fff6e0");
    g.fillStyle=sky;g.fillRect(0,0,1024,650);
    g.fillStyle="#ffecc3";g.beginPath();g.arc(302,387,78,0,Math.PI*2);g.fill();
    const r=rng(271);
    for(let i=0;i<26;i++){
      g.fillStyle=i%2?"#696c92":"#8584a4";
      g.fillRect(i*42,458+122*r(),62,220);
    }
  });
  for(const x of [-3.28,0,3.28])box(window,"#fff0d7",x,0,.06,.116,4.35,.15);
  for(const y of [-2.12,0,2.12])box(window,"#fff0d7",0,y,.06,6.8,.115,.15);
  for(const side of [-1,1])for(let i=0;i<5;i++)
    box(window,side<0?"#6a829f":"#7486a3",side*(2.69+.21*i),-.29,.24+.096*(i%2),.33,5.66,.28,.12);
  const lights=[];
  for(let i=0;i<19;i++){
    const x=i*.67-7.44,y=5.88+.67*Math.sin(.85*x);
    lights.push(V(x,y,-4.13));
    orb(root,glow("#ffc761",1.88),x,y-.064,-4.13,.061);
  }
  cord(root,lights,.019,"#49364b");
  // The empty side of the bed leads to the real invitation.
  box(solids,oak,tableX,.93,-2.27,2.17,1.86,2.88,.08);
  box(root,brass,tableX,1.43,-.805,.47,.07,.11,.027);
  const phone=group(root,tableX,1.955,-1.97);
  phone.rotation.order="YXZ";
  phone.rotation.x=-Math.PI/2;
  box(phone,"#111623",0,0,0,1.06,2.12,.164,.079);
  panel(phone,0,0,.084,.98,2.016,g=>{
    const c=g.createLinearGradient(0,0,840,2000);
    c.addColorStop(0,"#345779");c.addColorStop(.58,"#13253a");c.addColorStop(1,"#07101f");
    g.fillStyle=c;g.fillRect(0,0,1024,2110);
    label(g,"WED   /   DEC 25",280,63,"#c4dfe7");
    label(g,"7:00",568,309,"white");
    g.fillStyle="#0a1528";g.beginPath();g.roundRect(48,831,928,803,71);g.fill();
    label(g,"CHRISTMAS CTF",973,85,"#62fbd0");
    label(g,"TEAM SIZE",1180,68,"#b3cbdf");
    label(g,"1 / 2",1343,197,"#ffbe6d");
    label(g,"Find a teammate",1534,91,"#ffffff");
    label(g,"SNOOZE",1856,80,"#e3edf6");
    g.fillStyle="#faffff";g.fillRect(341,2028,342,17);
  });
  box(phone,"#0a0f1e",0,.944,.094,.25,.047,.022,.01);
  for(let i=0;i<3;i++){
    const book=group(root,tableX-.73,1.94+i*.155,-3.22);
    book.rotation.y=.1*i;
    box(book,i%2?"#b64642":"#192f44",0,0,0,.95,.15,.71,.018);
    box(book,"#e5cdab",0,0,.027,.92,.106,.68);
  }
  cyl(root,brass,tableX+.52,1.94,-3.22,.33,.16);
  cyl(root,brass,tableX+.52,2.59,-3.22,.047,1.31);
  cyl(root,"#ffd6ae",tableX+.52,3.39,-3.22,.57,.85,.34);
  const dawn=lightShaft({length:10,radius:2.2,color:"#ffcf92"});
  const dust=dustMotes({width:6,height:4.8,depth:4,count:145,seed:25,size:.034,color:"#ffdfb6"});
  dust.points.position.set(1.6,4.6,-1.8);
  root.add(dawn.root,dust.points);
  return {root,solids,phone,cover,update(t:number){
    dawn.update(V(1.8,6.58,-4.52),V(-1.6,2.3,2.6),t,.32);
    dust.update(t,V(.23,0,.36),.75);
  },dispose(){dust.dispose();dawn.dispose()}};
}
export type Bedroom=ReturnType<typeof bedroom>;
