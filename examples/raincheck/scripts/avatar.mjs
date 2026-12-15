import fs from "node:fs";
import {createHash} from "node:crypto";
import {unzipSync} from "fflate";

// VRoid Studio AvatarSample_G, see docs/references.md.
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const file="assets/cc0/rain.vrm";
const expected="ad5750ce944b708155abb7ac6807e19d7f5e73a939f0ee32daf0539acfca57c0";
if(fs.existsSync(file)){
  if(hash(fs.readFileSync(file))!==expected)throw Error("Unexpected avatar at "+file+". Check your local changes.");
}else{
  const response=await fetch("https://opengameart.org/sites/default/files/avatarsample_g.zip",{signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error("Avatar download returned "+response.status);
  const archive=new Uint8Array(await response.arrayBuffer());
  if(hash(archive)!=="3dc643aa55bf565512aa445775943b3ee93c71dc157b8ea8394863d494811b34")throw Error("Unexpected avatar archive");
  const model=unzipSync(archive)["AvatarSample_G.vrm"];
  if(!model || hash(model)!==expected)throw Error("Avatar checksum mismatch");
  fs.mkdirSync("assets/cc0",{recursive:true});
  fs.writeFileSync(file,model,{flag:"wx"});
}
console.log("Verified "+file);
