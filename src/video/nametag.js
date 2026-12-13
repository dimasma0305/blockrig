// Roblox-style overhead names: a username floating over a character's head, popping in (a quick overshoot) and
// always facing the camera. A sprite in the 3D scene, so it sits exactly over the head in every camera and is hidden
// by walls like the head is. Browser only (drawn on a canvas). BlockRig extra.
//
//   const tag = nameTag("Strellic", { color: "#00e5ea" }); scene.add(tag);
//   placeTag(tag, rig, local, { from: 0.4 });           // each frame, after posing the rig; local = s into the shot
//   tag.visible = false;                                // in the shots without it
//
// Added 2026-12-04 (examples/sekai): "make the username pop from their head", instead of a list of names in a sticker.
import * as THREE from "three";

/**
 * A name tag sprite: bold white text with a dark outline on a soft dark pill (`pill: false` for text only), `height`
 * studs tall. `color` tints the text (a team colour); `icon` is an optional emoji / short badge before the name.
 * @returns {THREE.Sprite | null} null outside the browser
 */
export function nameTag(text, { color = "#ffffff", height = 0.62, pill = true, icon = "", font = "800 96px Montserrat, Arial Black, sans-serif" } = {}) {
  if (typeof document === "undefined") return null;
  const label = icon ? `${icon} ${text}` : text;
  const c = document.createElement("canvas"), g = c.getContext("2d");
  g.font = font; const w = Math.ceil(g.measureText(label).width), H = 150, W = w + 120;
  c.width = W; c.height = H;
  g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
  if (pill) { g.fillStyle = "rgba(10,12,20,0.55)"; const r = H / 2 - 8; g.beginPath(); g.roundRect(6, 8, W - 12, H - 16, r); g.fill(); }
  g.lineJoin = "round"; g.lineWidth = 16; g.strokeStyle = "rgba(0,0,0,0.9)"; g.strokeText(label, W / 2, H / 2 + 4);
  g.fillStyle = color; g.fillText(label, W / 2, H / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.renderOrder = 10; s.name = `tag:${text}`;
  s.userData.tag = { aspect: W / H, height };
  s.scale.set((W / H) * height, height, 1);
  return s;
}

/** The pop: 0 before `from`, a quick overshoot (1.18) and settle by 0.35 s after it. */
export function tagPop(t, from = 0) {
  const u = (t - from) / 0.35; if (u <= 0) return 0; if (u >= 1) return 1;
  return 1 + Math.sin(u * Math.PI * 1.25) * 0.18 * (1 - u) - (1 - Math.min(1, u * 2.2)) ** 2;
}

/**
 * Put a tag over a rig's head (frame-pure: each frame after posing). It rises a little as it pops; `lift` studs over
 * the top of the head (the Neck joint + the head's height).
 */
export function placeTag(tag, rig, t, { from = 0, lift = 0.75 } = {}) {
  if (!tag) return;
  const k = tagPop(t, from), { aspect, height } = tag.userData.tag, o = rig.object ?? rig;
  tag.visible = k > 0.001;
  o.updateMatrixWorld(true);
  const at = new THREE.Vector3(); rig.jointPosition ? rig.jointPosition("Neck", at) : o.getWorldPosition(at);
  const sc = o.scale?.y ?? 1;
  tag.position.copy(at).add(new THREE.Vector3(0, (1.25 + lift) * sc - 0.25 * (1 - Math.min(1, k)), 0));
  tag.scale.set(aspect * height * k * sc, height * k * sc, 1);
}
