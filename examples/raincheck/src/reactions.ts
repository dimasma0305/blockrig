import * as G from "three";
import type {performanceFor} from "./acting";

// Original inked punctuation in the camera-facing plane of the posed head.
export function reactionMarks(scene:G.Scene){
  const make=(shape:G.Shape,color:number,stroke:number)=>{
    const root=new G.Group();
    const geo=new G.ShapeGeometry(shape);
    for(const [tint,scale] of [[0x281839,stroke],[color,1]]){
      const part=new G.Mesh(geo,new G.MeshBasicMaterial({color:tint,depthTest:false,depthWrite:false,transparent:true}));
      part.renderOrder=scale===1?102:101;
      part.scale.setScalar(scale);root.add(part);
    }
    scene.add(root);return root;
  };
  const star=new G.Shape();
  star.moveTo(0,1);
  for(const [x,y] of [[.125,.17],[.74,0],[.125,-.17],[0,-1],[-.125,-.17],[-.74,0],[-.125,.17]])star.lineTo(x,y);
  const sparkle=[make(star,0xffdd53,1.22),make(star,0xfffbdb,1.24),make(star,0xffdb4e,1.22)];
  const slash=new G.Shape();
  slash.moveTo(-.16,-1);slash.lineTo(-.39,.98);slash.lineTo(.33,1.02);slash.lineTo(.1,-1);
  const flares=[make(slash,0xffde46,1.21),make(slash,0xfff0af,1.23),make(slash,0xffde46,1.21)];
  const bead=new G.Shape();
  bead.moveTo(0,1.1);bead.bezierCurveTo(-.03,.74,-.74,-.1,-.54,-.61);
  bead.bezierCurveTo(-.32,-1.19,.59,-1.04,.58,-.39);
  bead.quadraticCurveTo(.57,.08,0,1.1);
  const sweat=make(bead,0x78dafc,1.13);
  const shine=new G.Mesh(new G.CircleGeometry(1,14),new G.MeshBasicMaterial({color:0xffffff,depthTest:false,depthWrite:false,transparent:true}));
  shine.position.set(-.26,-.21,.001);shine.scale.set(.1,.21,1);shine.rotation.z=-.26;shine.renderOrder=103;
  sweat.add(shine);
  return (t:number,head:G.Vector3,cam:G.Camera,beat:ReturnType<ReturnType<typeof performanceFor>>)=>{
    function place(m:G.Group,x:number,y:number,size:number,spin:number){
      m.visible=size>.002;
      if(!m.visible)return;
      m.position.set(x,y,0).applyQuaternion(cam.quaternion).add(head);
      m.quaternion.copy(cam.quaternion);m.rotateZ(spin);
      m.scale.setScalar(size);
    }
    const joy=beat.cheer+beat.wink;
    sparkle.forEach((m,i)=>{
      const oscillation=Math.sin(t*11+i*1.8);
      place(m,[.128,.183,-.146][i],[.059,.005,.078][i]+oscillation*.012,joy*(.029+.012*oscillation),.19*oscillation);
    });
    flares.forEach((m,i)=>{
      const a=.19+i*.54;
      place(m,.155*Math.sin(a),.143*Math.cos(a)+.014, (.036+.005*(i===1?1:0))*(beat.shockFace+beat.stare+.25*beat.recoil),-a);
    });
    const worried=beat.bluff*.88+beat.dismay;
    place(sweat,.102,.042-.044*beat.slump+.009*Math.cos(6*t),.028*worried,.19);
  };
}
