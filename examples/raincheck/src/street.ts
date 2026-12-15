import * as G from "three";
import {T} from "./story";
import {rng} from "blockrig/video";

// A tiny midnight shopping street. Reflections are painted on the wet paving.
export function street(scene:G.Scene){
  const rand=rng(48);
  scene.background=new G.Color(0x233258);
  scene.fog=new G.FogExp2(0x283361,.103);
  const panel=new G.PlaneGeometry(), cube=new G.BoxGeometry();
  const mat=(color:number)=>new G.MeshBasicMaterial({color});
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    const mesh=new G.Mesh(cube,mat(c));mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);scene.add(mesh);return mesh;
  }
  function paint(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){
    const el=document.createElement("canvas");el.width=w;el.height=h;
    draw(el.getContext("2d")!);
    const map=new G.CanvasTexture(el);map.colorSpace=G.SRGBColorSpace;
    map.anisotropy=4;return map;
  }
  const glow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,"white");g.addColorStop(.28,"#ffffff44");g.addColorStop(1,"#ffffff00");
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function light(x:number,y:number,z:number,size:number,color:number){
    const mesh=new G.Sprite(new G.SpriteMaterial({map:glow,color,blending:G.AdditiveBlending,depthWrite:false,opacity:.72}));
    mesh.position.set(x,y,z);mesh.scale.set(size,size,1);scene.add(mesh);
  }
  function sign(x:number,y:number,z:number,width:number,height:number,words:string,bg:string,fg:string){
    const vertical=height>width;
    const w=vertical?192:768,h=vertical?768:192;
    const map=paint(w,h,c=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.lineWidth=6;c.strokeRect(10,10,w-20,h-20);
      c.font='bold 125px "Yu Gothic", sans-serif';c.fillStyle=fg;c.textBaseline="middle";c.textAlign="center";
      if(vertical)[...words].forEach((letter,i)=>c.fillText(letter,w/2,(i+.5)*h/words.length,w*.88));
      else c.fillText(words,w/2,h/2,w*.86);
    });
    const mesh=new G.Mesh(panel,new G.MeshBasicMaterial({map}));
    mesh.position.set(x,y,z);mesh.scale.set(width,height,1);scene.add(mesh);
  }

  const ground=paint(1536,1536,c=>{
    c.fillStyle="#223152";c.fillRect(0,0,1536,1536);
    for(let i=0;i<24;i++)for(let j=0;j<12;j++){
      c.fillStyle=rand()<.48?"#42567c":"#344665";c.fillRect(128*j+1,64*i+1,126,62);
    }
    c.globalCompositeOperation="lighter";
    for(const [x,color] of [[595,"#00cfff"],[734,"#f03da4"],[895,"#ff815c"],[980,"#4b6cff"]] as const){
      for(let i=0;i<5400;i++){
        c.globalAlpha=rand()*.076;
        c.fillStyle=color;const y=rand()*1320,dx=(rand()-rand())*(35+y*.071);
        c.fillRect(x+dx,y,rand()*33,rand()*3);
      }
    }
  });
  const floor=new G.Mesh(panel,new G.MeshBasicMaterial({map:ground}));
  floor.scale.set(12,12,1);floor.rotation.x=-Math.PI/2;scene.add(floor);
  for(let i=0;i<3;i++){
    const shadow=new G.Mesh(panel,new G.MeshBasicMaterial({map:glow,transparent:true,opacity:.96,color:0x080419,depthWrite:false}));
    shadow.scale.set(i? .42:1.45,i?.48:.78,1);shadow.rotation.x=-Math.PI/2;
    shadow.position.set(i===0?0:i===1?-.16:.16,.005,.02);scene.add(shadow);
  }
  for(let i=-6;i<=6;i++){
    const x=1.9*i;
    box(x,3,-11,1.85,7+rand()*6,2,0x110d31);
    for(let j=0;j<14;j++)box(x+(rand()-.5)*1.1,rand()*7,-9.95,.46,.21,.04,rand()<.5?0xffbf82:0x5b81e4);
  }
  // Tram rail and illuminated shop fronts either side of a deep alley.
  for(const dir of [-1,1]){
    const x=dir*2.8;
    box(x,2.8,-4.9,3.95,6,2.45,0x150f2b);
    box(x,1.15,-3.65,3.9,1.98,.06,dir===1?0xb45245:0x05649a);
    for(let j=-3;j<=3;j++){
      box(x+j*.53,1.11,-3.58,.46,1.79,.08,dir===1?0xffb064:0x49def7);
      box(x+j*.53,.65,-3.51,.485,.78,.06,dir===1?0x884765:0x064680);
      box(x+j*.53,1.86,-3.51,.485,.13,.06,0x342044);
      box(x+j*.53,2.26,-3.41,.53,.23,.69,j%2?0xce1c4d:0xf38c7d).rotation.x=-.29;
    }
    box(x,1.04,-3.47,4,.056,.12,0x2c1944);
    box(x,2.09,-3.05,4,.031,.05,0xffcca0);
    box(x,2.77,-3.6,3.87,.88,.34,0x31204c);
    sign(dir*2.24,2.76,-3.39,2.43,.57,dir===1?"喫茶  星":"BLUE • 24","#241c46",dir===1?"#ffe395":"#67faff");
    sign(dir*.97,3.51,-3.12,.43,1.54,dir===1?"夜カフェ":"ホテル",dir===1?"#fc346d":"#1632c2","#fff4d1");
    light(dir*1.04,3.13,-3,2.53,dir===1?0xff237e:0x007aff);
    for(let j=0;j<5;j++){
      const lx=dir*(1.13+j*.58);
      const lamp=new G.Mesh(new G.SphereGeometry(.13,14,12),mat(dir===1?0xff9c51:0xff5479));
      lamp.position.set(lx,1.86,-3.1);lamp.scale.y=1.37;scene.add(lamp);
      box(lx,2.04,-3.1,.11,.053,.1,0x421933);box(lx,1.68,-3.1,.105,.044,.1,0x421933);
      light(lx,1.85,-2.92,.87,0xff743e);
    }
    for(let j=0;j<3;j++)box(dir*(.78+j*.44),.35,-1.93,.058,.7,.05,0x181a44);
    box(dir*1.26,.63,-1.93,1.07,.041,.05,0x302551);
    box(dir*1.26,.666,-1.93,1.07,.01,.05,0x929fee);
  }
  box(0,.039,-1.84,10,.076,.22,0x777396);
  for(let i=0;i<19;i++)box((i-9)*.29,.01,-1.35,.14,.002,.052,0xffb856);
  for(let i=0;i<42;i++){
    const x=rand()*6-3, y=1+rand()*2;
    light(x,y,-4-rand()*3,.29+rand()*.6,rand()<.5?0x5abaff:0xffad5e);
  }

  const count=2300, a=new G.BufferAttribute(new Float32Array(count*6),3);
  const geo=new G.BufferGeometry();geo.setAttribute("position",a);
  const streaks=new G.LineSegments(geo,new G.LineBasicMaterial({color:0xb7e1ff,transparent:true,opacity:.46,depthWrite:false}));
  streaks.frustumCulled=false;scene.add(streaks);
  const drops=Array.from({length:count},()=>[rand()*9-4.5,rand()*6,rand()*6-5,rand()*4+5]);
  const pool=new G.RingGeometry(.9,1,16);
  const rings=Array.from({length:65},()=>{
    const m=new G.Mesh(pool,new G.MeshBasicMaterial({color:0xc3deff,transparent:true,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.set(rand()*4-2,.012,rand()*2.3-1.44);scene.add(m);
    return {m,phase:rand()};
  });
  return (t:number,wind:number)=>{
    drops.forEach(([ox,oy,z,v],i)=>{
      const y=6-((oy+t*v)%6), slant=.14+.65*wind;
      const x=ox-y*slant+2*wind;
      const length=(y<2.1&&z*z+x*x<.5&&t<T_GUST_END)?0:.014*v;
      a.setXYZ(i*2,x,y,z);a.setXYZ(i*2+1,x+slant*length,y-length,z);
    });
    a.needsUpdate=true;
    for(const {m,phase} of rings){
      const p=(phase+t*1.87)%1;m.scale.setScalar(.008+p*.103);m.material.opacity=.59*(1-p);
    }
  };
}
const T_GUST_END=T.byId("gust")!.start+.39;
