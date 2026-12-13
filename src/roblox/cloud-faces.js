import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { parseRbxm } from "../rbxm.js";
import { cloudAsset } from "../pack/open-cloud.js";
import { decalIndex, selectedDecals, packModel } from "./decal-pack.js";

function save(file, data) {
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

function image(bytes) {
  return bytes.length > 12 && (bytes.toString("hex", 0, 8) === "89504e470d0a1a0a" ||
    bytes.toString("hex", 0, 3) === "ffd8ff" ||
    (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"));
}

function gallery(base, index, ready) {
  const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const cards = index.map(({ item, paths, textureId }) => `<figure>
    ${ready.has(item) ? `<img loading="lazy" src="img-${textureId}" alt="">` : "<b>Unavailable</b>"}
    <figcaption><code>${item}</code><br>${paths.map(escape).join("<br>")}</figcaption></figure>`);
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>${base} · BlockRig faces</title><style>
body{font:16px system-ui;background:#14151b;color:#fafafa;margin:3vw}h1{margin-bottom:.2em}
input{padding:12px;width:min(90%,30em);border-radius:8px;font:inherit}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px;margin-top:22px}
figure{background:#272935;margin:0;padding:12px;border-radius:12px;overflow-wrap:anywhere}
img{width:100%;aspect-ratio:1;object-fit:contain;border-radius:8px;background:#edd7b3}
figcaption{color:#bcc1d3;font-size:13px;margin-top:8px}code{user-select:all;color:#93f4df;font-size:15px}
</style><h1>${base}</h1><p>${ready.size} of ${index.length} images available. Copy a face ID into assets/reactions.json.</p>
<input type="search" placeholder="Find by name or ID" aria-label="Find by name or ID">
<main>${cards.join("\n")}</main><script>
document.querySelector("input").oninput = e => {
  const q = e.target.value.toLowerCase().trim();
  for (const card of document.querySelectorAll("figure")) card.hidden = !card.textContent.toLowerCase().includes(q);
};
</script>`;
}

/** BlockRig extra. Cache a Creator Store decal pack independently of the browser download queue. */
export async function downloadFaces(base, { assets = "assets", dir = "roblox", manifest, log = console.log } = {}) {
  manifest ??= JSON.parse(fs.readFileSync(path.join(assets, "manifest.json"), "utf8"));
  const pack = manifest.roblox?.[base];
  if (pack?.kind !== "decalPack" || !Number.isSafeInteger(pack.assetId) || pack.assetId < 1)
    throw new Error(`Expected a decalPack with a numeric assetId for ${base} in assets/manifest.json.`);
  const key = process.env.ROBLOX_API_KEY?.trim();
  const folder = path.join(assets, dir, base), file = name => path.join(folder, name);
  const get = id => {
    if (!key) throw new Error("Run npm run faces:setup on Windows or set ROBLOX_API_KEY locally to download faces.");
    return cloudAsset(id, key);
  };
  const cached = fs.existsSync(file(".id")) && fs.readFileSync(file(".id"), "utf8") === String(pack.assetId);
  const model = packModel(folder) ?? (cached && fs.existsSync(file("item")) ? file("item") : null);
  const bytes = model ? fs.readFileSync(model) : await get(pack.assetId);
  const index = decalIndex(base, parseRbxm(bytes, { zstd: zlib.zstdDecompressSync && (b => zlib.zstdDecompressSync(b)) }));
  if (!index.length) throw new Error(`No Decal texture IDs found in model ${pack.assetId}.`);
  fs.mkdirSync(folder, { recursive: true });
  if (!model) save(file("item"), bytes);
  if (!model || model === file("item")) save(file(".id"), String(pack.assetId));
  save(file("index.json"), JSON.stringify(index, null, 2));
  const selected = selectedDecals(assets, base, index);
  const ready = new Set(), pending = [];
  for (const entry of index) {
    const target = file("img-" + entry.textureId);
    if (fs.existsSync(target) && image(fs.readFileSync(target))) ready.add(entry.item);
    else pending.push(entry);
  }
  log(`${base}: ${index.length} unique faces, ${ready.size} cached, ${pending.length} to download.`);
  let stopped;
  for (const { item, textureId } of pending) {
    try {
      const data = await get(textureId);
      if (!image(data)) { log(`${item}: expected a decal image.`); continue; }
      save(file("img-" + textureId), data);
      ready.add(item);
      if (ready.size % 25 === 0) log(`${ready.size}/${index.length} faces ready`);
    } catch (error) {
      if (![400, 403, 404, 410].includes(error.status)) { stopped = error; break; }
      log(`${item}: ${error.message}`);
    }
  }
  save(file("gallery.html"), gallery(base, index, ready));
  log(`Gallery: ${path.resolve(file("gallery.html"))}`);
  if (stopped) throw stopped;
  const castFile = path.join(assets, dir, "cast.json");
  const cast = fs.existsSync(castFile) ? JSON.parse(fs.readFileSync(castFile, "utf8")) : {};
  for (const name of Object.keys(cast)) if (name.startsWith(base + "/")) delete cast[name];
  for (const { item, textureId } of selected) {
    if (ready.has(item)) cast[item] = { kind: "decal", image: `${dir}/${base}/img-${textureId}` };
  }
  save(castFile, JSON.stringify(cast, null, 1));
  if (ready.size !== index.length) throw new Error(`${index.length - ready.size} unavailable faces. Rerun to retry missing images.`);
  log(`${ready.size} faces ready, ${selected.length} selected in assets/reactions.json.`);
}
