import * as THREE from "three";
import {appDevice, type CutDirection} from "blockrig/video";
import type {Person} from "../cast/characters";

// The phone is held at a posed wrist. Its lens follows the featured actor.
// Local bright points enter the existing bloom pass without flashing the frame.
export function makePhones(fans:Person[]){
  const root=new THREE.Group();
  const lens=new THREE.MeshStandardMaterial({color:"#172130",metalness:.55,roughness:.26});
  const glass=new THREE.SphereGeometry(.07,12,8);
  const phones=fans.map((fan,i)=>{
    const phone=appDevice("iphone",null,{px:96,color:["#abc7ec","#f9bc65","#a768a9","#485592"][i%4]});
    const camera=new THREE.Mesh(glass,lens);
    camera.position.set(.17,.46,-.08);
    const light=new THREE.Mesh(glass,new THREE.MeshBasicMaterial({color:"#bfe2ff"}));
    light.position.set(.02,.46,-.085);
    phone.add(camera,light);
    root.add(phone);
    return {fan,phone,light};
  });
  function update(plan:CutDirection,local:number,lead:Person){
    root.visible=plan.crowd && !plan.authored && !plan.locked;
    if(!root.visible) return;
    const target=lead.rig.jointPosition("Neck");
    phones.forEach(({fan,phone,light},i)=>{
      phone.visible=fan.rig.object.visible;
      if(!phone.visible) return;
      phone.position.copy(fan.rig.jointPosition("RightHand")).y+=.55;
      phone.lookAt(phone.position.clone().multiplyScalar(2).sub(target));
      let flash=0;
      plan.shutters.forEach((t,j)=>{
        if(j%phones.length===i) flash=Math.max(flash,Math.exp(-(((local-t)/.06)**2)));
      });
      light.material.color.setRGB(.25+flash*22,.33+flash*26,.4+flash*32);
      light.scale.setScalar(.6+flash*1.4);
    });
  }
  function dispose(){
    root.traverse(o=>{
      if(o instanceof THREE.Mesh){
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
  return {root,update,dispose};
}
