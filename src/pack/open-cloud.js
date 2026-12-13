import { setTimeout as pause } from "node:timers/promises";
import zlib from "node:zlib";

// https://devforum.roblox.com/t/creator-action-required-new-asset-delivery-api-endpoints-for-community-tools/3574403/87
// Asset Delivery v1 returns a temporary location. Never forward the key to that URL or log either response.
async function request(url, headers) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(45000) })
      .catch(() => null);
    if (response?.ok) return response;
    const status = response?.status;
    await response?.body?.cancel().catch(() => {});
    const retry = Number(response?.headers.get("retry-after")) || 2 ** attempt;
    if (attempt < 3 && (!status || status === 429 || status >= 500) && retry <= 60) {
      await pause(Math.max(1, retry) * 1000);
      continue;
    }
    const hint = {
      401: "Check the Open Cloud key, expiration and IP restrictions.",
      403: "Check legacy-asset:manage and your account's access to this asset.",
      404: "Asset unavailable.",
      429: "Rate limited. Wait and rerun to resume.",
    }[status] ?? "Check your connection and rerun to resume.";
    throw Object.assign(new Error(`Roblox ${status ?? "network error"}. ${hint}`), { status });
  }
}

/** BlockRig extra. Download one permitted Roblox asset with a personal Open Cloud key. */
export async function cloudAsset(id, key) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Expected a positive Roblox asset ID.");
  const api = await request(`https://apis.roblox.com/asset-delivery-api/v1/assetId/${id}`, { "x-api-key": key });
  const data = await api.json().catch(() => null);
  // A delivery failure can also arrive in an otherwise successful JSON response.
  if (!data?.location && data?.errors?.length) {
    const status = Number(data.errors[0]?.code);
    throw Object.assign(new Error(`Roblox could not deliver asset ${id}.`), { status });
  }
  let url;
  try { url = new URL(data?.location); } catch { throw new Error(`No delivery location for asset ${id}.`); }
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !(url.hostname.endsWith(".rbxcdn.com") || url.hostname === "contentdelivery.roblox.com")) {
    throw new Error(`Unexpected Roblox delivery host for asset ${id}.`);
  }
  const response = await request(url.href);
  const bytes = await response.arrayBuffer().catch(() => null);
  if (!bytes) throw new Error(`Incomplete download for asset ${id}.`);
  const buffer = Buffer.from(bytes);
  if (buffer.length < 4 || buffer.readUInt32LE() !== 0xfd2fb528) return buffer;
  if (!zlib.zstdDecompressSync) throw new Error("Use Node 24 for Zstandard-compressed Roblox assets.");
  return zlib.zstdDecompressSync(buffer);
}
