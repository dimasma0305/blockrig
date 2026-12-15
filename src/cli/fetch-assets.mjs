// Download every asset listed in assets/manifest.json (keys starting with "$" are notes, skipped). Assets first:
// see the assets skill for where things come from. Everything lands in git-ignored folders under assets/, and
// assets/credits.json records the source and licence of each item (paste CC-BY credits into the video description).
//
//   kenney:    Kenney packs (CC0) by slug        -> assets/kenney/<slug>/...      (zip, signed-link flow, GLB folder kept)
//   github:    raw files from a GitHub repo      -> assets/github/<name>/...      (e.g. KayKit, Kenney starter kits)
//   hdri:      Poly Haven skies (CC0)            -> assets/hdri/<name>.hdr
//   textures:  Poly Haven PBR sets (CC0)         -> assets/textures/<name>/{diff,rough,nor_gl}.jpg
//   ambientcg: ambientCG PBR sets (CC0)          -> assets/textures/<name>/{diff,rough,nor_gl}.jpg
//   polypizza: poly.pizza models (licence read from each page) -> assets/polypizza/<name>.glb
//   music:     recordings supplied by the project owner -> assets/audio/music/<filename>
//   blockrig assets [--only <section>]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const UA = { "user-agent": "Mozilla/5.0 (blockrig-video-template)" };
const creditsFile = "assets/credits.json";

async function get(url, headers = {}) {
  const r = await fetch(url, { headers: { ...UA, ...headers }, redirect: "follow" });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
}
function save(file, buf, root = "assets") {
  const relative = path.relative(root, file);
  if (path.isAbsolute(relative) || relative.split(path.sep)[0] === "..") throw new Error("Asset path must stay inside its destination folder");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + randomUUID() + ".part";
  try {
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
const have = file => {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  return stat?.isFile() && stat.size > 0;
};

// Keep local paths and private download URLs out of credits, console output and errors.
async function recording(name, source) {
  let data;
  if (path.isAbsolute(source)) {
    try { data = fs.readFileSync(source); }
    catch { throw new Error(`music/${name}: cannot read the supplied file`); }
  } else {
    if (!/^https:\/\//i.test(source)) throw new Error(`music/${name}: expected a direct HTTPS URL or absolute file path`);
    try {
      const response = await fetch(source, { signal: AbortSignal.timeout(120000) });
      if (!response.ok) throw new Error();
      data = Buffer.from(await response.arrayBuffer());
    } catch { throw new Error(`music/${name}: download failed, check the direct link`); }
  }
  // Probe only the declared audio format. A provider can return a sign-in page with HTTP 200.
  const format = path.extname(name).slice(1).toLowerCase();
  const probe = spawnSync("ffprobe", ["-v", "error", "-f", format, "-i", "pipe:0", "-select_streams", "a:0",
    "-show_entries", "stream=codec_name", "-of", "csv=p=0"], { input: data, encoding: "utf8", timeout: 30000 });
  if (probe.error?.code === "ENOENT") throw new Error("Install ffprobe to verify music downloads");
  if (probe.status !== 0 || !probe.stdout.trim()) throw new Error(`music/${name}: expected a valid ${format} audio file`);
  return data;
}

// ---- a small zip reader (stored + deflate), so no unzip tool is needed on any OS
function unzip(buf, keep) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (name.endsWith("/") || !keep(name)) continue;
    const lnlen = buf.readUInt16LE(off + 26), lxlen = buf.readUInt16LE(off + 28), data = buf.subarray(off + 30 + lnlen + lxlen, off + 30 + lnlen + lxlen + csize);
    out.push({ name, data: method === 0 ? data : zlib.inflateRawSync(data) });
  }
  return out;
}

// ---- Kenney: page (cookies) -> download-link (cookies + Referer) -> signed zip
async function kenney(slug) {
  const page = `https://kenney.nl/assets/${slug}`;
  const r1 = await get(page);
  const cookies = (r1.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const hex = Buffer.from(`assets/${slug}`).toString("hex");
  const r2 = await get(`https://kenney.nl/download-link/${hex}`, { cookie: cookies, referer: page, "x-requested-with": "XMLHttpRequest", accept: "application/json" });
  const { url } = await r2.json();
  if (!url) throw new Error(`kenney ${slug}: no download link`);
  return Buffer.from(await (await get(url, { cookie: cookies, referer: page })).arrayBuffer());
}

/** BlockRig extra. Automatic checks are opt-in per project and never start a Roblox sign-in. */
export async function fetchAssets({ only, automatic = false, track } = {}) {
  const file = "assets/manifest.json";
  if (automatic && !fs.existsSync(file)) return;
  const manifest = only==="sfx" && !fs.existsSync(file) ? {} : JSON.parse(fs.readFileSync(file, "utf8"));
  const auto = manifest.$autoFetch === true;
  if (automatic && !auto && !track) return;
  const entries = k => {
    if ((only && only !== k) || (automatic && !auto && k !== "music")) return [];
    return Object.entries(manifest[k] ?? {}).filter(([n]) => !n.startsWith("$"));
  };
  // Interactive prefetch only. Automatic sound restores use the actual cue list in prepareFoley.
  if (!automatic && (only==="sfx" || (!only && manifest.sfx))) {
    const {ensureSfx,SFX}=await import("./sound-bank.mjs");
    const sfx=manifest.sfx??{};
    if(!Array.isArray(sfx.$preload??[])) throw Error("Expected sfx.$preload to be a list of sound names");
    const names=[...(sfx.$preload??[]),...Object.keys(sfx).filter(n=>!n.startsWith("$"))];
    await ensureSfx(only==="sfx"&&!names.length?Object.keys(SFX):names);
  }
  const credits = have(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, "utf8")) : {};
  let changed = false;
  const credit = (name, o) => {
    changed = true;
    credits[name] = { ...o, fetched: new Date().toISOString().slice(0, 10) };
  };
  const log = message => { if (!automatic) console.log(message); };

  for (const [name, o] of entries("music")) {
    if (!/^[\w-][\w. -]*\.(mp3|wav|flac|ogg)$/i.test(name)) throw new Error("Expected a music filename with a supported audio extension");
    const out = "assets/audio/music/" + name;
    const requested = track && path.resolve(track) === path.resolve(out);
    if (automatic && !auto && !requested) continue;
    if (o.sourceEnv && !/^BLOCKRIG_[A-Z0-9_]+$/.test(o.sourceEnv)) throw new Error("Music source variables must start with BLOCKRIG_");
    if (!have(out)) {
      const cacheDir = process.env.BLOCKRIG_MUSIC_CACHE || path.join(os.homedir(), ".cache", "blockrig", "music");
      const cached = o.cache === true && path.join(cacheDir, name);
      const source = (o.sourceEnv && process.env[o.sourceEnv]) || (cached && have(cached) && cached) || o.url;
      if (!source) {
        const message = `music/${name}: supply ${o.sourceEnv ?? "a direct download URL"} or place the file at ${out}`;
        if (!o.optional || requested) throw new Error(message);
        log("Skipped optional " + message);
        continue;
      }
      const data = await recording(name, source);
      if (cached && source !== cached) save(cached, data, cacheDir);
      save(out, data);
      console.log("Restored " + out);
    } else if (credits["music/" + name]) continue;
    credit("music/" + name, { source: o.page, title: o.title, author: o.author, licence: o.licence });
  }

  for (const [slug, o] of entries("kenney")) {
    const dir = `assets/kenney/${slug}`;
    const attribution = { source: `https://kenney.nl/assets/${slug}`, licence: "CC0 1.0", author: "Kenney (kenney.nl)" };
    const marker = path.join(dir, ".done");
    if (fs.existsSync(marker)) {
      const index = fs.readFileSync(marker, "utf8").trim();
      // Older downloads only left an empty flag. Index the installed files once for future repairs.
      const paths = index ? JSON.parse(index) : fs.readdirSync(dir, { recursive: true })
        .filter(n => n !== ".done" && fs.statSync(path.join(dir, n)).isFile())
        .map(n => n.split(path.sep).join("/"));
      if (paths.some(n => /\.glb$/i.test(n)) && paths.every(n => have(path.join(dir, n)))) {
        if (!index) save(marker, JSON.stringify(paths));
        if (!credits["kenney/" + slug]) credit("kenney/" + slug, attribution);
        continue;
      }
    }
    const zip = await kenney(slug);
    // keep the GLB models (+ their textures) and the licence; FBX/OBJ/previews are skipped
    // newer packs call the folder "GLB format", older ones "GLTF format" (both hold .glb files)
    const glb = /Models\/(GLB|GLTF) format\//i;
    const keep = (n) => /(^|\/)(License|LICENSE)[^/]*\.txt$/.test(n) || (glb.test(n) && /\.(glb|gltf|bin|png|jpg)$/i.test(n)) || (o.keep && new RegExp(o.keep).test(n));
    const files = unzip(zip, keep);
    const outputs = files.map(f => {
      const dest = path.join(dir, f.name.replace(/^.*?Models\/(GLB|GLTF) format\//i, "").replace(/^.*\/(License[^/]*\.txt)$/i, "$1"));
      if (!have(dest)) save(dest, f.data);
      return path.relative(dir, dest).split(path.sep).join("/");
    });
    if (!outputs.length) throw new Error(`kenney/${slug}: no matching files`);
    save(marker, JSON.stringify(outputs));
    credit(`kenney/${slug}`, attribution);
    console.log(`kenney/${slug}: ${files.length} files`);
  }

  for (const [name, o] of entries("github")) {
    if (credits["github/" + name] && o.files.every(f => have(`assets/github/${name}/${f}`))) continue;
    for (const f of o.files) { const out = `assets/github/${name}/${f}`; if (!have(out)) save(out, Buffer.from(await (await get(o.base + encodeURI(f))).arrayBuffer())); }
    credit(`github/${name}`, { source: o.page ?? o.base, licence: o.licence, author: o.author });
    log(`github/${name}: ${o.files.length} files`);
  }

  const phFiles = async (id) => (await get(`https://api.polyhaven.com/files/${id}`)).json();
  for (const [name, o] of entries("hdri")) {
    const out = `assets/hdri/${name}.hdr`;
    if (have(out) && credits["hdri/" + name]) continue;
    if (!have(out)) { const f = await phFiles(o.id); save(out, Buffer.from(await (await get(f.hdri[o.res ?? "2k"].hdr.url)).arrayBuffer())); }
    credit(`hdri/${name}`, { source: `https://polyhaven.com/a/${o.id}`, licence: "CC0 1.0", author: "Poly Haven" });
    log(`hdri/${name}`);
  }
  const maps = [["diff", "Diffuse"], ["rough", "Rough"], ["nor_gl", "nor_gl"]];
  const complete = name => maps.every(([map]) => have(`assets/textures/${name}/${map}.jpg`));
  for (const [name, o] of entries("textures")) {
    if (complete(name) && credits["textures/" + name]) continue;
    let f;
    for (const [map, key] of maps) {
      const out = `assets/textures/${name}/${map}.jpg`;
      if (have(out)) continue;
      f ??= await phFiles(o.id);
      const e = f[key]?.[o.res ?? "1k"]?.jpg;
      if (e) save(out, Buffer.from(await (await get(e.url)).arrayBuffer()));
    }
    credit(`textures/${name}`, { source: `https://polyhaven.com/a/${o.id}`, licence: "CC0 1.0", author: "Poly Haven" });
    log(`textures/${name}`);
  }
  for (const [name, o] of entries("ambientcg")) {
    const dir = `assets/textures/${name}`;
    if (complete(name) && credits["textures/" + name]) continue;
    if (!complete(name)) {
      const zip = Buffer.from(await (await get(`https://ambientcg.com/get?file=${o.id}_${o.res ?? "1K-JPG"}.zip`)).arrayBuffer());
      for (const f of unzip(zip, (n) => /_(Color|Roughness|NormalGL)\.jpg$/i.test(n))) {
        const dest = `${dir}/${/Color/i.test(f.name) ? "diff" : /Roughness/i.test(f.name) ? "rough" : "nor_gl"}.jpg`;
        if (!have(dest)) save(dest, f.data);
      }
    }
    credit(`textures/${name}`, { source: `https://ambientcg.com/view?id=${o.id}`, licence: "CC0 1.0", author: "ambientCG" });
    log(`textures/${name} (ambientCG)`);
  }
  for (const [name, o] of entries("polypizza")) {
    const out = `assets/polypizza/${name}.glb`;
    if (have(out) && (automatic || credits["polypizza/" + name])) continue;
    const html = await (await get(`https://poly.pizza/m/${o.id}`)).text();
    const licence = /"Licence"\s*:\s*"([^"]+)"/.exec(html)?.[1] ?? "unknown";
    const author = /"Creator"\s*:\s*\{[^}]*"Username"\s*:\s*"([^"]+)"/.exec(html)?.[1] ?? /"Attribution"\s*:\s*"([^"]+)"/.exec(html)?.[1];
    const glb = /https:\/\/static\.poly\.pizza\/[\w-]+\.glb/.exec(html)?.[0];
    if (!glb) { console.log(`polypizza/${name}: no GLB on the page`); continue; }
    if (!have(out)) save(out, Buffer.from(await (await get(glb)).arrayBuffer()));
    credit(`polypizza/${name}`, { source: `https://poly.pizza/m/${o.id}`, licence, author, animated: /"Animated"\s*:\s*true/.test(html) });
    log(`polypizza/${name}: ${licence}${author ? ` by ${author}` : ""}`);
  }

  if (changed || (!automatic && !have(creditsFile))) save(creditsFile, JSON.stringify(credits, null, 2) + "\n");
  if (automatic) return;
  const needCredit = Object.entries(credits).filter(([n, c]) => !n.startsWith("music/") && !/^CC0/i.test(c.licence ?? ""));
  console.log(`\nassets ready. credits: ${creditsFile}${needCredit.length ? `\nNEEDS CREDIT in the video description:\n${needCredit.map(([n, c]) => `  ${n}: ${c.licence}${c.author ? ` by ${c.author}` : ""} (${c.source})`).join("\n")}` : ""}`);
}
