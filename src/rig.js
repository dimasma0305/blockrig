// BlockRig: an R15 character rig for three.js that wears Roblox-format layered clothing and accessories.
import * as THREE from "three";
import { cframeToMatrix, matrixToCFrame } from "./cframe.js";
import { HEAD_ATTACHMENTS } from "./skeleton.js";
import { buildBody } from "./body.js";
import { lodIndices } from "./mesh.js";
import { parseFacs, facsBoneOffsets, FACE_CONTROLS } from "./facs.js";
import { fitLayer, cageMap } from "./wrap.js";
import { occluder, mergeOccluders, triangleCoverage } from "./hsr.js";
import { solvePosition, applyPole, solveRotation, solveLookAt } from "./ik.js";
import { buildBodyFromParts, defaultBodyAttachments, templateUVs, regionSlices, paintRegion, clothingLayers, compositeRegion, COMPOSITE_SIZE, colorHex, BODY_REGION, R15_JOINT_OF, TEMPLATE_SIZE, T_SHIRT_RECT } from "./avatar.js";

const REV = parseInt(THREE.REVISION, 10);
const LEGACY_SKINNING_FLAG = REV < 129; // r128 and older need material.skinning = true
const HEAD_H = 1.2, HEAD_R = 0.6; // Roblox classic head: 1.2 studs across (face accessories are made to sit just outside it)
// The classic head's top and bottom edges are rounded with a radius of about 0.29 studs: measured from catalog face
// accessories made as shells around it (three creators agree: r = 0.60 at the middle, 0.56 at |y| = 0.45, 0.49 at
// |y| = 0.55). A tighter rounding makes the head poke through those shells near the edges.
export const HEAD_CORNER = 0.29;
/** How far face accessories (FaceCenterAttachment shells) are lifted off the head, in studs, so their flat facets never dip into it. */
export const FACE_LIFT = 0.03;
// textures BlockRig made itself (dispose() frees only these); a WeakSet because old three.js textures have no userData
const OWN_TEXTURES = new WeakSet();

// Look up constants that exist only in some three.js versions at run time. A static `THREE.sRGBEncoding`
// (removed in r162) or `THREE.SRGBColorSpace` (added in r152) breaks bundlers that check named imports.
const threeConst = (name) => THREE[name];
export function setSRGB(tex) {
  const srgb = threeConst("SRGBColorSpace");
  if ("colorSpace" in tex && srgb) tex.colorSpace = srgb;
  else tex.encoding = threeConst("sRGBEncoding");
  return tex;
}

/** Load a texture for a Roblox mesh (Roblox UVs start at the top-left, so flipY is off). */
export function loadRobloxTexture(url, loader = new THREE.TextureLoader()) {
  const t = loader.load(url);
  t.flipY = false;
  return setSRGB(t);
}

function material(opts, skinned) {
  const o = Object.assign({ roughness: 0.9, metalness: 0 }, opts);
  if (skinned && LEGACY_SKINNING_FLAG) o.skinning = true;
  return new THREE.MeshStandardMaterial(o);
}

function outlineMaterial(width, skinned) {
  const o = { color: 0x0b0708, side: THREE.BackSide };
  if (skinned && LEGACY_SKINNING_FLAG) o.skinning = true;
  const m = new THREE.MeshBasicMaterial(o); m.userData.blockrigOutline = true;
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => `blockrig-outline-${width}-${skinned}`;
  return m;
}

/** Classic block head: a barrel with rounded rims. UV u = 0.5 is on -Z, the face side. */
export function headGeometry(height = HEAD_H, radius = HEAD_R, corner = HEAD_CORNER) {
  const c = Math.min(corner, radius, height / 2), hh = height / 2, pts = [new THREE.Vector2(0.001, -hh)];
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); pts.push(new THREE.Vector2(radius - c + Math.cos(a) * c, -hh + c + Math.sin(a) * c)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); pts.push(new THREE.Vector2(radius - c + Math.cos(a) * c, hh - c + Math.sin(a) * c)); }
  pts.push(new THREE.Vector2(0.001, hh));
  const g = new THREE.LatheGeometry(pts, 32), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) + hh) / height);
  return g;
}

/** Wrap a flat face decal (image or canvas) onto the front half of the head without stretching it. */
export function faceTexture(image, skin = "#f6dcc0", target = null) {
  if (typeof document === "undefined" && !target) return null;
  const W = 1024, H = 512, cv = target || document.createElement("canvas");
  if (!target) { cv.width = W; cv.height = H; }
  const g = cv.getContext("2d"); g.fillStyle = skin; g.fillRect(0, 0, W, H);
  if (image) {
    const half = W / 4;
    for (let x = -half; x < half; x++) {
      const th = (x / half) * (Math.PI / 2), sx = (0.5 - 0.5 * Math.sin(th)) * image.width;
      const sw = Math.max(0.5, (Math.cos(th) * image.width * Math.PI) / (4 * half));
      g.drawImage(image, sx, 0, sw, image.height, W / 2 + x, 0, 1.2, H);
    }
  }
  if (target) return null;
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; OWN_TEXTURES.add(t); return setSRGB(t);
}

/**
 * A face decal for any head (e.g. a downloaded avatar): a curved strip in front of the head that shows a
 * createFace() canvas. Head space: origin at the neck, Y up, the face looks towards -Z.
 * @param {object} face a createFace() controller
 * @param {{ radius?: number, height?: number, arc?: number, y?: number, segments?: number }} [o]
 */
export function createFaceDecal(face, { radius = 0.63, height = 1.2, arc = Math.PI * 0.95, y = 0.6, segments = 24 } = {}) {
  const g = new THREE.CylinderGeometry(radius, radius, height, segments, 1, true, Math.PI - arc / 2, arc);
  g.translate(0, y, 0);
  const tex = new THREE.CanvasTexture(face.canvas); setSRGB(tex); tex.anisotropy = 8; OWN_TEXTURES.add(tex);
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.04, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(g, mat); mesh.name = "FaceDecal"; mesh.renderOrder = 2;
  face.onChange(() => { tex.needsUpdate = true; });
  return mesh;
}

// a three.js BufferGeometry as the parsed-mesh shape BlockRig builds from
export function meshFromGeometry(geometry) {
  const g = geometry, n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  const indices = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  return { positions: Float32Array.from(g.attributes.position.array), normals: Float32Array.from(g.attributes.normal.array),
    uvs: g.attributes.uv ? Float32Array.from(g.attributes.uv.array) : new Float32Array(n * 2), indices, vertexCount: n, faceCount: indices.length / 3, lods: [0, indices.length / 3] };
}
function geometryFromMesh(mesh, { lod = 0, skinned = false } = {}) {
  if (mesh && mesh.isBufferGeometry) mesh = meshFromGeometry(mesh);
  const g = new THREE.BufferGeometry();
  // copies: geometry is scaled, moved and (for dynamic heads) deformed in place, and a parsed mesh may be
  // shared by several rigs
  g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(mesh.positions), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(mesh.normals), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(Float32Array.from(mesh.uvs), 2));
  if (skinned) {
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(mesh.skinIndex, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(mesh.skinWeight, 4));
  }
  // a few real meshes carry non-finite vertices (an old v3 hair had one NaN): drop the triangles that use them and
  // park the vertices at the origin, so bounds, normals and shading stay finite (Roblox simply does not draw them)
  let idx = lodIndices(mesh, lod);
  const pa = g.attributes.position.array, bad = new Set();
  for (let i = 0; i < pa.length; i += 3) if (!Number.isFinite(pa[i]) || !Number.isFinite(pa[i + 1]) || !Number.isFinite(pa[i + 2])) { bad.add(i / 3); pa[i] = pa[i + 1] = pa[i + 2] = 0; }
  if (bad.size) {
    const keep = [];
    for (let t = 0; t < idx.length; t += 3) if (!bad.has(idx[t]) && !bad.has(idx[t + 1]) && !bad.has(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    idx = Uint32Array.from(keep);
  }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  // some meshes carry no normals (all zero, e.g. Draco-compressed v7 files without a NORMAL attribute): compute
  // them, as Roblox does, or the surface renders black
  const n = mesh.normals;
  let any = false; for (let i = 0; i < n.length && !any; i++) if (n[i] !== 0) any = true;
  if (!any) g.computeVertexNormals();
  else { // some exports store unit-less normals (lengths 0.3..1.7): Roblox shades with normalised ones, so do the same
    const na = g.attributes.normal.array;
    for (let i = 0; i < na.length; i += 3) { const l = Math.hypot(na[i], na[i + 1], na[i + 2]); if (l > 1e-8 && Math.abs(l - 1) > 1e-4) { na[i] /= l; na[i + 1] /= l; na[i + 2] /= l; } }
  }
  return g;
}

// one blocky part: a box (optionally tapered towards the bottom), with an R6 hand/shoe band in another colour
function partMesh(p, mats) {
  const [w, h, d] = p.size, g = new THREE.BoxGeometry(w, h, d, 1, p.hand || p.shoe ? 2 : 1, 1);
  if (p.taper && p.taper !== 1) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) a.setX(i, a.getX(i) * p.taper); g.computeVertexNormals(); }
  g.translate(p.center[0], p.center[1], p.center[2]);
  const mesh = new THREE.Mesh(g, mats[p.kind]);
  mesh.name = p.bone;
  if (p.hand || p.shoe) { // R6 limbs: colour the bottom band as a hand or a shoe
    const band = p.hand ? mats.skin : mats.shoes, by = p.center[1] - h / 2 + (p.hand || p.shoe);
    const bg = new THREE.BoxGeometry(w * 1.002, p.hand || p.shoe, d * 1.002); bg.translate(p.center[0], by - (p.hand || p.shoe) / 2, p.center[2]);
    mesh.add(new THREE.Mesh(bg, band));
  }
  return mesh;
}

// a body MeshPart: the mesh is fitted to the part's Size by its bounding box and centred on the part, as
// MeshParts render
/** Smooth vertex normals: every vertex at a position gets the area-weighted average of the faces around it. */
function smoothNormals(g) {
  const pos = g.attributes.position, idx = g.index ? g.index.array : null, n = pos.count, acc = new Map(), keyOf = new Array(n);
  const key = (i) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  for (let i = 0; i < n; i++) { keyOf[i] = key(i); if (!acc.has(keyOf[i])) acc.set(keyOf[i], new THREE.Vector3()); }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tris = idx ? idx.length / 3 : n / 3;
  for (let t = 0; t < tris; t++) {
    const i0 = idx ? idx[t * 3] : t * 3, i1 = idx ? idx[t * 3 + 1] : t * 3 + 1, i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1).sub(a); c.fromBufferAttribute(pos, i2).sub(a); b.cross(c); // length = 2 x area
    acc.get(keyOf[i0]).add(b); acc.get(keyOf[i1]).add(b); acc.get(keyOf[i2]).add(b);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = acc.get(keyOf[i]).clone().normalize(); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
}

function fittedGeometry(mesh, size) {
  if (mesh && mesh.isBufferGeometry) mesh = meshFromGeometry(mesh);
  const g = geometryFromMesh(mesh); g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()), e = g.boundingBox.getSize(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  if (size) g.scale(e.x > 1e-6 ? size[0] / e.x : 1, e.y > 1e-6 ? size[1] / e.y : 1, e.z > 1e-6 ? size[2] / e.z : 1);
  return { geometry: g, centre: c, extent: e };
}
const cssColor = (v) => (Array.isArray(v) ? colorHex(v) : "#" + new THREE.Color(v).getHexString());
const imageOf = (v) => (v && v.isTexture ? v.image : v) || null;
const ready = (img) => !!img && img.complete !== false && (img.width > 0 || img.naturalWidth > 0);
function makeCanvas(w, h) {
  if (typeof document !== "undefined" && document.createElement) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  return null;
}

// classic part layout re-fitted to an arbitrary R15 bind pose
function partsFromJoints(bind, spec) {
  const y = (n) => bind.find((b) => b.name === n).pos[1], x = (n) => bind.find((b) => b.name === n).pos[0], z0 = bind[0].pos[2];
  const waist = y("UpperTorso"), hip = y("LowerTorso"), top = waist + 1.6, P = [];
  P.push({ bone: "LowerTorso", size: [2, waist - hip, 1], center: [0, (waist + hip) / 2, z0], kind: "shirt" }, { bone: "UpperTorso", size: [2, 1.6, 1], center: [0, waist + 0.8, z0], kind: "shirt" });
  for (const side of ["Left", "Right"]) {
    const ax = x(side + "LowerArm"), lx = x(side + "LowerLeg"), el = y(side + "LowerArm"), wr = y(side + "Hand"), kn = y(side + "LowerLeg"), an = y(side + "Foot");
    P.push({ bone: side + "UpperArm", size: [1, top - el, 1], center: [ax, (top + el) / 2, z0], kind: "shirt" }, { bone: side + "LowerArm", size: [0.98, el - wr, 0.98], center: [ax, (el + wr) / 2, z0], kind: "shirt" },
      { bone: side + "Hand", size: [0.98, 0.3, 0.98], center: [ax, wr - 0.15, z0], kind: "skin" }, { bone: side + "UpperLeg", size: [1, hip - kn, 1], center: [lx, (hip + kn) / 2, z0], kind: "pants" },
      { bone: side + "LowerLeg", size: [0.98, kn - an, 0.98], center: [lx, (kn + an) / 2, z0], kind: "pants" }, { bone: side + "Foot", size: [1, 0.3, 1], center: [lx, an - 0.15, z0], kind: "shoes" });
  }
  spec.neck = { parent: "UpperTorso", pos: [0, top, z0] };
  spec.floor = Math.min(y("LeftFoot"), y("RightFoot")) - 0.3;
  return P;
}

/**
 * Create a rig.
 * @param {object} [o]
 * @param {"R15"|"R6"} [o.rigType] skeleton family (default R15)
 * @param {"classic"|"slender"|"buff"|"tall"|"child"|object} [o.shape] R15 body shape (see R15_SHAPES), or custom proportions
 * @param {{height?:number,width?:number,depth?:number,head?:number}} [o.scale] Roblox-style body scales
 * @param {{name:string,parent:string|null,pos:number[],rot:number[]}[]} [o.skeleton] custom R15 bind pose (overrides shape)
 * @param {{skin?:string, shirt?:string, pants?:string, shoes?:string}|false} [o.body] blocky body colours, or false for none
 * @param {HTMLImageElement|HTMLCanvasElement|null} [o.face] face decal wrapped onto the head
 * @param {number} [o.outline] cartoon outline width in studs (0 = none)
 * @param {Record<string, {mesh?:object, size?:number[], attachments?:Record<string, number[]|{pos:number[]}>, map?:THREE.Texture|CanvasImageSource}>} [o.bodyParts]
 *   an R15 body package: parts by name, as describeBodyParts() reads them, plus their parsed meshes. Joints are
 *   built from the parts' rig attachments (Humanoid:BuildRigFromAttachments); parts left out stay blocky.
 * @param {Record<string, any>} [o.bodyColors] Roblox BodyColors: HeadColor3, TorsoColor3, LeftArmColor3,
 *   RightArmColor3, LeftLegColor3, RightLegColor3 (a three.js colour, "#rrggbb", or [r, g, b] 0..1)
 * @param {{shirt?:any, pants?:any, tshirt?:any}} [o.clothing] classic clothing images or textures on the
 *   585x559 template (Shirt.ShirtTemplate, Pants.PantsTemplate, ShirtGraphic.Graphic)
 * @param {Record<string, object>} [o.composite] Roblox's R15 compositing meshes, parsed, by name
 *   (R15CompositTorsoBase, R15CompositLeftArmBase, R15CompositRightArmBase: content/avatar/compositing in a Roblox
 *   install). With them every body-part mesh keeps its own UVs and its clothing is composited exactly as Roblox
 *   does it; without them the clothing is projected onto the mesh from its shape.
 * @param {boolean} [o.strict] only real Roblox meshes: throws if any body part or the head has no mesh in
 *   bodyParts (BlockRig would otherwise draw that part itself), so nothing hand-made reaches a video
 */
export function createRig(o = {}) {
  const opts = Object.assign({ body: {}, face: null, outline: 0 }, o);
  if (opts.strict) { // every part from a Roblox mesh, or nothing
    const have = opts.bodyParts || {}, need = [...Object.keys(R15_JOINT_OF).filter((n) => n !== "HumanoidRootPart"), "Head"];
    const missing = (opts.rigType || "R15").toUpperCase() !== "R15" ? ["an R15 rig"] : need.filter((n) => !(have[n] && have[n].mesh));
    if (missing.length) throw new Error(`blockrig: strict rig needs Roblox meshes for ${missing.join(", ")} (bodyParts)`);
  }
  const avatarMode = !!(opts.bodyParts || opts.bodyColors || opts.clothing);
  if (opts.bodyParts && (opts.rigType || "R15").toUpperCase() !== "R15") throw new Error("blockrig: bodyParts needs an R15 rig");
  const spec = opts.bodyParts
    ? buildBodyFromParts(Object.fromEntries(Object.entries(opts.bodyParts).map(([k, v]) => [k, { size: v.size, attachments: v.attachments }])), { scale: opts.scale })
    : buildBody({ rigType: opts.rigType, shape: opts.shape, scale: opts.scale });
  if (opts.skeleton) { // a custom bind pose keeps the classic parts layout, re-fitted to its joints
    if (spec.rigType !== "R15") throw new Error("blockrig: a custom skeleton needs rigType R15");
    spec.bind = opts.skeleton; spec.parts = partsFromJoints(opts.skeleton, spec);
  }
  const def = spec.bind, rigType = spec.rigType;
  const model = new THREE.Group(); model.name = "BlockRig";
  model.userData.rigType = rigType;
  const stage = new THREE.Group(); stage.name = "BlockRigStage";
  stage.rotation.y = Math.PI; // Roblox characters face -Z; turn them towards +Z (the default camera)
  model.add(stage);

  // ---- bones ----
  const bones = {}, list = [], bindWorld = [], bindLocalQ = [], bindWorldQ = [], bindLocalP = [], parentOf = [];
  const index = new Map(def.map((b, i) => [b.name, i]));
  def.forEach((b, i) => {
    const bone = new THREE.Bone(); bone.name = b.name;
    const W = cframeToMatrix({ rot: b.rot, pos: b.pos });
    bindWorld[i] = W;
    const p = b.parent == null ? -1 : index.get(b.parent);
    if (b.parent != null && p === undefined) throw new Error(`blockrig: bone ${b.name} has unknown parent ${b.parent}`);
    const L = p < 0 ? W.clone() : new THREE.Matrix4().copy(bindWorld[p]).invert().multiply(W);
    L.decompose(bone.position, bone.quaternion, bone.scale);
    bindLocalQ[i] = bone.quaternion.clone(); bindLocalP[i] = bone.position.clone(); parentOf[i] = p;
    bindWorldQ[i] = new THREE.Quaternion().setFromRotationMatrix(W);
    if (p >= 0) list[p].add(bone); else stage.add(bone);
    bones[b.name] = bone; list.push(bone);
  });
  const rootBone = list[0];
  stage.position.y = -spec.floor;

  const outline = opts.outline > 0;
  const olBox = outline ? outlineMaterial(opts.outline, false) : null;

  // attach a mesh built in bind-pose character space to a bone, so it follows that bone
  function hang(boneName, mesh) {
    const i = index.get(boneName);
    mesh.applyMatrix4(new THREE.Matrix4().copy(bindWorld[i]).invert());
    bones[boneName].add(mesh);
    if (outline && mesh.isMesh) { const ol = new THREE.Mesh(mesh.geometry, olBox); ol.position.copy(mesh.position); ol.quaternion.copy(mesh.quaternion); ol.scale.copy(mesh.scale); mesh.userData.outline = ol; bones[boneName].add(ol); }
    return mesh;
  }

  // ---- neck joint (clothing skeletons stop at UpperTorso; R6 necks sit on Torso) ----
  const neck = new THREE.Bone(); neck.name = "Neck";
  const np = index.get(spec.neck.parent);
  neck.position.fromArray(spec.neck.pos).applyMatrix4(new THREE.Matrix4().copy(bindWorld[np]).invert());
  neck.quaternion.copy(bindWorldQ[np]).invert(); // neck axes = character axes
  bones[spec.neck.parent].add(neck);
  const neckBindQ = neck.quaternion.clone(), neckBindP = neck.position.clone();
  const head = new THREE.Group(); head.name = "Head"; neck.add(head);
  // the head's attachment points in head space (origin at the neck joint); setHead() replaces them with the
  // head asset's own, the way Roblox heads carry their HairAttachment / HatAttachment / FaceFrontAttachment
  const headAtt = Object.fromEntries(Object.entries(HEAD_ATTACHMENTS).map(([k, v]) => [k, v.slice()]));
  head.scale.setScalar(spec.headScale);

  // ---- Roblox avatar body: BodyColors + classic clothing composited per region ----
  // Each region (Torso, LeftArm, RightArm, LeftLeg, RightLeg) gets one canvas texture on the 585x559 template:
  // body colour, then Pants, then Shirt, then the T-shirt (torso front). A part with its own TextureID gets a
  // canvas of its own with that texture under the clothing.
  const avatar = { colors: {}, clothing: {}, layers: {}, extra: [] };
  const bodyAtt = Object.assign(defaultBodyAttachments(spec), spec.attachments || {});
  function buildAvatarBody() {
    for (const r of ["Head", "Torso", "LeftArm", "RightArm", "LeftLeg", "RightLeg"]) avatar.colors[r] = cssColor((opts.bodyColors || {})[r + "Color3"] ?? colors.skin);
    colors.skin = avatar.colors.Head; // the head (and a face's background) wear HeadColor3
    Object.assign(avatar.clothing, opts.clothing || {});
    const slices = regionSlices(spec.parts);
    for (const p of spec.parts) {
      const region = BODY_REGION[p.bone], src = (opts.bodyParts || {})[p.bone];
      let g;
      let over = null; // a textured part's classic clothing, laid over it
      if (src && src.mesh) {
        g = fittedGeometry(src.mesh, p.size).geometry;
        // R15 body meshes are UV-mapped to Roblox's per-limb composite textures, whose layout isn't published,
        // so classic clothing is projected onto the mesh from its shape (each vertex by its normal and height),
        // the same way it maps onto the blocky parts.
        const projected = () => {
          const gi = g.index ? g.toNonIndexed() : g.clone(), pos = gi.attributes.position.array, flat = new Float32Array(pos.length);
          const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
          for (let t = 0; t < pos.length; t += 9) { // one normal per triangle decides its template face
            a.fromArray(pos, t); b.fromArray(pos, t + 3); c.fromArray(pos, t + 6);
            b.sub(a); c.sub(a); b.cross(c).normalize();
            for (let k = 0; k < 3; k++) b.toArray(flat, t + k * 3);
          }
          gi.setAttribute("uv", new THREE.BufferAttribute(templateUVs(pos, flat, p.size, region, slices[p.bone]), 2));
          return gi; // shading keeps the mesh's own smooth normals
        };
        // A part with its own texture (TextureID / SurfaceAppearance: Rthro, robots, UGC bodies) keeps its own UVs
        // for it, over the body colour; the shirt and pants go on a second, projected copy laid over it, as Roblox
        // composites clothing over a part's texture.
        if (opts.composite) { /* Roblox compositing: the mesh UVs as they are */ }
        else if (src.map) { if (clothingLayers(region).some((k) => avatar.clothing[k])) over = projected(); }
        else if (src.uvs !== "mesh") g = projected();
      } else {
        g = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
        g.setAttribute("uv", new THREE.BufferAttribute(templateUVs(g.attributes.position.array, g.attributes.normal.array, p.size, region, slices[p.bone]), 2));
        if (p.taper && p.taper !== 1) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) a.setX(i, a.getX(i) * p.taper); g.computeVertexNormals(); }
      }
      g.translate(p.center[0], p.center[1], p.center[2]);
      const layer = src && src.mesh && opts.composite ? compositeLayer(region, src.map || null) : skinLayer(region, src && src.map ? src.map : null);
      const m = new THREE.Mesh(g, layer.mat); m.name = p.bone;
      parts[p.bone] = hang(p.bone, m);
      if (over) {
        over.translate(p.center[0], p.center[1], p.center[2]);
        const o = new THREE.Mesh(over, clothingLayer(region).mat); o.name = p.bone + "Clothing";
        o.applyMatrix4(new THREE.Matrix4().copy(bindWorld[index.get(p.bone)]).invert()); bones[p.bone].add(o); m.userData.clothing = o;
      }
    }
    paintAvatar();
  }
  function skinLayer(region, partMap) {
    if (!partMap && avatar.layers[region]) return avatar.layers[region];
    const k = 2, canvas = makeCanvas(TEMPLATE_SIZE[0] * k, TEMPLATE_SIZE[1] * k), L = { region, partMap, ctx: null, tex: null, mat: null };
    const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
    if (ctx) { L.ctx = ctx; L.tex = setSRGB(new THREE.CanvasTexture(canvas)); L.tex.flipY = false; OWN_TEXTURES.add(L.tex); L.mat = material({ map: L.tex }); }
    else L.mat = material({ color: avatar.colors[region] }); // no 2D canvas (e.g. Node): body colours only
    if (partMap) avatar.extra.push(L); else avatar.layers[region] = L;
    return L;
  }
  // a Roblox R15 composite texture for a region (COMPOSITE_SIZE, drawn by compositeRegion)
  function compositeLayer(region, partMap) {
    const key = "composite:" + region;
    if (!partMap && avatar.layers[key]) return avatar.layers[key];
    const k = 2, [cw, ch] = COMPOSITE_SIZE[region], canvas = makeCanvas(cw * k, ch * k), ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
    const L = { region, partMap, composite: true, ctx, tex: null, mat: null };
    if (ctx) { L.tex = setSRGB(new THREE.CanvasTexture(canvas)); L.tex.flipY = false; OWN_TEXTURES.add(L.tex); L.mat = material({ map: L.tex }); }
    else L.mat = material({ color: avatar.colors[region] });
    if (partMap) avatar.extra.push(L); else avatar.layers[key] = L;
    return L;
  }
  // the classic clothing alone, transparent elsewhere: laid over a part that has its own texture
  function clothingLayer(region) {
    const key = "over:" + region;
    if (avatar.layers[key]) return avatar.layers[key];
    const k = 2, canvas = makeCanvas(TEMPLATE_SIZE[0] * k, TEMPLATE_SIZE[1] * k), ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
    const L = { region, partMap: null, over: true, ctx, tex: null, mat: null };
    if (ctx) { L.tex = setSRGB(new THREE.CanvasTexture(canvas)); L.tex.flipY = false; OWN_TEXTURES.add(L.tex); }
    L.mat = material({ map: L.tex, transparent: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    if (!ctx) L.mat.visible = false;
    avatar.layers[key] = L; return L;
  }
  function paintAvatar() {
    const clothing = {};
    for (const k of ["shirt", "pants", "tshirt"]) { const img = imageOf(avatar.clothing[k]); if (ready(img)) clothing[k] = img; }
    for (const L of [...Object.values(avatar.layers), ...avatar.extra]) {
      const colour = avatar.colors[L.region];
      if (!L.ctx) { L.mat.color.set(colour); continue; }
      const own = imageOf(L.partMap);
      if (L.composite) compositeRegion(L.ctx, L.region, colour, clothing, opts.composite, ready(own) ? own : null);
      else if (L.over) { L.ctx.clearRect(0, 0, L.ctx.canvas.width, L.ctx.canvas.height); for (const k of clothingLayers(L.region)) if (clothing[k]) { if (k === "tshirt") { const q = L.ctx.canvas.width / TEMPLATE_SIZE[0], [x, y, w, h] = T_SHIRT_RECT; L.ctx.drawImage(clothing[k], x * q, y * q, w * q, h * q); } else L.ctx.drawImage(clothing[k], 0, 0, L.ctx.canvas.width, L.ctx.canvas.height); } }
      // a part's own texture is laid out on its own UVs: body colour and texture only (its clothing is the overlay)
      else paintRegion(L.ctx, L.region, colour, L.partMap ? {} : clothing, ready(own) ? own : null);
      L.tex.needsUpdate = true;
    }
    if (headMaterial && !headMaterial.map) headMaterial.color.set(avatar.colors.Head);
  }

  // ---- blocky body ----
  const parts = {};
  let headMaterial = null, colors = null;
  const faceState = { face: null, tex: null, rewrap: null };
  const mats = {};
  if (opts.body !== false) {
    colors = Object.assign({ skin: "#f6dcc0", shirt: "#1e1619", pants: "#241c1f", shoes: "#0b0708" }, opts.body);
    if (avatarMode) buildAvatarBody();
    else {
      for (const k of ["skin", "shirt", "pants", "shoes"]) mats[k] = material({ color: colors[k] });
      for (const p of spec.parts) parts[p.bone] = hang(p.bone, partMesh(p, mats));
    }
    const hg = headGeometry(); hg.translate(0, HEAD_H / 2, 0);
    headMaterial = material({ color: colors.skin });
    const live = opts.face && opts.face.isFace ? opts.face : null;
    const tex = opts.face ? faceTexture(live ? live.canvas : opts.face, colors.skin) : null;
    if (tex) { headMaterial.map = tex; headMaterial.color.set(0xffffff); }
    if (live) {
      faceState.face = live; faceState.tex = tex;
      faceState.rewrap = () => { if (tex) { faceTexture(live.canvas, colors.skin, tex.image); tex.needsUpdate = true; } };
    }
    parts.Head = new THREE.Mesh(hg, headMaterial); head.add(parts.Head);
    if (outline) { const ol = new THREE.Mesh(hg, olBox); parts.Head.userData.outline = ol; head.add(ol); }
  }

  // ---- posing (Motor6D-style Transform, expressed in character axes) ----
  const tq = new THREE.Quaternion(), te = new THREE.Euler(), iq = new THREE.Quaternion(), dq = new THREE.Quaternion(), tv = new THREE.Vector3();
  const rootBind = rootBone.position.clone();
  const alias = (n) => (n === "Head" ? "Neck" : n);
  const joint = (name) => (alias(name) === "Neck" ? neck : bones[name]);
  function delta(name, q) {
    if (name === "Neck") return dq.copy(q);
    const i = index.get(name); iq.copy(bindWorldQ[i]).invert();
    return dq.copy(iq).multiply(q).multiply(bindWorldQ[i]);
  }
  const bindQ = (name) => (name === "Neck" ? neckBindQ : bindLocalQ[index.get(name)]);

  // ---- layered clothing: the body's WrapTarget cages and the fitted layers ----
  const bodyCage = new Map(), layers = [];
  const WRAP_INFLATE = 0.015; // studs each layer sits further out than the one below (and the body)
  const GARMENT_BONE_ALIAS = { Root: "HumanoidRootPart", HumanoidRootNode: "HumanoidRootPart" };
  const garmentBone = (name) => (name === "Head" ? neck : bones[GARMENT_BONE_ALIAS[name] || name]);
  if (opts.bodyParts) for (const p of spec.parts) {
    const src = opts.bodyParts[p.bone];
    if (!src || !src.cage || !src.cage.mesh) continue;
    // a part's cage is in its part space (CageOrigin offset), scaled like the part's mesh
    let sc = [1, 1, 1];
    if (src.mesh) { const e = fittedGeometry(src.mesh, null).extent; sc = [0, 1, 2].map((k) => (e.getComponent(k) > 1e-6 ? p.size[k] / e.getComponent(k) : 1)); }
    cageMap(src.cage.mesh, { origin: src.cage.origin || [0, 0, 0], at: p.center, scale: sc, into: bodyCage });
  }

  // ---- clone() replays these; shadows apply to meshes added later too ----
  const history = []; let shadowCast = false, shadowReceive = false;
  const shade = (root) => root.traverse((o) => { if (!o.isMesh) return; const ol = o.material && o.material.userData && o.material.userData.blockrigOutline; o.castShadow = shadowCast && !ol; o.receiveShadow = shadowReceive && !ol; });

  // ---- welds and tools: objects placed in the bind pose, parented to the bone of their part ----
  const welds = new Map(); let equipped = null, headCentre = [0, HEAD_H / 2, 0], headBox = null; // headBox: the head mesh's bounds in head space (setHead)
  const partFrame = (name) => {
    if (name === "Head") return new THREE.Matrix4().makeTranslation(...headPoint(headCentre));
    const p = spec.parts.find((x) => x.bone === name);
    if (!p) throw new Error(`blockrig: no body part "${name}" on this ${rigType} rig`);
    return new THREE.Matrix4().makeTranslation(p.center[0], p.center[1], p.center[2]);
  };
  // a head-space point (origin at the neck, scaled by the head scale) in bind-pose character space
  const headPoint = (v) => [0, 1, 2].map((k) => spec.neck.pos[k] + v[k] * spec.headScale);
  // the head group's frame in bind-pose character space (neck position, character axes, head scale)
  const headFrameOrigin = () => new THREE.Matrix4().compose(new THREE.Vector3().fromArray(spec.neck.pos), new THREE.Quaternion(), new THREE.Vector3().setScalar(spec.headScale));
  const attachmentFrame = (a) => { const M = new THREE.Matrix4().makeTranslation(a.pos[0], a.pos[1], a.pos[2]); if (a.rot) M.multiply(cframeToMatrix({ rot: a.rot, pos: [0, 0, 0] })); return M; };
  // put an object at a bind-pose character-space frame M, following the part's bone (or the head)
  function mount(object, partName, M) {
    if (partName === "Head") { // the head group carries the neck joint and head scale
      new THREE.Matrix4().copy(headFrameOrigin()).invert().multiply(M).decompose(object.position, object.quaternion, object.scale); head.add(object);
    } else {
      const i = index.get(partName); if (i === undefined) throw new Error(`blockrig: no joint "${partName}" on this rig`);
      new THREE.Matrix4().copy(bindWorld[i]).invert().multiply(M).decompose(object.position, object.quaternion, object.scale);
      bones[partName].add(object);
    }
    welds.set(object, partName);
    return object;
  }

  // ---- Humanoid.HipHeight: the HumanoidRootPart's bottom above the ground when standing (R6: above its legs) ----
  const rootHalf = spec.rootHalf ?? (spec.scale ? spec.scale.height : 1);
  const hipBind = rootBone.position.y - rootHalf - spec.floor - (rigType === "R6" ? 2 * (spec.scale ? spec.scale.height : 1) : 0);
  let hipAdjust = 0, lastRoot = [0, 0, 0];

  // ---- IKControl ----
  const ikControls = [];
  const boneOfPart = (name) => (name === "Head" || name === "Neck" ? neck : bones[name]);
  const stageQ = () => stage.getWorldQuaternion(new THREE.Quaternion());
  // where an end effector is: a body/head attachment or a part's centre, and which part carries it
  function effectorOf(name) {
    if (headAtt[name]) { const p = headAtt[name]; return { part: "Head", point: () => head.localToWorld(new THREE.Vector3(p[0], p[1], p[2])) }; }
    if (bodyAtt[name]) {
      const a = bodyAtt[name], i = index.get(a.part), local = new THREE.Vector3().fromArray(a.pos).applyMatrix4(new THREE.Matrix4().copy(bindWorld[i]).invert());
      return { part: a.part, point: () => bones[a.part].localToWorld(local.clone()) };
    }
    if (name === "Head") return { part: "Head", point: () => head.localToWorld(new THREE.Vector3(...headCentre)) };
    const p = spec.parts.find((x) => x.bone === name), i = index.get(name);
    if (!p || i === undefined) throw new Error(`blockrig: no part or attachment "${name}" for an IKControl`);
    const local = new THREE.Vector3().fromArray(p.center).applyMatrix4(new THREE.Matrix4().copy(bindWorld[i]).invert());
    return { part: name, point: () => bones[name].localToWorld(local.clone()) };
  }
  // the joints from chainRoot down to the effector part (its own joint included when it has to turn)
  function chainOf(rootName, partName, withEnd) {
    const root = boneOfPart(rootName), end = boneOfPart(partName);
    if (!root || !end) throw new Error(`blockrig: unknown joint in IK chain ${rootName} -> ${partName}`);
    const out = []; let b = withEnd ? end : end.parent;
    while (b && b !== root) { out.unshift(b); b = b.parent; }
    if (b !== root) throw new Error(`blockrig: ${partName} is not below ${rootName}`);
    out.unshift(root); return out;
  }
  // a part's world orientation (its character-axes frame), and its front (-Z)
  function partFrameQ(partName) {
    if (partName === "Head") return head.getWorldQuaternion(new THREE.Quaternion());
    return bones[partName].getWorldQuaternion(new THREE.Quaternion()).multiply(bindWorldQ[index.get(partName)].clone().invert());
  }
  const targetPos = (t, offset) => {
    const v = typeof t === "function" ? t() : t && t.isObject3D ? t.getWorldPosition(new THREE.Vector3()) : t ? new THREE.Vector3().copy(t) : null;
    if (v && offset && offset.pos) { const o = new THREE.Vector3().fromArray(offset.pos); if (t && t.isObject3D) o.applyQuaternion(t.getWorldQuaternion(new THREE.Quaternion())); v.add(o); }
    return v;
  };
  const targetQ = (t) => (t && t.isObject3D ? t.getWorldQuaternion(new THREE.Quaternion()) : t && t.isQuaternion ? t.clone() : null);

  // ---- dynamic head (FACS) state ----
  const faceControls = Object.fromEntries(FACE_CONTROLS.map((n) => [n, 0]));
  let dyn = null;

  // ---- Hidden Surface Removal: body triangles covered by layered clothing are not drawn (as in Roblox) ----
  const garmentBinds = [];
  function hideCoveredSurfaces() {
    const occs = [];
    for (const g of garmentBinds) {
      if (!g.hide) continue;
      const geo = g.sm.geometry, P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
      const out = new Float32Array(P.length), v = new THREE.Vector3(), acc = new THREE.Vector3();
      for (let i = 0; i < P.length / 3; i++) {
        acc.set(0, 0, 0);
        for (let k = 0; k < 4; k++) { const w = SW[i * 4 + k]; if (w > 0) acc.addScaledVector(v.fromArray(P, i * 3).applyMatrix4(g.M[SI[i * 4 + k]]), w); }
        acc.toArray(out, i * 3);
      }
      occs.push(occluder(out, geo.index ? geo.index.array : null));
    }
    const occ = mergeOccluders(occs), M = new THREE.Matrix4();
    for (const [bone, m] of Object.entries(parts)) {
      if (!m || !m.isMesh || !m.geometry || index.get(bone) === undefined) continue;
      const geo = m.geometry;
      // keep the part's own triangles; every refit starts again from them
      if (!m.userData.hsrSource) { const src = geo.index ? geo.toNonIndexed() : geo.clone(); m.userData.hsrSource = Object.fromEntries(Object.entries(src.attributes).map(([k, at]) => [k, { array: at.array.slice(), size: at.itemSize }])); }
      const src = m.userData.hsrSource, names = Object.keys(src), P = src.position.array;
      m.updateMatrix(); M.copy(bindWorld[index.get(bone)]).multiply(m.matrix);
      const out = Object.fromEntries(names.map((k) => [k, []]));
      const cs = (x) => new THREE.Vector3(x[0], x[1], x[2]).applyMatrix4(M).toArray();
      let hidden = 0;
      // a triangle as 3 vertices of every attribute; split partly covered ones, drop covered pieces
      // returns the visible pieces; a split that hides nothing is undone
      const visit = (tri, depth) => {
        const cover = occ.count ? triangleCoverage(cs(tri[0].position), cs(tri[1].position), cs(tri[2].position), occ) : 0;
        if (cover === 4) { hidden++; return []; }
        if (cover > 0 && depth < 3) {
          const mid = (x, y) => Object.fromEntries(names.map((k) => [k, x[k].map((q, i) => (q + y[k][i]) / 2)]));
          const [A, B, C] = tri, ab = mid(A, B), bc = mid(B, C), ca = mid(C, A), h0 = hidden;
          const kept = [[A, ab, ca], [ab, B, bc], [ca, bc, C], [ab, bc, ca]].flatMap((t) => visit(t, depth + 1));
          return hidden > h0 ? kept : [tri];
        }
        return [tri];
      };
      const emit = (tris) => { for (const tri of tris) for (const v of tri) for (const k of names) out[k].push(...v[k]); };
      for (let t = 0; t < P.length / 9; t++) emit(visit([0, 1, 2].map((j) => Object.fromEntries(names.map((k) => { const n = src[k].size, i = (t * 3 + j) * n; return [k, Array.from(src[k].array.slice(i, i + n))]; }))), 0));
      geo.setIndex(null); geo.clearGroups();
      for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[k]), src[k].size));
      geo.computeBoundingSphere();
      m.userData.hiddenTriangles = hidden;
    }
  }

  const rig = {
    object: model, stage, bones, neck, head, parts, rigType, body: spec, joints: def.map((b) => b.name).concat("Neck"), garments: [], accessories: [],
    /** Rotate a joint by quaternion q (character axes) relative to its bind pose. */
    setJointQuat(name, q) { name = alias(name); const b = joint(name); if (!b) return false; b.quaternion.copy(bindQ(name)).multiply(delta(name, q)); return true; },
    /** Rotate a joint by Euler angles (radians, character axes, YXZ order). */
    setJoint(name, x = 0, y = 0, z = 0) { return rig.setJointQuat(name, tq.setFromEuler(te.set(x, y, z, "YXZ"))); },
    /** Add a rotation on top of the joint's current pose. */
    nudgeJoint(name, x = 0, y = 0, z = 0) { name = alias(name); const b = joint(name); if (!b) return false; tq.setFromEuler(te.set(x, y, z, "YXZ")); b.quaternion.multiply(delta(name, tq)); return true; },
    /** BlockRig extra. Animated root translation in studs, independent of Humanoid.HipHeight. */
    get rootOffset() { return lastRoot.slice(); },
    /** Move the whole body (HumanoidRootPart) in character space, studs. */
    setRootOffset(x = 0, y = 0, z = 0) { rootBone.position.set(rootBind.x + x, rootBind.y + y + hipAdjust, rootBind.z + z); lastRoot = [x, y, z]; },
    resetPose() { list.forEach((b, i) => { b.quaternion.copy(bindLocalQ[i]); b.position.copy(bindLocalP[i]); }); neck.quaternion.copy(neckBindQ); neck.position.copy(neckBindP); rig.setRootOffset(0, 0, 0); },
    /**
     * Translate a joint (the position part of a Motor6D Transform), in character axes, studs.
     * The offset is applied in the parent's frame, so it moves with the parent like Transform does.
     */
    setJointOffset(name, x = 0, y = 0, z = 0) {
      name = alias(name);
      if (name === "Neck") { tv.set(x, y, z).applyQuaternion(iq.copy(bindWorldQ[index.get(spec.neck.parent)]).invert()); neck.position.copy(neckBindP).add(tv); return true; }
      const i = index.get(name); if (i === undefined) return false;
      if (i === 0) { rig.setRootOffset(x, y, z); return true; }
      tv.set(x, y, z).applyQuaternion(iq.copy(bindWorldQ[parentOf[i]]).invert());
      list[i].position.copy(bindLocalP[i]).add(tv); return true;
    },
    /** Set a whole pose: { JointName: [x, y, z], rootOffset: [x, y, z] } */
    setPose(pose) {
      rig.resetPose();
      for (const k in pose) { if (k === "rootOffset") rig.setRootOffset(...pose[k]); else rig.setJoint(k, ...pose[k]); }
    },
    /** World position of a joint (after model.updateMatrixWorld). */
    jointPosition(name, target = new THREE.Vector3()) { model.updateMatrixWorld(true); return joint(name).getWorldPosition(target); },

    /**
     * Dress the rig in a skinned layered-clothing mesh (from parseMesh). The garment keeps its own bind
     * pose, so it deforms correctly even if its skeleton differs slightly from the rig's.
     */
    addLayeredClothing(mesh, { map = null, color = 0xffffff, lod = 0, side = THREE.DoubleSide, wrap = null, hideCovered = true } = {}) {
      if (rigType !== "R15") throw new Error("blockrig: layered clothing needs an R15 rig");
      if (!mesh.skinIndex || !mesh.bones.length) throw new Error("blockrig: mesh has no skinning data (need .mesh v4+)");
      const fit = !!(wrap && wrap.inner && bodyCage.size);
      const geo = geometryFromMesh(mesh, { lod, skinned: true });
      const mat = material({ map, color, side }, true);
      const sm = new THREE.SkinnedMesh(geo, mat); sm.name = "LayeredClothing"; sm.frustumCulled = false;
      stage.add(sm);
      const saved = list.map((b) => [b.quaternion.clone(), b.position.clone()]), neckSaved = [neck.quaternion.clone(), neck.position.clone()];
      rig.resetPose(); model.updateMatrixWorld(true);
      const skBones = [], inverses = [];
      for (const b of mesh.bones) {
        const bone = garmentBone(b.name);
        if (!bone) throw new Error(`blockrig: garment bone "${b.name}" is not in the rig`);
        skBones.push(bone);
        // a fitted garment sits on this rig's own bind pose; an unfitted one keeps the garment's bind pose
        inverses.push(fit ? bone.matrixWorld.clone().invert() : new THREE.Matrix4().multiplyMatrices(stage.matrixWorld, cframeToMatrix(b.cframe)).invert());
      }
      const skeleton = new THREE.Skeleton(skBones, inverses);
      sm.bind(skeleton, sm.matrixWorld.clone());
      // bind-pose skinning matrices in character space, for Hidden Surface Removal
      const stageInv = new THREE.Matrix4().copy(stage.matrixWorld).invert();
      garmentBinds.push({ sm, hide: hideCovered, M: skBones.map((b, i) => new THREE.Matrix4().multiplyMatrices(stageInv, b.matrixWorld).multiply(inverses[i]).multiply(sm.matrixWorld)) });
      if (outline) { const ol = new THREE.SkinnedMesh(geo, outlineMaterial(opts.outline, true)); ol.frustumCulled = false; stage.add(ol); ol.updateMatrixWorld(true); ol.bind(skeleton, sm.bindMatrix.clone()); }
      list.forEach((b, i) => { b.quaternion.copy(saved[i][0]); b.position.copy(saved[i][1]); }); neck.quaternion.copy(neckSaved[0]); neck.position.copy(neckSaved[1]);
      rig.garments.push(sm);
      if (fit) {
        // WrapLayer -> WrapTarget: refit the whole stack in Order (then the order garments were added in)
        layers.push({ sm, base: Float32Array.from(geo.attributes.position.array), normals: Float32Array.from(geo.attributes.normal.array), wrap, order: wrap.order ?? 1, seq: layers.length });
        layers.sort((x, y) => x.order - y.order || x.seq - y.seq);
        let target = bodyCage;
        layers.forEach((L, i) => { L.inflate = WRAP_INFLATE * (i + 1); });
        for (const L of layers) {
          const r = fitLayer(L.base, L.wrap, target, { normals: L.normals, inflate: L.inflate });
          const pos = L.sm.geometry.attributes.position; pos.array.set(r.positions); pos.needsUpdate = true;
          L.sm.geometry.computeVertexNormals(); L.sm.geometry.computeBoundingSphere();
          L.matched = r.matched; target = r.target;
        }
        sm.userData.wrap = { matched: layers.find((L) => L.sm === sm).matched };
      }
      hideCoveredSurfaces();
      return sm;
    },
    /** The body's WrapTarget cages in character space (template UV -> position); empty without body-part cages. */
    get bodyCage() { return bodyCage; },

    /**
     * Attach a rigid accessory mesh by attachment matching:
     *   Handle = BodyPart * BodyAttachment * HandleAttachment^-1
     * @param {object} mesh parsed mesh
     * @param {{ attachment: { name: string, cframe: {rot:number[], pos:number[]} }, map?: THREE.Texture, color?: number }} o
     */
    /**
     * Weld an object to a body part, like a Weld: Object = Part0 * C0 * C1^-1, with Part0 the part's centre in
     * the bind pose (character axes) and C0 / C1 CFrames ({ rot, pos } or matrices). The object follows the part.
     * "Head" welds to the head. Returns the object.
     */
    weld(object, partName, { c0 = null, c1 = null } = {}) {
      const M = partFrame(partName);
      if (c0) M.multiply(cframeToMatrix(c0));
      if (c1) M.multiply(cframeToMatrix(c1).invert());
      return mount(object, partName, M);
    },
    /**
     * Weld an object by attachments, like a RigidConstraint (or an accessory weld): the object's own attachment
     * `objectAttachment` (a CFrame in the object's space) is put on the body or head attachment `name`.
     */
    attachTo(object, name, objectAttachment = null) {
      const inv = objectAttachment ? cframeToMatrix(objectAttachment).invert() : new THREE.Matrix4();
      if (headAtt[name]) return mount(object, "Head", new THREE.Matrix4().makeTranslation(...headPoint(headAtt[name])).multiply(inv));
      const a = bodyAtt[name]; if (!a) throw new Error(`blockrig: no attachment "${name}" on this rig`);
      return mount(object, a.part, attachmentFrame(a).multiply(inv));
    },
    /**
     * Equip a tool, like Humanoid:EquipTool: a RightGrip weld with Part0 = the right hand (R6: Right Arm),
     * C0 = RightGripAttachment and C1 = Tool.Grip. `object` is the tool's Handle (in handle space). One tool at a
     * time: equipping another unequips the first. Returns the object.
     */
    equipTool(object, { grip = null } = {}) {
      rig.unequipTool();
      const a = bodyAtt.RightGripAttachment; if (!a) throw new Error("blockrig: this rig has no RightGripAttachment");
      const M = attachmentFrame(a); if (grip) M.multiply(cframeToMatrix(grip).invert());
      mount(object, a.part, M); equipped = object; object.userData.blockrigTool = true;
      return object;
    },
    /** Take the equipped tool off (it is removed from the rig and returned). */
    unequipTool() { const t = equipped; if (t) { rig.unweld(t); equipped = null; } return t; },
    /** The equipped tool's object, or null. */
    get tool() { return equipped; },
    /** A body part's bind-pose CFrame in character space (its centre, character axes), like Part.CFrame. */
    partCFrame(name) { return matrixToCFrame(partFrame(name)); },
    /** Humanoid.HipHeight: the HumanoidRootPart's bottom above the ground when standing (R6: above its legs). Set it to raise or lower the body. */
    get hipHeight() { return hipBind + hipAdjust; },
    set hipHeight(v) { hipAdjust = v - hipBind; rig.setRootOffset(...lastRoot); },
    /**
     * Add an IKControl: { type: "Position"|"Rotation"|"Transform"|"LookAt", chainRoot, endEffector (part or
     * attachment name), target (world Vector3, Object3D or () => Vector3), pole?, weight = 1, offset?, priority = 0,
     * enabled = true, iterations = 12 }. Solved after the Animator on every update (or call rig.solveIK()).
     * Returns the control; change its fields at any time.
     */
    addIKControl(o) {
      const c = Object.assign({ type: "Position", weight: 1, priority: 0, enabled: true, iterations: 12, pole: null, offset: null }, o);
      if (!c.chainRoot || !c.endEffector) throw new Error("blockrig: an IKControl needs chainRoot and endEffector");
      c.seq = ikControls.length; ikControls.push(c); return c;
    },
    removeIKControl(c) { const i = ikControls.indexOf(c); if (i >= 0) ikControls.splice(i, 1); },
    get ikControls() { return ikControls; },
    /** Apply the IKControls to the current pose (the Animator calls this after posing). */
    solveIK() {
      const active = ikControls.filter((c) => c.enabled && c.weight > 0 && c.target).sort((a, b) => a.priority - b.priority || a.seq - b.seq);
      if (!active.length) return;
      model.updateMatrixWorld(true);
      for (const c of active) {
        const eff = effectorOf(c.endEffector), turns = c.type !== "Position";
        const chain = chainOf(c.chainRoot, eff.part, turns), before = chain.map((b) => b.quaternion.clone());
        const tp = targetPos(c.target, c.offset);
        if ((c.type === "Position" || c.type === "Transform") && tp) {
          const posChain = c.type === "Transform" ? chain.slice(0, -1) : chain;
          if (posChain.length) { solvePosition(posChain, eff.point, tp, { iterations: c.iterations }); if (c.pole) { const pp = targetPos(c.pole); if (pp) applyPole(posChain, eff.point, pp); } }
        }
        if (c.type === "Rotation" || c.type === "Transform") {
          const tq = targetQ(c.target);
          if (tq) { const end = chain[chain.length - 1]; solveRotation(end, eff.part === "Head" ? tq : tq.multiply(bindWorldQ[index.get(eff.part)])); }
        }
        if (c.type === "LookAt" && tp) solveLookAt(chain, eff.point, () => new THREE.Vector3(0, 0, -1).applyQuaternion(partFrameQ(eff.part)), tp);
        if (c.weight < 1) chain.forEach((b, i) => { b.quaternion.copy(before[i].slerp(b.quaternion, c.weight)); });
        model.updateMatrixWorld(true);
      }
    },
    /** Cast and/or receive shadows on every mesh of the rig, now and for parts added later (outlines never cast). */
    setShadows(cast = true, receive = cast) { shadowCast = !!cast; shadowReceive = !!receive; shade(model); return rig; },
    /**
     * Advance faces and IK without an Animator (the Animator does this itself): redraws a face Decal that changed,
     * poses a dynamic head from faceControls, and solves the IKControls.
     */
    update(dt = 0) { rig.solveIK(); rig.updateFace(dt); return rig; },
    /**
     * A new rig built the same way: same options, then the same setHead / setBodyPart / addAccessory /
     * addLayeredClothing / clothing / body colours / welds (welded objects are cloned) / IKControls / hipHeight.
     * Pass options to change some, e.g. { face } for a face of its own (a live face is otherwise shared).
     */
    clone(over = {}) {
      const c = createRig(Object.assign({}, o, over));
      for (const [method, args] of history) {
        if (method === "weld" || method === "attachTo" || method === "equipTool") { const [obj, ...rest] = args; c[method](obj.clone(), ...rest); }
        else if (method === "hipHeight") c.hipHeight = args[0];
        else if (method === "addIKControl") c.addIKControl(Object.assign({}, args[0]));
        else c[method](...args);
      }
      if (shadowCast || shadowReceive) c.setShadows(shadowCast, shadowReceive);
      return c;
    },
    /**
     * Free the GPU resources the rig made (geometries, materials, its own canvas textures) and take it out of the
     * scene. Textures you passed in, and objects you welded on, are left alone unless { welds: true }.
     */
    dispose({ welds: disposeWelds = false } = {}) {
      if (model.parent) model.parent.remove(model);
      const skip = disposeWelds ? new Set() : new Set(welds.keys());
      const seen = new Set();
      const free = (m) => { if (!m || seen.has(m)) return; seen.add(m); for (const k of ["map", "normalMap", "alphaMap", "emissiveMap"]) if (m[k] && OWN_TEXTURES.has(m[k])) m[k].dispose(); m.dispose(); };
      const walk = (o) => {
        if (skip.has(o)) return;
        if (o.isMesh || o.isSkinnedMesh) { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } (Array.isArray(o.material) ? o.material : [o.material]).forEach(free); if (o.isSkinnedMesh && o.skeleton && o.skeleton.boneTexture) o.skeleton.boneTexture.dispose(); }
        o.children.forEach(walk);
      };
      walk(model);
      ikControls.length = 0; welds.clear(); equipped = null;
    },
    /** Remove a welded object from the rig. */
    unweld(object) { if (object.parent) object.parent.remove(object); welds.delete(object); return object; },
    /** Objects welded to the rig: Map(object -> part name). */
    get welds() { return welds; },

    addAccessory(mesh, { attachment, map = null, color = 0xffffff, scale = null, offset = null } = {}) {
      if (!attachment) throw new Error("blockrig: addAccessory needs the handle attachment");
      const body = headAtt[attachment.name], onBody = !body && bodyAtt[attachment.name];
      if (!body && !onBody) throw new Error(`blockrig: unsupported attachment ${attachment.name}`);
      // textures with transparent areas (face accessories, hair strands) cut out like Roblox draws them, instead of black
      const geo = geometryFromMesh(mesh); let m_lift = 0;
      // the mesh as the handle draws it (describeAccessory's scale / offset: SpecialMesh.Scale and Offset, or a
      // MeshPart's Size / InitialSize); without them an old beard is drawn up to twice its size, over the eyes
      if (scale && (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1)) { geo.scale(scale[0], scale[1], scale[2]); if (scale.some((x) => x < 0)) geo.computeVertexNormals(); }
      if (offset && (offset[0] || offset[1] || offset[2])) geo.translate(offset[0], offset[1], offset[2]);
      // face shells are low-poly: between their vertices the flat facets dip up to ~0.02 studs inside our smooth head,
      // and the head shows through in triangles (a mouth cut in two). Push the shell out from the head's centre (the
      // FaceCenterAttachment point, in the handle's space) by FACE_LIFT so every facet clears the head
      // A face accessory that wraps the whole head is modelled around the head it was made for: centred on its
      // FaceCenterAttachment and about 1.2 studs across. Heads differ (Roblox's Woman/Man Face heads put that
      // attachment 0.094 below their centre; mini heads are smaller), and a shell made for another head sits low or
      // high, shows bare head above or below it, or overflows it. Fit every such shell to the head it is worn on:
      // centred on the head's real centre and grown to cover it (never shrunk), in the handle's space.
      let fitCentre = null;
      if (attachment.name === "FaceCenterAttachment" && headBox && body) {
        geo.computeBoundingBox(); const b = geo.boundingBox, bs = b.getSize(new THREE.Vector3()), hs = headBox.getSize(new THREE.Vector3());
        const hc = headBox.getCenter(new THREE.Vector3());
        // the head's centre and extent in handle space (head point h -> handle: cframe * (h - attachment point))
        const toHandle = cframeToMatrix(attachment.cframe).multiply(new THREE.Matrix4().makeTranslation(-body[0], -body[1], -body[2]));
        const c = hc.clone().applyMatrix4(toHandle), ext = hs.clone().applyMatrix4(new THREE.Matrix4().extractRotation(toHandle));
        ext.set(Math.abs(ext.x), Math.abs(ext.y), Math.abs(ext.z));
        if (bs.x > ext.x * 0.75 && bs.y > ext.y * 0.75) { // a whole-head shell, not a pair of glasses or a mask
          const bc = b.getCenter(new THREE.Vector3()), k = Math.max(1, ext.x / bs.x, ext.y / bs.y, ext.z / bs.z);
          geo.translate(-bc.x, -bc.y, -bc.z); if (k > 1) geo.scale(k, k, k); geo.translate(c.x, c.y, c.z);
          // many shells are saved with flat, per-facet normals: lit from the side their skin plate shows every facet as
          // a stepped vertical band across a head that itself shades smoothly. Smooth normals light the shell like the
          // round head under it (the mesh and its texture are untouched)
          smoothNormals(geo);
          fitCentre = [c.x, c.y, c.z];
        }
      }
      if (attachment.name === "FaceCenterAttachment") {
        const c = fitCentre ?? attachment.cframe.pos, pa = geo.attributes.position, ix = geo.index;
        const r = (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]);
        // how deep the flattest facet dips: its centre's distance from the head centre vs its corners' (a coarser
        // shell dips more, so it is lifted more: the head can never show through, whatever the model)
        let dip = 0;
        if (ix) for (let t = 0; t < ix.count; t += 3) {
          const a = ix.getX(t), b = ix.getX(t + 1), d = ix.getX(t + 2);
          const corners = (r(pa.getX(a), pa.getY(a), pa.getZ(a)) + r(pa.getX(b), pa.getY(b), pa.getZ(b)) + r(pa.getX(d), pa.getY(d), pa.getZ(d))) / 3;
          const mid = r((pa.getX(a) + pa.getX(b) + pa.getX(d)) / 3, (pa.getY(a) + pa.getY(b) + pa.getY(d)) / 3, (pa.getZ(a) + pa.getZ(b) + pa.getZ(d)) / 3);
          if (corners >= 1.2 || mid < 1e-6) continue; // only facets around the head (not far-out parts)
          // lifting each corner outward moves the facet centre by lift * |mean of the corner directions| (< 1 on a
          // wide facet): solve for the lift that puts the centre 0.01 outside the corners' sphere
          let ux = 0, uy = 0, uz = 0;
          for (const k of [a, b, d]) { const x = pa.getX(k) - c[0], y = pa.getY(k) - c[1], z = pa.getZ(k) - c[2], l = Math.hypot(x, y, z) || 1; ux += x / l / 3; uy += y / l / 3; uz += z / l / 3; }
          const reach = Math.hypot(ux, uy, uz) || 1;
          dip = Math.max(dip, (corners - mid + 0.01) / reach);
        }
        const lift = Math.max(FACE_LIFT, dip);
        for (let i = 0; i < pa.count; i++) {
          const dx = pa.getX(i) - c[0], dy = pa.getY(i) - c[1], dz = pa.getZ(i) - c[2], l = Math.hypot(dx, dy, dz);
          if (l > 1e-6) pa.setXYZ(i, pa.getX(i) + (dx / l) * lift, pa.getY(i) + (dy / l) * lift, pa.getZ(i) + (dz / l) * lift);
        }
        pa.needsUpdate = true; geo.computeBoundingSphere(); m_lift = lift;
      }
      const mat = material({ map, color, side: THREE.DoubleSide, roughness: 1, alphaTest: map ? 0.5 : 0 });
      // face accessories are shells only ~0.01 studs off the head: at a distance the depth buffer can't tell them apart
      // and the head shows through in triangles (a mouth broken in two). Roblox draws them over the head; pull them
      // towards the camera in depth (not in space) so they always win
      if (/^Face(Center|Front)Attachment$/.test(attachment.name)) { mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -8; }
      const m = new THREE.Mesh(geo, mat);
      m.name = attachment.name; if (m_lift) m.userData.faceLift = m_lift;
      if (onBody) { // weld to the body part that carries the attachment (bind-pose character space)
        const [x, y, z] = onBody.pos, i = index.get(onBody.part);
        m.applyMatrix4(new THREE.Matrix4().copy(bindWorld[i]).invert().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(cframeToMatrix(attachment.cframe).invert()));
        bones[onBody.part].add(m); rig.accessories.push(m);
        return m;
      }
      const weld = new THREE.Matrix4().makeTranslation(body[0], body[1], body[2]).multiply(cframeToMatrix(attachment.cframe).invert());
      m.applyMatrix4(weld);
      head.add(m); rig.accessories.push(m);
      return m;
    },

    /**
     * Swap a blocky part for your own mesh, e.g. a body-bundle MeshPart. The mesh is given in the part's
     * local space (centred on the part, Roblox axes), as MeshPart meshes are. Use "Head" for the head.
     * @param {string} partName  e.g. "LeftUpperArm", "Torso", "Head"
     * @param {object} mesh parsed mesh
     * @param {{ map?: THREE.Texture, color?: number, scale?: number[] }} [o]
     */
    setBodyPart(partName, mesh, { map = null, color = 0xffffff, scale = [1, 1, 1] } = {}) {
      const old = parts[partName];
      const m = new THREE.Mesh(geometryFromMesh(mesh), material({ map, color }));
      m.name = partName; m.scale.fromArray(scale);
      if (partName === "Head") { m.position.set(0, HEAD_H / 2, 0); head.add(m); }
      else {
        const p = spec.parts.find((x) => x.bone === partName);
        if (!p) throw new Error(`blockrig: no body part "${partName}" on this ${rigType} rig`);
        m.position.fromArray(p.center); hang(partName, m);
      }
      if (old) { old.visible = false; if (old.userData.outline) old.userData.outline.visible = false; }
      parts[partName] = m;
      if (partName !== "Head" && garmentBinds.length) hideCoveredSurfaces();
      return m;
    },

    /** Body attachments accessories can weld to: `{ Name: { part, pos } }` (bind-pose character space). */
    get bodyAttachments() { return bodyAtt; },
    /**
     * Put on classic clothing: `{ shirt, pants, tshirt }` images or textures on the 585x559 template (null takes
     * one off). Images must be loaded; call again, or refreshAvatar(), once they are.
     */
    setClothing(c = {}) {
      if (!avatarMode) throw new Error("blockrig: create the rig with bodyColors, clothing or bodyParts to use Roblox clothing");
      for (const k of ["shirt", "pants", "tshirt"]) if (k in c) { if (c[k]) avatar.clothing[k] = c[k]; else delete avatar.clothing[k]; }
      paintAvatar(); return rig;
    },
    /** Change BodyColors: `{ HeadColor3, TorsoColor3, LeftArmColor3, RightArmColor3, LeftLegColor3, RightLegColor3 }`. */
    setBodyColors(bc = {}) {
      if (!avatarMode) throw new Error("blockrig: create the rig with bodyColors, clothing or bodyParts to use BodyColors");
      for (const [k, v] of Object.entries(bc)) { const r = k.replace(/Color3$/, ""); if (r in avatar.colors) avatar.colors[r] = cssColor(v); }
      paintAvatar(); return rig;
    },
    /** Repaint the avatar textures (after clothing or body-part images finish loading). */
    refreshAvatar() { if (avatarMode) paintAvatar(); return rig; },
    /** BodyColors ("#rrggbb" by region) and clothing in use, or null for a BlockRig-coloured body. */
    get avatar() { return avatarMode ? { bodyColors: { ...avatar.colors }, clothing: { ...avatar.clothing } } : null; },

    /** The face Decal (createFace) on this rig's head, if any. */
    get face() { return faceState.face; },
    /** Show another face image (replaces the face Decal's Texture, instantly, as in Roblox). */
    setExpression(name) { if (faceState.face) faceState.face.set(name); return rig; },
    /** Redraw the face Decal if it changed, and pose a dynamic head. The Animator calls this for you. */
    updateFace() { const f = faceState.face; if (f && f.update() && faceState.rewrap) faceState.rewrap(); rig.applyFaceControls(); },
    /**
     * Show a face Decal on this rig's head (for heads that are not BlockRig's own barrel,
     * e.g. downloaded avatars). The decal follows the neck joint.
     */
    addFaceDecal(face, o = {}) {
      const d = createFaceDecal(face, o);
      head.add(d); faceState.face = face; faceState.rewrap = null;
      return d;
    },

    /** The head's attachment points (head space: origin at the neck joint, Y up, face towards -Z). */
    get headAttachments() { return headAtt; },
    /**
     * Swap the head for a Roblox head asset: a SpecialMesh (FileMesh) with Scale/Offset, plus the head's own
     * attachments (Vector3Values relative to the Head part's centre), as returned by describeHead().
     * The mesh is placed so its NeckRigAttachment sits on the neck joint (classic heads without one are
     * centred 0.6 studs above it), and accessories added afterwards weld to the head's own attachments.
     * @param {object} mesh parsed mesh
     * @param {{ scale?: number[], offset?: number[], attachments?: Record<string, number[]>, map?: THREE.Texture, color?: THREE.ColorRepresentation }} [o]
     */
    setHead(mesh, { scale = [1, 1, 1], offset = [0, 0, 0], attachments = {}, map = null, color } = {}) {
      const neckAtt = attachments.NeckRigAttachment;
      const centre = neckAtt ? [-neckAtt[0], -neckAtt[1], -neckAtt[2]] : [0, HEAD_H / 2, 0];
      headCentre = centre.slice();
      const g = geometryFromMesh(mesh);
      g.scale(scale[0], scale[1], scale[2]);
      g.translate(centre[0] + offset[0], centre[1] + offset[1], centre[2] + offset[2]);
      const old = parts.Head, dynamic = !!(mesh.facs && mesh.skinIndex && mesh.bones && mesh.bones.length);
      const skin = colors ? colors.skin : 0xf6dcc0;
      // a dynamic head's texture is the face painted over transparent skin, so the head wears HeadColor and
      // the texture rides on top as a layer that shares (and deforms with) the head geometry
      const mat = material({ map: dynamic ? null : map, color: color ?? (map && !dynamic ? 0xffffff : skin) });
      if (!map && old && old.material && old.material.map && faceState.tex === old.material.map) mat.map = old.material.map; // keep a wrapped live face
      const m = new THREE.Mesh(g, mat); m.name = "Head";
      g.computeBoundingBox(); headBox = g.boundingBox.clone();
      head.add(m);
      if (dynamic && map) {
        const layer = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false }));
        layer.name = "HeadTexture"; layer.renderOrder = 1; m.add(layer);
      }
      if (outline) { const ol = new THREE.Mesh(g, olBox); m.userData.outline = ol; head.add(ol); }
      if (old) { old.visible = false; if (old.userData.outline) old.userData.outline.visible = false; }
      parts.Head = m;
      for (const [k, v] of Object.entries(attachments)) if (k !== "NeckRigAttachment") headAtt[k] = [centre[0] + v[0], centre[1] + v[1], centre[2] + v[2]];
      dyn = null;
      if (dynamic) {
        const facs = parseFacs(mesh.facs);
        dyn = { facs, geom: g, scale, base: g.attributes.position.array.slice(), skinIndex: mesh.skinIndex, skinWeight: mesh.skinWeight,
          rowOf: mesh.bones.map((b) => facs.bones.indexOf(b.name)), offsets: new Float32Array(facs.rows * 3), last: null };
        rig.applyFaceControls();
      }
      return m;
    },
    /** True when the head is a dynamic (FACS) head driven by rig.faceControls. */
    get dynamicHead() { return !!dyn; },
    /**
     * Pose a dynamic head from rig.faceControls (Roblox FaceControls: 50 values, 0..1). The Animator calls this
     * every update; call it yourself after changing faceControls by hand. Returns true if the face changed.
     */
    applyFaceControls() {
      if (!dyn) return false;
      let key = ""; for (const n of FACE_CONTROLS) key += (faceControls[n] || 0) + ",";
      if (key === dyn.last) return false;
      dyn.last = key;
      const off = facsBoneOffsets(dyn.facs, faceControls, dyn.offsets), { base, skinIndex, skinWeight, rowOf, scale: s } = dyn;
      const pos = dyn.geom.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < 4; k++) {
          const w = skinWeight[v * 4 + k]; if (!w) continue;
          const r = rowOf[skinIndex[v * 4 + k]]; if (r === undefined || r < 0) continue;
          x += w * off[r * 3]; y += w * off[r * 3 + 1]; z += w * off[r * 3 + 2];
        }
        pos.array[v * 3] = base[v * 3] + x * s[0]; pos.array[v * 3 + 1] = base[v * 3 + 1] + y * s[1]; pos.array[v * 3 + 2] = base[v * 3 + 2] + z * s[2];
      }
      pos.needsUpdate = true; dyn.geom.computeVertexNormals(); dyn.geom.computeBoundingSphere();
      return true;
    },
    /** Roblox FaceControls for a dynamic head: `{ JawDrop: 0, LeftEyeClosed: 0, ... }` (all 50, 0..1). */
    faceControls,
    /** Bounding box of the current head mesh in head space (useful to size a face decal). */
    headBounds() { const b = new THREE.Box3(); if (parts.Head) { parts.Head.geometry.computeBoundingBox(); b.copy(parts.Head.geometry.boundingBox).applyMatrix4(parts.Head.matrix); } return b; },

    /** Replace the face decal. */
    setFace(image) { if (!headMaterial) return; const t = faceTexture(image, headMaterial.color.getStyle()); if (t) { headMaterial.map = t; headMaterial.color.set(0xffffff); headMaterial.needsUpdate = true; } },
  };

  // record the calls clone() replays (after the body package head below, which createRig itself redoes)
  for (const m of ["setHead", "setBodyPart", "addAccessory", "addLayeredClothing", "addFaceDecal", "setFace", "setClothing", "setBodyColors", "weld", "attachTo", "equipTool", "addIKControl"]) {
    const fn = rig[m];
    rig[m] = function (...args) { const r = fn.apply(rig, args); if (!building) history.push([m, args]); if (r && r.isObject3D && (shadowCast || shadowReceive)) shade(r); return r; }; // leave your objects' shadow flags alone unless shadows are on
  }
  const hipDesc = Object.getOwnPropertyDescriptor(rig, "hipHeight");
  Object.defineProperty(rig, "hipHeight", { get: hipDesc.get, set(v) { hipDesc.set.call(rig, v); if (!building) history.push(["hipHeight", [v]]); }, enumerable: true, configurable: true });
  let building = true;

  // a body package's head: a MeshPart fitted to its Size and placed by its NeckRigAttachment
  const headPart = opts.bodyParts && opts.bodyParts.Head;
  if (headPart && headPart.mesh && opts.body !== false) {
    const atts = Object.fromEntries(Object.entries(headPart.attachments || {}).map(([k, v]) => [k, Array.isArray(v) ? v : v.pos]));
    const { centre, extent } = fittedGeometry(headPart.mesh, null), sz = headPart.size || [extent.x, extent.y, extent.z];
    const sc = [extent.x > 1e-6 ? sz[0] / extent.x : 1, extent.y > 1e-6 ? sz[1] / extent.y : 1, extent.z > 1e-6 ? sz[2] / extent.z : 1];
    rig.setHead(headPart.mesh, { scale: sc, offset: [-centre.x * sc[0], -centre.y * sc[1], -centre.z * sc[2]], attachments: atts, map: headPart.map && headPart.map.isTexture ? headPart.map : null });
  }
  building = false;
  if (opts.shadows) rig.setShadows(opts.shadows === true || opts.shadows.cast !== false, opts.shadows === true || !!opts.shadows.receive);
  return rig;
}
