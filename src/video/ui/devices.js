// Devices that show app screens in the 3D scene, so a video never builds a phone from a box and a panel again:
// appDevice (an iPhone, Android phone, tablet, laptop, monitor or TV, real proportions, with its bezel and the app on
// it), holdDevice (held up at a character's hand, turned to the camera or to the holder: frame-pure, from the rig's
// joints) and appScreenOn (an app on a downloaded model's own display, via screenSurface / fitToScreen). BlockRig extra.
//
//   const phone = appDevice("iphone", { app: "instagram", post }); scene.add(phone);
//   holdDevice(phone, rig, { toward: "camera" }); phone.show(spec, p);     // each frame, after posing the rig
//   const laptop = robloxProp(rb.maps.propLaptop, { width: 2.6 }); appScreenOn(laptop, { app: "linux", windows }, towardViewer);
import * as THREE from "three";
import { beveledBox, keyBank } from "../detail.js";
import { appScreen } from "./index.js";
import { screenSurface, fitToScreen } from "../screens.js";

/** Device sizes in studs (a blocky hand is ~0.8 across): the screen, the body around it, how the app is wrapped. */
export const DEVICES = {
  iphone: { screen: [0.62, 1.34], body: [0.72, 1.46, 0.07], radius: 0.1, wrap: "iphone", handheld: true },
  android: { screen: [0.62, 1.36], body: [0.7, 1.46, 0.07], radius: 0.07, wrap: "android", handheld: true },
  tablet: { screen: [1.5, 2.0], body: [1.64, 2.14, 0.06], radius: 0.1, wrap: null, handheld: true },
  laptop: { screen: [2.2, 1.38], body: [2.34, 1.52, 0.05], radius: 0.04, wrap: null, base: [2.34, 0.07, 1.6] },
  monitor: { screen: [3.2, 1.8], body: [3.34, 1.94, 0.1], radius: 0.03, wrap: null, stand: true },
  tv: { screen: [4.8, 2.7], body: [4.92, 2.82, 0.12], radius: 0.02, wrap: null },
};
const PHONE_APPS = new Set(["iphone", "android"]);
/** A phone shows its app inside the phone's own system bars; a spec that is already a phone (or a desktop) is kept. */
const wrapFor = (kind, spec) => {
  const w = DEVICES[kind]?.wrap;
  if (!spec || !w || PHONE_APPS.has(spec.app)) return spec;
  return { app: w, screen: spec };
};
const roundedBox = (w, h, d, r, material) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
};

/**
 * A device showing an app spec (blockrig/video drawApp), facing +Z, its centre at the origin (a laptop / monitor:
 * standing on y = 0). `show(spec, p)` changes what it shows (a phone wraps a plain app spec in its system bars);
 * `screen` is the glowing panel. Handheld devices are marked noCollide (they move with a hand).
 * BlockRig extra. Set detailed to add beveled laptop edges, keys and a trackpad.
 * @param {"iphone"|"android"|"tablet"|"laptop"|"monitor"|"tv"} kind
 */
export function appDevice(kind, spec = null, { px, color = "#111216", open = 105, detailed = false } = {}) {
  const D = DEVICES[kind]; if (!D) throw new Error(`appDevice: no device "${kind}" (${Object.keys(DEVICES).join(", ")})`);
  const group = new THREE.Group(); group.name = kind;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.45 });
  const screen = appScreen(D.screen[0], D.screen[1], wrapFor(kind, spec), { px: px ?? (D.handheld ? 1024 : 1600) });
  const face = new THREE.Group(); // the screen and its bezel, together (the laptop's lid, the monitor's panel)
  const body = roundedBox(D.body[0], D.body[1], D.body[2], D.radius, mat); body.position.z = -D.body[2] / 2 - 0.004; face.add(body, screen);
  if (kind === "laptop") { // the base on the table, the lid hinged at its back edge and opened `open` degrees
    const base = new THREE.Mesh(detailed ? beveledBox(...D.base, .018) : new THREE.BoxGeometry(...D.base), mat); base.position.set(0, D.base[1] / 2, 0); base.castShadow = base.receiveShadow = true; group.add(base);
    const keys = new THREE.Mesh(new THREE.PlaneGeometry(D.base[0] * 0.86, D.base[2] * 0.5), new THREE.MeshStandardMaterial({ color: "#2a2b30", roughness: 0.8 }));
    keys.rotation.x = -Math.PI / 2; keys.position.set(0, D.base[1] + 0.002, -D.base[2] * 0.12); group.add(keys);
    if (detailed) {
      const bank = keyBank({ columns: 13, rows: 5, pitchX: .151, pitchZ: .15, gap: .019, thickness: .026, color: "#414652" });
      bank.root.position.copy(keys.position); group.add(bank.root);
      const pad = new THREE.Mesh(beveledBox(.79, .012, .42, .005), keys.material);
      pad.position.set(0, D.base[1], .52); group.add(pad);
    }
    const hinge = new THREE.Group(); hinge.position.set(0, D.base[1], -D.base[2] / 2); hinge.rotation.x = -((open - 90) * Math.PI) / 180; group.add(hinge);
    face.position.set(0, D.body[1] / 2, 0); hinge.add(face);
  } else if (D.stand) { // a monitor on its stand
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.0, 0.12), mat); neck.position.set(0, 0.5, -0.12);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.7), mat); foot.position.set(0, 0.03, -0.1);
    for (const m of [neck, foot]) { m.castShadow = m.receiveShadow = true; group.add(m); }
    face.position.y = 0.9 + D.body[1] / 2; group.add(face);
  } else group.add(face);
  group.userData.device = kind; group.userData.noCollide = !!D.handheld;
  group.traverse((o) => { if (D.handheld) o.userData.noCollide = true; });
  return Object.assign(group, { screen, show: (s, p = 0) => screen.show(wrapFor(kind, s), p) });
}

/**
 * Hold a device up at a character's hand (frame-pure: call each frame after posing the rig). `toward: "camera"` shows
 * the screen outward, as someone showing their phone; "self" turns it to the holder (reading). The rig is a BlockRig
 * rig (rig.object, rig.jointPosition); offsets are in studs, along the rig's facing. Pose the arms with your own clip
 * (a hold-up pose); this only places the device.
 */
export function holdDevice(device, rig, { hand = "RightHand", toward = "camera", up = 1.05, out = 0.7, side = 0, tilt } = {}) {
  const o = rig.object ?? rig; o.updateMatrixWorld(true);
  const at = new THREE.Vector3(); (rig.jointPosition ? rig.jointPosition(hand, at) : o.getWorldPosition(at));
  const ry = o.rotation.y, fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  device.visible = true;
  device.position.copy(at).add(new THREE.Vector3(0, up, 0)).addScaledVector(fwd, out).addScaledVector(right, side);
  device.rotation.set(tilt ?? (toward === "self" ? -0.45 : 0), toward === "self" ? ry + Math.PI : ry, 0);
  return device;
}

/**
 * A laptop (or tablet / any device lying on a lap or a table) in use: its keyboard under the rig's two hands and its
 * screen turned to the rig (frame-pure: call each frame after posing the rig, typing). A device's screen faces its +Z,
 * so someone using it sits on its +Z side: its yaw is the rig's facing + 180 degrees. Setting the device to the rig's
 * own yaw (the obvious guess) turns the screen away from them, to whoever is in front (found 2026-12-04,
 * examples/sekai: grandma's laptop on the bench faced the street). `scale` sizes it (0.75 for a small person's lap);
 * `drop` lowers it under the hands, `out` pushes it forward.
 */
export function useDevice(device, rig, { scale = 1, drop = 0.3, out = 0, hands = ["LeftHand", "RightHand"] } = {}) {
  const o = rig.object ?? rig; o.updateMatrixWorld(true);
  const ry = o.rotation.y, fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  if (rig.jointPosition) { rig.jointPosition(hands[0], a); rig.jointPosition(hands[1], b); } else { o.getWorldPosition(a); b.copy(a); }
  const mid = a.add(b).multiplyScalar(0.5);
  const D = DEVICES[device.userData?.device] ?? DEVICES.laptop;
  // the keys sit 12% of the base's depth behind its middle (towards the lid): put them under the hands
  const keysZ = D.base ? -D.base[2] * 0.12 : 0;
  device.visible = true; device.scale.setScalar(scale); device.rotation.set(0, ry + Math.PI, 0);
  device.position.copy(mid).add(new THREE.Vector3(0, -drop * scale, 0)).addScaledVector(fwd, out + keysZ * scale);
  return device;
}

/**
 * Put an app on a model's own display (a downloaded laptop, monitor, TV, phone): finds the screen surface facing
 * `facing` (world space, towards the viewer), makes a screen panel of its shape and lays it flush on it. Returns the
 * panel (`show(spec, p)` to change it), added to the scene root above the model, or null when no screen is found.
 */
export function appScreenOn(model, spec, facing, { inset = 0.94, px = 1600 } = {}) {
  const s = screenSurface(model, facing); if (!s) return null;
  const panel = appScreen(s.width * inset, s.height * inset, spec, { px });
  let root = model; while (root.parent) root = root.parent; root.add(panel);
  fitToScreen(panel, s, { inset: 1 });
  return panel;
}
