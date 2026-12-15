// BlockRig extra. Oriented part bounds following WorldRoot:GetPartBoundsInBox.
// https://create.roblox.com/docs/reference/engine/classes/WorldRoot#GetPartBoundsInBox
// https://create.roblox.com/docs/reference/engine/classes/BasePart#Size
import * as THREE from "three";
import {cframeToMatrix} from "../cframe.js";
import {solidBoxes} from "./obstacles.js";
import {limbTargets} from "./limb.js";

const vec=()=>new THREE.Vector3();
function bounds(matrix,half,info){
  const center=vec().setFromMatrixPosition(matrix);
  const axes=[0,1,2].map(i=>vec().setFromMatrixColumn(matrix,i));
  const faces=axes.map((a,i)=>vec().crossVectors(a,axes[(i+1)%3]));
  const edges=axes.map((a,i)=>a.multiplyScalar(half.getComponent(i)));
  const size=vec();
  for(const e of edges)size.add(vec().set(Math.abs(e.x),Math.abs(e.y),Math.abs(e.z)));
  const box=new THREE.Box3(center.clone().sub(size),center.clone().add(size));
  return {center,box,edges,faces,...info};
}

function parts(actor){
  const {rig}=actor;
  rig.object.updateWorldMatrix(true,true);
  const list=rig.body.parts.map(({bone,center,size})=>{
    const bind=rig.body.bind.find(b=>b.name===bone);
    const m=rig.bones[bone].matrixWorld.clone().multiply(cframeToMatrix(bind).invert())
      .multiply(new THREE.Matrix4().makeTranslation(...center));
    return bounds(m,vec().fromArray(size).multiplyScalar(.5),{actor,part:bone});
  });
  const head=rig.headBounds();
  if(!head.isEmpty()){
    const p=head.getCenter(vec());
    list.push(bounds(rig.head.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(p.x,p.y,p.z)),
      head.getSize(vec()).multiplyScalar(.5),{actor,part:"Head"}));
  }
  return list;
}

const radius=(b,n)=>Math.abs(b.edges[0].dot(n))+Math.abs(b.edges[1].dot(n))+Math.abs(b.edges[2].dot(n));
// Separating axes: both sets of face normals and the nine edge crosses.
// Keep the shallowest translation out of B, including full containment.
function overlap(a,b,slop){
  const diff=a.center.clone().sub(b.center), normal=vec();
  let depth=Infinity;
  function test(axis){
    const len=axis.length();
    if(len<1e-10)return true;
    const side=diff.dot(axis);
    const amount=(radius(a,axis)+radius(b,axis)-Math.abs(side))/len;
    if(amount<=slop)return false;
    if(amount<depth){depth=amount;normal.copy(axis).multiplyScalar((side<0?-1:1)/len);}
    return true;
  }
  if(!a.faces.every(test)||!b.faces.every(test))return null;
  const cross=vec();
  for(const u of a.edges)for(const v of b.edges)if(!test(cross.crossVectors(u,v)))return null;
  return Number.isFinite(depth)?{normal,depth}:null;
}

function label(o){
  for(let n=o;n;n=n.parent)if(n.userData.label||n.name||n.userData.asset)return n.userData.label||n.name||n.userData.asset;
  return o.type;
}

// Try one change at a time and rescan all affected contacts. Never exchange
// one collision for another. The budget is measured from this frame's input.
function resolve(actors,all,scan,state,fixed,budget,locked){
  const initial=all.map(list=>list.map(b=>b.center));
  const key=h=>[actors.indexOf(h.a.actor),h.a.part,h.b.actor?actors.indexOf(h.b.actor):"s"+h.b.index,h.b.part].join("\0");
  const first=state.hits;
  for(let pass=0;pass<6;pass++){
    const depths=new Map();
    for(const hit of state.hits)depths.set(key(hit),Math.max(depths.get(key(hit))??0,hit.depth));
    let changed=false;
    const ordered=state.hits.slice().sort((a,b)=>b.depth-a.depth);
    outer:for(const hit of ordered)for(const side of [1,-1]){
      const body=side===1?hit.a:hit.b;
      if(!body.actor)continue;
      const {actor,part}=body, {rig,name}=actor, root=rig.object;
      const i=actors.indexOf(actor), old=all[i], targets=limbTargets(rig);
      const effectors=rig.ikControls.filter(c=>c.enabled && c.weight>0 && c.target)
        .map(c=>rig.bodyAttachments[c.endEffector]?.part ?? c.endEffector);
      const n=hit.normal.clone().multiplyScalar(side);
      const trial=(apply,undo)=>{
        apply();
        all[i]=parts(actor);
        if(all[i].every((p,k)=>p.center.distanceTo(initial[i][k])<=budget+1e-6)){
          const next=scan();
          if(next.hits.every(h=>depths.has(key(h)) && h.depth<=depths.get(key(h))+1e-6) &&
            !next.hits.some(h=>key(h)===key(hit) && h.depth>=hit.depth-.001)){
            state=next;
            changed=true;
            return true;
          }
        }
        undo();
        root.updateMatrixWorld(true);
        all[i]=old;
        return false;
      };
      const limb=/^(Left|Right)(?:Upper|Lower| )?(Hand|Arm|Foot|Leg)$/.exec(part);
      const contact=root.userData.contact;
      if(limb){
        const arm=/Arm|Hand/.test(part), end=limb[1]+(arm?"Hand":"Foot");
        const joint=rig.rigType==="R6"?part:limb[1]+(arm?"UpperArm":"UpperLeg");
        const chain=old.filter(p=>p.part.startsWith(limb[1]) && (arm?/Arm|Hand/:/Leg|Foot/).test(p.part));
        const planted=!arm && contact && !contact.seated && chain.some(p=>p.box.min.y<=contact.ground+.05);
        if(!targets[end] && !planted && !chain.some(p=>effectors.includes(p.part)||locked?.(name,p.part))){
          const pivot=rig.bones[joint], saved=pivot.quaternion.clone();
          const lever=body.center.clone().sub(pivot.getWorldPosition(vec()));
          const axis=vec().crossVectors(lever,n);
          if(axis.lengthSq()>1e-8){
            const angle=Math.min(.32,(hit.depth+.003)/axis.length());
            axis.normalize().applyQuaternion(pivot.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
            for(const factor of [1,.65,.35]){
              const turn=new THREE.Quaternion().setFromAxisAngle(axis,angle*factor);
              if(trial(()=>pivot.quaternion.premultiply(turn),()=>pivot.quaternion.copy(saved)))break outer;
            }
          }
        }
      }
      // Preserve planted and seated roots, POV locks and authored IK contacts.
      if(contact?.seated || contact?.plants?.length || effectors.length || Object.keys(targets).length ||
        old.some(p=>locked?.(name,p.part)))continue;
      // groundRig anchors an ankle height. Align a tilted sole to the same
      // horizontal support without disturbing a gait plant or hand target.
      if(contact && part.endsWith("Foot") && !hit.b.actor && n.y>.999 &&
          Math.abs(hit.b.box.max.y-contact.ground)<.001 && hit.depth<=budget){
        const saved=root.position.clone(), goal=root.getWorldPosition(vec());
        goal.y+=hit.depth;
        if(trial(()=>root.position.copy(root.parent?root.parent.worldToLocal(goal):goal),()=>root.position.copy(saved)))break outer;
      }
      const flat=n.setY(0), fraction=flat.length();
      if(fraction<.5)continue;
      const offset=flat.normalize().multiplyScalar(Math.min(budget,(hit.depth+.003)/fraction));
      const saved=root.position.clone(), goal=root.getWorldPosition(vec()).add(offset);
      if(trial(()=>root.position.copy(root.parent?root.parent.worldToLocal(goal):goal),()=>root.position.copy(saved))){
        if(contact){contact.x+=offset.x;contact.z+=offset.z;}
        break outer;
      }
    }
    if(!changed || !state.hits.length)break;
  }
  for(const h of first)if(!state.hits.some(t=>key(t)===key(h)))fixed.push(h.issue);
  return state;
}

/**
 * BlockRig extra. Inspect posed R6/R15 body part bounds against other actors and
 * solid scene objects. Call after posing and IK, before taking motion samples.
 * Distances are world studs. allow(hit) identifies intentional contact.
 * Emit the result as body in the staging row. Each fixed entry describes a
 * cleared pair, each issue a residual overlap. Re-pose before every frame.
 * Bounds exclude accessories and loose clothing. Use separate solid boxes
 * for concave furniture. maxMove bounds displacement of part centres.
 * @param {{name:string,rig:import("../index.js").Rig}[]} people
 * @param {{solids?: THREE.Object3D[], boxes?: import("./index.js").SolidBox[],
 * tolerance?:number, fix?:boolean, maxMove?:number,
 * allow?:(hit:import("./index.js").BodyClip)=>boolean,
 * locked?:(who:string,part:string)=>boolean}} [options]
 */
export function guardBodies(people,{solids=[],boxes=[],tolerance=.05,fix=true,maxMove=.35,allow,locked}={}){
  if(![tolerance,maxMove].every(n=>Number.isFinite(n)&&n>=0))throw new RangeError("Invalid body clearance");
  const actors=people.filter(a=>a.rig.object.visible);
  const all=actors.map(parts);
  const region=new THREE.Box3();
  for(const list of all)for(const part of list)region.union(part.box);
  region.expandByScalar(maxMove);
  const world=[];
  const scene=solidBoxes(solids,{instances:true,minSize:0,skip:o=>actors.some(a=>o===a.rig.object)});
  for(const b of [...boxes,...scene])if(region.intersectsBox(b.box))
    world.push(bounds(b.matrix,b.half,{index:world.length,object:b.name||label(b.owner)}));
  const scan=()=>{
    const hits=[],contacts=[];
    function check(a,b){
      if(!a.box.intersectsBox(b.box))return;
      const hit=overlap(a,b,tolerance);
      if(!hit)return;
      const other=b.actor?.name, object=b.object;
      const issue={kind:"body-clip",who:a.actor.name,part:a.part,
        what:a.part+" / "+(b.actor?other+"."+b.part:object),
        ...(b.actor?{other,otherPart:b.part}:{object}),amount:+hit.depth.toFixed(5)};
      if(allow?.(issue))contacts.push(issue);
      else hits.push({a,b,issue,...hit});
    }
    for(const [i,list] of all.entries())for(const a of list){
      for(const b of world)check(a,b);
      for(let j=i+1;j<all.length;j++)for(const b of all[j])check(a,b);
    }
    return {hits,contacts};
  };
  const checked=all.reduce((sum,list)=>sum+list.length,0);
  let state=scan();
  const fixed=[];
  if(fix && maxMove>0 && state.hits.length)
    state=resolve(actors,all,scan,state,fixed,maxMove,locked);
  return {checked,solids:world.length,fixed,contacts:state.contacts,issues:state.hits.map(h=>h.issue)};
}
