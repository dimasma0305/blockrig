import * as G from "three";
import type {AnimeActor} from "blockrig/anime";
import {T} from "./story";
import {performanceFor,ramp,pulse} from "./acting";
import {reactionMarks} from "./reactions";
import {parasol} from "./parasol";
import {street} from "./street";
const V=G.Vector3;
const {sin,cos}=Math;

export function stage(canvas:HTMLCanvasElement, actor:AnimeActor){
  const renderer=new G.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  const scene=new G.Scene(),camera=new G.PerspectiveCamera(37,T.WIDTH/T.HEIGHT,.025,55);
  const rain=street(scene);
  const key=new G.DirectionalLight(0xffe0d7,1.43);
  key.position.set(-2,3,4);
  const rim=new G.DirectionalLight(0x73cfff,.74);
  rim.position.set(2,1,-3);
  scene.add(actor.root,key,rim,new G.HemisphereLight(0xc5cdff,0xff95b3,.68));
  const canopy=parasol(), rod=new G.Group();
  scene.add(canopy,rod);
  function tube(radius:number,height:number,y:number,color:number){
    const obj=new G.Mesh(new G.CylinderGeometry(radius,radius,height,18),new G.MeshStandardMaterial({color,roughness:.3}));
    obj.position.y=y;rod.add(obj);return obj;
  }
  const shaft=tube(.008,1,.5,0x4a3642);
  tube(.015,.184,-.021,0x982031);
  for(const y of [-.11,.07])tube(.017,.014,y,0xffbf58);
  tube(.012,.024,.085,0xffdb9e);
  const button=new G.Mesh(new G.SphereGeometry(.012,18,12),new G.MeshStandardMaterial({color:0xffb441}));
  button.position.set(.005,.043,.014);rod.add(button);
  const at=(id:string)=>T.byId(id)!.start;
  const gust=at("gust"), pop=at("pop");
  const performance=performanceFor(actor);
  const marks=reactionMarks(scene);
  function direct(t:number){
    const w=t-pop;
    const beat=performance(t);
    const {morphs,wind,jolt,recoil,track,shockFace,glance,stare,cheer,bluff,wink,proud,confident,dismay,whine,slump,nod,tremble}=beat;
    const lift=.012*sin(4*t)+.054*nod-.061*jolt+.023*stare-.069*slump;
    const left=.9*cheer+.38*proud+.92*wind+.67*shockFace+.77*bluff+.94*wink+.21*dismay;
    rod.rotation.set(-.205+.13*wind,.03,.022*sin(5*t)-.194+.32*wind+.275*ramp(w,-1,.1));
    const wrist=rod.quaternion.clone().multiply(new G.Quaternion().setFromEuler(new G.Euler(0,-Math.PI/2,Math.PI/2,"ZYX")));
    actor.pose({
      bones:{
        spine:[.032*sin(4*t)-.16*wind+.105*recoil-.14*slump,.08*sin(t*2.7)+.11*wind,-.22*wind+.09*cheer-.1*wink+.095*slump],
        chest:[.042*proud+.02*cos(t*4)-.12*slump,.064*sin(t*3)-.12*bluff,.06*proud-.062*dismay],
        head:[.063*proud-.195*nod+.285*track-.31*glance-.184*jolt+.098*recoil+.092*whine-.087*slump,
          .05*sin(t*2)+.37*track-.49*glance-.08*wink+.11*slump,
          .068*sin(t*3)+.225*cheer-.217*bluff+.24*wink-.165*glance+.09*stare-.13*shockFace+.148*slump+tremble],
        leftEye:[-.12*glance+.066*track,.075*track-.145*glance+.088*slump,0],
        rightEye:[-.12*glance+.066*track,.075*track-.145*glance+.088*slump,0],
        leftUpperLeg:[0,0,-.086],rightUpperLeg:[0,0,.086],
        leftFoot:[0,.09,.086],rightFoot:[0,-.12,-.086],
      },
      grips:{right:1,left:.08+.75*shockFace+.72*wink+.41*dismay},
      reaches:{
        right:{target:new V(-.232+.035*wind-.009*ramp(w,-1,.5),1.25+lift-.105*wind+.004*glance,.291-.078*wind),
          pole:new V(-.45,-1,-.74),orientation:wrist},
        left:{target:new V(.242+.044*left-.139*shockFace-.068*wink+.095*dismay,.947+.562*Math.min(1,left)-.1*slump,.116+.13*left+.124*dismay),
          pole:new V(.55,-1,-.22)}
      },
      morphs
    });
    return beat;
  }
  const hair=actor.bakeSprings(T.TOTAL_FRAMES,T.FPS,direct);
  const draw=(frame:number,collide:boolean)=>{
    const t=frame/T.FPS,{shot,local,p}=T.shotAt(t);
    const beat=direct(t);hair(t);
    const d=t-gust, w=t-pop, release=Math.max(0,d-.39);
    const wind=ramp(d,0,.45)-ramp(d,.55,1.67);
    const grip=actor.point("rightHand",new V(.068,-.029,-.003));
    const top=actor.point("head",new V(0,.064,0));
    rod.position.copy(grip);
    button.scale.setScalar(1-.59*pulse(w,.1,.082));
    shaft.scale.y=.916-.68*ramp(w,.13,.47);
    shaft.position.y=shaft.scale.y/2;
    canopy.position.copy(rod.localToWorld(new V(0,shaft.scale.y,0)));
    canopy.quaternion.copy(rod.quaternion);
    canopy.rotateY(.15*sin(3*t));
    canopy.visible=d<1.8||w>.49;
    if(release&&w<0){
      canopy.position.add(new V(.32*release+1.58*release**2,.79*release,-.18*release));
      canopy.rotateZ(-3*release);canopy.rotateY(7*release);
    }
    const size=w>0?.158*(ramp(w,.49,.64)+.32*pulse(w,.656,.058)):1;
    canopy.scale.setScalar(Math.max(.001,size));
    const look=top.clone();
    let roll=0, x=0, y=0, z=0;
    switch(shot.id){
      case "boast":look.x-=.018;look.y-=.185; x=.28-.39*p;y=1.54+.11*p;z=2.49-.33*p;break;
      case "gust":look.y=1.16+.16*wind;x=-.38+.51*p;y=1.04;z=4.1+.24*wind;roll=-.128*wind;break;
      case "shock":look.y-=.04;look.x+=.018;x=.11-.21*p;y=1.54;z=1.24-.26*ramp(local,0,.17)+.063*beat.recoil;roll=.079*beat.recoil;break;
      case "spare":look.x-=.031;look.y-=.085;x=-.21+.34*p;y=1.72;z=1.48-.25*p;break;
      case "pop":look.x-=.12;look.y-=.21;x=-.04;y=1.62;z=2.13-.14*pulse(w,.66,.15);break;
      default:{
        const close=ramp(t-beat.hand,-.095,.098);
        look.x-=.132-.116*close;look.y-=.13-.09*close;
        x=-.02+.136*close;y=1.63+.024*close;z=1.88-.835*close+.075*beat.slump;
        roll=.044*beat.slump;break;
      }
    }
    camera.position.set(x,y,z); camera.lookAt(look);camera.rotateZ(roll);camera.updateMatrixWorld();
    rain(t,wind);
    marks(t,top,camera,beat);
    if(collide){
      const issues:{kind:string,who:string,what:string}[]=[];
      const face=top.clone().project(camera);
      if(!Number.isFinite(face.y)||Math.abs(face.x)>.88||face.y<-.23||face.y>.91)issues.push({kind:"portrait",who:"Mina",what:"face outside safe area"});
      const finger=actor.point("rightMiddleProximal");
      if(rod.position.distanceTo(finger)>.049)issues.push({kind:"grip",who:"Mina",what:"handle too far from fingers"});
      if(w>.65 && t<beat.hand-.095 && canopy.position.clone().project(camera).x<-.79)issues.push({kind:"portrait",who:"Mina",what:"backup out of frame"});
      console.log("COLLIDE "+JSON.stringify({frame,shot:shot.id,issues}));
    }
    renderer.render(scene,camera);
  };
  return {draw,dispose(){scene.traverse(o=>{
    if(o instanceof G.Mesh||o instanceof G.LineSegments){
      o.geometry.dispose();
      for(const m of [o.material].flat()){m.map?.dispose();m.dispose()}
    }
  });renderer.dispose()}};
}
