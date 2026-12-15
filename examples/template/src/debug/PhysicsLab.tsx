import {useEffect,useMemo,useState} from "react";
import {AbsoluteFill,cancelRender,continueRender,delayRender,staticFile,useCurrentFrame} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {useThree} from "@react-three/fiber";
import * as T from "three";
import {createRig} from "blockrig";
import {beveledBox} from "blockrig/video";
import {applyPhysics,applyRagdoll,applySurface,sampleWater,windAt,type PhysicsClip,type WaterClip,type WindField} from "blockrig/physics";

type Demo={
  title:string;caption:string;clip:PhysicsClip;actor?:string;water?:WaterClip;wind?:WindField;
  shapes:{id:string;size?:[number,number,number];radius?:number;anchored?:boolean}[];
  links?:{a:string;b:string;type:string}[];
};
let pending:Promise<Demo[]>|undefined;
const gold="#ffad37",mint="#52e2c6",pink="#ff5c66",ink="#102037";
function stage(demo:Demo){
  const root=new T.Group();
  function add(geometry:T.BufferGeometry,color:string,x=0,y=0,z=0,group=root){
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.42,metalness:.15}));
    mesh.position.set(x,y,z);
    mesh.receiveShadow=mesh.castShadow=true;
    group.add(mesh);
    return mesh;
  }
  add(beveledBox(12.12,.07,6.12,.03),mint,0,-.34);
  add(beveledBox(12,.31,6,.075),"#344b64",0,-.155);
  const grid=new T.GridHelper(12,24,"#8ca2be","#52677c");
  grid.scale.z=.5;grid.position.y=.001;root.add(grid);
  const bindings:Record<string,T.Group>={};
  const props=demo.shapes;
  for(const [i,s] of props.entries()){
    const group=bindings[s.id]=new T.Group();
    root.add(group);
    const color=s.anchored?"#abc7dd":s.id.startsWith("tile")?mint:
      s.id.startsWith("weight")?gold:["soft","low","dense"].includes(s.id)?pink:
      ["light","lead","high","load","ball","drop"].includes(s.id)?gold:[gold,mint,pink][i%3];
    if(s.size){
      const [w,h,d]=s.size;
      add(beveledBox(w,h,d,Math.min(.075,w*.14,h*.14,d*.14)),color,0,0,0,group);
      if(h>3&&!s.anchored){
        for(const dy of [-.37,.37])add(new T.BoxGeometry(w+.009,.064,d+.009),ink,0,h*dy,0,group);
      }
    }else if(s.radius){
      add(new T.SphereGeometry(s.radius,36,24),color,0,0,0,group);
      if(!s.anchored){
        const ring=add(new T.TorusGeometry(s.radius-.012,.026,10,48),ink,0,0,0,group);
        ring.rotation.y=1.08;
      }
    }
  }
  const lines=(demo.links??[]).filter(l=>!l.type.startsWith("Hinge")).map(link=>{
    const mesh=add(new T.BufferGeometry(),link.type.startsWith("Spring")?gold:"#eef9ff");
    return (t:number)=>{
      const a=bindings[link.a].position,b=bindings[link.b].position;
      const curve=new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>{
        const point=a.clone().lerp(b,i/64),phase=i*Math.PI/4;
        if(link.type.startsWith("Spring"))point.add(new T.Vector3(.14*Math.sin(phase),0,.14*Math.cos(phase)));
        else point.x-=Math.max(0,3.3-a.distanceTo(b))*.52*Math.sin(i*Math.PI/64);
        return point;
      }));
      mesh.geometry.dispose();
      mesh.geometry=new T.TubeGeometry(curve,72,.026,6);
    };
  });
  const surfaces=Object.keys(demo.clip.surfaces).map(id=>{
    const mesh=add(new T.BufferGeometry(),id==="flag"?pink:mint);
    mesh.material.side=T.DoubleSide;
    return (t:number)=>applySurface(demo.clip,id,t,mesh.geometry);
  });
  const rig=demo.actor?createRig({body:{skin:"#ffdb9b",shirt:mint,pants:"#374666",shoes:ink},shadows:true}):null;
  if(rig)root.add(rig.object);
  const water=demo.water;
  if(water){
    const {grid:[nx,nz],cell,origin}=water;
    const geo=new T.PlaneGeometry(nx*cell,nz*cell,nx,nz);
    geo.rotateX(-Math.PI/2);
    const surface=add(geo,"#34b6ef");
    surface.material.transparent=true;surface.material.opacity=.72;surface.material.side=T.DoubleSide;
    const edge=add(new T.PlaneGeometry(nx*cell,1,nx,1),"#339ac2",0,0,-origin[2]);
    edge.material.transparent=true;edge.material.opacity=.32;
    surfaces.push(t=>{
      const p=geo.attributes.position;
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
        const x=origin[0]+cell*i,z=origin[2]+cell*j;
        const h=sampleWater(water,t,[x,origin[1],z])!.height;
        p.setY(i+j*(nx+1),h);
        if(j===nz){
          edge.geometry.attributes.position.setY(i,h);
          edge.geometry.attributes.position.setY(i+nx+1,0);
        }
      }
      p.needsUpdate=edge.geometry.attributes.position.needsUpdate=true;
      geo.computeVertexNormals();
      return geo;
    });
  }
  const streaks=demo.wind?Array.from({length:48},(_,i)=>{
    const line=add(new T.BoxGeometry(.45,.016,.014),mint);
    line.castShadow=false;
    return (t:number)=>{
      const x=((i*1.471+7*t)%12)-6;
      const [,y,z]=windAt(demo.wind!,t,[x,1,i%4]);
      line.position.set(x,.4+(i*37%49)*.087+y,(i%5-2)*.9+z);
    };
  }):[];
  return {root,sample(t:number){
    applyPhysics(demo.clip,t,bindings);
    if(rig)applyRagdoll(rig,demo.actor!,demo.clip,t);
    for(const update of [...lines,...surfaces,...streaks])update(t);
  },dispose(){
    rig?.dispose();
    root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.GridHelper){
      o.geometry.dispose();
      for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();
    }});
  }};
}

function Scene({demo,t}:{demo:Demo;t:number}){
  const {camera}=useThree();
  const lab=useMemo(()=>stage(demo),[demo]);
  useEffect(()=>()=>lab.dispose(),[lab]);
  camera.position.set(4.5-.42*t,7.1,19.2);
  camera.lookAt(0,2.05,0);
  lab.sample(t);
  return <>
    <hemisphereLight args={["#e2efff","#87728e",1.48]} />
    <directionalLight position={[-4,9,6]} intensity={2.55} castShadow shadow-mapSize={[1024,1024]}
      shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-bias={-.0004}/>
    <directionalLight position={[5,5,-6]} color="#9defff" intensity={2.4}/>
    <primitive object={lab.root}/>
  </>;
}

export function PhysicsLab(){
  const [data,setData]=useState<Demo[]>();
  const [handle]=useState(()=>delayRender("Loading baked physics examples"));
  useEffect(()=>{
    pending??=fetch(staticFile("physics-lab.json")).then(r=>{
      if(!r.ok)throw Error("Run npm run physics before opening PhysicsLab");
      return r.json();
    });
    pending.then(rows=>{setData(rows);continueRender(handle);}).catch(cancelRender);
  },[handle]);
  const frame=useCurrentFrame(),index=Math.floor(frame/90),t=frame%90/30;
  if(!data)return null;
  const demo=data[index];
  return <AbsoluteFill style={{background:"radial-gradient(ellipse at 54% 45%, #233958, #091222 81%)",fontFamily:"Arial",color:"#f7fbff"}}>
    <ThreeCanvas width={1280} height={800} shadows dpr={1} gl={{antialias:true,preserveDrawingBuffer:true,outputColorSpace:T.SRGBColorSpace}} camera={{fov:31}}>
      <Scene demo={demo} t={t}/>
    </ThreeCanvas>
    <div style={{position:"absolute",top:48,left:60,fontSize:18,fontWeight:700,letterSpacing:4,color:mint}}>BLOCKRIG　 /　 PHYSICS LAB</div>
    <div style={{position:"absolute",top:80,left:57,fontSize:53,fontWeight:700,letterSpacing:-1.8}}>{demo.title}</div>
    <div style={{position:"absolute",top:52,right:60,font:"bold 23px Consolas",color:"#c9d9e9"}}>0{index+1} / 09</div>
    <div style={{position:"absolute",bottom:64,left:60,fontSize:26,color:"#dae7f6"}}>{demo.caption}</div>
    <div style={{position:"absolute",left:60,right:60,bottom:37,display:"flex",gap:8}}>
      {data.map((d,i)=><div key={d.title} style={{flex:1,height:4,background:"#344961"}}><div style={{height:"100%",width:(i<index?100:i===index?100*t/3:0)+"%",background:mint}}/></div>)}
    </div>
  </AbsoluteFill>;
}
