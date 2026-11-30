import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { expandLinks, browserScript } from "../src/roblox/fetch.js";
import { ROBLOX_ANIMATIONS, robloxLayer, robloxAnimationFor, defaultAvatar, avatarRig } from "../src/roblox/index.js";
import { R15_JOINT_OF } from "../src/index.js";

test("blockrig/roblox fetch: compact links expand, the browser step posts to the receiver", () => {
  const l = expandLinks("a/item c sc1 abc 99 ff\nb/mesh f sc2 def 98 ee\n# not available: c\nd/img u https://x.example/y");
  assert.equal(l["a/item"], "https://contentdelivery.roblox.com/v1/bytes/sc1/abc?__token__=exp=99~acl=/v1/bytes/sc1/abc*~hmac=ff");
  assert.ok(l["b/mesh"].startsWith("https://fts.rbxcdn.com/v2/sc2/def?encoding=zstd"));
  assert.equal(l["d/img"], "https://x.example/y");
  assert.equal(Object.keys(l).length, 3);
  const s = browserScript([{ key: "a/item", id: 5 }, { key: "b/bundle", bundle: 7 }], { receiver: "http://127.0.0.1:9000/" });
  assert.ok(s.includes('"http://127.0.0.1:9000/"') && s.includes('["a/item",5,null]') && s.includes('["b/bundle",0,null,7]'));
});

test("blockrig/roblox animations: a Roblox clip stands in for yours, masked, keeping your name and priority", () => {
  const e = ROBLOX_ANIMATIONS.entries();
  assert.deepEqual(e.animWalk, { assetId: 507777826, kind: "animation", about: ROBLOX_ANIMATIONS.walk.about });
  assert.equal(e.animCheer.loop, false);
  const roblox = { name: "x", priority: "Core", length: 1, loop: true, keyframes: [{ t: 0, poses: { LeftUpperLeg: { r: [1, 0, 0] }, RightUpperArm: { r: [1, 0, 0] }, Neck: { r: [0, 1, 0] } } }] };
  const anims = { animShocked: roblox, animWalk: roblox };
  const gasp = robloxAnimationFor({ name: "gasp", priority: "Action" }, anims);
  assert.equal(gasp.name, "gasp"); assert.equal(gasp.priority, "Action");
  assert.deepEqual(Object.keys(gasp.keyframes[0].poses), ["RightUpperArm"], "arms only: the face stays on the camera");
  assert.equal(robloxLayer({ clip: { name: "walk" }, weight: 1 }, anims).weight, 0.55, "the jog walk, softened for a stroll");
  const mine = { clip: { name: "phoneEar" } };
  assert.equal(robloxLayer(mine, anims), mine, "no Roblox animation: your clip");
});

test("blockrig/roblox avatarRig: only Roblox meshes, the classic head when no dynamic head", () => {
  const g = new THREE.BoxGeometry(1, 1, 1), idx = g.index.array;
  const mesh = { positions: g.attributes.position.array, normals: g.attributes.normal.array, uvs: g.attributes.uv.array, indices: Uint32Array.from(idx), faceCount: idx.length / 3, lods: [0, idx.length / 3] };
  const parts = Object.fromEntries(Object.keys(R15_JOINT_OF).filter((n) => n !== "HumanoidRootPart").map((n) => [n, { mesh, size: [1, 1, 1], attachments: {} }]));
  const rb = { bodies: { bundle: { parts }, blocky: { parts, default: true, head: { mesh, size: [1.2, 1.2, 1.2], attachments: { NeckRigAttachment: [0, -0.6, 0] } }, composite: {} } } };
  assert.equal(defaultAvatar(rb), rb.bodies.blocky);
  const rig = avatarRig({ avatar: defaultAvatar(rb), skin: "#f1c27d" });
  assert.ok(rig.object);
  assert.throws(() => avatarRig({ body: rb.bodies.bundle }), /Head/, "strict: a body bundle without a head is refused");
  assert.throws(() => avatarRig({}), /default avatar/);
});
