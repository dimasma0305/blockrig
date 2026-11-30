// Roblox items for LOCAL videos only (they belong to Roblox and their creators; Roblox allows them in videos): the
// "roblox" section of assets/manifest.json, downloaded into assets/roblox/ (git-ignored) by blockrig/roblox/fetch.
//   node scripts/fetch-roblox.mjs           one round: downloads what it can; prints the browser step when something
//                                           is still missing (run it in a signed-in tab on assetdelivery.roblox.com)
//   node scripts/fetch-roblox.mjs receive   the receiver the browser step posts its links to (127.0.0.1:8799)
// Repeat rounds until it says "roblox items ready". Kinds: see blockrig/roblox/fetch.js.
import { robloxCli } from "blockrig/roblox/fetch";
import { decodeDraco } from "./draco.mjs";

await robloxCli(process.argv.slice(2), { decodeDraco });
