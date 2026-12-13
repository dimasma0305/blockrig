// Roblox items for LOCAL videos only (they belong to Roblox and their creators; Roblox allows them in videos): the
// "roblox" section of assets/manifest.json, downloaded into assets/roblox/ (git-ignored) by blockrig/roblox/fetch.
//   blockrig roblox           one round: downloads what it can; prints the browser step when something
//                                           is still missing (run it in a signed-in tab on assetdelivery.roblox.com)
//   blockrig roblox receive   the receiver the browser step posts its links to (127.0.0.1:8799)
// Repeat rounds until it says "roblox items ready". Kinds: see blockrig/roblox/fetch.js.
import { robloxCli } from "blockrig/roblox/fetch";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

// Windows DPAPI binds the encrypted key to this user on this machine.
// https://learn.microsoft.com/powershell/module/microsoft.powershell.security/convertfrom-securestring
// PowerShell supplies the key only to the downloader process. Never pass it in arguments or print it.
function windowsDownload(pack, setup, file) {
  const script = `
    $ErrorActionPreference = 'Stop'
    # Load Windows PowerShell's own security module even when launched from PowerShell 7.
    $env:PSModulePath = Join-Path $PSHOME Modules
    Import-Module Microsoft.PowerShell.Security
    $file = $env:BLOCKRIG_KEY_FILE
    if ($env:BLOCKRIG_SETUP -eq '1') {
      Write-Host 'Create a personal key with legacy-asset:manage at https://create.roblox.com/dashboard/credentials'
      $key = Read-Host 'Paste Roblox Open Cloud key (hidden)' -AsSecureString
      if (!$key -or !$key.Length) { throw 'No key entered.' }
      [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file)) | Out-Null
      [IO.File]::WriteAllText($file, ($key | ConvertFrom-SecureString))
    } else {
      $key = [IO.File]::ReadAllText($file) | ConvertTo-SecureString
    }
    $env:ROBLOX_API_KEY = [Net.NetworkCredential]::new('', $key).Password
    if (!$env:ROBLOX_API_KEY.Trim()) { throw 'Run npm run faces:setup to replace the empty key.' }
    & $env:BLOCKRIG_NODE $env:BLOCKRIG_ENTRY --open-cloud $env:BLOCKRIG_PACK
    exit $LASTEXITCODE
  `;
  const shell = path.join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  const result = spawnSync(shell, ["-NoProfile", "-Command", script], {
    windowsHide: true, stdio: "inherit",
    env: { ...process.env, BLOCKRIG_NODE: process.execPath, BLOCKRIG_ENTRY: fileURLToPath(import.meta.url),
      BLOCKRIG_KEY_FILE: file, BLOCKRIG_PACK: pack, BLOCKRIG_SETUP: setup ? "1" : "0" },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

const args = process.argv.slice(2);
if (args[0] === "--open-cloud") {
  try {
    const setup = args[2] === "--setup";
    if (!args[1] || !/^[\w-]+$/.test(args[1]) || args.length !== (setup ? 3 : 2))
      throw new Error("Usage: blockrig roblox --open-cloud <decalPack|--bodies> [--setup]");
    const windows = process.platform === "win32" && process.env.LOCALAPPDATA;
    const file = windows && path.join(windows, "BlockRig", "roblox-open-cloud.dpapi");
    if (setup && !windows) throw new Error("Set ROBLOX_API_KEY in your environment and run npm run faces.");
    if (setup || (file && !process.env.ROBLOX_API_KEY && fs.existsSync(file))) windowsDownload(args[1], setup, file);
    else await robloxCli(args);
  } catch (error) {
    console.error(`blockrig: ${error.message}`);
    process.exitCode = 1;
  }
} else {
  const { decodeDraco } = await import("./draco.mjs");
  await robloxCli(args, { decodeDraco });
}
