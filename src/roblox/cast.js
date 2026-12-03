// Load what fetchRoblox downloaded (its cast.json) into ready-to-use three.js data: dynamic heads, hair and face
// accessories, clothing templates, body bundles and Roblox's default avatar, maps and props, decals, animation clips.
// Works anywhere: give it how to read a file (bytes) and an image.
//
//   const rb = await loadRobloxCast({ bytes: (p) => fetchBytes("/assets/" + p), image: (p) => loadImage("/assets/" + p) });
//   rb.bodies.blocky, rb.hair.heroHair, rb.clothing.heroShirt, rb.maps.propLaptop, rb.decals.poster1, rb.animations.animWalk
import * as THREE from "three";
import { parseMesh } from "../mesh.js";
import { parseRbxm } from "../rbxm.js";
import { keyframeSequenceToClip, robloxClip } from "../keyframes.js";
import { describeUnion } from "../csg.js";

/**
 * Many catalog face accessories paint a face plate in the skin tone they were made for: measure it (a "#rrggbb", or
 * null for a face without a plate), so a character can wear the face on the skin it was made for, as players do.
 * Needs a 2D canvas (a browser); elsewhere it returns null.
 */
export function facePlate(img) {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d"); if (!g) return null; g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, cv.width, cv.height).data, light = []; let opaque = 0;
  for (let i = 0; i < px.length; i += 16) { // every 4th texel is plenty
    if (px[i + 3] < 200) continue; opaque++;
    const r = px[i], gg = px[i + 1], b = px[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    if (mx > 150 && (mx - mn) / mx < 0.42 && r >= b) light.push([r, gg, b]); // skin tones, white to tan
  }
  if (light.length <= opaque * 0.25) return null; // a few highlights, not a plate
  const med = (k) => light.map((v) => v[k]).sort((x, y) => x - y)[light.length >> 1];
  return "#" + [med(0), med(1), med(2)].map((v) => v.toString(16).padStart(2, "0")).join("");
}

/**
 * A face accessory is a shell around the whole head, a little larger than it: where its plate is bare skin, the
 * shell pokes out through the hair (hair is modelled around the head, not around the shell). The character wears the
 * plate's skin (see facePlate), so the plate's skin texels are made transparent: the shell keeps only what is painted
 * on it (eyes, brows, mouth, blush) and the head under it shows, covered by the hair like Roblox draws it.
 * Returns a canvas (or the image unchanged without a 2D canvas or a plate).
 */
export function clearPlate(img, plate, tolerance = 26) {
  if (!plate || typeof document === "undefined") return img;
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d"); if (!g) return img; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height), px = d.data, n = parseInt(plate.slice(1), 16);
  const pr = (n >> 16) & 255, pg = (n >> 8) & 255, pb = n & 255;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const e = Math.max(Math.abs(px[i] - pr), Math.abs(px[i + 1] - pg), Math.abs(px[i + 2] - pb));
    if (e <= tolerance) px[i + 3] = 0; // bare plate: the head shows
    else if (e <= tolerance * 2) px[i + 3] = Math.min(px[i + 3], Math.round(255 * (e - tolerance) / tolerance)); // soft edge
  }
  g.putImageData(d, 0, 0);
  return cv;
}

/**
 * @param {{ bytes: (path: string) => Promise<Uint8Array>, image: (path: string) => Promise<any>, cast?: object|string, decodeUnion?: (bytes: Uint8Array) => any }} io
 *   bytes / image read a file by its cast.json path (relative to the assets folder); cast: the parsed cast.json, or its
 *   path (default "roblox/cast.json"); decodeUnion: turns a union asset into a mesh (blockrig's union decoder)
 */
export async function loadRobloxCast({ bytes, image, cast = "roblox/cast.json", decodeUnion = (b) => describeUnion(parseRbxm(b)) } = {}) {
  if (typeof cast === "string") cast = JSON.parse(new TextDecoder().decode(await bytes(cast)));
  const texture = async (p) => { if (!p) return null; const t = new THREE.Texture(await image(p)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; return t; };
  const out = { heads: {}, hair: {}, faces: {}, clothing: {}, maps: {}, decals: {}, animations: {}, bodies: {} };
  await Promise.all(Object.entries(cast).map(async ([name, c]) => {
    if (c.kind === "head") {
      let mood = null;
      if (c.mood) { try { mood = keyframeSequenceToClip(parseRbxm(await bytes(c.mood))); } catch { mood = null; } }
      out.heads[name] = { mesh: parseMesh(await bytes(c.mesh)), map: await texture(c.texture), size: c.size, attachments: c.attachments, mood };
    } else if (c.kind === "map") {
      // maps and props: a missing or odd mesh, image or union is skipped (drawn as its box), never an error
      const meshes = {}, images = {}, unions = {};
      await Promise.all([
        ...Object.entries(c.meshes ?? {}).map(async ([id, f]) => { try { meshes[id] = parseMesh(await bytes(f)); } catch { /* old or odd mesh */ } }),
        ...Object.entries(c.images ?? {}).map(async ([id, f]) => { try { images[id] = await image(f); } catch { /* not an image */ } }),
        ...Object.entries(c.unions ?? {}).map(async ([id, f]) => { if (!decodeUnion) return; try { unions[id] = decodeUnion(await bytes(f)); } catch { /* a version we can't decode */ } }),
      ]);
      out.maps[name] = { data: JSON.parse(new TextDecoder().decode(await bytes(c.data))), meshes, images, unions };
    } else if (c.kind === "shirt" || c.kind === "pants") out.clothing[name] = await image(c.template);
    else if (c.kind === "face") {
      const img = await image(c.texture), plate = facePlate(img), t = new THREE.Texture(clearPlate(img, plate)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true;
      out.faces[name] = { mesh: parseMesh(await bytes(c.mesh)), map: t, attachment: c.attachment, plate, scale: c.scale, offset: c.offset };
    } else if (c.kind === "decal") out.decals[name] = await image(c.image);
    else if (c.kind === "animation") out.animations[name] = robloxClip(parseRbxm(await bytes(c.file)), { name, loop: c.loop, speed: c.speed, priority: c.priority });
    else if (c.kind === "body") {
      const parts = {};
      await Promise.all(Object.entries(c.parts).map(async ([n, p]) => { const map = await texture(p.texture); parts[n] = { mesh: parseMesh(await bytes(p.mesh)), size: p.size, attachments: p.attachments, ...(map ? { map } : {}) }; }));
      const body = { parts, default: !!c.default };
      if (c.head) body.head = { mesh: parseMesh(await bytes(c.head.mesh)), size: c.head.size, attachments: c.head.attachments, face: c.head.face ? await image(c.head.face) : null };
      if (c.composite) body.composite = Object.fromEntries(await Promise.all(Object.entries(c.composite).map(async ([n, f]) => [n, parseMesh(await bytes(f))])));
      out.bodies[name] = body;
    } else out.hair[name] = { mesh: parseMesh(await bytes(c.mesh)), map: await texture(c.texture), attachment: c.attachment, scale: c.scale, offset: c.offset };
  }));
  return out;
}
