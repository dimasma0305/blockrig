// BlockRig extra. Sample a mounted mesh in the head's own coordinate frame.
// Roblox faces -Z. A nearer point therefore has a smaller Z in this view.
import * as THREE from "three";

const images = new WeakMap();
function pixels(map) {
  const image = map?.image;
  if (!image?.width || !image.height) return null;
  if (image.data?.length === image.width * image.height * 4) return image;
  if (images.has(image)) return images.get(image);
  if (typeof document === "undefined") return null;
  let result = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(512, image.width);
    canvas.height = Math.min(512, image.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    result = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch { /* cross-origin images may not be readable */ }
  images.set(image, result);
  return result;
}

// Full-face Decals often have uneven transparent padding. Ignore stray pixels
// at the edges and measure the ink from the top down, as createFace draws it.
const decalBands = new WeakMap();
export function decalBand(image) {
  if (decalBands.has(image)) return decalBands.get(image);
  const px = pixels({image});
  if (!px) return null;
  const counts = new Uint32Array(px.height);
  let total = 0;
  for (let y=0; y<px.height; y++) {
    for (let x=0; x<px.width; x++) {
      if (px.data[(y*px.width+x)*4+3] >= 32) total++;
    }
    counts[y] = total;
  }
  if (!total) return null;
  const row = q => (counts.findIndex(n => n >= total*q)+.5)/px.height;
  const band = { top: row(.02), bottom: row(.98) };
  decalBands.set(image,band);
  return band;
}

// UVs are interpolated on the triangles, not sampled at vertices. A face accessory
// can cover the entire head even when the only opaque pixels are two tiny eyes.
export function alphaTest(mesh) {
  const { map, alphaTest } = mesh.material ?? {}, px = pixels(map);
  if (!px) return null;
  const limit = 255 * Math.max(.04, alphaTest || 0);
  return (u, v) => {
    const x = Math.max(0, Math.min(px.width - 1, Math.floor(u * px.width)));
    const y = Math.max(0, Math.min(px.height - 1, Math.floor((map.flipY ? 1-v : v) * px.height)));
    return px.data[(y * px.width + x) * 4 + 3] >= limit;
  };
}

export const grid = 56;
export function depthGrid(mesh, box, blush, lift = 0) {
  mesh.updateMatrix();
  const { position, uv } = mesh.geometry.attributes, index = mesh.geometry.index;
  const opaque = uv && alphaTest(mesh);
  const map = mesh.material?.map, px = blush && uv && pixels(map);
  const dx = grid / (box.max.x-box.min.x), dy = grid / (box.max.y-box.min.y);
  const points = new Float32Array(position.count * 3), p = new THREE.Vector3();
  for (let i=0; i<position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
    points[i*3] = (p.x-box.min.x)*dx-.5;
    points[i*3+1] = (p.y+lift-box.min.y)*dy-.5;
    points[i*3+2] = p.z;
  }
  const z = new Float32Array(grid*grid).fill(Infinity);
  for (let i=0; i+2<(index?.count ?? position.count); i+=3) {
    const a=index ? index.getX(i) : i, b=index ? index.getX(i+1) : i+1, c=index ? index.getX(i+2) : i+2;
    const ax=points[3*a], ay=points[3*a+1], bx=points[3*b], by=points[3*b+1], cx=points[3*c], cy=points[3*c+1];
    const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if (Math.abs(d)<1e-8) continue;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))), x1=Math.min(grid-1,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))), y1=Math.min(grid-1,Math.floor(Math.max(ay,by,cy)));
    for (let y=y0; y<=y1; y++) for (let x=x0; x<=x1; x++) {
      const r=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d;
      const s=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d, t=1-r-s;
      if (r<0 || s<0 || t<0) continue;
      const at=y*grid+x, depth=r*points[3*a+2]+s*points[3*b+2]+t*points[3*c+2];
      if (depth>=z[at]) continue;
      if (opaque && !opaque(r*uv.getX(a)+s*uv.getX(b)+t*uv.getX(c), r*uv.getY(a)+s*uv.getY(b)+t*uv.getY(c))) continue;
      if (px) {
        const u=r*uv.getX(a)+s*uv.getX(b)+t*uv.getX(c), v=r*uv.getY(a)+s*uv.getY(b)+t*uv.getY(c);
        const col=Math.min(px.width-1,Math.max(0,Math.floor(u*px.width)));
        const row=Math.min(px.height-1,Math.max(0,Math.floor((map.flipY ? 1-v : v)*px.height)));
        const i=4*(row*px.width+col), red=px.data[i], green=px.data[i+1], blue=px.data[i+2];
        blush[at] = red>125 && red-green>38 && blue>=green*.93 && red>blue ? 1 : 0;
      }
      z[at]=depth;
    }
  }
  return z;
}

// Restrict landmark inference to the two cheek/eye columns. Exclude centre
// mouths and peripheral decoration. Percentiles resist isolated sticker pixels.
export function eyeBand(depth, head, overlay = false) {
  const rows = [];
  for (let i=0; i<depth.length; i++) {
    const x=Math.abs((i%grid+.5)/grid-.5), y=(Math.floor(i/grid)+.5)/grid;
    if (x<.09 || x>.365 || y<(overlay ? .16 : .34) || y>.71) continue;
    if (Number.isFinite(depth[i]) && depth[i] <= head[i]+.015) rows.push(y);
  }
  if (!rows.length) return null;
  const pick = f => rows[Math.floor((rows.length-1)*f)];
  return { low: pick(.08), middle: pick(.5), high: pick(.92) };
}
