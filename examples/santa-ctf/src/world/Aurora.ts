import * as G from "three";
import {createPrecipitation,heroAura,localReflection,rng,V} from "blockrig/video";
import {group,box,mesh,orb,mat,glow,cyl,cord,stars,hearts,S} from "./Workshop";

export const bpm=133,seat=1.36,iceZ=-12;
const tau=2*Math.PI;

function polarSky(root:G.Group){
  const time={value:0};
  const sky=new G.ShaderMaterial({
    side:G.BackSide,depthWrite:false,uniforms:{time},
    vertexShader:`varying vec3 dir;
    void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 dir;
    uniform float time;
    void main(){
      vec3 d=normalize(dir);
      float y=max(0.,d.y);
      vec3 col=mix(vec3(.22,.084,.28),vec3(.004,.011,.065),smoothstep(.0,.58,y));
      float a=atan(d.x,-d.z);
      for(int i=0;i<2;i++){
        float n=float(i);
        float u=3.*a+n*2.+time*.12+.35*sin(8.*a+time*.18);
        float h=y-.31-.14*sin(u)-.12*n;
        float wave=exp(-abs(h)*mix(28.,6.,smoothstep(-.05,.05,h)));
        float grain=.65+.15*cos(u*17.)+.09*sin(u*42.);
        col+=mix(vec3(.015,.55,.44),vec3(.29,.09,.53),n)*grain*wave;
      }
      gl_FragColor=vec4(col,1.);
    }`
  });
  mesh(root,new G.SphereGeometry(240,48,32),sky,0,0,0).castShadow=false;
  const moon=glow("#fff6e7",3);
  moon.fog=false;
  orb(root,moon,-15,54,-136,9);
  return time;
}

// Group repeated decorations by geometry and finish to keep draw calls low.
export function batch(parent:G.Group,geometry:G.BufferGeometry,material:G.Material){
  const matrices:G.Matrix4[]=[];
  return {
    add(x:number,y:number,z:number,w:number,h=w,d=w,angle=0){
      const m=new G.Matrix4().makeRotationY(angle).scale(V(w,h,d)).setPosition(x,y,z);
      matrices.push(m);
    },
    finish(){
      const instances=new G.InstancedMesh(geometry,material,matrices.length);
      matrices.forEach((m,i)=>instances.setMatrixAt(i,m));
      instances.receiveShadow=true;
      parent.add(instances);
    }
  };
}

function village(root:G.Group){
  const random=rng(732),cone=new G.ConeGeometry(1,1,9),ball=new G.SphereGeometry(1,7,5);
  const snow=batch(root,cone,mat("#e4f4ff")),fir=batch(root,cone,mat("#064049"));
  const warm=batch(root,ball,glow("#ffbb4f",5)),pink=batch(root,ball,glow("#ff4772",4));
  const white=batch(root,ball,glow("#b6fbff",4));
  const cube=new G.BoxGeometry(),wood=batch(root,cube,mat("#572735")),windows=batch(root,cube,glow("#ffa544",2.7));
  for(let i=0;i<85;i++){
    const a=i*tau/85;
    // Leave space behind the first-person start, including the window depth.
    const r=(Math.cos(a)>.9?38:27)+random()*18;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(i%4===0){
      const h=4+random()*7;
      wood.add(x,h/2,z,7,h,6,a);
      const peak=mesh(root,new G.ConeGeometry(6,4.6,4),mat("#cfdbfc"),x,h+2,z);
      peak.rotation.y=a+Math.PI/4;
      for(const dx of [-2,0,2])for(let y=2;y<h-1;y+=2.5)
        windows.add(x+dx*Math.cos(a)-3*Math.sin(a),y,z-dx*Math.sin(a)-3*Math.cos(a),1.05,1.34,.18,a);
    }
  }
  function tree(x:number,z:number,s:number){
    wood.add(x,s,z,.5,s*2,.5);
    for(let i=0;i<5;i++){
      const y=s*(2.65+i*1.42),r=(2.74-i*.40)*s;
      fir.add(x,y,z,r,3.4*s,r);
      snow.add(x,y+.42*s,z,r*.84,3.06*s,r*.84);
      for(let j=0;j<12;j++){
        const a=j*tau/12+i;
        (j%4?warm:i%2?pink:white).add(x+.83*r*Math.sin(a),y-1.08*s,z+.83*r*Math.cos(a),.088*s);
      }
    }
  }
  for(let i=0;i<35;i++){
    const a=i*tau/35,r=18+9*random();
    const x=r*Math.sin(a),z=r*Math.cos(a);
    const size=.72+.93*random();
    // Clear the whole bench dolly and the orbit around the rink.
    if((z>0&&Math.abs(x)<7)||(x<-11&&z>-6&&z<16)||Math.hypot(x,z-iceZ)<13)continue;
    tree(x,z,size);
  }
  // Start beyond the rink, leaving the gap beside the bench empty.
  for(let z=6;z<34;z+=5)for(const side of [-1,1])tree(side*(8+2*random()),z,1+.39*random());
  tree(-14,-4,1.3);tree(-22,-4,1.04);
  for(let i=0;i<900;i++){
    const a=tau*random(),r=60+random()*19;
    white.add(r*Math.cos(a),68*random()+4,r*Math.sin(a),.04+.087*random());
  }
  for(let z=3.5;z<33;z+=5.5){
    const line=[];
    for(let j=-13;j<=13;j++){
      const x=j*.39,y=7.35+.067*x*x;
      line.push(V(x,y,z));
      (j%3?warm:white).add(x,y-.1,z,.091);
    }
    cord(root,line,.038,"#582838");
    stars(root,0,6.9,z,.36);
    for(const side of [-1,1]){
      const x=5.1*side;
      wood.add(x,4.75,z,.25,9.5,.25);
      windows.add(x,4.4,z,.72,1.27,.72);
      snow.add(x,5.32,z,.8,.65,.8);
      for(let i=0;i<28;i++)warm.add(x+.2*Math.cos(i),i*.32,z+.2*Math.sin(i),.072);
    }
  }
  for(const item of [wood,windows,snow,fir,warm,pink,white])item.finish();
}

export function aurora(){
  const root=new G.Group(),solids=group(root);
  const sky=polarSky(root),snow=createPrecipitation({area:51,top:17,flakes:3400,drops:0,splashes:0});
  root.add(snow.root);
  const villageRoot=group(root);
  village(villageRoot);
  box(solids,"#afbde1",0,-.18,0,128,.36,128).name="Ice";
  const ice=mat("#536ca0",.17,.32);
  // A single contour covers the rink and its approach. Local +Y becomes
  // world -Z. Sharing the contour avoids a seam where the two meet.
  const radius=11,halfLane=4.5,end=32.5,join=Math.acos(halfLane/radius);
  const sheet=new G.Shape();
  sheet.moveTo(halfLane,iceZ-end);
  for(let i=0;i<=96;i++){
    const a=-join+(Math.PI+2*join)*i/96;
    sheet.lineTo(radius*Math.cos(a),radius*Math.sin(a));
  }
  sheet.lineTo(-halfLane,iceZ-end);
  sheet.closePath();
  const surface=mesh(root,new G.ShapeGeometry(sheet),ice,0,.005,iceZ);
  surface.rotation.x=-Math.PI/2;
  const reflection=localReflection({shape:sheet,instances:true,resolution:720,blur:1.45});
  reflection.mesh.rotation.x=-Math.PI/2;
  reflection.mesh.position.set(0,.009,iceZ);
  root.add(reflection.mesh);
  for(const r of [4.5,4.62,8.2,10.5]){
    const ring=mesh(root,new G.TorusGeometry(r,.031,6,100),glow("#72faff",1.84),0,.01,iceZ);
    ring.rotation.x=Math.PI/2;
  }
  const gold=mat("#edaa42",.29,.48);
  const velour=mat("#920d39");
  const depth=3.6;
  const seatBox=box(solids,velour,-18,seat-.29,0,9.6,.58,depth,.18);
  seatBox.name="Seat";
  // A chaise under Kai supports his hips without pushing her knees back.
  box(solids,velour,-20.24,seat-.29,2.48,3.72,.58,1.44,.15).name="Chaise";
  const seatEdge={edge:V(-18,seat,depth/2),normal:V(0,0,1)};
  box(solids,velour,-18,1.97,-1.53,9.6,2.95,.77,.27).name="Backrest";
  box(root,gold,-18,3.43,-1.53,9.55,.13,.72,.061);
  for(let i=0;i<13;i++)orb(root,gold,-22.1+i*.69,2.74,-1.15,.08);
  for(const x of [-22.5,-13.5]){
    box(solids,velour,x,1.89,0,.74,1.4,3.7,.24).name="Armrest";
    for(const z of [-1.25,1.25])cyl(root,gold,x,.54,z,.14,1.08,.26);
  }
  const love=group(root,0,5.16,iceZ-4.5);
  const outline=Array.from({length:81},(_,i)=>{
    const u=tau*i/80;
    return V(4.38*Math.sin(u)**3,.29*(13*Math.cos(u)-5*Math.cos(2*u)-2*Math.cos(3*u)-Math.cos(4*u)),0);
  });
  cord(love,outline,.059,glow("#ff255d",4));
  for(let i=0;i<80;i+=2)orb(love,glow("#ffab9e",6),outline[i].x,outline[i].y,outline[i].z,.095);
  const sparks=group(root,-16.9-S,-.5,0),floatHearts=hearts(sparks);
  const halos=[heroAura({bpm,color:"#21eaff",height:5.3,seed:8}),heroAura({bpm,color:"#ff226f",height:5.3,seed:1})];
  for(const halo of halos)root.add(halo.root);
  function update(t:number){sky.value=t}
  return {root,solids,seatBox,seatEdge,halos,love,floatHearts,snow,reflection,villageRoot,update,dispose(){
    surface.geometry.dispose();
    reflection.dispose();snow.dispose();halos.forEach(h=>h.dispose());
  }};
}
export type Aurora=ReturnType<typeof aurora>;
