// BlockRig extra. A browser-free experiment on the first PhysicsLab rigid-body bake.
// Run npm run physics, then npm install --prefix out/dawn --no-save webgpu@0.6.2
// and node scripts/native-physics.mjs from the template. https://github.com/dawn-gpu/node-webgpu
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { BoxGeometry, SphereGeometry, Matrix4, Quaternion, Vector3, PerspectiveCamera } from "three";
import { streamEncoder } from "blockrig/render";
import { create, globals } from "../out/dawn/node_modules/webgpu/index.js";

const start = performance.now();
const [demo] = JSON.parse(readFileSync("assets/physics-lab.json", "utf8"));
const { tracks, hz, steps } = demo.clip;
const width = 1920, height = 1080, bytes = width * height * 4;
const output = "out/native-physics.mp4";
const encoder = streamEncoder(width, height);
const gpu = create([]);
const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
if (!adapter) throw Error("No WebGPU adapter");
console.log(adapter.info.vendor, adapter.info.description, adapter.info.architecture, encoder);
const device = await adapter.requestDevice();
const { GPUTextureUsage: T, GPUBufferUsage: B, GPUMapMode } = globals;
const shapes = [{ id: "base", size: [12, .4, 6] }, ...demo.shapes];
if (shapes.length !== 6) throw Error("Expected PhysicsLab impact demo");
const vertices = [];
const draws = shapes.map(s => {
  const shape = s.radius ? new SphereGeometry(s.radius, 48, 32) : new BoxGeometry(...s.size);
  const { position, normal } = shape.toNonIndexed().attributes;
  const first = vertices.length / 6;
  for (let i = 0; i < position.count; i++) {
    vertices.push(position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i));
  }
  return { first, count: position.count };
});
const data = new Float32Array(vertices);
const vertex = device.createBuffer({ size: data.byteLength, usage: B.VERTEX | B.COPY_DST });
device.queue.writeBuffer(vertex, 0, data);
const camera = new PerspectiveCamera(34, width / height, .1, 100);
camera.position.set(3.6, 6.8, 13.4);
camera.lookAt(0, 1.8, 0);
camera.updateMatrixWorld();
const scene = new Float32Array(16 + 6 * 20);
new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray(scene);
scene.set([.11,.21,.32,1, 1,.46,.12,1, .11,.82,.87,1, 1,.28,.38,1, 1,.8,.2,1, .4,.52,.93,1], 16+6*16);
const uniform = device.createBuffer({ size: scene.byteLength, usage: B.UNIFORM | B.COPY_DST });
const shader = device.createShaderModule({ code: `
struct Scene { camera: mat4x4f, model: array<mat4x4f,6>, color: array<vec4f,6> }
@group(0) @binding(0) var<uniform> scene: Scene;
struct Point {
  @builtin(position) clip: vec4f,
  @location(0) p: vec3f,
  @location(1) n: vec3f,
  @location(2) @interpolate(flat) id: u32,
}
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @builtin(instance_index) id: u32) -> Point {
  let m = scene.model[id];
  let world = m * vec4f(p,1);
  var clip = scene.camera * world;
  clip.z = (clip.z + clip.w) * 0.5;
  return Point(clip, world.xyz, (m * vec4f(n,0)).xyz, id);
}
@fragment fn fs(v: Point) -> @location(0) vec4f {
  let n = normalize(v.n);
  let light = normalize(vec3f(-.45,1,.45));
  let eye = normalize(vec3f(3.6,6.8,13.4) - v.p);
  let shine = pow(max(dot(n, normalize(light+eye)),0.),72.);
  let rim = pow(1.-max(0.,dot(n,eye)),3.);
  var color = scene.color[v.id].rgb * (.56 + .51 * max(dot(n,light),0.) + .1*n.y);
  let line = abs(fract(v.p.xz + .5) - .5) / max(fwidth(v.p.xz), vec2f(.0001));
  if (v.id == 0u && n.y > .9) {
    color += vec3f(.11,.18,.2)*(1.-smoothstep(0.,1.6,min(line.x,line.y)));
    let edge = min(6.-abs(v.p.x),3.-abs(v.p.z));
    color += vec3f(.23,.68,.76) * (1.-smoothstep(0.,.045,edge));
    for(var i=1u;i<=4u;i++) {
      let p = scene.model[i][3].xyz;
      let h = max(0.,p.y-.55);
      let d = distance(v.p.xz,p.xz);
      color *= 1. - .88*exp(-d*d/(.23+h*.23))/(1.+h);
    }
  }
  return vec4f(color + .66*shine + vec3f(.14,.29,.41)*rim,1);
}` });
const pipeline = await device.createRenderPipelineAsync({
  layout: "auto",
  vertex: { module: shader, entryPoint: "vs", buffers: [{ arrayStride: 24, attributes: [
    { shaderLocation: 0, offset: 0, format: "float32x3" }, { shaderLocation: 1, offset: 12, format: "float32x3" },
  ] }] },
  fragment: { module: shader, entryPoint: "fs", targets: [{ format: "rgba8unorm" }] },
  depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" },
  multisample: { count: 4 },
});
const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform } }] });
const size = [width,height];
const texture = device.createTexture({ size, format: "rgba8unorm", usage: T.RENDER_ATTACHMENT | T.COPY_SRC });
const msaa = format => device.createTexture({ size, format, sampleCount: 4, usage: T.RENDER_ATTACHMENT }).createView();
const pass = {
  colorAttachments: [{ view: msaa("rgba8unorm"), resolveTarget: texture.createView(), loadOp:"clear", storeOp:"discard", clearValue:[.025,.052,.11,1] }],
  depthStencilAttachment: { view: msaa("depth24plus"), depthLoadOp:"clear", depthClearValue:1, depthStoreOp:"discard" },
};
const readback = device.createBuffer({ size: bytes, usage: B.MAP_READ | B.COPY_DST });
const ff = spawn("ffmpeg", ["-v","error","-nostdin","-y","-f","rawvideo","-pix_fmt","rgba","-s",width+"x"+height,
  "-framerate",String(hz),"-i","pipe:0","-c:v",encoder,...(encoder==="h264_nvenc"?["-cq","16","-b:v","0"]:["-crf","18"]),
  "-pix_fmt","yuv420p","-movflags","+faststart",output],{ windowsHide:true, stdio:["pipe","ignore","inherit"] });
const closed = once(ff,"close");
ff.stdin.on("error", e => console.error(e.message));
const drawStart = performance.now();
try {
  for (let f = 0; f < steps; f++) {
    for (const [i, shape] of shapes.entries()) {
      const { p, q } = tracks[shape.id][f];
      new Matrix4().makeRotationFromQuaternion(new Quaternion(...q)).setPosition(new Vector3(...p)).toArray(scene,16+i*16);
    }
    device.queue.writeBuffer(uniform,0,scene);
    const cmd = device.createCommandEncoder();
    const draw = cmd.beginRenderPass(pass);
    draw.setPipeline(pipeline);
    draw.setBindGroup(0,bind);
    draw.setVertexBuffer(0,vertex);
    draws.forEach(({count,first},i) => draw.draw(count,1,first,i));
    draw.end();
    cmd.copyTextureToBuffer({texture},{buffer:readback,bytesPerRow:width*4},size);
    device.queue.submit([cmd.finish()]);
    await readback.mapAsync(GPUMapMode.READ);
    const frame = Buffer.from(new Uint8Array(readback.getMappedRange()));
    readback.unmap();
    await new Promise((ok,fail) => ff.stdin.write(frame, e => e ? fail(e) : ok()));
  }
  ff.stdin.end();
  if ((await closed)[0] !== 0) throw Error("Native encoding failed");
  const stop = performance.now();
  console.log({ output, frames:steps, seconds:(stop-start)/1000, fps:steps*1000/(stop-start), renderAndEncodeFps:steps*1000/(stop-drawStart) });
} finally {
  if (ff.exitCode === null) ff.kill();
  device.destroy();
}
