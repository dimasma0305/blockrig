import React, { useMemo } from "react";
import * as THREE from "three";
import { rng } from "blockrig/video";

// A distant skyline on a plane well behind the roof. The camera moves independently
// of the clouds, railing and petals, so each layer has its own parallax.
function skyline() {
  const canvas = document.createElement("canvas");
  const w = canvas.width = 2048, h = canvas.height = 1024;
  const g = canvas.getContext("2d")!, rand = rng(273);
  const sky = g.createLinearGradient(0, 70, 0, 720);
  sky.addColorStop(0, "#7066c2"); sky.addColorStop(.38, "#bc9ee0");
  sky.addColorStop(.63, "#ffb7bb"); sky.addColorStop(.8, "#ffeac3"); sky.addColorStop(1, "#ffb0a2");
  g.fillStyle = sky; g.fillRect(0,0,w,h);
  function glow(x:number, y:number, r:number, color:string) {
    const light = g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color); light.addColorStop(1,"#ffdbb000");
    g.fillStyle=light; g.fillRect(x-r,y-r,r*2,r*2);
  }
  for (let i=0; i<39; i++) {
    const cx=rand()*w, cy=175+rand()*350, size=8+rand()*37;
    for (let j=0; j<10; j++) {
      const x=cx+rand()*size*5, y=cy+rand()*size*.35;
      const cloud=g.createLinearGradient(0,y-size,0,y+size);
      cloud.addColorStop(0,"#ffeacba8"); cloud.addColorStop(.74,"#ffa7c779"); cloud.addColorStop(1,"#ffb7bb00");
      g.fillStyle=cloud; g.beginPath(); g.ellipse(x,y,size*(.6+rand()),size*(.25+rand()*.56),0,0,7); g.fill();
    }
  }
  glow(813,423,275,"#fff8c8");
  g.fillStyle="#fffbe4"; g.beginPath(); g.arc(813,423,39,0,7); g.fill();
  for (let layer=0;layer<3;layer++) {
    for (let x=0;x<w;) {
      const bw=24+rand()*63, roof=442+layer*60+rand()*132;
      g.fillStyle=["#e9a5b2","#c18da9","#876e9e"][layer];
      g.fillRect(x,roof,bw,h-roof); g.fillRect(x+5,roof-10,bw*.4,11);
      if (rand()<.3) g.fillRect(x+bw*.26,roof-50,2,48);
      g.fillStyle="#fff2c3";
      for (let y=roof+9;y<855;y+=18) for (let dx=5;dx<bw-8;dx+=11) {
        if (rand()>.5) continue;
        g.fillRect(x+dx,y,5,9); glow(x+dx,y,14,"#ffdd94b9");
      }
      x+=bw+rand()*9;
    }
  }
  const soft = document.createElement("canvas");
  soft.width=w; soft.height=h;
  const ctx=soft.getContext("2d")!;
  ctx.filter="blur(5px)"; ctx.drawImage(canvas,0,0);
  const tex=new THREE.CanvasTexture(soft); tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

function roof() {
  const root = new THREE.Group(), box = new THREE.BoxGeometry(1,1,1);
  const materials = new Map<string,THREE.MeshStandardMaterial>();
  const bar = (x:number,y:number,z:number,w:number,h:number,d:number,color:string) => {
    if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color}));
    const mesh = new THREE.Mesh(box,materials.get(color));
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d); root.add(mesh);
  };
  const city = new THREE.Mesh(new THREE.PlaneGeometry(62,31), new THREE.MeshBasicMaterial({map:skyline()}));
  city.position.set(0,3,-29); root.add(city);
  bar(0,-.14,0,32,.24,14,"#b58b9c");
  for (let i=-5;i<=5;i++) {
    for (let j=-2;j<3;j++) bar(i*3,-.05,j*3,2.985,.1,2.985,"#d2afbe");
  }
  bar(0,.18,-5.5,30,.36,.48,"#967590");
  for (const y of [.47,2.49,2.68]) bar(0,y,-5.5,30,.076,.12,"#695d82");
  bar(0,2.74,-5.5,30,.05,.12,"#efb598");
  for (let i=-20;i<=20;i++) bar(i*.54,1.48,-5.5,i%5?.04:.14,2.31,.11,"#846d90");
  const canvas=document.createElement("canvas"); canvas.width=canvas.height=256;
  const g=canvas.getContext("2d")!, shadow=g.createRadialGradient(128,128,0,128,128,128);
  shadow.addColorStop(0,"#291535d0"); shadow.addColorStop(.42,"#542b5a69"); shadow.addColorStop(1,"#602d6100");
  g.fillStyle=shadow; g.fillRect(0,0,256,256);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(4,2.6),new THREE.MeshBasicMaterial({
    transparent:true, map:new THREE.CanvasTexture(canvas), depthWrite:false }));
  contact.rotation.x=-Math.PI/2; contact.position.y=.012; root.add(contact);
  return root;
}

export function Rooftop({t}:{t:number}) {
  const scene = useMemo(roof, []);
  const petals = useMemo(() => {
    const random=rng(48);
    return Array.from({length:65},()=>({x:random()*13-6.5,y:random()*11,z:random()*7-4.7,
      phase:random()*Math.PI*2, size:.035+random()*.062}));
  },[]);
  return <>
    <primitive object={scene}/>
    {petals.map(({x,y,z,phase,size},i)=>{
      const angle=t*Math.PI/2+phase;
      return <mesh key={i} position={[x+1.32*Math.sin(angle), (y+11-t*2.75)%11-.4, z+.48*Math.cos(angle)]}
        rotation={[angle,Math.sin(angle)*.85,angle*2]} scale={[size,size*.54,size*.21]}>
        <sphereGeometry args={[1,8,5]}/>
        <meshStandardMaterial color={i%3?"#ffd8e1":"#ff87ac"} emissive="#b05072" emissiveIntensity={.42}/>
      </mesh>;
    })}
  </>;
}
