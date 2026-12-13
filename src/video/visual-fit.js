import * as THREE from "three";
import { alphaTest, decalBand, depthGrid, eyeBand, grid } from "./face-samples.js";
import { refineArms } from "./visual-pose.js";

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function bounds(mesh) {
  mesh.updateMatrix();
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix);
}

/** BlockRig extra. Fit a classic Head.face decal to the mounted head, in neck space.
 * https://create.roblox.com/docs/reference/engine/classes/Decal
 * A cylindrical approximation for rounded heads. Pass a full-face source image
 * to centre the visible ink below the fringe. Omit it for a paired mouth. */
export function faceDecalFit(rig, image) {
  const box = bounds(rig.parts.Head), size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.z) * .525;
  const height = size.y*.9;
  let y = center.y + size.y*.025;
  const band = image && decalBand(image);
  if (band && band.bottom-band.top>.2) {
    // Keep the lowest ink above the rounded chin and limit the displacement
    // to 12% of head height. Leave opaque and edge-to-edge plates in place.
    const shift = center.y-size.y*.075 + height*((band.top+band.bottom)/2-.5) - y;
    const chin = box.min.y+size.y*.16 + height*(band.bottom-.5);
    if (chin<y) y = Math.max(chin,y+clamp(shift,-size.y*.12,size.y*.12));
  }
  return { arc: 2*Math.asin(Math.sin(1.125)*size.x*.525/radius), radius, height, y };
}

// Test both eye columns at several heights. Translate the depth grid, rather
// than moving the actual hair during the search. Depth excludes rear strands.
function coverage(depth, head, rows, offset) {
  let total = 0, hidden = 0;
  for (const y of rows) for (let x=0; x<grid; x++) {
    const d = Math.abs((x+.5)/grid-.5);
    if (d<.09 || d>.32) continue;
    const k=y*grid+x, z=head[k];
    if (!Number.isFinite(z)) continue;
    total++;
    if (depth[k-grid*offset] < z) hidden++;
  }
  return hidden / Math.max(1,total);
}

// Avoid stacking a blush sticker on pink ink already painted on BOTH cheeks.
// Only consider the intended sticker band, below the eyes, away from the mouth.
function paintedCheeks(mask, target) {
  const hits = [0,0];
  for (let i=0; i<mask.length; i++) {
    const x=(i%grid+.5)/grid-.5, y=(Math.floor(i/grid)+.5)/grid;
    if (mask[i] && Math.abs(x)>.125 && Math.abs(x)<.36 && Math.abs(y-target)<.09) hits[+(x>0)]++;
  }
  return Math.min(...hits)>=10;
}

/** BlockRig extra. Prepare once after Humanoid:AddAccessory, before capturing
 * followThrough rest transforms. All fits are relative to Roblox's existing welds.
 * https://create.roblox.com/docs/reference/engine/classes/Humanoid#AddAccessory
 * Call update after animation and camera placement, including on a seek. */
export function createVisualRefiner(rig, {
  hair = [], headwear = [], faces = {}, cheeks = [], apply = true,
  maxLift = .25, maxCheekShift = .35, maxTurn = .42, locks = [],
} = {}) {
  const box = bounds(rig.parts.Head), size = box.getSize(new THREE.Vector3());
  if (!(size.x>0 && size.y>0 && size.z>0)) throw new Error("Visual refinement needs a non-empty Head mesh");
  const center = box.getCenter(new THREE.Vector3()), head = depthGrid(rig.parts.Head, box);
  const locked = new Set(locks), overlays = new Set(cheeks);
  const stats = { accessories: [], cheeks: Object.create(null), issues: [] };
  const bands = new Map(), expressions = new Map(), shifts = new Map(), rest = new Map();
  const masks = new Map(), suppressed = new Map(), rows = new Set();
  const sample = (mesh) => {
    if (mesh.parent !== rig.head) throw new Error("Expected a head-mounted face");
    if (mesh.material?.map && !alphaTest(mesh)) return null;
    if (!bands.has(mesh)) {
      const mask = new Uint8Array(grid*grid);
      bands.set(mesh, eyeBand(depthGrid(mesh, box, mask), head, overlays.has(mesh)));
      masks.set(mesh, mask);
    }
    return bands.get(mesh);
  };
  for (const [name, set] of Object.entries(faces)) {
    const base = set.find(m => !overlays.has(m));
    if (!base) continue;
    const band = sample(base);
    if (!band) { stats.issues.push(name + ": unreadable face"); continue; }
    expressions.set(name, band);
    const mid = clamp(band.middle, .43, .55);
    for (const dy of [-.035, .015, .07]) rows.add(Math.floor((mid+dy)*grid));
    for (const cheek of set.filter(m => overlays.has(m))) {
      if (!rest.has(cheek)) rest.set(cheek,cheek.position.y);
      const ink = sample(cheek);
      if (!ink) { stats.issues.push(name + ": unreadable overlay"); continue; }
      const target = clamp(band.low - .078 - (ink.high-ink.middle), .215, .4);
      if (apply && !locked.has(cheek) && paintedCheeks(masks.get(base), target)) {
        if (!suppressed.has(name)) suppressed.set(name, []);
        suppressed.get(name).push(cheek);
        stats.cheeks[name] = { before: 0, shift: 0, after: 0, painted: true };
        continue;
      }
      const requested = (target-ink.middle)*size.y;
      const limit = Math.max(0,maxCheekShift)*size.y;
      const delta = apply && !locked.has(cheek) ? clamp(requested,-limit,limit) : 0;
      if (!shifts.has(name)) shifts.set(name,new Map());
      // A curved sticker can disappear into the chin after a vertical move.
      // Re-sample the resulting visible ink before accepting the adjustment.
      const moved = delta ? eyeBand(depthGrid(cheek,box,null,delta),head,true) : ink;
      const before = Math.abs(requested), error = moved ? Math.abs(target-moved.middle)*size.y : Infinity;
      const after = Math.min(before,error);
      const shift = error<before ? delta : 0;
      shifts.get(name).set(cheek,shift);
      stats.cheeks[name] = { before, shift, after };
      if (after > .015*size.y) stats.issues.push(name + ": cheek clearance");
    }
  }
  if (!rows.size) for (const f of [.44,.5,.56]) rows.add(Math.floor(grid*f));
  const items = new Set();
  function mount(mesh) {
    if (items.has(mesh)) return;
    if (mesh.parent !== rig.head) throw new Error("Expected a head-mounted accessory");
    items.add(mesh);
    const depth = depthGrid(mesh, box);
    const limit = Math.floor(grid * clamp(maxLift,0,.32));
    const before = coverage(depth,head,rows,0);
    const bottom = headwear.includes(mesh) ? (bounds(mesh).min.y-box.min.y)/size.y : null;
    const unreadable = mesh.material?.map && !alphaTest(mesh);
    if (unreadable) stats.issues.push(mesh.name + ": unreadable texture");
    let shift = 0;
    if (apply && !locked.has(mesh) && !unreadable) {
      if (before > .035) {
        let best = before;
        for (let n=1; n<=limit; n++) {
          const score = coverage(depth,head,rows,n);
          if (score < best) { shift=n; best=score; }
          if (best<=.015) break;
        }
        // Side locks can graze the edge of the sample region. Avoid floating
        // hair when the lift buys less than one column of clearance.
        if (before-best < 1/26 && best>.035) shift=0;
      } else if (bottom !== null) {
        // Seat crown pieces. Long veils, back bows and face accessories can
        // intentionally hang below the crown and should keep their weld.
        if (bottom>.55 && (bottom<.74 || bottom>1)) shift=clamp(Math.round((.86-bottom)*grid),-limit,limit);
      }
    }
    if (coverage(depth,head,rows,shift)>before) shift=0;
    mesh.position.y += shift*size.y/grid;
    mesh.updateMatrix();
    const after = coverage(depth,head,rows,shift);
    stats.accessories.push({ name: mesh.name, before, shift: shift*size.y/grid, after });
    if (after>.035) stats.issues.push(mesh.name + ": eye coverage");
    if (bottom !== null && bottom>.55 && (bottom+shift/grid>1 || bottom+shift/grid<.74))
      stats.issues.push(mesh.name + ": crown clearance");
  }
  for (const mesh of [...hair,...headwear]) mount(mesh);
  const context = { rig, center, size, apply, maxTurn, items };
  return {
    fit: stats,
    // Late wardrobe swaps in the Sandbox share the same head and eye samples.
    addHair: mount,
    // Expressions can share one sticker mesh. Restore its mounted position
    // before applying the expression's correction, even after a reverse seek.
    expression(name) {
      for (const [mesh, y] of rest) {
        mesh.position.y = y + (shifts.get(name)?.get(mesh) ?? 0);
        mesh.updateMatrix();
      }
      context.band = expressions.get(name);
      return suppressed.get(name) ?? [];
    },
    update(camera, options = {}) { return refineArms(context, camera, options); },
  };
}
