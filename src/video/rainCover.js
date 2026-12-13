// https://create.roblox.com/docs/workspace/raycasting
// ParticleEmitter does not define collisions. For visual rain we approximate
// the first hit along the fall by testing only the upper faces of world boxes.
import * as THREE from "three";

/**
 * BlockRig extra. Clear and rebuild after posing. Index horizontal surfaces by
 * where rain through them would reach world Y=0, including the wind slant.
 * Each cell contains just the nearby canopies, so a drop never scans the cast.
 */
export function rainCover() {
  const surfaces = [], cells = new Map(), box = new THREE.Box3();
  let slope;
  const cell = n => Math.floor(n / 4);
  function roof(x,z,width,depth,y) {
    if (![x,z,width,depth,y].every(Number.isFinite) || width<=0 || depth<=0)
      throw new RangeError("Expected a finite roof and positive dimensions");
    surfaces.push({left:x-width/2,right:x+width/2,near:z-depth/2,far:z+depth/2,y});
    slope = undefined;
  }
  function object(o) {
    if (!o.visible) return;
    o.updateWorldMatrix(true,false);
    box.setFromObject(o);
    const {min,max} = box;
    if (max.x>min.x && max.z>min.z)
      roof((min.x+max.x)*.5,(min.z+max.z)*.5,max.x-min.x,max.z-min.z,max.y);
  }
  function actor(rig) {
    if (!rig.object.visible) return;
    for (const name of ["Head","UpperTorso","Torso","LeftUpperArm","RightUpperArm","Left Arm","Right Arm"]) {
      if (rig.parts[name]) object(rig.parts[name]);
    }
  }
  function prepare(dx) {
    if (slope === dx) return;
    if (!Number.isFinite(dx)) throw new RangeError("Expected finite precipitation slope");
    slope = dx;
    cells.clear();
    for (const s of surfaces) {
      const left = cell(s.left + slope*s.y), right = cell(s.right + slope*s.y);
      const near = cell(s.near), far = cell(s.far);
      for (let z=near;z<=far;z++) {
        let row = cells.get(z);
        if (!row) cells.set(z,row=new Map());
        for (let x=left;x<=right;x++) {
          let list = row.get(x);
          if (!list) row.set(x,list=[]);
          list.push(s);
        }
      }
    }
  }
  // x,z are the landing point if nothing interrupts the fall.
  function height(x,z,floor=0) {
    if (slope===undefined) prepare(0);
    const at = x+slope*floor;
    const list = cells.get(cell(z))?.get(cell(at));
    let result = floor;
    if (list) for (const s of list) {
      if (s.y<=result || z<s.near || z>s.far) continue;
      const hit = at-slope*s.y;
      if (hit>=s.left && hit<=s.right) result = s.y;
    }
    return result;
  }
  return { roof, object, actor, prepare, height, clear() {
    surfaces.length=0; cells.clear(); slope=undefined;
  }};
}
