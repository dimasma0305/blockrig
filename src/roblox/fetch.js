// Download Roblox items for a video (Node): catalog hair, clothing, faces, dynamic heads, body bundles, Roblox's own
// default avatar, Creator Store models / maps / decals, animations and emotes, all described in one manifest.
//
//   import { fetchRoblox, receiveLinks } from "blockrig/roblox";
//   const { cast, needs, script } = await fetchRoblox({ manifest, decodeDraco });   // assets/roblox/cast.json
//   receiveLinks();                                                                  // 127.0.0.1:8799, for the browser step
//
// Roblox asset delivery needs a signed-in browser, so this runs as a loop: each run downloads every file it has a link
// for, works out what is still missing (`needs`), and returns a script to run in a signed-in browser tab on an
// https://assetdelivery.roblox.com page. That script resolves the links and posts them to `receiveLinks` (a form post:
// an https page can navigate to this machine where a fetch() is blocked), and the next run downloads them. Items
// reference meshes and textures, fetched in later rounds. Nothing here reads cookies or signs in.
//
// Manifest ("roblox" in assets/manifest.json), by kind:
//   hair / accessory / face   { "assetId": 376548738, "kind": "hair" }          a catalog accessory (mesh + texture)
//   shirt / pants             { "assetId": 382537702, "kind": "shirt" }         classic clothing (its 585x559 template)
//   head                      { "bundle": 949, "kind": "head" }                 a dynamic head bundle (and its mood)
//   body                      { "bundle": 108, "kind": "body" }                 a body bundle (ROBLOX Girl, Rthro, UGC)
//   default                   { "kind": "default" }                             Roblox's default blocky avatar (from the
//                                                                               Roblox install + its 15 body meshes)
//   map                       { "assetId": 317197851, "kind": "map" }           a Creator Store model: a map or a prop
//   decalPack                 { "assetId": 6557969904, "kind": "decalPack" }    index a model and load selected decals
//   decal                     { "assetId": 14899077551, "kind": "decal" }       an image (a poster, a mouth shape)
//   animation                 { "assetId": 507770677, "kind": "animation", "loop": false }   an animation or emote
// Roblox items belong to Roblox and their creators: keep the downloaded files out of git.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import http from "node:http";
import { parseRbxm, findInstance, assetId, describeAccessory } from "../rbxm.js";
import { describeClothing, describeBodyParts } from "../avatar.js";
import { animationsIn } from "../keyframes.js";
import { parseMesh } from "../mesh.js";
import { writeMesh } from "../writer.js";
import { describeMap } from "../pack/map.js";

const zstd = (b) => (zlib.zstdDecompressSync ? zlib.zstdDecompressSync(b) : b);
const isImage = (b) => (b[1] === 0x50 && b[2] === 0x4e) || (b[0] === 0xff && b[1] === 0xd8);

/** BlockRig extra. Preserve each Decal's place in the model, including repeated names.
 * https://create.roblox.com/docs/reference/engine/classes/Decal
 * Prefer ColorMapContent and accept Texture from older Studio exports. */
function decalIndex(base, roots) {
  const images = new Map();
  function visit(node, parent) {
    const p = node.props, label = parent + (p.Name || node.className);
    if (node.className === "Decal") {
      const id = [p.ColorMapContent, p.ColorMap, p.TextureContent, p.Texture].map(assetId)
        .find(n => Number.isSafeInteger(n) && n > 0);
      if (id) {
        if (!images.has(id)) images.set(id, { item: `${base}/${id}`, textureId: id, paths: [] });
        images.get(id).paths.push(label);
      }
    }
    for (const child of node.children) visit(child, label + "/");
  }
  for (const root of roots) visit(root, "");
  return [...images.values()];
}

/** The Roblox client's content folder (the newest install), where its default avatar files live, or null. */
export function robloxContentDir() {
  if (process.env.ROBLOX_CONTENT) return process.env.ROBLOX_CONTENT;
  const roots = [path.join(process.env.LOCALAPPDATA ?? "", "Roblox", "Versions"), "C:/Program Files (x86)/Roblox/Versions", "/Applications/Roblox.app/Contents/Resources"];
  const found = [];
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    if (fs.existsSync(path.join(r, "content", "avatar", "characterR15.rbxm"))) found.push(path.join(r, "content"));
    for (const v of fs.readdirSync(r)) { const c = path.join(r, v, "content"); if (fs.existsSync(path.join(c, "avatar", "characterR15.rbxm"))) found.push(c); }
  }
  return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] ?? null;
}

/** Expand the browser step's compact link lines ("key c|f sc hash exp hmac", or "key u url") into { key: url }. */
export function expandLinks(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const [key, kind, a, b, c, d] = line.trim().split(/\s+/);
    if (!key || !kind || key.startsWith("#")) continue;
    out[key] = kind === "c" ? `https://contentdelivery.roblox.com/v1/bytes/${a}/${b}?__token__=exp=${c}~acl=/v1/bytes/${a}/${b}*~hmac=${d}`
      : kind === "f" ? `https://fts.rbxcdn.com/v2/${a}/${b}?encoding=zstd&version=1&__token__=key-id=1~exp=${c}~acl=/${a}/${b}*~hmac=${d}&Expires=${c}` : a;
  }
  return out;
}

/**
 * The browser step for `needs`: a script to run in a signed-in tab on an https://assetdelivery.roblox.com page. It
 * resolves every link (bundles through catalog.roblox.com) and submits them to the receiver as a form post.
 * @param {{ key: string, id?: number, format?: string|null, bundle?: number }[]} needs
 * @param {{ receiver?: string }} [o]
 */
export function browserScript(needs, { receiver = "http://127.0.0.1:8799/" } = {}) {
  const list = JSON.stringify(needs.map((n) => (n.bundle ? [n.key, 0, n.format ?? null, n.bundle] : [n.key, n.id, n.format ?? null])));
  return String.raw`(async () => {
  const needs = ${list};
  const loc = async (id, format) => { const r = await fetch("https://assetdelivery.roblox.com/v2/assetId/" + id, { credentials: "include", headers: format ? { "Roblox-AssetFormat": format } : {} }); const j = await r.json(); return (j.locations || [])[0]?.location || null; };
  const short = (k, u) => { let m = /^https:\/\/contentdelivery\.roblox\.com\/v1\/bytes\/(sc\d)\/([0-9a-f]+)\?__token__=exp=(\d+)~acl=[^~]+~hmac=([0-9a-f]+)$/.exec(u); if (m) return k + " c " + m.slice(1).join(" ");
    m = /^https:\/\/fts\.rbxcdn\.com\/v2\/(sc\d)\/([0-9a-f]+)\?encoding=zstd&version=1&__token__=key-id=1~exp=(\d+)~acl=[^~]+~hmac=([0-9a-f]+)&Expires=\d+$/.exec(u); return m ? k + " f " + m.slice(1).join(" ") : k + " u " + u; };
  const out = [], fails = [];
  for (let i = 0; i < needs.length; i += 12) await Promise.all(needs.slice(i, i + 12).map(async ([key, id, format, bundle]) => {
    try {
      if (bundle) {
        const b = await (await fetch("https://catalog.roblox.com/v1/bundles/" + bundle + "/details", { credentials: "include" })).json();
        for (const it of (b.items || []).filter((x) => x.type === "Asset")) { const u = await loc(it.id, format); if (u) out.push(short(key + "-" + it.id, u)); }
      } else { const u = await loc(id, format); if (u) out.push(short(key, u)); else fails.push(key); }
    } catch (e) { fails.push(key + " " + e.message); }
  }));
  const f = document.createElement("form"); f.method = "POST"; f.action = ${JSON.stringify(receiver)};
  const t = document.createElement("textarea"); t.name = "links"; t.value = out.join("\n"); f.appendChild(t); document.body.appendChild(f);
  setTimeout(() => f.submit(), 50);
  return out.length + " link(s) sent" + (fails.length ? "; not available: " + fails.join(", ") : "");
})()`;
}

/**
 * Listen on 127.0.0.1 (this machine only) for the browser step's links and append them to <assets>/<dir>/locations.txt.
 * @returns {http.Server}
 */
export function receiveLinks({ assets = "assets", dir = "roblox", port = 8799, log = console.log } = {}) {
  const root = path.join(assets, dir), txt = path.join(root, "locations.txt");
  return http.createServer((req, res) => {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Private-Network": "true" };
    if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
    let body = ""; req.on("data", (d) => (body += d)).on("end", () => {
      fs.mkdirSync(root, { recursive: true });
      // a form post (the browser step's link list) or a JSON { key: url } object
      const links = /x-www-form-urlencoded/.test(req.headers["content-type"] ?? "") ? new URLSearchParams(body).get("links") ?? ""
        : Object.entries(JSON.parse(body || "{}")).map(([k, u]) => `${k} u ${u}`).join("\n");
      fs.appendFileSync(txt, links.trim() + "\n");
      log(`received ${links.trim().split(/\n/).filter((l) => l && !l.startsWith("#")).length} link(s)`);
      res.writeHead(200, { "content-type": "text/plain", ...cors }); res.end("received: run the fetch again");
    });
  }).listen(port, "127.0.0.1", () => log(`receiving on http://127.0.0.1:${port} (Ctrl+C to stop)`));
}

/**
 * One round of downloads (see the file header). Returns `cast` (also written to <assets>/<dir>/cast.json: what
 * loadRobloxCast reads; its paths are relative to <assets>), `needs` and, when something is missing, the browser
 * `script` for it.
 * @param {{ assets?: string, dir?: string, manifest?: object, decodeDraco?: Function, log?: Function, receiver?: string }} [o]
 */
export async function fetchRoblox({ assets = "assets", dir = "roblox", manifest, decodeDraco, log = console.log, receiver } = {}) {
  manifest ??= JSON.parse(fs.readFileSync(path.join(assets, "manifest.json"), "utf8"));
  const DIR = path.join(assets, dir), rel = (key) => `${dir}/${key}`;
  const items = Object.entries(manifest.roblox ?? {}).filter(([k, v]) => !k.startsWith("$") && (v.assetId || v.bundle || v.kind === "default")).map(([name, v]) => ({ name, ...v }));
  fs.mkdirSync(DIR, { recursive: true });
  const locFile = path.join(DIR, "locations.json"), locations = fs.existsSync(locFile) ? JSON.parse(fs.readFileSync(locFile, "utf8")) : {};
  for (const f of ["locations.txt"]) { const t = path.join(DIR, f); if (fs.existsSync(t)) { Object.assign(locations, expandLinks(fs.readFileSync(t, "utf8"))); fs.unlinkSync(t); } }
  const file = (key) => path.join(DIR, key), have = (key) => fs.existsSync(file(key));
  // an item whose id changed (same name, new asset) starts over: its old files and links would otherwise be reused
  for (const it of items) {
    const mark = path.join(DIR, it.name, ".id"), id = String(it.assetId ?? (it.bundle ? `bundle-${it.bundle}` : it.kind));
    if (fs.existsSync(mark) && fs.readFileSync(mark, "utf8") !== id) {
      fs.rmSync(path.join(DIR, it.name), { recursive: true, force: true });
      for (const k of Object.keys(locations)) if (k.startsWith(`${it.name}/`) || k.startsWith(`${it.name}-`)) delete locations[k];
      log(`${it.name}: new asset id, fetching it again`);
    }
    if (!fs.existsSync(mark) && fs.existsSync(path.join(DIR, it.name))) fs.writeFileSync(mark, id);
  }
  async function download(key, url) {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.ok) throw new Error(`${key}: ${r.status}`);
    let b = Buffer.from(await r.arrayBuffer());
    if (b[0] === 0x28 && b[1] === 0xb5) b = zstd(b);
    fs.mkdirSync(path.dirname(file(key)), { recursive: true }); fs.writeFileSync(file(key), b);
  }
  const needs = [], cast = {};
  const want = (key, id, format) => { if (have(key)) return true; if (locations[key]) return false; needs.push({ key, id, format }); return false; };
  for (const [key, url] of Object.entries(locations)) if (url && !have(key)) { try { await download(key, url); log(`downloaded ${key}`); } catch (e) { log(`  ${e.message} (the link expired? run again for a fresh one)`); delete locations[key]; } }
  const bundleFiles = (base) => (fs.existsSync(file(base)) ? fs.readdirSync(file(base)).filter((f) => f.startsWith("bundle-")) : []);
  const isRbxm = (b) => b.subarray(0, 8).toString("latin1").startsWith("<roblox");

  for (const it of items) {
    const base = it.name;
    if (it.kind === "head") {
      if (!it.bundle) { log(`${base}: heads come as bundles ("bundle": <id>)`); continue; }
      const files = bundleFiles(base);
      if (!files.length) { if (!locations[`${base}/bundle`]) needs.push({ key: `${base}/bundle`, bundle: it.bundle, format: "avatar_meshpart_head" }); continue; }
      let head = null, mood = null;
      for (const f of files) {
        const b = fs.readFileSync(file(`${base}/${f}`)); if (!isRbxm(b)) continue;
        const roots = parseRbxm(b), mp = findInstance(roots, (x) => x.className === "MeshPart" && x.children.some((c) => c.className === "FaceControls"));
        if (mp) head = mp; else if (findInstance(roots, (x) => x.className === "KeyframeSequence" || x.className === "CurveAnimation")) mood = `${base}/${f}`;
      }
      if (!head) { log(`${base}: no dynamic head in the bundle`); continue; }
      const meshId = assetId(head.props.MeshId), texId = assetId(head.props.TextureID) ?? assetId(head.children.find((c) => c.className === "SurfaceAppearance")?.props.ColorMap);
      const okMesh = want(`${base}/mesh`, meshId), okTex = texId ? want(`${base}/texture`, texId) : true;
      const attachments = Object.fromEntries(head.children.filter((c) => c.className === "Attachment").map((a) => [a.props.Name, a.props.CFrame.pos]));
      if (okMesh && okTex) cast[base] = { kind: "head", mesh: rel(`${base}/mesh`), texture: texId ? rel(`${base}/texture`) : null, size: head.props.size ?? head.props.Size, attachments, mood: mood ? rel(mood) : null };
      continue;
    }
    if (it.kind === "default") {
      // Roblox's default avatar: its character model, classic head mesh, default face and R15 compositing meshes ship
      // with the Roblox client (content/avatar; ROBLOX_CONTENT points elsewhere); its 15 body meshes are Roblox assets
      const content = robloxContentDir();
      if (!content) { log(`${base}: no Roblox install found: install Roblox, or set ROBLOX_CONTENT to its content folder`); continue; }
      const copy = (from, to) => { const t = file(`${base}/${to}`); if (!fs.existsSync(t)) { fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(content, from), t); } return rel(`${base}/${to}`); };
      copy("avatar/characterR15.rbxm", "characterR15.rbxm");
      const headMesh = copy("avatar/heads/head.mesh", "head.mesh"), face = copy("textures/face.png", "face.png");
      const composite = Object.fromEntries(["R15CompositTorsoBase", "R15CompositLeftArmBase", "R15CompositRightArmBase"].map((n) => [n, copy(`avatar/compositing/${n}.mesh`, `${n}.mesh`)]));
      const roots = parseRbxm(fs.readFileSync(file(`${base}/characterR15.rbxm`)));
      let ready = true; const parts = {};
      for (const [n, p] of Object.entries(describeBodyParts(roots))) {
        if (n === "Head" || n === "HumanoidRootPart" || !p.meshId) continue;
        ready = want(`${base}/mesh-${n}`, p.meshId) && ready;
        parts[n] = { mesh: rel(`${base}/mesh-${n}`), texture: null, size: p.size, attachments: p.attachments };
      }
      const hp = findInstance(roots, (x) => x.className === "Part" && x.props.Name === "Head");
      const head = { mesh: headMesh, face, size: [1.2, 1.2, 1.2], // the classic head shows at its mesh's own size (1.2 studs)
        attachments: Object.fromEntries((hp?.children ?? []).filter((c) => c.className === "Attachment").map((a) => [a.props.Name, a.props.CFrame.pos])) };
      if (ready) cast[base] = { kind: "body", parts, head, composite, default: true };
      continue;
    }
    if (it.kind === "body") {
      if (!it.bundle) { log(`${base}: bodies come as bundles ("bundle": <id>)`); continue; }
      const files = bundleFiles(base);
      if (!files.length) { if (!locations[`${base}/bundle`]) needs.push({ key: `${base}/bundle`, bundle: it.bundle }); continue; }
      const parts = {};
      for (const f of files) {
        const b = fs.readFileSync(file(`${base}/${f}`)); if (!isRbxm(b)) continue;
        let found = {}; try { found = describeBodyParts(parseRbxm(b)); } catch { /* not a body part */ }
        for (const [n, p] of Object.entries(found)) if (n !== "Head" && n !== "HumanoidRootPart" && p.meshId && !parts[n]) parts[n] = p;
      }
      if (!Object.keys(parts).length) { log(`${base}: no body parts in the bundle`); continue; }
      let ready = true; const out = {};
      for (const [n, p] of Object.entries(parts)) {
        const okMesh = want(`${base}/mesh-${n}`, p.meshId), okTex = p.textureId ? want(`${base}/tex-${n}`, p.textureId) : true;
        ready = ready && okMesh && okTex;
        out[n] = { mesh: rel(`${base}/mesh-${n}`), texture: p.textureId ? rel(`${base}/tex-${n}`) : null, size: p.size, attachments: p.attachments };
      }
      if (ready) cast[base] = { kind: "body", parts: out };
      continue;
    }
    if (it.kind === "map") {
      if (!want(`${base}/item`, it.assetId)) continue;
      const roots = parseRbxm(fs.readFileSync(file(`${base}/item`)), { zstd });
      const d = describeMap(roots), meshes = {}, images = {}, unions = {};
      for (const id of d.refs.meshes) if (want(`${base}/mesh-${id}`, id)) meshes[id] = rel(`${base}/mesh-${id}`);
      // unions (CSG): their shapes are separate assets (PartOperationAsset); without one a union draws as its box
      for (const id of d.refs.unions ?? []) if (want(`${base}/union-${id}`, id)) unions[id] = rel(`${base}/union-${id}`);
      for (const id of d.refs.images) {
        const k = `${base}/img-${id}`;
        if (!want(k, id)) continue;
        const b = fs.readFileSync(file(k));
        if (isImage(b)) { images[id] = rel(k); continue; }
        // an old decal id: the asset is a Decal model whose Texture is the image
        try { const t = assetId(findInstance(parseRbxm(b), (x) => x.props.Texture)?.props.Texture); if (t && want(`${base}/img-${t}`, t)) { fs.copyFileSync(file(`${base}/img-${t}`), file(k)); images[id] = rel(k); } } catch { /* not a model either */ }
      }
      fs.writeFileSync(file(`${base}/map.json`), JSON.stringify({ parts: d.parts, lights: d.lights }));
      cast[base] = { kind: "map", data: rel(`${base}/map.json`), meshes, images, unions };
      const nu = d.refs.unions?.size ?? 0;
      log(`${base}: ${d.parts.length} parts, ${Object.keys(meshes).length}/${d.refs.meshes.size} meshes, ${Object.keys(images).length}/${d.refs.images.size} images${nu ? `, ${Object.keys(unions).length}/${nu} unions` : ""}`);
      continue;
    }
    const itemKey = `${base}/item`;
    if (it.kind === "decalPack") {
      // A user-supplied Studio export lives alongside the cache, outside the replaceable item folder.
      const model = [file(base + ".rbxm"), file(base + ".rbxmx")].find(f => fs.existsSync(f));
      if (!model && !want(itemKey, it.assetId)) continue;
      const index = decalIndex(base, parseRbxm(fs.readFileSync(model ?? file(itemKey)), { zstd }));
      fs.mkdirSync(file(base), { recursive: true });
      fs.writeFileSync(file(`${base}/index.json`), JSON.stringify(index, null, 2));
      const source = path.join(assets, "reactions.json");
      const reactions = fs.existsSync(source) ? JSON.parse(fs.readFileSync(source, "utf8")) : {};
      const selected = new Set(Object.values(reactions).map(r => r?.item).filter(k => typeof k === "string" && k.startsWith(base + "/")));
      const byItem = new Map(index.map(entry => [entry.item, entry.textureId]));
      for (const key of selected) {
        const id = byItem.get(key);
        if (!id) throw new Error(`${key} is absent from ${base}/index.json`);
        const imageKey = `${base}/img-${id}`;
        if (!want(imageKey, id)) continue;
        if (!isImage(fs.readFileSync(file(imageKey)))) { log(`${key}: expected a decal image`); continue; }
        cast[key] = { kind: "decal", image: rel(imageKey) };
      }
      log(`${base}: ${index.length} unique decal images, ${selected.size} selected. See ${file(base + "/index.json")}`);
      continue;
    }
    if (!want(itemKey, it.assetId, it.format)) continue;
    if (it.kind === "decal") {
      // an image from the Creator Store: the asset is the image, or (most decals) a Decal model whose Texture is it
      const b = fs.readFileSync(file(itemKey));
      if (isImage(b)) { cast[base] = { kind: "decal", image: rel(itemKey) }; continue; }
      let t = null; try { t = assetId(findInstance(parseRbxm(b), (x) => x.props.Texture)?.props.Texture); } catch { /* not a model */ }
      if (!t) { log(`${base}: not an image or a decal`); continue; }
      if (want(`${base}/image`, t)) cast[base] = { kind: "decal", image: rel(`${base}/image`) };
      continue;
    }
    if (it.kind === "animation") {
      // the asset is the KeyframeSequence itself, or (emotes, pack items) a model pointing at it by AnimationId
      const roots = parseRbxm(fs.readFileSync(file(itemKey)));
      const opts = { loop: it.loop, speed: it.speed, priority: it.priority };
      if (findInstance(roots, (x) => x.className === "KeyframeSequence" || x.className === "CurveAnimation")) { cast[base] = { kind: "animation", file: rel(itemKey), ...opts }; continue; }
      const anims = animationsIn(roots), a = anims.find((x) => !it.slot || x.slot === it.slot || x.name === it.slot) ?? anims[0];
      if (!a) { log(`${base}: no animation in the item`); continue; }
      if (want(`${base}/anim`, a.id)) cast[base] = { kind: "animation", file: rel(`${base}/anim`), ...opts };
      continue;
    }
    const roots = parseRbxm(fs.readFileSync(file(itemKey)));
    if (it.kind === "shirt" || it.kind === "pants") {
      const c = describeClothing(roots), id = it.kind === "shirt" ? c.shirt : c.pants;
      if (!id) { log(`${base}: no ${it.kind} template in the item`); continue; }
      if (want(`${base}/template`, id)) cast[base] = { kind: it.kind, template: rel(`${base}/template`) };
    } else {
      const a = describeAccessory(roots), texId = a.textureId ?? a.colorMapId;
      const okMesh = want(`${base}/mesh`, a.meshId), okTex = texId ? want(`${base}/texture`, texId) : true;
      if (okMesh && okTex) cast[base] = { kind: it.kind ?? "accessory", mesh: rel(`${base}/mesh`), texture: texId ? rel(`${base}/texture`) : null, attachment: a.attachment, scale: a.scale, offset: a.offset };
    }
  }
  // mesh v7 is Draco-compressed: decode it here and save it as v4, so the video needs no Draco decoder
  const meshFiles = Object.entries(cast).flatMap(([n, c]) => (c.kind === "map" ? Object.values(c.meshes).map((m) => [n, m]) : c.kind === "body" ? Object.values(c.parts).map((p) => [n, p.mesh]) : c.mesh ? [[n, c.mesh]] : []));
  for (const [n, m] of meshFiles) {
    const f = path.join(assets, m);
    if (!fs.existsSync(f)) continue;
    const b = fs.readFileSync(f);
    if (b.subarray(0, 12).toString("latin1") !== "version 7.00") continue;
    if (!decodeDraco) { log(`  ${n}: a v7 (Draco) mesh: pass decodeDraco to decode it`); continue; }
    // (a dynamic head keeps its face expressions: FACS data needs 6.00, which 4.00 has no room for)
    try { const pm = parseMesh(b, { decodeDraco }), v = pm.facs?.length ? "6.00" : "4.00"; fs.writeFileSync(f, Buffer.from(writeMesh(pm, v))); log(`decoded ${n} mesh (v7 Draco -> v${v[0]})`); }
    catch (e) { log(`  ${n}: could not decode its v7 mesh (${e.message})`); }
  }
  fs.writeFileSync(locFile, JSON.stringify(locations, null, 1));
  for (const [n, c] of Object.entries(cast)) if (c.template && !isImage(fs.readFileSync(path.join(assets, c.template)))) log(`  warning: ${n} template is not an image`);
  fs.writeFileSync(path.join(DIR, "cast.json"), JSON.stringify(cast, null, 1));
  if (!needs.length) { log(`roblox items ready: ${Object.keys(cast).length} in ${path.join(DIR, "cast.json")} (never commit the files)`); return { cast, needs, script: null }; }
  fs.writeFileSync(path.join(DIR, "needs.json"), JSON.stringify(needs, null, 1));
  return { cast, needs, script: browserScript(needs, { receiver }) };
}

/**
 * The whole command line in one call, for a project's scripts/fetch-roblox.mjs:
 *   node scripts/fetch-roblox.mjs           one round (prints the browser step when something is missing)
 *   node scripts/fetch-roblox.mjs receive   the link receiver
 */
export async function robloxCli(argv = process.argv.slice(2), o = {}) {
  if (argv[0] === "receive") return receiveLinks(o);
  const { needs, script } = await fetchRoblox(o);
  if (script) {
    (o.log ?? console.log)(`${needs.length} item(s) need a signed-in browser. Start the receiver (this script with "receive"), then run this in a
signed-in browser tab on an https://assetdelivery.roblox.com page, and run this script again:\n`);
    (o.log ?? console.log)(script);
  }
}
