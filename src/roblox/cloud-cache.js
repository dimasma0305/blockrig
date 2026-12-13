import fs from "node:fs";

export function save(file, data) {
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

export function image(bytes) {
  return bytes.length > 12 && (bytes.toString("hex", 0, 8) === "89504e470d0a1a0a" ||
    bytes.toString("hex", 0, 3) === "ffd8ff" ||
    (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"));
}
