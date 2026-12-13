// Roblox items (used by default once downloaded; Roblox allows them in videos; the files stay out of git): what
// `npm run roblox` (blockrig/roblox/fetch) put in assets/roblox/, loaded by blockrig/roblox's loadRobloxCast before
// the canvas mounts: dynamic heads, hair and face accessories, clothing, Roblox's default avatar and body bundles,
// maps and props (unions decoded to their real shapes), decals and animations.
import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile, cancelRender } from "remotion";
import { loadRobloxCast } from "blockrig/roblox";
import type { RobloxCast, RobloxAccessory, RobloxHead, RobloxBody, RobloxMapItem } from "blockrig/roblox";

export type { RobloxCast, RobloxHead, RobloxBody, RobloxMapItem };
export type RobloxHair = RobloxAccessory & { cheek?: boolean };

const bytes = async (path: string) => {
  const r = await fetch(staticFile(path));
  if (!r.ok) throw new Error(path.endsWith("cast.json") ? "assets/roblox/cast.json is missing: run npm run roblox (Roblox items) or render with --no-roblox" : `roblox item ${path} is missing: run npm run roblox`);
  return new Uint8Array(await r.arrayBuffer());
};
const image = (path: string) => new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => fail(new Error(`roblox item ${path} is missing: run npm run roblox`)); i.src = staticFile(path); });

/** The Roblox items, or null when `enabled` is false. Holds the render until they are loaded. */
export function useRobloxCast(enabled: boolean): RobloxCast | null | undefined {
  const [cast, setCast] = useState<RobloxCast | null | undefined>(enabled ? undefined : null);
  const [handle] = useState(() => (enabled ? delayRender("Loading Roblox items") : null));
  useEffect(() => {
    if (!enabled || handle === null) return;
    loadRobloxCast({ bytes, image }).then((c) => { setCast(c); continueRender(handle); }).catch((e) => cancelRender(e));
  }, [enabled, handle]);
  return cast;
}
