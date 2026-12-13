import type { Server } from "node:http";
export type RobloxNeed = { key: string; id?: number; format?: string | null; bundle?: number };
/** The Roblox client's content folder (newest install, or ROBLOX_CONTENT), or null. */
export function robloxContentDir(): string | null;
/** The browser step's compact link lines -> { key: url }. */
export function expandLinks(text: string): Record<string, string>;
/** The script to run in a signed-in tab on an https://assetdelivery.roblox.com page: resolves `needs` and posts them to the receiver. */
export function browserScript(needs: RobloxNeed[], o?: { receiver?: string }): string;
/** Listen on 127.0.0.1:<port> for the browser step's links (appended to <assets>/<dir>/locations.txt). */
export function receiveLinks(o?: { assets?: string; dir?: string; port?: number; log?: (s: string) => void }): Server;
/** One round of downloads from the manifest's "roblox" section into <assets>/<dir>; writes cast.json. */
export function fetchRoblox(o?: { assets?: string; dir?: string; manifest?: any; decodeDraco?: (b: Uint8Array) => any; log?: (s: string) => void; receiver?: string }): Promise<{ cast: Record<string, any>; needs: RobloxNeed[]; script: string | null }>;
/** The command line: one browser round, "receive", or "--open-cloud <decalPack|--bodies>" with ROBLOX_API_KEY. */
export function robloxCli(argv?: string[], o?: Parameters<typeof fetchRoblox>[0] & { port?: number }): Promise<unknown>;
