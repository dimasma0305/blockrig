// The city of "Project Sekai After Dark" (docs/visuals.md "Locations"): one downtown, day and night. A four-lane
// avenue (along Z) crossed by a side street at z = 0, sidewalks with lamps, trees, a café terrace and a bench; Kenney
// City Kit (Commercial) shops and skyscrapers on both sides (CC0) with a low-detail skyline behind; moving traffic
// (Kenney Car Kit). The night action happens on four rooftop towers built here (A: the hideout, B-D: the run; flat
// walkable roofs at exact heights the swings need, which no kit building has) and on City Hall at the end of the
// avenue. Screens everywhere (src/world/screens.ts) flip to the team's calling card.
import * as THREE from "three";
import { createLighting, applyFog, LOOK, rng, type AssetLibrary, type Weather, type Daylight } from "../kit";
import { layer, checkGround, appScreen, appDevice, robloxProp } from "blockrig/video";
import { createCascades, type Cascades } from "../kit/cascades";
import type { RobloxCast } from "../cast/roblox";
import { SKYSCRAPERS, SHOPS, FAR, CARS } from "./assets";
import { sekaiApp, callingCard } from "./screens";

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Lib = AssetLibrary;
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
const PI = Math.PI;

// the city plan (studs; a character is ~5, a storey ~10)
export const CITY = {
  half: 14, walk: 10, curb: 0.3,               // the avenue's half width, sidewalk width, sidewalk height
  zMin: -440, zMax: 260,                       // the avenue runs along Z; City Hall's plaza beyond zMin
  cross: 0, crossHalf: 14,                     // the side street at z = 0
  zebra: 22,                                   // the zebra across the avenue (z)
};
// the night towers: centre, footprint (square), roof height
export const TOWERS = {
  A: { x: 52, z: -110, w: 40, h: 80, tint: "#3a3f52" },   // the hideout (east)
  B: { x: -50, z: -150, w: 40, h: 70, tint: "#4a3a44" },  // across the avenue (west): the swing lands here
  C: { x: -50, z: -196, w: 40, h: 66, tint: "#33404a" },
  D: { x: -50, z: -242, w: 40, h: 72, tint: "#463a32" },  // the rooftop billboard
  E: { x: 52, z: -205, w: 34, h: 150, tint: "#2c3446" },  // the tall one the hooks bite into
};
export const HALL = { x: 0, z: -500, top: 140 };
export const LOCATIONS = { city: V3(0, 0, 40), roofs: V3(0, 75, -160), tower: V3(HALL.x, HALL.top, HALL.z) };

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const ctex = (c: HTMLCanvasElement, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** Window grids for the night towers: a facade texture (glass, mullions, slabs) and a lit-window mask for the night. */
function facade(seed: number, base: string) {
  const c = canvas(512, 512), g = c.getContext("2d")!, m = canvas(512, 512), mg = m.getContext("2d")!, r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512); mg.fillStyle = "#000"; mg.fillRect(0, 0, 512, 512);
  const cols = 4, rows = 4, cw = 512 / cols, rh = 512 / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cw + cw * 0.12, y = j * rh + rh * 0.16, w = cw * 0.76, h = rh * 0.62;
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, "#9fc3e6"); gr.addColorStop(0.5, "#5c7fa8"); gr.addColorStop(1, "#30425e");
    g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(x + w * 0.05, y + h * 0.05, w * 0.18, h * 0.9);
    g.strokeStyle = "#1c2230"; g.lineWidth = 6; g.strokeRect(x, y, w, h); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
    if (r() < 0.55) { mg.fillStyle = ["#ffd89a", "#ffe9c4", "#9fe6ff", "#ff9ad5", "#ffcf6b"][Math.floor(r() * 5)]; mg.globalAlpha = 0.6 + r() * 0.4; mg.fillRect(x, y, w, h); mg.globalAlpha = 1; }
  }
  // slab lines and grain
  g.fillStyle = "rgba(0,0,0,0.25)"; for (let j = 0; j <= rows; j++) g.fillRect(0, j * rh - 4, 512, 8);
  for (let k = 0; k < 3000; k++) { g.fillStyle = `rgba(${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},0.04)`; g.fillRect(r() * 512, r() * 512, 2, 2); }
  const t = ctex(c), e = ctex(m); t.wrapS = t.wrapT = e.wrapS = e.wrapT = THREE.RepeatWrapping;
  return { map: t, lit: e };
}

/** A neon sign: glowing letters in a dark frame (frame-pure; `flicker` makes it buzz). */
function neon(text: string, colour: string, w: number, h: number) {
  const c = canvas(1024, Math.round(1024 * h / w)), g = c.getContext("2d")!;
  g.fillStyle = "rgba(10,8,16,0.85)"; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = colour; g.lineWidth = c.height * 0.05; g.strokeRect(c.height * 0.06, c.height * 0.06, c.width - c.height * 0.12, c.height * 0.88);
  g.font = `900 ${Math.round(c.height * 0.55)}px Arial Black, Arial`; g.textAlign = "center"; g.textBaseline = "middle";
  const tw = g.measureText(text).width; if (tw > c.width * 0.88) g.font = `900 ${Math.round(c.height * 0.55 * c.width * 0.88 / tw)}px Arial Black, Arial`;
  g.shadowColor = colour; g.shadowBlur = c.height * 0.15; g.fillStyle = "#ffffff"; g.fillText(text, c.width / 2, c.height * 0.53); g.fillStyle = colour; g.globalAlpha = 0.6; g.fillText(text, c.width / 2, c.height * 0.53);
  const mat = new THREE.MeshBasicMaterial({ map: ctex(c), toneMapped: false, transparent: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.userData.noCollide = true; m.userData.neon = true;
  return m;
}

/** A billboard: a frame with a screen (blockrig/video appScreen) that shows any key from screens.ts. */
function billboard(w: number, h: number, legs = 0) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, h + 1.2, 0.8), new THREE.MeshStandardMaterial({ color: "#1b1d24", roughness: 0.5, metalness: 0.4 }));
  frame.position.z = -0.45; frame.castShadow = true; g.add(frame);
  const screen = appScreen(w, h, null, { px: 1400, emissive: true } as any) as any; screen.position.z = 0.02; g.add(screen);
  if (legs) for (const x of [-w / 3, w / 3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, legs, 0.8), frame.material); l.position.set(x, -h / 2 - legs / 2, -0.6); l.castShadow = true; g.add(l); }
  let last = "";
  const show = (key: string, p = 0) => { const spec = sekaiApp(key); if (!spec) return; const k = key + Math.round(p * 30); if (k === last) return; last = k; screen.show(spec, p); };
  return Object.assign(g, { screen, show });
}

/** A flat card (the calling card) drawn on both sides. */
function cardMesh(w = 1.4, h = 0.9, line2?: string) {
  const c = canvas(700, 450), g = c.getContext("2d")!; callingCard(g, 0, 0, 700, 450, 0, line2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: ctex(c), side: THREE.DoubleSide, toneMapped: false }));
  m.userData.noCollide = true; return m;
}

export function buildWorld(gl: THREE.WebGLRenderer, scene: THREE.Scene, lib: Lib, rb: RobloxCast | null = null) {
  const root = new THREE.Group(); root.name = "World";
  const r = rng(7), C = CITY;
  const night = { value: 0 }; // 0 day .. 1 night: lit windows, neon, headlights
  const nightMats: THREE.MeshStandardMaterial[] = [];
  const neons: THREE.Object3D[] = [];

  // ------------------------------------------------------------------ ground: avenue, side street, sidewalks, plaza
  const strip = (tex: string, w: number, d: number, studs: number, colour?: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lib.pbr(tex, { repeat: [w / studs, d / studs], ...(colour ? { color: colour } : {}) }));
    m.rotation.x = -PI / 2; m.receiveShadow = true; m.userData.label = tex; return m;
  };
  const base = layer(strip("concrete", 2400, 2400, 14, "#8d8f94"), 0, -0.05); base.position.z = -200; root.add(base);
  const avLen = C.zMax - (C.zMin - 120);
  const avenue = layer(strip("asphalt", C.half * 2, avLen, 10), 2, 0); avenue.position.z = (C.zMax + C.zMin - 120) / 2; root.add(avenue);
  const side = layer(strip("asphalt", 1400, C.crossHalf * 2, 10), 1, 0); side.position.z = C.cross; root.add(side);
  // sidewalks (raised, with a curb) on both sides of the avenue, broken by the side street
  const walkMat = lib.pbr("concrete", { repeat: [1, 1], color: "#c9c6bf" });
  for (const s of [-1, 1]) for (const [z0, z1] of [[C.crossHalf, C.zMax], [C.zMin - 60, -C.crossHalf]]) {
    const len = z1 - z0, w = new THREE.Mesh(new THREE.BoxGeometry(C.walk, C.curb, len), walkMat.clone());
    (w.material as any).map = (walkMat as any).map?.clone(); if ((w.material as any).map) { (w.material as any).map.repeat.set(C.walk / 4, len / 4); (w.material as any).map.needsUpdate = true; }
    w.position.set(s * (C.half + C.walk / 2), C.curb / 2, (z0 + z1) / 2); w.receiveShadow = true; w.castShadow = false; w.userData.label = "sidewalk"; root.add(w);
  }
  // lane lines and the zebras
  const paint = new THREE.MeshStandardMaterial({ color: "#f2f2ee", roughness: 0.7 }), yellow = new THREE.MeshStandardMaterial({ color: "#f2c230", roughness: 0.7 });
  const lines = new THREE.Group(); root.add(lines);
  for (let z = C.zMax - 4; z > C.zMin - 100; z -= 12) {
    if (Math.abs(z - C.cross) < C.crossHalf + 4 || Math.abs(z - C.zebra) < 6) continue;
    for (const x of [-7, 7]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 5), paint); d.rotation.x = -PI / 2; d.position.set(x, 0.07, z); lines.add(d); }
    for (const x of [-0.35, 0.35]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 12), yellow); d.rotation.x = -PI / 2; d.position.set(x, 0.07, z); lines.add(d); }
  }
  for (let x = -C.half + 1.5; x < C.half; x += 3) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7), paint); d.rotation.x = -PI / 2; d.position.set(x, 0.07, C.zebra); lines.add(d); }
  for (const sx of [-1, 1]) for (let z = -C.crossHalf + 1.5; z < C.crossHalf; z += 3) { const d = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), paint); d.rotation.x = -PI / 2; d.position.set(sx * (C.half + C.walk / 2), 0.07, z); lines.add(d); }
  lines.traverse((o: any) => { o.userData.noCollide = true; });

  // ------------------------------------------------------------------ the night towers (A-D walkable roofs, E tall)
  const towerTop: Record<string, number> = {};
  const roofs = new THREE.Group(); root.add(roofs);
  const concreteRoof = (w: number) => lib.pbr("concrete", { repeat: [w / 8, w / 8], color: "#7c7a78" });
  for (const [name, t] of Object.entries(TOWERS)) {
    const f = facade(31 + name.charCodeAt(0), t.tint);
    f.map.repeat.set(t.w / 16, t.h / 16); f.lit.repeat.copy(f.map.repeat);
    const mat = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.lit, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.35, metalness: 0.25 });
    nightMats.push(mat);
    const body = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), [mat, mat, concreteRoof(t.w), mat, mat, mat]);
    body.position.set(t.x, t.h / 2, t.z); body.castShadow = body.receiveShadow = true; body.userData.label = `Tower${name}`; roofs.add(body);
    // a parapet around the roof, a band of trim at the top
    const trim = new THREE.MeshStandardMaterial({ color: "#2a2c33", roughness: 0.6 });
    for (const [dx, dz, w, d] of [[0, -t.w / 2, t.w, 0.8], [0, t.w / 2, t.w, 0.8], [-t.w / 2, 0, 0.8, t.w], [t.w / 2, 0, 0.8, t.w]] as const) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, 1.3, d), trim); p.position.set(t.x + dx, t.h + 0.65, t.z + dz); p.castShadow = true; p.userData.label = `Parapet${name}`; roofs.add(p);
    }
    towerTop[name] = t.h;
    if (name === "E") continue;
    // roof clutter: AC units, vents, a water tank, a roof door hut (kept to the back half, the action is at the avenue edge)
    const rr = rng(50 + name.charCodeAt(0)), sx = t.x > 0 ? 1 : -1, steel = new THREE.MeshStandardMaterial({ color: "#9aa1a8", roughness: 0.45, metalness: 0.6 });
    for (let i = 0; i < 3; i++) { const ac = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3.2), steel); ac.position.set(t.x + sx * (8 + rr() * 8), t.h + 1.5, t.z - 12 + i * 9); ac.castShadow = true; ac.userData.label = "AC"; roofs.add(ac);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 16), new THREE.MeshStandardMaterial({ color: "#2b2f35" })); fan.position.set(ac.position.x, t.h + 3.06, ac.position.z); roofs.add(fan); }
    const tank = new THREE.Group(); tank.position.set(t.x + sx * 13, t.h, t.z + 12); roofs.add(tank);
    const wood = lib.pbr("planks", { repeat: [2, 2], color: "#8a6a4a" });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 6, 20), wood); barrel.position.y = 7; barrel.castShadow = true; tank.add(barrel);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2, 20), trim); cone.position.y = 11; tank.add(cone);
    for (const [lx, lz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 0.4), steel); leg.position.set(lx, 2, lz); tank.add(leg); }
    tank.userData.label = "WaterTank";
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 14, 8), steel); ant.position.set(t.x + sx * 16, t.h + 7, t.z - 16); roofs.add(ant);
    const blink = neon("", "#00e5ea", 0.6, 0.6); blink.position.set(ant.position.x, t.h + 14.3, ant.position.z); roofs.add(blink); neons.push(blink);
  }
  // A's roof door hut (I come out of it in k11)
  const A = TOWERS.A, hut = new THREE.Group(); hut.position.set(A.x + 12, A.h, A.z + 10); roofs.add(hut);
  { const hb = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 7), lib.pbr("concrete", { repeat: [2, 2], color: "#a49d92" })); hb.position.y = 4; hb.castShadow = hb.receiveShadow = true; hb.userData.label = "RoofDoor"; hut.add(hb);
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.4, 6.4, 0.3), new THREE.MeshStandardMaterial({ color: "#5a1b1f", roughness: 0.6 })); door.position.set(-4.05, 3.2, 0); door.rotation.y = PI / 2; hut.add(door);
    const lamp = neon("", "#ffd89a", 1.2, 0.5); lamp.position.set(-4.2, 7.2, 0); lamp.rotation.y = -PI / 2; hut.add(lamp); neons.push(lamp); }
  const roof = {
    // where people stand: the avenue edge of each roof (x towards the avenue), and the door
    aEdge: V3(A.x - A.w / 2 + 2.2, A.h, A.z), aDoor: V3(A.x + 12 - 5.5, A.h, A.z + 10), aMid: V3(A.x - 6, A.h, A.z + 2),
    bEdge: V3(TOWERS.B.x + TOWERS.B.w / 2 - 2.5, TOWERS.B.h, TOWERS.B.z), bMid: V3(TOWERS.B.x + 6, TOWERS.B.h, TOWERS.B.z),
    cMid: V3(TOWERS.C.x + 8, TOWERS.C.h, TOWERS.C.z), dMid: V3(TOWERS.D.x + 8, TOWERS.D.h, TOWERS.D.z), dEdge: V3(TOWERS.D.x + TOWERS.D.w / 2 - 3, TOWERS.D.h, TOWERS.D.z - 4),
    // the hooks bite into the tip of the crane's jib, high over the avenue: the swing from A to B passes under it,
    // a real pendulum (blockrig/video pendulum) through its lowest point over the traffic
    anchorAB: V3(0, TOWERS.A.h + 70, TOWERS.A.z - 16),
    anchorE: V3(TOWERS.E.x - TOWERS.E.w / 2, TOWERS.E.h, TOWERS.E.z - TOWERS.E.w / 2),
  };
  // the comm mast on B (a lattice of steel with red lights): the grappling hooks bite into its top
  { const B = TOWERS.B, steel = new THREE.MeshStandardMaterial({ color: "#8f969e", roughness: 0.4, metalness: 0.7 }), mast = new THREE.Group(); mast.position.set(B.x - 10, B.h, B.z + 6); roofs.add(mast);
    for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 62, 0.5), steel); leg.position.set(dx * (1 - 0), 31, dz); leg.castShadow = true; mast.add(leg); }
    for (let y = 4; y < 62; y += 5) for (const r of [0, PI / 2]) { const br = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 0.25), steel); br.position.y = y; br.rotation.y = r; br.position.x = r ? 0 : 0; br.position.z = r ? 0 : 0; mast.add(br);
      const x = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.2, 0.2), steel); x.position.set(r ? 1.6 : 0, y + 2.5, r ? 0 : 1.6); x.rotation[r ? "x" : "z"] = 0.65; mast.add(x); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 5), steel); top.position.y = 62; mast.add(top);
    for (const y of [30, 62.8]) { const l = neon("", "#00e5ea", 1, 1); l.position.set(0, y, 2.7); mast.add(l); neons.push(l); }
    mast.userData.label = "Mast"; }
  // a tower crane on A's roof (construction up there), its jib out over the avenue: what the grappling hooks bite into
  { const A2 = TOWERS.A, yellow = new THREE.MeshStandardMaterial({ color: "#e8b21c", roughness: 0.55, metalness: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.6, metalness: 0.4 });
    const crane = new THREE.Group(); crane.position.set(A2.x - 8, A2.h, A2.z - 16); roofs.add(crane); crane.userData.label = "Crane";
    const H = 70, box = (w: number, h: number, d: number, x: number, y: number, z: number, m = yellow, rz = 0, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.z = rz; b.rotation.x = rx; b.castShadow = true; crane.add(b); return b; };
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) box(0.4, H, 0.4, dx, H / 2, dz);
    for (let y = 3; y < H; y += 3.2) { box(2.8, 0.18, 0.18, 0, y, -1.3); box(2.8, 0.18, 0.18, 0, y, 1.3); box(0.18, 0.18, 2.8, -1.3, y, 0); box(0.18, 0.18, 2.8, 1.3, y, 0);
      box(0.14, 3.9, 0.14, 0, y + 1.6, -1.3, yellow, 0.72); box(0.14, 3.9, 0.14, 0, y + 1.6, 1.3, yellow, -0.72); }
    const L = A2.x - 8 + 1, tipX = -L; // the jib reaches from the mast out to x = 0 (world), the counter-jib back 14
    for (const dz of [-1, 1]) box(L + 14, 0.35, 0.35, (tipX + 14) / 2, H + 0.2, dz);
    box(L + 14, 0.35, 0.35, (tipX + 14) / 2, H + 2.2, 0);
    for (let x = tipX + 2; x < 14; x += 3) { box(0.14, 2.4, 0.14, x, H + 1.2, -0.5, yellow, 0.6, 0.45); box(0.14, 2.4, 0.14, x, H + 1.2, 0.5, yellow, 0.6, -0.45); }
    box(4.5, 3, 3.2, 10.5, H - 1.4, 0, new THREE.MeshStandardMaterial({ color: "#8a8a86", roughness: 0.9 })); // the counterweight
    box(2.6, 2.4, 2.6, 2.6, H - 1.4, 0, dark); // the cab
    box(0.9, 7, 0.9, 0, H + 5.5, 0); // the top tower
    for (const [x, y] of [[tipX + 0.6, H + 0.9], [0, H + 9.2], [13.5, H + 0.9]]) { const l = neon("", "#ff2a2a", 0.7, 0.7); l.position.set(x, y, 1.2); crane.add(l); neons.push(l); }
  }
  // the rooftop billboard on D (k20) and its control box
  const D = TOWERS.D, roofBoard = billboard(22, 12, 10); roofBoard.position.set(D.x - 6, D.h + 16.5, D.z - 10); roofBoard.rotation.y = PI / 2 - 0.25; roofs.add(roofBoard);
  const ctrl = new THREE.Group(); ctrl.position.set(D.x + 6, D.h, D.z - 14); roofs.add(ctrl);
  const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.6, 1.4), new THREE.MeshStandardMaterial({ color: "#3a3f48", roughness: 0.5, metalness: 0.5 })); ctrlBox.position.y = 1.8; ctrlBox.castShadow = true; ctrl.add(ctrlBox);
  const ctrlScreen = appScreen(1.8, 1.2, null, { px: 700, emissive: true } as any) as any; ctrlScreen.position.set(0, 2.6, 0.72); ctrl.add(ctrlScreen);
  ctrl.rotation.y = PI / 2 + 0.6;

  // ------------------------------------------------------------------ City Hall at the end of the avenue
  const hallG = new THREE.Group(); hallG.position.set(HALL.x, 0, HALL.z); root.add(hallG);
  const stone = (w: number, h: number) => lib.pbr("concrete", { repeat: [w / 10, h / 10], color: "#d8d2c4" });
  { const pod = new THREE.Mesh(new THREE.BoxGeometry(90, 24, 60), stone(90, 24)); pod.position.y = 12; pod.castShadow = pod.receiveShadow = true; pod.userData.label = "CityHall"; hallG.add(pod);
    for (let i = -4; i <= 4; i++) { const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 20, 12), stone(3, 20)); col.position.set(i * 9, 10, 31.5); col.castShadow = true; hallG.add(col); }
    const f = facade(77, "#bdb5a5"); f.map.repeat.set(34 / 16, (HALL.top - 24) / 16); f.lit.repeat.copy(f.map.repeat);
    const tm = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.lit, emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.5 }); nightMats.push(tm);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(34, HALL.top - 24, 34), [tm, tm, stone(34, 34), tm, tm, tm]); tw.position.y = 24 + (HALL.top - 24) / 2; tw.castShadow = tw.receiveShadow = true; tw.userData.label = "CityHallTower"; hallG.add(tw);
    const rail = new THREE.MeshStandardMaterial({ color: "#c9a44a", roughness: 0.35, metalness: 0.8 });
    for (const [dx, dz, w, d] of [[0, -17, 34, 0.5], [0, 17, 34, 0.5], [-17, 0, 0.5, 34], [17, 0, 0.5, 34]] as const) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, d), rail); p.position.set(dx, HALL.top + 0.8, dz); hallG.add(p); }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4, 26, 4), rail); spire.position.set(0, HALL.top + 13, -8); spire.rotation.y = PI / 4; spire.castShadow = true; hallG.add(spire);
    const clock = neon("CITY HALL", "#ffd89a", 20, 4); clock.position.set(0, HALL.top - 8, 17.1); hallG.add(clock); neons.push(clock); }
  // the terminal on the platform (the final lock) and the flag above it
  const term = appDevice("monitor", null) as any; term.position.set(HALL.x + 6, HALL.top, HALL.z + 9); term.rotation.y = PI + 0.35; root.add(term);
  const termStand = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 1.6), new THREE.MeshStandardMaterial({ color: "#2a2c33", metalness: 0.5, roughness: 0.4 })); termStand.position.set(HALL.x + 6, HALL.top + 1.6, HALL.z + 9.3); root.add(termStand);
  term.position.y = HALL.top + 3.2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 12, 8), new THREE.MeshStandardMaterial({ color: "#d8d8d8", metalness: 0.7, roughness: 0.3 })); pole.position.set(HALL.x - 9, HALL.top + 6, HALL.z + 2); root.add(pole);
  const flagC = canvas(512, 320), fgc = flagC.getContext("2d")!; fgc.fillStyle = "#0b0b0b"; fgc.fillRect(0, 0, 512, 320); fgc.font = "900 64px Arial Black"; fgc.fillStyle = "#ffd60a"; fgc.textAlign = "center"; fgc.fillText("FLAG{", 256, 130); fgc.fillText("}", 256, 220);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2, 12, 1), new THREE.MeshBasicMaterial({ map: ctex(flagC), side: THREE.DoubleSide, toneMapped: false })); flag.position.set(HALL.x - 9 + 2.6, HALL.top + 10.2, HALL.z + 2); root.add(flag); neons.push(flag);
  // the blue team's firewall: a cage of laser bars around the top, which floods and shatters in k26
  const laserMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff9a2e").multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.85 });
  const firewall = new THREE.Group(); firewall.position.set(HALL.x, HALL.top, HALL.z); root.add(firewall);
  const fr = rng(13);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2, bar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 20, 0.25), laserMat); bar.position.set(Math.cos(a) * 24, 10, Math.sin(a) * 24); bar.userData.dir = V3(Math.cos(a), fr() * 0.6 - 0.1, Math.sin(a)); bar.userData.spin = V3(fr(), fr(), fr()); bar.userData.home = bar.position.clone(); firewall.add(bar); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, seg = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.2, 0.2), laserMat); seg.position.set(Math.cos(a) * 24, 3 + j * 5, Math.sin(a) * 24); seg.rotation.y = -a + PI / 2; seg.userData.dir = V3(Math.cos(a), fr() * 0.8 - 0.2, Math.sin(a)); seg.userData.spin = V3(fr(), fr(), fr()); seg.userData.home = seg.position.clone(); seg.userData.rot = seg.rotation.y; firewall.add(seg); }
  firewall.traverse((o: any) => { o.userData.noCollide = true; });

  // ------------------------------------------------------------------ buildings along the avenue (Kenney, CC0)
  const blocked: { x0: number; x1: number; z0: number; z1: number }[] = Object.values(TOWERS).map((t) => ({ x0: t.x - t.w / 2 - 3, x1: t.x + t.w / 2 + 3, z0: t.z - t.w / 2 - 3, z1: t.z + t.w / 2 + 3 }));
  blocked.push({ x0: -60, x1: 60, z0: HALL.z - 40, z1: HALL.z + 40 });
  const free = (x0: number, x1: number, z0: number, z1: number) => blocked.every((b) => x1 < b.x0 || x0 > b.x1 || z1 < b.z0 || z0 > b.z1);
  const kenneyMats = new Set<THREE.MeshStandardMaterial>();
  const addKenney = (name: string, scale: number, x: number, z: number, ry: number) => {
    const m = lib.model(name, { scale }); at(m, x, 0, z, ry); m.userData.label = name; root.add(m);
    m.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; for (const mt of [].concat(o.material)) kenneyMats.add(mt as any); } });
    return m;
  };
  const size = (name: string, scale: number) => { const m = lib.model(name, { scale }); return new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); };
  const buildings: THREE.Object3D[] = [];
  // real Roblox buildings (Creator Store) mixed into the front row: a New York corner apartment between the shops, a
  // glass office tower among the skyscrapers. Built once each and cloned; facades turned to the avenue (`face`).
  const rbBuild = (key: string, height: number) => { const it = (rb as any)?.maps?.[key]; if (!it?.data) return null; try { return robloxProp(it, { height }); } catch { return null; } };
  const RB = [
    { model: rbBuild("mapNycCorner", 46), day: true, face: 0 },
    { model: rbBuild("mapOfficeTower", 120), day: false, face: 0 },
  ].filter((b) => b.model);
  let slot = 0;
  const addRoblox = (b: (typeof RB)[number], x: number, z: number, ry: number) => {
    const m = b.model!.clone(); at(m, x, 0, z, ry + b.face); m.userData.label = "roblox-building"; root.add(m);
    m.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m;
  };
  for (const s of [-1, 1]) {
    // front row: shops near the day street, skyscrapers further down
    let z = C.zMax - 6;
    while (z > C.zMin - 20) {
      if (Math.abs(z - C.cross) < C.crossHalf + 4) { z = C.cross - C.crossHalf - 4; continue; }
      const day = z > -70, name = day ? SHOPS[Math.floor(r() * SHOPS.length)] : SKYSCRAPERS[Math.floor(r() * SKYSCRAPERS.length)];
      const rbB = slot++ % 3 === 1 ? RB.find((b) => b.day === day) : undefined;
      if (rbB) { // a Roblox building in this slot (its footprint from its own size, turned like the Kenney ones)
        const sz = rbB.model!.userData.size as THREE.Vector3, w = sz.x, d = sz.z, x = s * (C.half + C.walk + 1.5 + d / 2);
        if (!(z - w < C.cross + C.crossHalf + 2 && z > C.cross) && free(x - d / 2, x + d / 2, z - w, z)) { buildings.push(addRoblox(rbB, x, z - w / 2, s > 0 ? -PI / 2 : PI / 2)); z -= w + 2 + r() * 3; continue; }
      }
      const k = day ? 22 : 30, sz = size(name, k), w = sz.x, d = sz.z, x = s * (C.half + C.walk + 1.5 + d / 2);
      if (z - w < C.cross + C.crossHalf + 2 && z > C.cross) { z = C.cross - C.crossHalf - 4; continue; }
      if (free(Math.min(x - d / 2, x + d / 2), Math.max(x - d / 2, x + d / 2), z - w, z)) buildings.push(addKenney(name, k, x, z - w / 2, s > 0 ? -PI / 2 : PI / 2));
      z -= w + 2 + r() * 3;
    }
    // back rows: skyscrapers, then the low-detail skyline
    for (let row = 0; row < 2; row++) {
      z = C.zMax + 40;
      while (z > C.zMin - 140) {
        const name = row === 0 ? SKYSCRAPERS[Math.floor(r() * SKYSCRAPERS.length)] : FAR[Math.floor(r() * FAR.length)];
        const k = row === 0 ? 30 + r() * 8 : 60 + r() * 30, sz = size(name, k), w = sz.x, x = s * (95 + row * 70 + r() * 15);
        if (free(x - sz.z / 2, x + sz.z / 2, z - w, z) && Math.abs(z - w / 2 - C.cross) > C.crossHalf + w / 2 + 2) addKenney(name, k, x, z - w / 2, s > 0 ? -PI / 2 : PI / 2);
        z -= w + 4 + r() * 10;
      }
    }
  }
  // the skyline behind City Hall and along the side street
  for (let i = 0; i < 16; i++) { const name = FAR[i % FAR.length]; addKenney(name, 70 + (i % 5) * 12, -220 + i * 30, HALL.z - 160 - (i % 3) * 40, 0); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const name = SHOPS[(i * 3) % SHOPS.length]; addKenney(name, 22, s * (60 + i * 34), C.cross + (s > 0 ? -34 : 34), s > 0 ? 0 : PI); }

  // lit windows at night for the Kenney buildings: their glass (the bluish texels of the kit's colour map) glows
  const maskCache = new Map<any, THREE.Texture>();
  for (const mt of kenneyMats) {
    const img = (mt as any).map?.image; if (!img) continue;
    let mask = maskCache.get(img);
    if (!mask) {
      const c = canvas(img.width, img.height), g = c.getContext("2d")!; g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) { const R = d.data[i], G = d.data[i + 1], B = d.data[i + 2], glass = B > R + 45 && B > 200 && G > 170;
        d.data[i] = glass ? 255 : 0; d.data[i + 1] = glass ? 214 : 0; d.data[i + 2] = glass ? 150 : 0; d.data[i + 3] = 255; }
      g.putImageData(d, 0, 0); mask = ctex(c); mask.flipY = (mt as any).map.flipY; maskCache.set(img, mask);
    }
    mt.emissiveMap = mask; mt.emissive = new THREE.Color("#ffffff"); mt.emissiveIntensity = 0; mt.needsUpdate = true; nightMats.push(mt);
  }

  // ------------------------------------------------------------------ street furniture: lamps, trees, traffic lights
  const lampGlow: THREE.Object3D[] = [];
  for (const s of [-1, 1]) for (let z = C.zMax - 20; z > C.zMin; z -= 34) {
    if (Math.abs(z - C.cross) < C.crossHalf + 3) continue;
    const l = addKenney("light-square", 26, s * (C.half + 1.2), z, s > 0 ? PI : 0); l.position.y = C.curb; l.userData.label = "lamp";
    const glow = neon("", "#ffe2a8", 1.4, 0.5); glow.rotation.x = PI / 2; glow.position.set(s * (C.half + 4.2), 15.3, z); root.add(glow); lampGlow.push(glow);
    if (Math.abs(z - 40) > 30) { const tree = lib.model(r() < 0.5 ? "treeSmall" : "treeLarge", { height: 11 }); at(tree, s * (C.half + C.walk - 2), C.curb, z - 17, r() * 6); tree.userData.label = "tree"; root.add(tree); }
  }
  const signals: THREE.Mesh[] = [];
  for (const [x, z, ry] of [[C.half + 1, C.cross + C.crossHalf + 1, PI], [-C.half - 1, C.cross - C.crossHalf - 1, 0], [C.half + 1, C.zebra + 4, PI], [-C.half - 1, C.zebra - 4, 0]] as const) {
    const tl = addKenney("traffic-light", 22, x, z, ry); tl.position.y = C.curb;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial({ color: "#3dff8b", toneMapped: false })); bulb.position.set(x + (x > 0 ? -1.6 : 1.6), 10.4, z); bulb.userData.noCollide = true; root.add(bulb); signals.push(bulb);
  }

  // ------------------------------------------------------------------ the café terrace (east sidewalk, z ≈ 40-60)
  const cafeX = C.half + 3.2, cafe = { me: V3(cafeX - 0.2, C.curb, 44), her: V3(cafeX - 0.2, C.curb, 49.5), table: [] as THREE.Vector3[], chairs: [] as THREE.Object3D[], seatY: 0 };
  for (const z of [44, 49.5, 56]) {
    const tb = lib.model("tableRound", { height: 2.9 }); at(tb, cafeX + 2.3, C.curb, z); tb.userData.label = "CafeTable"; root.add(tb); cafe.table.push(V3(cafeX + 2.3, C.curb + 2.9, z));
    const ch = lib.model("chairCushion", { height: 4.2 }); at(ch, cafeX - 0.2, C.curb, z, PI / 2); ch.userData.label = "CafeChair"; root.add(ch); cafe.chairs.push(ch);
    // one parasol, on the far table: over ours its canopy swallowed every close camera
    if (z > 50) { const pa = lib.model("parasol", { height: 11 }); at(pa, cafeX + 2.3, C.curb, z + 0.1); pa.userData.label = "Parasol"; root.add(pa); }
  }
  cafe.seatY = C.curb + 1.9;
  const cafeSign = neon("0xCAFE", "#3dffb0", 10, 2.6); cafeSign.position.set(C.half + C.walk + 0.6, 12, 51); cafeSign.rotation.y = -PI / 2; root.add(cafeSign); neons.push(cafeSign);
  // the bench where grandma and the baby hack (k02)
  // a plain street bench (built: the kit's bench read as a shelf from the avenue), its back to the shops
  const benchSeat = V3(C.half + C.walk - 2.4, C.curb + 1.55, 82);
  { const wood = lib.pbr("planks", { repeat: [2, 1], color: "#9a6b43" }), iron = new THREE.MeshStandardMaterial({ color: "#2b2e33", metalness: 0.6, roughness: 0.4 }), g = new THREE.Group();
    g.position.set(benchSeat.x, C.curb, 82); g.userData.label = "Bench"; root.add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 6), wood); seat.position.y = 1.4; seat.castShadow = seat.receiveShadow = true; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 6), wood); back.position.set(0.95, 2.3, 0); back.castShadow = true; g.add(back);
    for (const z of [-2.6, 2.6]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.3, 0.25), iron); leg.position.set(0, 0.65, z); g.add(leg); } }

  // ------------------------------------------------------------------ billboards and neon on the facades
  // the big one, on a shop roof across the avenue from the café (k01, k04, k08, k21, k35)
  const big = billboard(34, 19, 0); big.position.set(-C.half - C.walk - 12, 46, 6); big.rotation.y = PI / 2 - 0.55; root.add(big);
  { const legs = new THREE.Mesh(new THREE.BoxGeometry(3, 36, 3), new THREE.MeshStandardMaterial({ color: "#2b2e35", metalness: 0.5, roughness: 0.5 })); legs.position.set(big.position.x - 1.5, 18, big.position.z); legs.castShadow = true; root.add(legs); }
  // smaller screens up the avenue (they flip in a wave in k21), and on the towers the team runs past (k19)
  const screens: (ReturnType<typeof billboard> & { delay: number })[] = [];
  const sr = rng(91);
  for (let i = 0; i < 14; i++) {
    const s = i % 2 ? 1 : -1, z = 120 - i * 38, x = s * (C.half + C.walk + 1.2), w = 10 + sr() * 8, h = w * (0.5 + sr() * 0.35);
    const b = Object.assign(billboard(w, h), { delay: i * 0.12 }); b.position.set(x, 14 + sr() * 30, z); b.rotation.y = s > 0 ? -PI / 2 : PI / 2; root.add(b); screens.push(b);
  }
  for (const t of [TOWERS.A, TOWERS.E]) { const b = Object.assign(billboard(18, 10), { delay: 0.3 }); b.position.set(t.x - t.w / 2 - 0.6, t.h * 0.55, t.z); b.rotation.y = -PI / 2; root.add(b); screens.push(b); }
  for (const t of [TOWERS.B, TOWERS.C]) { const b = Object.assign(billboard(18, 10), { delay: 0.5 }); b.position.set(t.x + t.w / 2 + 0.6, t.h * 0.5, t.z); b.rotation.y = PI / 2; root.add(b); screens.push(b); }
  const NEON_WORDS: [string, string][] = [["RAMEN", "#ff3b6b"], ["PWN SHOP", "#3dd6ff"], ["24H", "#ffd60a"], ["BYTE BAR", "#ff7ad9"], ["ROOT@", "#3dff8b"], ["NIGHT MARKET", "#ff9a3d"], ["0-DAY DELI", "#a78bff"], ["KARAOKE", "#ff3b6b"], ["SUSHI", "#3dd6ff"], ["HEX & CO", "#ffd60a"]];
  NEON_WORDS.forEach(([w, c], i) => { const s = i % 2 ? -1 : 1, z = 100 - i * 52, n = neon(w, c, 9 + w.length * 0.6, 2.8); n.position.set(s * (C.half + C.walk + 0.7), 8 + (i % 3) * 7, z); n.rotation.y = s > 0 ? -PI / 2 : PI / 2; root.add(n); neons.push(n); });

  // ------------------------------------------------------------------ traffic (Kenney Car Kit), driven by update()
  const cars: { obj: THREE.Object3D; lane: number; z0: number; v: number; lights: THREE.Object3D }[] = [];
  const lanes = [-10.5, -3.5, 3.5, 10.5];
  const headMat = new THREE.MeshBasicMaterial({ color: "#fff6d8", toneMapped: false }), tailMat = new THREE.MeshBasicMaterial({ color: "#ff2030", toneMapped: false });
  for (let i = 0; i < 22; i++) {
    const lane = i % 4, name = CARS[Math.floor(r() * CARS.length)], car = lib.model(name, { length: 11 }), g = new THREE.Group(); g.add(car);
    const lights = new THREE.Group(); g.add(lights);
    for (const sx of [-1.6, 1.6]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.1), headMat); h.position.set(sx, 2.2, 5.6); lights.add(h); const t = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.1), tailMat); t.position.set(sx, 2.4, -5.6); lights.add(t); }
    g.userData.noCollide = true; g.userData.label = "car"; root.add(g);
    cars.push({ obj: g, lane, z0: r() * 700, v: 26 + r() * 10, lights });
  }

  // ------------------------------------------------------------------ props the performance moves
  const ropeMat = new THREE.MeshStandardMaterial({ color: "#1b1b1f", roughness: 0.6 });
  const ropes = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), ropeMat); m.visible = false; m.userData.noCollide = true; m.frustumCulled = false; root.add(m); return m; });
  const hookMat = new THREE.MeshStandardMaterial({ color: "#c0c4cc", metalness: 0.9, roughness: 0.25 });
  const hooks = Array.from({ length: 6 }, () => { const h = new THREE.Group(); for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), hookMat); p.rotation.z = 0.6; p.position.y = 0.2; const arm = new THREE.Group(); arm.rotation.y = (i * 2 * PI) / 3; arm.add(p); h.add(arm); } h.visible = false; h.userData.noCollide = true; root.add(h); return h; });
  /** A rope from a to b (world). */
  const setRope = (i: number, a: THREE.Vector3 | null, b?: THREE.Vector3) => {
    const m = ropes[i], h = hooks[i]; m.visible = !!a; h.visible = !!a; if (!a || !b) return;
    const d = b.clone().sub(a), len = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); h.position.copy(b);
  };
  const guns = Array.from({ length: 5 }, () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 1.3), new THREE.MeshStandardMaterial({ color: "#1c1c22", metalness: 0.6, roughness: 0.35 })); g.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.12, 1.32), new THREE.MeshBasicMaterial({ color: "#ff2030", toneMapped: false })); s.position.y = 0.12; g.add(s); g.visible = false; g.userData.noCollide = true; root.add(g); return g; });
  const card = cardMesh(1.5, 0.95); card.visible = false; root.add(card);
  const cardPassed = cardMesh(1.5, 0.95, "TRYOUT: PASSED"); cardPassed.visible = false; root.add(cardPassed);
  // laptops and phones carried by the crowd (blockrig/video appDevice: real-looking screens)
  const laptops = Array.from({ length: 8 }, (_, i) => { const d = appDevice("laptop", sekaiApp(["CITY TERMINAL", "NMAP", "STRINGS", "HINT", "WHOAMI", "SCOREBOARD"][i % 6])) as any; d.visible = false; d.userData.noCollide = true; root.add(d); return d; });
  const phones = Array.from({ length: 10 }, () => { const d = appDevice("iphone", sekaiApp("SCOREBOARD")) as any; d.visible = false; d.userData.noCollide = true; root.add(d); return d; });
  // my laptop at the café and the screens in my hands
  const myLaptop = appDevice("laptop", sekaiApp("MY RANK"), { open: 112 }) as any; myLaptop.position.set(cafe.table[0].x - 0.1, cafe.table[0].y, cafe.table[0].z); myLaptop.rotation.y = -PI / 2; myLaptop.userData.noCollide = true; root.add(myLaptop);
  const herLaptop = appDevice("laptop", sekaiApp("HINT"), { open: 110 }) as any; herLaptop.position.set(cafe.table[1].x - 0.1, cafe.table[1].y, cafe.table[1].z); herLaptop.rotation.y = -PI / 2; herLaptop.userData.noCollide = true; root.add(herLaptop);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.55, 14), new THREE.MeshStandardMaterial({ color: "#f4efe6", roughness: 0.6 })); cup.position.set(cafe.table[1].x + 0.6, cafe.table[1].y + 0.28, cafe.table[1].z + 0.9); root.add(cup);
  const vend = new THREE.Group(); vend.position.set(-C.half - C.walk + 1.6, C.curb, -40); vend.rotation.y = PI / 2; root.add(vend);
  { const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 6.6, 2.4), new THREE.MeshStandardMaterial({ color: "#c8102e", roughness: 0.4, metalness: 0.3 })); body.position.y = 3.3; body.castShadow = true; body.userData.label = "Vending"; vend.add(body);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.6), new THREE.MeshBasicMaterial({ color: new THREE.Color("#bfe8ff").multiplyScalar(1.2), toneMapped: false })); glass.position.set(-0.3, 4.1, 1.21); vend.add(glass); neons.push(glass); }
  const vendScreen = appScreen(0.9, 0.7, null, { px: 500, emissive: true } as any) as any; vendScreen.position.set(1.15, 4.4, 1.22); vend.add(vendScreen);
  const cans = Array.from({ length: 14 }, (_, i) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 10), new THREE.MeshStandardMaterial({ color: ["#e63946", "#3a86ff", "#ffd60a", "#3dff8b"][i % 4], metalness: 0.7, roughness: 0.3 })); c.visible = false; c.userData.noCollide = true; root.add(c); return c; });
  // red sparks (first blood) and the hex flood (k26): seeded points, positions a function of age
  const sparkGeo = new THREE.BufferGeometry(), N = 260, sr2 = rng(5), sv = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = sr2() * PI * 2, u = sr2() * 2 - 1, k = Math.sqrt(1 - u * u), sp = 8 + sr2() * 14; sv.set([Math.cos(a) * k * sp, Math.abs(u) * sp + 6, Math.sin(a) * k * sp], i * 3); }
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: new THREE.Color("#00e5ea").multiplyScalar(3), size: 0.5, toneMapped: false, transparent: true, depthWrite: false }));
  sparks.visible = false; sparks.frustumCulled = false; sparks.userData.noCollide = true; root.add(sparks);
  const setSparks = (at: THREE.Vector3 | null, age = 0) => {
    sparks.visible = !!at && age >= 0; if (!at) return; const pos = sparkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) pos.setXYZ(i, at.x + sv[i * 3] * age, at.y + sv[i * 3 + 1] * age - 9 * age * age, at.z + sv[i * 3 + 2] * age);
    pos.needsUpdate = true; (sparks.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - age / 1.6);
  };
  // the big cyan moon (night): Sekai's colours
  const moonC = canvas(256, 256), mgc = moonC.getContext("2d")!; const mg = mgc.createRadialGradient(128, 128, 40, 128, 128, 128); mg.addColorStop(0, "#e8fdff"); mg.addColorStop(0.55, "#7fe9f2"); mg.addColorStop(0.62, "rgba(0,181,204,0.5)"); mg.addColorStop(1, "rgba(0,61,107,0)"); mgc.fillStyle = mg; mgc.fillRect(0, 0, 256, 256);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(moonC), toneMapped: false, depthWrite: false, fog: false })); moon.scale.set(260, 260, 1); moon.position.set(-700, 300, -180); moon.userData.noCollide = true; root.add(moon);
  // a dog (Poly Pizza Shiba, CC0) baked into plain meshes in its resting pose (a skinned mesh vanished in renders)
  const dog = new THREE.Group(), dogModel = lib.model("dog", { height: 2.4 }); dog.add(dogModel); dog.userData.noCollide = true; dog.visible = false; root.add(dog);
  { dogModel.updateMatrixWorld(true); const skinned: any[] = []; dogModel.traverse((c: any) => { c.frustumCulled = false; if (c.isSkinnedMesh) skinned.push(c); });
    for (const sm of skinned) { sm.skeleton.update(); const n = sm.geometry.attributes.position.count, pos = new Float32Array(n * 3), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) { sm.getVertexPosition(i, v); pos.set([v.x, v.y, v.z], i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); if (sm.geometry.index) geo.setIndex(sm.geometry.index.clone()); if (sm.geometry.attributes.uv) geo.setAttribute("uv", sm.geometry.attributes.uv.clone()); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, sm.material.clone()); m.position.copy(sm.position); m.quaternion.copy(sm.quaternion); m.scale.copy(sm.scale); m.castShadow = true; sm.parent.add(m); sm.parent.remove(sm); } }
  const dogPhone = appDevice("iphone", sekaiApp("OSINT")) as any; dogPhone.visible = false; dogPhone.userData.noCollide = true; root.add(dogPhone);

  // a soft fill that rides with the camera (placed in update()): faces read on dark roofs at night
  const fill = new THREE.PointLight("#ffe6f0", 0, 0, 0); fill.userData.noCollide = true; root.add(fill);
  const rim = new THREE.PointLight("#1aa8ff", 0, 0, 0); rim.userData.noCollide = true; root.add(rim);

  checkGround(root);
  scene.add(root);

  // ------------------------------------------------------------------ sky, sun, night
  let cascades: Cascades | null = null;
  const lighting = createLighting({ shadowSize: 60, sky: false }); root.add(lighting.root); lighting.root.userData.noCollide = true;
  const pmrem = new THREE.PMREMGenerator(gl), envs: Record<string, THREE.Texture> = {};
  const env = (name: string) => (envs[name] ??= pmrem.fromEquirectangular(lib.sky(name)).texture);
  const skyFor = (d: Daylight) => (d.stars > 0.6 ? "night" : d.sunDir[1] < 0.5 ? "golden" : "day");
  const street = { cafe, benchSeat, lanes, zebra: C.zebra, walkX: C.half + C.walk / 2, curb: C.curb };

  return {
    root, lib, night, roof, street, towerTop, big, screens, roofBoard, ctrlScreen, term, firewall, flag, card, cardPassed, ropes, setRope, guns, laptops, phones,
    myLaptop, herLaptop, vendScreen, cans, setSparks, dog, dogPhone, signals, moon, cars,
    update(o: { location: string; weather: Weather; daylight: Daylight; time: number; local: number; camera: THREE.Camera; ownLight?: boolean; stopCars?: boolean; nightK?: number }) {
      const focus = (LOCATIONS as any)[o.location] ?? LOCATIONS.city;
      const skyName = skyFor(o.daylight), nightK = o.nightK ?? (skyName === "night" ? 1 : 0);
      scene.background = lib.sky(skyName); if (!o.ownLight) scene.environment = env(skyName);
      scene.backgroundIntensity = skyName === "night" ? 0.55 : 1; scene.environmentIntensity = LOOK.env * (skyName === "night" ? 0.9 : 0.7);
      lighting.update({ time: o.daylight, overcast: 0, flash: 0, focus: (o.camera as any).position ?? focus });
      cascades ??= createCascades(scene, o.camera as THREE.PerspectiveCamera, { maxFar: 500 }); cascades.update(lighting.sun);
      gl.toneMappingExposure = LOOK.exposure * o.daylight.exposure * (skyName === "night" ? 1.15 : 1.2);
      applyFog(scene, { ...o.weather, rain: 0, snow: 0, fog: 0, wet: 0, lightning: [] } as Weather, new THREE.Color(skyName === "night" ? "#1a0a1c" : o.daylight.horizon), skyName === "night" ? 0.0022 : 0.0009);
      night.value = nightK;
      for (const m of nightMats) m.emissiveIntensity = 1.0 * nightK;
      for (const n of neons) n.visible = nightK > 0.5;
      for (const g of lampGlow) g.visible = nightK > 0.5;
      moon.visible = nightK > 0.5;
      for (const c of cars) c.lights.visible = nightK > 0.5;
      // traffic: lanes x<0 drive +Z, x>0 drive -Z; frame-pure positions, wrapped along the avenue; with stopCars
      // the lanes queue at the zebra
      const L = C.zMax - (C.zMin - 60);
      for (const c of cars) {
        const x = lanes[c.lane], dir = x < 0 ? 1 : -1;
        let z = ((c.z0 + c.v * o.time) % L + L) % L; z = dir > 0 ? C.zMin - 60 + z : C.zMax - z;
        if (o.stopCars) { const stop = dir > 0 ? C.zebra - 11 : C.zebra + 11, idx = cars.filter((q) => q.lane === c.lane).indexOf(c); z = stop - dir * (idx * 14); }
        c.obj.position.set(x, 0.05, z); c.obj.rotation.y = dir > 0 ? 0 : PI;
      }
      // the camera fill: a little at day, more at night; the red rim sits behind what the camera looks at
      const cp = (o.camera as any).position as THREE.Vector3, ct = new THREE.Vector3(); (o.camera as THREE.Camera).getWorldDirection(ct);
      fill.position.copy(cp).add(new THREE.Vector3(0, 3, 0)); fill.intensity = nightK > 0.5 ? 1.4 : 0.5; fill.distance = 45; fill.decay = 0;
      rim.position.copy(cp).addScaledVector(ct, 22).add(new THREE.Vector3(0, 6, 0)); rim.intensity = nightK > 0.5 ? 1.6 : 0; rim.distance = 30; rim.decay = 0;
      for (const s of signals) (s.material as THREE.MeshBasicMaterial).color.set(o.stopCars ? "#ff2030" : "#3dff8b");
    },
  };
}
export type World = ReturnType<typeof buildWorld>;
