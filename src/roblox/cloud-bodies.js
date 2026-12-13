import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { R15_JOINT_OF, describeBodyParts } from "../avatar.js";
import { parseRbxm } from "../rbxm.js";
import { parseMesh } from "../mesh.js";
import { writeMesh } from "../writer.js";
import { cloudAsset } from "../pack/open-cloud.js";
import { roleOf } from "../pack/pack.js";
import { image, save } from "./cloud-cache.js";

// https://create.roblox.com/docs/reference/engine/enums/AssetType
// Torso, RightArm, LeftArm, LeftLeg, RightLeg. Keep the selected head and its face accessories.
const names = Object.keys(R15_JOINT_OF);

/** BlockRig extra. Cache complete R15 torso and limb sets in fetchRoblox's existing body format. */
export async function downloadBodies({ assets = "assets", dir = "roblox", manifest, decodeDraco, log = console.log } = {}) {
  manifest ??= JSON.parse(fs.readFileSync(path.join(assets, "manifest.json"), "utf8"));
  const bodies = Object.entries(manifest.roblox ?? {}).filter(([k, v]) => !k.startsWith("$") && v?.kind === "body");
  if (!bodies.length) throw new Error("Add a body with a bundle ID to assets/manifest.json first.");
  const root = path.join(assets, dir), castFile = path.join(root, "cast.json");
  const key = process.env.ROBLOX_API_KEY?.trim();
  for (const [base, { bundle }] of bodies) {
    if (!/^[\w-]+$/.test(base) || !Number.isSafeInteger(bundle) || bundle < 1)
      throw new Error("Expected a body name and positive numeric bundle ID.");
    const folder = path.join(root, base), file = name => path.join(folder, name);
    const mark = "bundle-" + bundle;
    if (fs.existsSync(file(".id")) && fs.readFileSync(file(".id"), "utf8") !== mark)
      throw new Error(`Use a new body name for bundle ${bundle}. ${base} contains a different asset.`);
    fs.mkdirSync(folder, { recursive: true });
    save(file(".id"), mark);
    // https://create.roblox.com/docs/reference/engine/classes/AssetService#GetBundleDetailsAsync
    const details = file("details.json");
    if (!fs.existsSync(details)) {
      const res = await fetch(`https://catalog.roblox.com/v1/bundles/${bundle}/details`, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`Bundle ${bundle} details unavailable (HTTP ${res.status}).`);
      const data = await res.json();
      const ids = data.items.filter(i => i.type === "Asset" && roleOf(i.assetType) === "body").map(i => i.id);
      if (!ids.length) throw new Error(`No body assets in bundle ${bundle}.`);
      save(details, JSON.stringify(ids));
    }
    let count = 0;
    async function asset(name, id, convert) {
      if (fs.existsSync(file(name))) return fs.readFileSync(file(name));
      if (!key) throw new Error("Run npm run bodies -- --setup on Windows or set ROBLOX_API_KEY locally.");
      const bytes = await convert(await cloudAsset(id, key));
      save(file(name), bytes);
      count++;
      return bytes;
    }
    const model = bytes => describeBodyParts(parseRbxm(bytes, { zstd: zlib.zstdDecompressSync && (b => zlib.zstdDecompressSync(b)) }));
    const found = {};
    log(`${base} · Roblox bundle ${bundle}`);
    for (const id of JSON.parse(fs.readFileSync(details, "utf8"))) {
      let parsed;
      const bytes = await asset("bundle-" + id, id, b => { parsed = model(b); return b; });
      Object.assign(found, parsed ?? model(bytes));
    }
    const missing = names.filter(n => !found[n]?.meshId || !found[n].size);
    if (missing.length) throw new Error(`${base} needs a complete R15 body. Missing ${missing.join(", ")}.`);
    const parts = {};
    for (const name of names) {
      const { meshId, textureId, size, attachments } = found[name];
      await asset("mesh-" + name, meshId, async b => {
        const v7 = b.toString("latin1", 0, 12) === "version 7.00";
        if (v7 && !decodeDraco) ({ decodeDraco } = await import("../cli/draco.mjs"));
        const mesh = parseMesh(b, { decodeDraco });
        return v7 ? Buffer.from(writeMesh(mesh, "4.00")) : b;
      });
      if (textureId) await asset("tex-" + name, textureId, b => {
        if (!image(b)) throw new Error(`${base} needs an image for ${name}.`);
        return b;
      });
      parts[name] = { mesh: `${dir}/${base}/mesh-${name}`, texture: textureId ? `${dir}/${base}/tex-${name}` : null, size, attachments };
    }
    const cast = fs.existsSync(castFile) ? JSON.parse(fs.readFileSync(castFile, "utf8")) : {};
    cast[base] = { kind: "body", parts };
    save(castFile, JSON.stringify(cast, null, 1));
    log(`${base} ready · ${names.length} parts, ${count} new files`);
  }
}
