// BlockRig extra. Node-only offline output. No browser or hardware dependency at import time.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { renameSync, rmSync } from "node:fs";
import { resolve } from "node:path";

function codec(encoder, crf) {
  if (encoder === "h264_nvenc") return ["-c:v", encoder, "-preset", "p5", "-rc", "vbr", "-cq", String(crf - 2), "-b:v", "0"];
  if (encoder === "libx264") return ["-c:v", encoder, "-preset", "fast", "-crf", String(crf)];
  throw new Error("Expected h264_nvenc or libx264");
}

/** BlockRig extra. Encode a real test frame to detect unavailable drivers and FFmpeg builds. */
export function streamEncoder(width, height) {
  const probe = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-f", "lavfi", "-i",
    `color=size=${width}x${height}`, "-frames:v", "1", ...codec("h264_nvenc", 18), "-f", "null", "-"],
    { windowsHide: true, timeout: 10000, stdio: "ignore" });
  return probe.status === 0 ? "h264_nvenc" : "libx264";
}

function openPipe(file, args) {
  const child = spawn("ffmpeg", ["-nostdin", "-y", "-v", "error", "-xerror", ...args, file],
    { windowsHide: true, stdio: ["pipe", "ignore", "pipe"], timeout: 600000 });
  let message = "";
  child.stderr.on("data", chunk => { message = (message + chunk).slice(-2048); });
  child.stdin.on("error", error => { message ||= error.message; });
  child.on("error", error => { message ||= error.message; });
  const closed = new Promise(done => child.once("close", code => done(code)));
  return {
    async write(data) {
      const error = await new Promise(done => child.stdin.write(data, done));
      if (error) throw new Error("FFmpeg input failed: " + (message || error.message));
    },
    async finish() {
      child.stdin.end();
      if (await closed !== 0) throw new Error("FFmpeg failed: " + message);
    },
    async abort() {
      child.stdin.destroy();
      child.kill();
      await closed;
    },
  };
}

/**
 * BlockRig extra. Capture sorted, non-overlapping [start,end) shots in one pass.
 * Await onFrameBuffer in each worker for backpressure. Delivery can be out of order.
 * https://www.remotion.dev/docs/renderer/render-frames
 */
export async function streamShots({ shots, capture, fps, imageFormat = "jpeg", encoder = "libx264" }) {
  if (!Number.isFinite(fps) || fps <= 0) throw new Error("Invalid fps");
  if (!["jpeg", "png"].includes(imageFormat)) throw new Error("Expected jpeg or png");
  const png = imageFormat === "png";
  const args = ["-f", "image2pipe", "-framerate", String(fps), "-vcodec", png ? "png" : "mjpeg", "-i", "pipe:0", "-an",
    ...(png ? ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_range", "tv"] : []),
    ...codec(encoder, png ? 16 : 18), "-pix_fmt", "yuv420p"];
  const frames = [], files = new Set(), pending = new Map();
  const parts = shots.map(({ start, end, file }) => {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= end ||
        start <= (frames.at(-1) ?? -1) || !file || files.has(resolve(file))) throw new Error("Invalid shot range or destination");
    files.add(resolve(file));
    for (let f = start; f < end; f++) frames.push(f);
    return { end, file, temp: file + "." + randomUUID() + ".part.mp4" };
  });
  if (!frames.length) return;
  const expected = new Set(frames);
  let next = 0, index = 0, pipe, tail = Promise.resolve(), accepting = true;
  function onFrameBuffer(buffer, frame) {
    if (!accepting || !expected.delete(frame) || !buffer?.length) throw new Error("Unexpected or duplicate frame " + frame);
    pending.set(frame, buffer);
    while (pending.has(frames[next])) {
      const f = frames[next++], data = pending.get(f);
      pending.delete(f);
      tail = tail.then(async () => {
        const part = parts[index];
        pipe ??= openPipe(part.temp, args);
        await pipe.write(data);
        if (f + 1 === part.end) {
          await pipe.finish();
          pipe = undefined;
          index++;
        }
      });
    }
    // A stalled worker must not let an entire feature accumulate in memory.
    if (pending.size > 64) throw new Error("Too many frames waiting for frame " + frames[next]);
    return tail;
  }
  try {
    await capture({ frames: [...frames], outputDir: null, imageFormat, onFrameBuffer });
    await tail;
    if (next !== frames.length) throw new Error("Missing frame " + frames[next]);
    for (const part of parts) renameSync(part.temp, part.file);
  } finally {
    accepting = false;
    await tail.catch(() => {});
    await pipe?.abort();
    for (const part of parts) rmSync(part.temp, { force: true });
  }
}
