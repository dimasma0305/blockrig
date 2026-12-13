import * as THREE from "three";

// https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter#LockedToPart
/**
 * BlockRig extra. Replay the same instant from an offset camera. A world
 * field may wrap by whole tile widths. A local shower must stay still.
 * Supply a frame-pure draw(camera) callback for the precipitation only.
 * Always put the field back in its original view before drawing the frame.
 */
export function auditWeather(root,camera,draw,{area=46,local=false}={}){
  if(!Number.isFinite(area) || area<=0) throw new RangeError("Expected positive weather tile size");
  const issues=[];
  let particles=0,drift=0;
  const capture=()=>{
    draw(camera);
    root.updateWorldMatrix(true,true);
    const rows=[];
    for(const name of ["Rain","Snow"]){
      const layer=root.getObjectByName(name);
      if(!layer?.visible) continue;
      const {position,alpha}=layer.geometry.attributes, step=name==="Rain"?2:1;
      const stride=step*Math.max(1,Math.ceil(position.count/(128*step)));
      for(let i=0;i<position.count;i+=stride){
        const point=new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(layer.matrixWorld);
        if(![point.x,point.y,point.z,alpha.getX(i)].every(Number.isFinite)){
          issues.push({kind:"weather-invalid",who:name,what:"particle "+i});
          break;
        }
        rows.push(point);
      }
    }
    return rows;
  };
  const from=camera.position.clone();
  const delta=d=>local ? d : d-area*Math.round(d/area);
  try{
    const a=capture();
    camera.position.add(new THREE.Vector3(.11*area,.62,-.07*area));
    camera.updateWorldMatrix(true,false);
    const b=capture();
    particles=a.length;
    if(a.length!==b.length) issues.push({kind:"weather-invalid",who:"Weather",what:"particle count"});
    for(let i=0;i<Math.min(a.length,b.length);i++){
      const d=b[i].sub(a[i]);
      drift=Math.max(drift,Math.hypot(delta(d.x),d.y,delta(d.z)));
    }
    if(drift>.002) issues.push({kind:"weather-tracking",who:local?"shower":"weather",what:"camera",amount:+drift.toFixed(4)});
  }finally{
    camera.position.copy(from);
    camera.updateWorldMatrix(true,false);
    draw(camera);
    root.updateWorldMatrix(true,true);
  }
  return {issues,local,particles,drift};
}
