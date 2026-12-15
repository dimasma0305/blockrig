import * as G from "three";
import {Plan,rect,rng,beveledBox,particleBurst,panel as board,text,keyBank,createKeyTrack,V} from "blockrig/video";
import type {AssetLibrary} from "../kit";

export const S=-2.6,K=2.6,deskY=2.66;
const tau=Math.PI*2;
export function floorPlan(){
  const plan=new Plan();
  plan.area("Workshop",rect(0,0,24,22));
  for(const [name,x,z,w,d] of [
    ["Reader",S,0,4,1.8],["Kai",K,0,4,1.8],["Desk",0,2.42,13,2.65],
    ["Tree",-6.68,-4.29,4.8,4.8],["Shelf",6.6,-5,3.4,1.5],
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
  const surface=board(w,h,1024,paint);
  surface.set();
  return at(p,surface,x,y,z);
}
function label(g:CanvasRenderingContext2D,s:string,y:number,size:number,color:string,font="Arial"){
  text(g,s,512,y,size,color,945,{font});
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
  const pom=orb(hat,cream,1.16,.06,.08,.25),rest=pom.position.clone();
  const position=geo.getAttribute("position");
  const rings=Array.from({length:35},(_,i)=>({
    center:path.getPoint(i/34),axis:path.getTangent(i/34),t:i/34
  }));
  // Bend along the original spline and rotate each cross-section with its
  // new tangent. The brim stays welded. Always start with the rest vertices.
  function bend(delta:G.Vector3){
    pom.position.copy(rest).add(delta);
    const rotation=new G.Quaternion(),point=new G.Vector3();
    rings.forEach(({center,axis,t},i)=>{
      const tangent=axis.clone().addScaledVector(delta,6*t*(1-t)/path.getLength()).normalize();
      rotation.setFromUnitVectors(axis,tangent);
      for(let j=36*i;j<36*i+36;j++){
        point.fromArray(v,3*j).sub(center).applyQuaternion(rotation).add(center).addScaledVector(delta,t*t*(3-2*t));
        position.setXYZ(j,point.x,point.y,point.z);
      }
    });
    position.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  return Object.assign(hat,{bend});
}

// The supplied screenshot is 576 x 1280. Map just the square artwork onto
// the front of the print. The source stays untouched in assets/brands.
function printWish(p:G.Object3D,photo:G.Texture){
  const g=group(p), map=photo.clone();
  map.repeat.set(1,576/1280);
  map.offset.set(0,352/1280);
  map.anisotropy=8;
  map.needsUpdate=true;
  box(g,cream,0,0,0,2.38,2.39,.045,.018);
  mesh(g,new G.PlaneGeometry(2.29,2.29),new G.MeshBasicMaterial({map}),0,.01,.025);
  return g;
}

function laptop(p:G.Object3D){
  box(p,night,K+.65,deskY+.087,1.88,1.93,.174,1.11,.06).name="Laptop stand";
  const g=group(p,K+.65,deskY+.174,1.88);
  g.scale.setScalar(.81);
  box(g,night,0,.065,0,2.55,.13,1.48,.04);
  const keys=keyBank({columns:13,rows:4,pitchX:.174,pitchZ:.184,gap:.028,thickness:.039,
    color:"#51809a",active:"#4ff8e3",labels:Array.from("1234567890-+="+"QWERTYUIOP[]|"+"ASDFGHJKL;'  "+"ZXCVBNM,./   ")});
  at(g,keys.root,0,.146,.114);
  keys.root.rotation.y=Math.PI;
  // Sample the actual keycap transform at rest, before the first press.
  const enter=new G.Matrix4();
  keys.caps.getMatrixAt(38,enter);
  const contact=V(0,.0195,0).applyMatrix4(enter);
  const submit=createKeyTrack([{at:.14,key:38}],()=>keys.root.localToWorld(contact.clone()),{travel:.027,lift:.17});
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
    label(c,"CAPTURE THE",226,89,"#ffffff");
    label(c,ok?"FINESHYT":"________",358,136,ok?"#50ffd0":"#ff8294");
    label(c,ok?"ACCEPTED   +500":"CHECKING...",520,69,"#ffe594");
  }));
  return {g,variants,screen,keys,submit};
}

// A handful of small candy hearts lift from her shoulders on "Ara ara".
function hearts(p:G.Group) {
  const outline=new G.Shape();
  outline.moveTo(0,-1);
  outline.bezierCurveTo(-.43,-.46,-1,.01,-1,.46);
  outline.bezierCurveTo(-1,.99,-.39,1.2,0,.68);
  outline.bezierCurveTo(.39,1.2,1,.99,1,.46);
  outline.bezierCurveTo(1,.01,.43,-.46,0,-1);
  const geometry=new G.ExtrudeGeometry(outline,{depth:.25,bevelSize:.08,bevelThickness:.08,bevelSegments:3});
  const colors=["#ff4688","#ffb7c9","#ff608a"].map(color=>new G.MeshStandardMaterial({
    color,emissive:color,emissiveIntensity:.66,roughness:.21
  }));
  const pieces=Array.from({length:12},(_,i)=>mesh(p,geometry,colors[i%3],0,0,0));
  return (elapsed:number)=>{
    pieces.forEach((heart,i)=>{
      const life=(elapsed-.11-i*.108)/1.54;
      heart.userData.noCollide=true;
      heart.visible=life>0&&life<1;
      if(!heart.visible)return;
      const side=i%2?-1:1;
      heart.position.set(S+side*(.93+.34*life+.097*Math.sin(i+life*6)),4.14+life*2.39,.34+.28*Math.sin(i*7));
      heart.rotation.set(-.15,.51*Math.sin(life*5+i),side*(.38*Math.sin(life*4+i)));
      heart.scale.setScalar((.09+.036*(i%3))*Math.pow(Math.sin(life*Math.PI),.55));
    });
  };
}

function pineTree(p:G.Object3D,x:number,z:number){
  const g=group(p,x,0,z),random=rng(81);
  g.name="Tree";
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
  box(solids,lib.pbr("planks",{repeat:[7,6],color:"#916043"}),0,-.14,0,24,.28,22).name="Floor";
  box(solids,oak,0,deskY-.13,2.42,13,.26,2.65,.055).name="Desk";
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
  // The two first-person angles look across the desk toward opposite end walls.
  for(const side of [-1,1]){
    const end=group(decor,side*11.39,0,0);
    end.rotation.y=-side*Math.PI/2;
    box(end,glow(side>0?"#12366d":"#50213a",1.1),0,5.45,0,10,9,.1);
    for(let i=-2;i<=2;i++)box(end,oak,2.5*i,5.45,.11,.16,9.1,.18);
    for(const y of [1,5.3,9.9])box(end,oak,0,y,.1,10.3,.19,.2);
    for(let j=0;j<2;j++){
      const line=Array.from({length:31},(_,i)=>{
        const x=(i-15)*.45,y=7.2+j*1.8+.74*Math.cos(.85*x+j);
        orb(end,i%4?bulb:glow(side>0?"#77eaff":"#fc4469",3),x,y-.1,.46,.103);
        return V(x,y,.46);
      });
      cord(end,line,.035,pine);
    }
  }
  pineTree(decor,-6.68,-4.29);
  at(decor,lib.model("bookcase",{height:7.2}),6.6,0,-5);
  at(decor,lib.model("bear",{height:1.25}),5.36,deskY,2.41);
  at(decor,lib.model("books",{width:1.1}),-5.8,deskY,2.41);
  for(let i=0;i<3;i++){
    const h=.72+.45*random(),x=-4.87-.38*i;
    cyl(decor,cream,x,deskY+h/2,3.01,.152,h);
    orb(decor,bulb,x,deskY+h+.13,3.01,.087).scale.y=1.68;
  }
  const list=printWish(decor,lib.prints.wish),pc=laptop(decor);
  list.name="Wish";pc.g.name="Laptop";
  const confetti=particleBurst({seed:53,count:96,size:.079,speed:4.4,up:4.5,life:2.15,spread:.67,delay:.29,
    acceleration:V(0,-7,0),colors:["#ffbb36","#4cffcf","#fff4c7","#ff2449"]});
  confetti.root.userData.noCollide=true;
  at(decor,confetti.root,K+.65,3.95,3.14);
  function update(time:number){
    flakes.forEach((f,i)=>{f.position.y=1.6+(i*27.36+740-time*(.8+i%5*.12))%7.12;});
  }
  return {root,solids,plan,pc,list,update,confetti,hearts:hearts(decor)};
}
export type Workshop=ReturnType<typeof workshop>;

export {panel,label,group,box,mesh,orb,mat,glow,cyl,cord,stars,hearts};
