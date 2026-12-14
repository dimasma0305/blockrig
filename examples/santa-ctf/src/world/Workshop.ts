import * as G from "three";
import {Plan,rect,rng,beveledBox,particleBurst} from "blockrig/video";
import type {AssetLibrary} from "../kit";

export const S=-2.6,K=2.6,deskY=2.66;
const tau=Math.PI*2, V=(...a:[number,number,number])=>new G.Vector3(...a);
export function floorPlan(){
  const plan=new Plan();
  plan.area("Workshop",rect(0,0,24,22));
  for(const [name,x,z,w,d] of [
    ["Santa",S,0,4,1.8],["Kai",K,0,4,1.8],["Desk",0,2.42,13,2.65],
    ["Tree",-5.4,-4,4.8,4.8],["Shelf",6.6,-5,3.4,1.5],
    ["Window",0,-7,21,.4]] as const)
    if(!plan.place(name,rect(x,z,w,d)))throw Error("Overlap at "+name);
  return plan;
}
const mat=(color:string,roughness=.65,metalness=0)=>new G.MeshStandardMaterial({color,roughness,metalness});
const glow=(color:string,power=1)=>new G.MeshBasicMaterial({color:new G.Color(color).multiplyScalar(power)});
type M=G.Material|string;
function at<T extends G.Object3D>(parent:G.Object3D,obj:T,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);return obj;
}
const group=(parent:G.Object3D,x=0,y=0,z=0)=>at(parent,new G.Group(),x,y,z);
function mesh(parent:G.Object3D,geo:G.BufferGeometry,m:M,x:number,y:number,z:number){
  const obj=at(parent,new G.Mesh(geo,typeof m==="string"?mat(m):m),x,y,z);
  obj.castShadow=obj.receiveShadow=!(obj.material instanceof G.MeshBasicMaterial);
  return obj;
}
const box=(p:G.Object3D,m:M,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
  mesh(p,r?beveledBox(w,h,d,r):new G.BoxGeometry(w,h,d),m,x,y,z);
const orb=(p:G.Object3D,m:M,x:number,y:number,z:number,r:number)=>mesh(p,new G.SphereGeometry(r,16,10),m,x,y,z);
const cyl=(p:G.Object3D,m:M,x:number,y:number,z:number,r:number,h:number,rt=r)=>
  mesh(p,new G.CylinderGeometry(rt,r,h,32),m,x,y,z);
const gold=mat("#ffbf42",.22,.54), red=mat("#c60c28"), pine=mat("#075641");
const bulb=glow("#ffcc69",5), cream=mat("#fff1dc"), night=mat("#11172a");
function cord(p:G.Object3D,points:G.Vector3[],radius:number,m:M){
  const path=new G.CatmullRomCurve3(points);
  return mesh(p,new G.TubeGeometry(path,points.length*3,radius,6,false),m,0,0,0);
}
function panel(p:G.Object3D,x:number,y:number,z:number,w:number,h:number,
  paint:(g:CanvasRenderingContext2D)=>void){
  const c=document.createElement("canvas");c.width=1024;c.height=Math.round(1024*h/w);
  const g=c.getContext("2d")!;paint(g);
  const tex=new G.CanvasTexture(c);tex.colorSpace=G.SRGBColorSpace;tex.anisotropy=8;
  return mesh(p,new G.PlaneGeometry(w,h),new G.MeshBasicMaterial({map:tex}),x,y,z);
}
function label(g:CanvasRenderingContext2D,s:string,y:number,size:number,color:string,font="Arial"){
  g.fillStyle=color;g.font="900 "+size+"px "+font;g.textAlign="center";g.textBaseline="middle";
  g.fillText(s,512,y,945);
}
function stars(p:G.Object3D,x:number,y:number,z:number,r:number){
  const s=new G.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,q=i%2?r*.47:r;
    s[i?"lineTo":"moveTo"](q*Math.sin(a),q*Math.cos(a));
  }
  s.closePath();
  return mesh(p,new G.ExtrudeGeometry(s,{depth:.07,bevelSize:.02,bevelThickness:.02,bevelSegments:1}),bulb,x,y,z);
}
export function hat(){
  const hat=new G.Group();
  const v:number[]=[],ix:number[]=[];
  const path=new G.CatmullRomCurve3([V(0,0,0),V(.02,.35,0),V(.24,.68,0),V(.67,.83,0),V(1.04,.54,0),V(1.16,.13,.06)]);
  for(let i=0;i<=34;i++){
    const t=i/34, c=path.getPoint(t), a=path.getTangent(t), r=.86*(1-t)**1.58+.042;
    for(let j=0;j<36;j++){
      const th=j*tau/36,d=r*Math.cos(th);
      v.push(c.x+d*a.y,c.y-d*a.x,c.z+r*Math.sin(th));
      let n=i*36+j,b=i*36+(j+1)%36;
      if(i)ix.push(n,b,b-36,n,b-36,n-36);
    }
  }
  const geo=new G.BufferGeometry();
  geo.setAttribute("position",new G.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();
  const velvet=mat("#ee1637");velvet.side=G.DoubleSide;
  mesh(hat,geo,velvet,0,0,0);
  for(let i=0;i<28;i++){
    const a=i*tau/28;
    orb(hat,cream,.804*Math.sin(a),-.012,.81*Math.cos(a),.172).scale.y=1.22;
  }
  orb(hat,cream,1.16,.06,.08,.25);
  return hat;
}

function scroll(p:G.Object3D){
  const g=group(p);
  box(g,cream,0,0,0,2.34,2.22,.05);
  const seal=group(g);
  cyl(seal,red,0,0,.046,.34,.04).rotation.x=Math.PI/2;
  stars(seal,0,0,.079,.226);
  const writing=panel(g,0,0,.028,2.34,2.22,c=>{
    const grad=c.createLinearGradient(0,0,0,970);
    grad.addColorStop(0,"#d2a667");grad.addColorStop(.19,"#fff2cc");grad.addColorStop(.85,"#ffeabb");grad.addColorStop(1,"#c5955c");
    c.fillStyle=grad;c.fillRect(0,0,1024,980);c.strokeStyle="#a4753e";c.lineWidth=6;c.strokeRect(32,40,960,880);
    label(c,"★    NORTH POLE    ★",158,51,"#aa192a");
    label(c,"WISH LIST",276,120,"#732331","Georgia");
    c.fillStyle="#a4753e";c.fillRect(118,359,788,4);
    label(c,"CTF TEAMMATE",445,76,"#252334");
    label(c,"Mommy vibes",553,90,"#b21b33","Georgia");
    label(c,"Motherly instincts",681,71,"#252334");
    for(let i=0;i<10;i++){c.fillStyle="#117553";c.fillRect(100+i*62,755,52,63);}
    c.font="900 68px Arial";
    c.fillStyle="#b21b33";c.fillText("MAX",829,788);
  });
  for(const sy of [-1,1]){
    cyl(g,"#f4d39c",0,sy*1.1,.04,.11,2.5).rotation.z=Math.PI/2;
    for(const sx of [-1,1])orb(g,gold,sx*1.29,sy*1.1,.04,.112);
  }
  return Object.assign(g,{writing,seal});
}

function laptop(p:G.Object3D){
  const g=group(p,K+.65,deskY,1.88);
  g.scale.setScalar(.81);
  box(g,night,0,.065,0,2.55,.13,1.48,.04);
  const m=glow("#4ff8e3",1.45);
  for(let i=-6;i<=6;i++)for(let j=0;j<4;j++)
    box(g,(i+j)%3?matKey:m,i*.174,.146,.39-j*.184,.148,.039,.15);
  box(g,"#414456",0,.139,-.5,.79,.014,.35);
  const display=group(g,0,.08,.7);
  display.rotation.x=.16;
  box(display,night,0,.82,0,2.56,1.68,.124,.06);
  panel(display,.63,.41,.066,.94,.42,c=>{
    c.fillStyle="#0a1124";c.fillRect(0,0,1024,512);
    label(c,"{ CTF }",223,225,"#44faed","Consolas");
  });
  const screen=group(display,0,.84,-.068);screen.rotation.y=Math.PI;
  const variants=[false,true].map(ok=>panel(screen,0,0,0,2.37,1.465,c=>{
    c.fillStyle="#080d24";c.fillRect(0,0,1024,680);
    c.fillStyle=ok?"#083939":"#351632";c.fillRect(12,12,1000,608);
    c.fillStyle="#0b1325";c.fillRect(27,27,970,575);
    label(c,"★   CHRISTMAS CTF   ★",100,51,"#ffd284","Consolas");
    label(c,ok?"FIRST BLOOD":"FLAG MISSING",253,114,ok?"#50ffd0":"#ff8294");
    label(c,ok?"CTF{eat_first_kid}":"CTF{????????}",402,75,"#ffffff","Consolas");
    label(c,ok?"KAI   +500 PTS":"0 SOLVES",533,60,"#ffe594");
  }));
  return {g,variants,screen};
}
const matKey=mat("#51556f");

function dinner(p:G.Object3D){
  const g=group(p,0,deskY,2.48),r=rng(511);
  box(g,red,0,.265,0,2.65,.52,1.94,.12);
  box(g,gold,0,.449,0,2.675,.059,1.95,.02);
  box(g,"#471722",0,.526,0,2.52,.03,1.8);
  box(g,cream,-.44,.57,0,1.5,.118,1.61,.055);
  for(let i=0;i<90;i++){
    const rice=orb(g,cream,-1.13+r()*1.35,.64,r()*1.43-.715,.052);
    rice.scale.set(1,.48,.7);
  }
  // Sunny-side up egg, roast pieces and greens in their own compartment.
  orb(g,"#fffbea",-.51,.665,-.08,.523).scale.y=.17;
  orb(g,"#ffab12",-.53,.745,-.08,.235).scale.y=.51;
  for(let j=0;j<3;j++){
    const a=box(g,"#ba5124",.8,.614,-.6+j*.32,.67,.22,.27,.094);
    a.rotation.y=.11;
    for(let k=0;k<4;k++)orb(a,cream,r()*.45-.2,.109,r()*.14-.07,.024);
  }
  for(let j=0;j<14;j++)orb(g,j%2?"#29a458":"#72bc39",.57+r()*.47,.62+r()*.09,.34+r()*.33,.141);
  for(const x of [-.91,-.62,-.33])orb(g,"#ee2924",x,.676,.626,.125);
  const lid=group(g,0,.55,-.96);
  box(lid,red,0,.22,.96,2.725,.29,1.99,.095);
  box(lid,gold,0,.377,.96,.28,.04,1.98);
  box(lid,gold,0,.38,.96,2.72,.041,.25);
  for(const d of [-1,1]){
    const ring=mesh(lid,new G.TorusGeometry(.218,.067,8,24),gold,d*.19,.519,.96);
    ring.scale.y=.58;ring.rotation.z=d*.39;
  }
  // A printed card springs upright from the bento.
  const flag=group(g,0,.65,-.73);
  cyl(flag,gold,-1.04,.35,0,.026,.71);
  box(flag,night,0,.92,0,2.51,.763,.053,.019);
  panel(flag,0,.92,.029,2.46,.714,c=>{
    c.fillStyle="#052727";c.fillRect(0,0,1024,320);
    c.strokeStyle="#65efb7";c.lineWidth=10;c.strokeRect(8,8,1008,281);
    label(c,"★  CHRISTMAS CTF  ★",73,47,"#ffda83");
    label(c,"CTF{eat_first_kid}",188,90,"#a9ffdc","Consolas");
  });
  const heat=[-1,0,1].map(i=>cord(g,[V(0,0,0),V(.04,.12,0),V(-.04,.29,0),V(0,.41,0)],.014,
    new G.MeshBasicMaterial({transparent:true,opacity:.36,color:"#fff0da",depthWrite:false})));
  return {g,lid,flag,heat};
}

function pineTree(p:G.Object3D,x:number,z:number){
  const g=group(p,x,0,z),random=rng(81);
  cyl(g,"#4e2d27",0,1,0,.34,2);
  for(let i=0;i<5;i++)cyl(g,i%2?"#096549":"#0b4e38",0,2.43+i*1.12,0,2.46-i*.36,3.09,.048);
  const wire=[];
  for(let i=0;i<160;i++){
    const a=i*.2,h=1.25+i*.041,r=2.66-(h-1)*.306;
    const pt=V(Math.sin(a)*r,h,Math.cos(a)*r);
    wire.push(pt);
    if(i%2===0)orb(g,i%8?bulb:glow("#ff7a45",3),...pt.toArray() as [number,number,number],.065+random()*.049);
    if(i%4===0)orb(g,i%12?red:gold,pt.x*.94,pt.y-.28,pt.z*.94,.16+random()*.09);
  }
  cord(g,wire,.018,gold);stars(g,0,8.54,0,.7);
  for(let i=0;i<6;i++){
    const w=.8+random()*.63,h=.53+random()*.6;
    const gift=group(g,Math.sin(i*.76-1.9)*2.06,h/2,Math.cos(i*.76-1.9)*2.06);
    gift.rotation.y=i*.45;
    box(gift,["#bc0e29","#fcdd9a","#177d85"][i%3],0,0,0,w,h,w,.05);
    box(gift,gold,0,0,0,w+.025,h+.038,.14);
    box(gift,gold,0,0,0,.14,h+.039,w+.025);
  }
}

export function workshop(lib:AssetLibrary){
  const root=new G.Group(),solids=group(root),decor=group(root);
  const plan=floorPlan(),random=rng(18);
  const oak=lib.pbr("planks",{repeat:[3,1],color:"#d9a67e"});
  box(solids,lib.pbr("planks",{repeat:[7,6],color:"#916043"}),0,-.14,0,24,.28,22);
  box(solids,oak,0,deskY-.13,2.42,13,.26,2.65,.055);
  for(let x of [-5.7,5.7])for(let z of [1.42,3.29])box(solids,oak,x,1.22,z,.42,2.44,.42);
  box(decor,gold,0,deskY-.16,3.749,12.91,.045,.04);
  const wall=lib.pbr("planks",{repeat:[6,3],color:"#513144"});
  box(solids,wall,0,5,-7.32,24,12,.22);
  box(solids,wall,0,5,9.88,24,12,.18);
  for(const x of [-11.8,11.8])box(solids,wall,x,5,0,.18,12,22);
  for(const side of [-1,1]){
    const wallZ=side<0?-7.06:9.65;
    for(let i=-5;i<6;i++)box(decor,oak,i*2,4.88,wallZ,.19,10,.27);
    box(decor,oak,0,2,wallZ,23,.32,.5);
  }
  // Snow beyond a blue mullioned window.
  box(decor,glow("#123262"),1.15,5.2,-6.81,7.5,7.5,.1);
  for(let i=0;i<10;i++){
    const x= -2.19+i*.73;
    const h=1.8+random()*2.69;
    cyl(decor,"#113459",x,1+h/2,-6.65,.58,h,.015).scale.z=.23;
  }
  const flakes=Array.from({length:135},()=>orb(decor,glow("#d4faff",1.45),-2.38+random()*7,random()*7,-6.38,.021+random()*.035));
  for(let i=-2;i<=2;i++)box(decor,oak,1.15+i*1.89,5.2,-6.26,.19,7.69,.22);
  for(let i=-1;i<=1;i++)box(decor,oak,1.15,5.2+i*3.71,-6.26,7.73,.23,.25);
  for(let j=0;j<3;j++){
    const points=[];
    for(let i=0;i<=44;i++){
      const x=(i-22)*.47,y=6.17+j*1.33+.61*Math.cos(x*1.02+j);
      points.push(V(x,y,-5.86));
      orb(decor,i%4?bulb:glow("#ff4434",4),x,y-.072,-5.86,.091);
    }
    cord(decor,points,.026,pine);
  }
  // A second string over the audience side of the table frames the reverse angle.
  const lights=Array.from({length:32},(_,i)=>{
    const x=-5+i*.5,y=5.66+.49*Math.cos(x*1.3);
    orb(decor,i%4?bulb:glow("#52ffcc",3),x,y-.12,9.25,.119);
    return V(x,y,9.25);
  });
  cord(decor,lights,.042,pine);
  pineTree(decor,-5.4,-4);
  at(decor,lib.model("bookcase",{height:7.2}),6.6,0,-5);
  at(decor,lib.model("bear",{height:1.25}),5.36,deskY,2.41);
  at(decor,lib.model("books",{width:1.1}),-5,deskY,2.09);
  for(let i=0;i<3;i++){
    const h=.72+.45*random(),x=-4.87-.38*i;
    cyl(decor,cream,x,deskY+h/2,3.01,.152,h);
    orb(decor,bulb,x,deskY+h+.13,3.01,.087).scale.y=1.68;
  }
  const list=scroll(decor),meal=dinner(decor),pc=laptop(decor);
  const confetti=particleBurst({seed:53,count:96,size:.079,speed:4.4,up:4.5,life:2.15,spread:.67,delay:.29,
    acceleration:V(0,-7,0),colors:["#ffbb36","#4cffcf","#fff4c7","#ff2449"]});
  at(decor,confetti.root,K,4.17,.18);
  function update(time:number){
    flakes.forEach((f,i)=>{f.position.y=1.6+(i*27.36+740-time*(.8+i%5*.12))%7.12;});
  }
  return {root,solids,plan,meal,pc,list,update,confetti};
}
export type Workshop=ReturnType<typeof workshop>;
