import * as G from "three";
import data from "./physics-bake.json";
import type {Aurora} from "../world/Aurora";
import type {hat} from "../world/Workshop";

export function winterPhysics(park:Aurora){
  const {ice,seat}=data;
  const caps:Record<string,{start:number;offsets:number[][]}>=data.caps;
  const geo=new G.BufferGeometry();
  geo.setAttribute("position",new G.Float32BufferAttribute(seat.positions,3));
  geo.setIndex(seat.indices);
  geo.computeVertexNormals();
  const cushion=new G.Mesh(geo,park.seatBox.material);
  cushion.castShadow=cushion.receiveShadow=true;
  const powder=new G.InstancedMesh(new G.IcosahedronGeometry(1,0),
    new G.MeshStandardMaterial({color:0xe1faff,roughness:.29,emissive:0x689abb}),
    ice.contacts.length*ice.grains.length);
  powder.frustumCulled=false;
  park.root.add(cushion);
  const matrix=new G.Matrix4();
  function update(enabled:boolean,id:string,frame:number,cap:ReturnType<typeof hat>){
    const seated=enabled&&["spark","lap","flex"].includes(id);
    // Keep the uncompressed envelope for conservative pose and staging checks.
    park.seatBox.layers.set(seated?5:0);
    cushion.visible=seated;
    const delta=new G.Vector3(),track=enabled&&caps[id];
    if(track){
      const {offsets,start}=track;
      const x=Math.min(offsets.length-1,Math.max(0,(frame-start)/2)),i=Math.floor(x);
      delta.fromArray(offsets[i]).lerp(new G.Vector3().fromArray(offsets[i+1]??offsets[i]),x-i);
    }
    cap.bend(delta);
    powder.count=0;
    if(enabled)for(const contact of ice.contacts){
      const tick=frame-contact.frame;
      if(id!==contact.id||tick<0||tick>=ice.grains[0].path.length)continue;
      for(const {path,radius} of ice.grains){
        const [x,y,z]=path[tick],r=radius*Math.min(1,(path.length-1-tick)/10,(tick+1)/3);
        matrix.makeScale(r,r,r).setPosition(contact.x+contact.side*x,y+.012,contact.z+z+.23);
        powder.setMatrixAt(powder.count++,matrix);
      }
    }
    powder.instanceMatrix.needsUpdate=true;
    powder.visible=powder.count>0;
  }
  return {update,powder,dispose(){
    park.root.remove(cushion);
    geo.dispose();powder.geometry.dispose();powder.material.dispose();powder.dispose();
  }};
}
