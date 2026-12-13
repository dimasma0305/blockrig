import fs from "node:fs";
import path from "node:path";
import { assetId } from "../rbxm.js";

export function packModel(folder) {
  return [folder + ".rbxm", folder + ".rbxmx"].find(f => fs.existsSync(f));
}

/** BlockRig extra. Preserve each Decal's place in the model, including repeated names.
 * https://create.roblox.com/docs/reference/engine/classes/Decal
 * Prefer ColorMapContent and accept Texture from older Studio exports. */
export function decalIndex(base, roots) {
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

/** Only selected textures belong in cast.json, even when the entire gallery is cached. */
export function selectedDecals(assets, base, index) {
  const source = path.join(assets, "reactions.json");
  const reactions = fs.existsSync(source) ? JSON.parse(fs.readFileSync(source, "utf8")) : {};
  const selected = new Set(Object.values(reactions).flatMap(r => [r?.item, r?.alternate]).filter(k => typeof k === "string" && k.startsWith(base + "/")));
  const byItem = new Map(index.map(entry => [entry.item, entry]));
  return [...selected].map(key => {
    if (!byItem.has(key)) throw new Error(`${key} is absent from ${base}/index.json`);
    return byItem.get(key);
  });
}
