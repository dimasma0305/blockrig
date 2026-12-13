// An export-only alternative to a guide cue. Leave the Studio timeline and project audio untouched.
import fs from "node:fs";
import path from "node:path";

export function musicEdit(args, story) {
  const i = args.indexOf("--track");
  if (i < 0) return null;
  const [shot, source] = args.slice(i + 1), j = args.indexOf("--offset");
  const offset = j < 0 ? 0 : Number(args[j + 1]);
  const index = story.music?.findIndex(m => m.fromShot === shot) ?? -1;
  if (index < 0 || !source || source.startsWith("--")) throw new Error("--track needs a music section's starting shot and a file or none");
  if (!Number.isFinite(offset) || offset < 0) throw new Error("--offset must be a nonnegative number of seconds");
  if (source === "none") return { index, suffix: "-clean", file: null };
  const file = path.resolve(source), stat = fs.statSync(file);
  if (!stat.isFile()) throw new Error("Expected a local music file");
  return { index, suffix: "-track", file, offset, size: stat.size, modified: stat.mtimeMs };
}
