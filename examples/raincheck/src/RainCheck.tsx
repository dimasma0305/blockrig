import {useLayoutEffect, useRef, useState} from "react";
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from "remotion";
import {Soundtrack} from "blockrig/remotion";
import {animeMorphPlugin,loadAnimeAvatar} from "blockrig/anime";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {VRMLoaderPlugin} from "@pixiv/three-vrm";
import {T} from "./story";
import {stage} from "./stage";

export function RainCheck({collide=false}:{collide?:boolean}){
  const frame=useCurrentFrame(), canvas=useRef<HTMLCanvasElement>(null);
  const [handle]=useState(()=>delayRender("Loading Mina and baking hair"));
  const [play,setPlay]=useState<ReturnType<typeof stage>>();
  useLayoutEffect(()=>{
    let disposed=false, scene:ReturnType<typeof stage>|undefined;
    const loader=new GLTFLoader().register(animeMorphPlugin).register(p=>new VRMLoaderPlugin(p));
    loadAnimeAvatar(loader,staticFile("cc0/rain.vrm")).then(actor=>{
      if(disposed)return;
      scene=stage(canvas.current!,actor);
      setPlay(scene);
    }).catch(cancelRender);
    return ()=>{disposed=true;scene?.dispose()};
  },[]);
  useLayoutEffect(()=>{
    if(play){
      play.draw(frame,collide);
      continueRender(handle);
    }
  },[frame,play,collide,handle]);
  const time=frame/T.FPS, cap=T.captionAt(time);
  const {shot}=T.shotAt(time);
  const appear=cap?Math.min(1,(time-cap.start)*12):0;
  return <AbsoluteFill style={{background:"#121732"}}>
    <canvas ref={canvas} width={T.WIDTH} height={T.HEIGHT}/>
    <AbsoluteFill style={{background:"radial-gradient(ellipse at center,transparent 52%,rgba(15,5,38,.32))"}}/>
    {cap && shot.narration && <div style={{position:"absolute",top:shot.id==="palm"?"81%":"69%",width:"100%",textAlign:"center",
      lineHeight:1.07,fontFamily:"Arial, sans-serif",fontWeight:1000,fontSize:cap.text.length>16?82:96,
      WebkitTextStroke:"22px #140d23",paintOrder:"stroke fill",textShadow:"1px 13px 0 #140d23",
      transform:`scale(${.88+.12*appear+.045*Math.sin(appear*Math.PI)})`}}>
      {cap.text.split(" ").map((word,i)=><span key={i} style={{color:cap.highlight && cap.highlight.replace(/[^A-Z]/g,"")===word.replace(/[^A-Z]/g,"")?"#ffe16a":"white"}}>{word} </span>)}
    </div>}
    <Soundtrack timeline={T}/>
  </AbsoluteFill>;
}
