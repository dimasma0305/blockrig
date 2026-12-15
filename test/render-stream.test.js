import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { streamShots } from "blockrig/render";
import { segmentList } from "../src/cli/frame-format.mjs";

test("Santa's 60 fps cuts do not accumulate millisecond container rounding", () => {
  const shots = Array.from({ length: 60 }, (_, start) => ({ file: "C:\\test clip.mp4", start, end: start + 1 }));
  const list = segmentList(shots, 60);
  assert.ok(list.startsWith("file 'C:/test clip.mp4'\nduration 0.016667\n"));
  const durations = [...list.matchAll(/duration (\d+\.\d+)/g)].map(m => Math.round(Number(m[1]) * 1e6));
  assert.equal(durations.reduce((sum, t) => sum + t, 0), 1000000);
});

const skip = spawnSync("ffmpeg", ["-version"]).status !== 0;
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", ...args, "pipe:1"]);
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "blockrig-stream-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const shots = [{ start: 2, end: 4, file: join(dir, "a.mp4") }, { start: 15, end: 16, file: join(dir, "b.mp4") }];
  return { dir, shots };
}

test("Santa rink revisions keep separated shots in order even when the last frame arrives first", { skip }, async t => {
  const { shots, dir } = setup(t);
  const image = color => ff("-f", "lavfi", "-i", "color=" + color + ":s=64x64", "-frames:v", "1", "-f", "mjpeg");
  const black = image("black"), white = image("white");
  let calls = 0;
  await streamShots({ shots, fps: 60, capture: async ({ frames, outputDir, onFrameBuffer }) => {
    calls++;
    assert.deepEqual(frames, [2, 3, 15]);
    assert.equal(outputDir, null);
    await onFrameBuffer(white, 15);
    await Promise.all([onFrameBuffer(black, 3), onFrameBuffer(white, 2)]);
  } });
  assert.equal(calls, 1);
  assert.deepEqual(readdirSync(dir).sort(), ["a.mp4", "b.mp4"]);
  const pixels = shots.map(s => ff("-i", s.file, "-f", "rawvideo", "-pix_fmt", "gray"));
  assert.deepEqual(pixels.map(p => p.length), [8192, 4096]);
  assert.ok(pixels[0][0] > 240 && pixels[0][4096] < 10 && pixels[1][0] > 240);
});

test("a WebGL failure after a complete shot leaves the previous cache alone", { skip }, async t => {
  const { shots, dir } = setup(t);
  const frame = ff("-f", "lavfi", "-i", "color=red:s=64x64", "-frames:v", "1", "-c:v", "png", "-f", "image2pipe");
  writeFileSync(shots[0].file, "previous");
  await assert.rejects(streamShots({ shots, fps: 30, imageFormat: "png", capture: async ({ onFrameBuffer }) => {
    await onFrameBuffer(frame, 2);
    await onFrameBuffer(frame, 3);
    throw new Error("WebGL failed");
  } }), /WebGL failed/);
  assert.equal(readFileSync(shots[0].file, "utf8"), "previous");
  assert.deepEqual(readdirSync(dir), ["a.mp4"]);
});

test("missing, duplicate and overlapping shot frames cannot become cache hits", async t => {
  const { shots } = setup(t);
  const capture = async () => {};
  await assert.rejects(streamShots({ shots, fps: 60, capture }), /Missing frame 2/);
  await assert.rejects(streamShots({ shots, fps: 60, capture: async ({ onFrameBuffer }) => {
    await onFrameBuffer(Buffer.of(1), 3);
    await onFrameBuffer(Buffer.of(1), 3);
  } }), /duplicate frame 3/);
  shots[1].start = 3;
  await assert.rejects(streamShots({ shots, fps: 60, capture }), /Invalid shot/);
});
