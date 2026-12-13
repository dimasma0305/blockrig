// Inputs to the browser bundle. Keep build and encoding settings in the key.
// CLI-only changes (such as QA or voice scripts) leave the picture alone.
// Explicit project imports, generated assets and story props are tracked separately.
import path from "node:path";
import fs from "node:fs";

export function visualSource(relative){
  const file=relative.split(path.sep).join("/");
  if(file.endsWith(".d.ts")) return false;
  return !file.startsWith("cli/") || [
    "cli/bundle.mjs","cli/project.mjs","cli/webpack.mjs","cli/frame-format.mjs",
    "cli/render.mjs","cli/visual-cache.mjs",
  ].includes(file);
}

// Breathing and accessory motion can span cuts and depend on absolute time.
export function pictureKey(sha,code,shared,entry,clip,shot,assets,settings){
  return sha([code,shared,entry,clip,shot.start,shot.end,assets,settings]);
}

// Only reuse metadata to join a complete set of matching segments. A cache
// miss always goes through the real composition before drawing any frames.
export function warmSize(file,key,{fresh,only}){
  if(fresh || only.length) return;
  try{
    const {signature,width,height}=JSON.parse(fs.readFileSync(file,"utf8"));
    if(signature===key && [width,height].every(v=>Number.isSafeInteger(v) && v>0))
      return {width,height};
  }catch(e){
    if(e.code!=="ENOENT" && !(e instanceof SyntaxError)) throw e;
  }
}
