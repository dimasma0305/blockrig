// The cast (docs/visuals.md "Cast"). With the Roblox items downloaded (the default), the base is Roblox's own
// default blocky R15 avatar (its body meshes, classic head and clothing compositing: "blocky" in assets/manifest.json),
// built strict so nothing BlockRig draws itself reaches the video, wearing catalog hair, faces and clothing. Without
// them (--no-roblox) the drawn fallbacks below stand in.
import * as THREE from "three";
import { createFace, createRig } from "blockrig";
import { reactionItem } from "./reactions.js";
import reactions from "../../assets/reactions.json";
import { avatarRig, defaultAvatar } from "blockrig/roblox";
import { winterCoat, hoodie, tee, jeans, shorts, mikaUniform } from "./wardrobe";
import { hair, baseballCap, glasses, outlined, AT, type HairStyle } from "./props";
import { rng } from "blockrig/video";
import { getInputProps } from "remotion";
import { followThrough, avatarAmbient, createVisualRefiner, faceDecalFit, type VisualPoseOptions } from "blockrig/video";
import type { RobloxCast, RobloxHead, RobloxHair, RobloxBody } from "./roblox";

const visual = getInputProps() as { refine?: boolean; visualAudit?: boolean };
export type Person = { restingFace?: string; refinement?: ReturnType<typeof createVisualRefiner>; expression?: string; loose?: ReturnType<typeof followThrough>[]; rig: any; face: any; decal?: THREE.Mesh; decalOffsets?: Map<string, number>; layeredDecals?: Set<string>; name: string; dynamic?: boolean; faceSets?: Record<string, THREE.Object3D[]> };
/** Roblox catalog items for one character (local videos only): a dynamic head, hair, classic shirt and pants. */
export type RobloxLook = { restingFace?: string; headwear?: RobloxHair[]; avatar?: RobloxBody | null; body?: RobloxBody; head?: RobloxHead; hair?: RobloxHair; shirt?: HTMLImageElement; pants?: HTMLImageElement; faces?: Record<string, RobloxHair[]>; decals?: Record<string, HTMLImageElement>; skin?: string };
export type Cast = { hero: Person; sister: Person; neighbours: Person[]; all: Person[] };

const skin = (c: string) => ({ HeadColor3: c, TorsoColor3: c, LeftArmColor3: c, RightArmColor3: c, LeftLegColor3: c, RightLegColor3: c });
const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#f5d0b5", "#a5683f", "#6b4226"];

export function person(name: string, o: {
  skin: string; shirt: HTMLCanvasElement | HTMLImageElement; pants: HTMLCanvasElement | HTMLImageElement; shape?: string; scale?: object; outline?: number;
  hair?: THREE.Object3D; hat?: THREE.Object3D; face?: THREE.Object3D; back?: THREE.Object3D; expression?: string; seed?: number; roblox?: RobloxLook;
  bodyColors?: Record<string, string>; // Roblox BodyColors per part (the classic noob); else every part is `skin`
}): Person {
  const rb = o.roblox;
  if (rb) {
    // Roblox items: dynamic head (expressions through FaceControls), catalog hair, classic shirt and pants
    // only Roblox meshes (blockrig/roblox avatarRig, strict): Roblox's default blocky avatar, or a body bundle when one
    // is named, a dynamic head or else the classic head, and clothing composited through Roblox's compositing meshes
    const rig: any = rb.avatar || rb.body
      ? avatarRig({ avatar: rb.avatar, body: rb.body, head: rb.head ?? undefined, skin: rb.skin ?? o.skin, bodyColors: o.bodyColors, clothing: { shirt: rb.shirt ?? o.shirt, pants: rb.pants ?? o.pants }, scale: o.scale as any, outline: o.outline ?? 0.035, shadows: true })
      : createRig({ rigType: (o as any).rigType, shape: o.shape as any, scale: o.scale as any, bodyColors: o.bodyColors ?? skin(rb.skin ?? o.skin), clothing: { shirt: rb.shirt ?? o.shirt, pants: rb.pants ?? o.pants },
        bodyParts: rb.head ? { Head: { mesh: rb.head.mesh, size: rb.head.size, attachments: rb.head.attachments, map: rb.head.map ?? undefined } } : undefined, outline: 0.035, shadows: true } as any);
    const loose: ReturnType<typeof followThrough>[] = [];
    const hairMeshes: THREE.Mesh[] = [], cheeks: THREE.Mesh[] = [];
    const headwear = (rb.headwear ?? []).map(h => rig.addAccessory(h.mesh, { attachment: h.attachment, map: h.map, scale: h.scale, offset: h.offset }));
    if (rb.hair) {
      const h = rb.hair, item = rig.addAccessory(h.mesh, { attachment: h.attachment, map: h.map, scale: h.scale, offset: h.offset });
      item.castShadow = false;
      hairMeshes.push(item);
    } else if (o.hair) {
      rig.attachTo(o.hair, "HairAttachment");
      loose.push(followThrough(o.hair, { seed: o.seed }));
    }
    if (o.back) rig.attachTo(o.back, "BodyBackAttachment", AT([0, 0, -0.32]));
    // face accessories (one set per emotion, e.g. angry = sharp eyes + anger vein): all attached, shown per shot by act()
    let faceSets: Record<string, THREE.Mesh[]> | undefined;
    if (rb.faces && !rb.head) {
      const made = new Map<RobloxHair, THREE.Mesh>();
      faceSets = Object.fromEntries(Object.entries(rb.faces).map(([emotion, items]) => [emotion, items.filter(Boolean).map((f) => {
        // (a face plate's bare skin is made transparent when it loads, blockrig/roblox clearPlate: the head shows under the hair)
        if (!made.has(f)) { const m = rig.addAccessory(f.mesh, { attachment: f.attachment, map: f.map, scale: f.scale, offset: f.offset }); m.visible = false; made.set(f, m); if (f.cheek) cheeks.push(m); }
        return made.get(f)!;
      })]));
    }
    avatarAmbient(rig.object);
    // A whole face hides accessories. A mouth decal keeps its paired Roblox eyes.
    const layeredDecals = new Set(Object.entries(reactions).filter(([, r]) => "eyes" in r).map(([name]) => name));
    // https://create.roblox.com/docs/reference/engine/classes/Decal
    const face = faceSets && rb.decals && Object.keys(rb.decals).length
      ? createFace({ images: rb.decals, size: 512 }) : null;
    const refinement = rig.parts.Head ? createVisualRefiner(rig, {
      hair: hairMeshes, headwear, cheeks, faces: faceSets, apply: visual.refine !== false,
    }) : undefined;
    if (rb.hair) loose.push(followThrough(hairMeshes[0], {
      seed: o.seed, pivot: new THREE.Vector3().fromArray(rb.hair.attachment.cframe.pos), amount: .65,
    }));
    const fit = face && refinement && visual.refine !== false ? faceDecalFit(rig) : undefined;
    const decal = face ? rig.addFaceDecal(face, fit) : undefined;
    const decalOffsets = new Map<string, number>();
    if (fit) for (const [key, image] of Object.entries(rb.decals ?? {})) {
      if (!layeredDecals.has(key)) decalOffsets.set(key, faceDecalFit(rig, image).y - fit.y);
    }
    if (decal) decal.visible = false;
    return { rig, refinement, face, decal, decalOffsets, layeredDecals, name, restingFace: rb.restingFace, dynamic: !!rb.head, faceSets, loose };
  }
  // faces are Roblox's only (dynamic heads, face accessories, face Decals): without the Roblox items, no face is drawn
  const rig = createRig({ shape: o.shape as any, scale: o.scale as any, bodyColors: o.bodyColors ?? skin(o.skin), clothing: { shirt: o.shirt, pants: o.pants }, outline: 0.035, shadows: true });
  if (o.hair) rig.attachTo(o.hair, "HairAttachment");
  if (o.hat) rig.attachTo(o.hat, "HatAttachment");
  if (o.face) rig.attachTo(o.face, "FaceFrontAttachment", AT([0, -0.1, 0]));
  if (o.back) rig.attachTo(o.back, "BodyBackAttachment", AT([0, 0, -0.32]));
  avatarAmbient(rig.object);
  const refinement = createVisualRefiner(rig, { apply: visual.refine !== false });
  return { rig, refinement, face: null, name, loose: o.hair ? [followThrough(o.hair, { seed: o.seed })] : [] };
}

/** A plate with cookie crumbs (s02), held flat. */
export function plate() {
  const g = new THREE.Group();
  g.add(outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 0.1, 20), new THREE.MeshStandardMaterial({ color: "#f4f4f4", roughness: 0.4 })), 0.015));
  const crumb = new THREE.MeshStandardMaterial({ color: "#b07a3a", roughness: 0.9 }), r = rng(4);
  for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), crumb); c.position.set((r() - 0.5) * 0.8, 0.08, (r() - 0.5) * 0.8); g.add(c); }
  return g;
}

/** Roblox hair in the manifest, by who usually wears it: casts pick from these, the Sandbox can try any of them. */
export const HAIR = { boy: ["heroHair", "n0Hair", "n2Hair", "h4Hair", "h5Hair", "h6Hair", "h7Hair"], girl: ["sisterHair", "n1Hair", "n3Hair", "g5Hair", "g6Hair"] };

/** Only Decal images resolved by the Roblox cast loader for this project. */
export function reactionDecals(rb: RobloxCast): Record<string, HTMLImageElement> {
  const decals: Record<string, HTMLImageElement> = {};
  for (const [name, r] of Object.entries(reactions)) {
    const image = rb.decals[reactionItem(rb, r)];
    if (image && (!("eyes" in r) || rb.faces[r.eyes])) decals[name] = image;
  }
  return decals;
}

/** Roblox face accessories per emotion (manifest keys in assets/manifest.json), for a boy's or a girl's set of faces. */
export function faceSets(rb: RobloxCast | null, who: "boy" | "girl"): Record<string, RobloxHair[]> {
  const F = (...names: string[]) => names.map((n) => rb?.faces[n]).filter(Boolean) as RobloxHair[];
  // one face (or a face plus an overlay, like a blush) per emotion; a missing item falls back to the next name
  const or = (...names: string[]) => { const f = names.map((n) => rb?.faces[n]).find(Boolean); return f ? [f] : []; };
  const blush = F("faceBlush").map(item => ({ ...item, cheek: true }));
  const boyFaces = (): Record<string, RobloxHair[]> => ({ neutral: or("faceFang", "faceRanker"), happy: F("faceFang"), grin: or("faceLaugh", "faceFang"), laugh: or("faceLaugh", "faceFang"), smug: F("faceFang"), wink: F("faceFang"),
    embarrassed: [...F("faceAnime"), ...blush], determined: F("faceRanker"), angry: F("faceRanker"), furious: [...F("faceRanker"), ...F("faceAngerVein")], shocked: F("facePotato"), scared: F("facePotato"),
    sad: F("faceCrying"), hurt: F("faceCrying"), sleepy: or("faceSleepy", "faceAnime"), dazed: or("faceDizzy", "facePotato") });
  const girlFaces = (): Record<string, RobloxHair[]> => ({ neutral: or("faceSmile", "faceHearts"), happy: F("faceSmile"), grin: F("faceSmile"), laugh: or("faceLaugh", "faceSmile"), smug: F("faceHearts"), wink: F("faceHearts"),
    embarrassed: [...F("faceHearts"), ...blush], determined: F("faceSharpEyes"), angry: F("faceSharpEyes"), furious: F("faceSharpEyes", "faceAngerVein"), shocked: F("faceChibi"), scared: F("faceChibi"),
    sad: F("faceCrying"), hurt: F("faceCrying"), sleepy: or("faceSleepy", "faceSparkle"), dazed: or("faceDizzy", "faceChibi") });
  const sets = who === "boy" ? boyFaces() : girlFaces();
  if (who === "girl" && sets.neutral.length) sets.neutral.push(...blush);
  for (const [name, r] of Object.entries(reactions)) {
    const item = reactionItem(rb, r), { fallback } = r;
    const face = rb?.faces[item];
    if (face) sets[name] = [face];
    else if ("eyes" in r && rb?.decals[item] && rb.faces[r.eyes]) sets[name] = F(r.eyes);
    else if ("eyes" in r || !rb?.decals[item]) sets[name] = sets[fallback]?.length ? sets[fallback] : sets.neutral;
  }
  return sets;
}
// Roblox-accurate: a face accessory painted with a skin plate is worn on the skin it was made for (as players do),
// so the plate blends into the head; faces without a plate keep the default skin
export const skinFor = (faces: Record<string, RobloxHair[]>, who: "boy" | "girl") => faces.neutral?.find((f) => f.plate)?.plate ?? (who === "boy" ? "#f0cdb0" : "#fcf3f0");

// Opt-in outfits. The Roblox torso and limb bundle, classic head and wardrobe are separate choices.
// https://create.roblox.com/docs/reference/engine/classes/HumanoidDescription
export const BODY_STYLES = {
  mika: { body: "blocky", who: "girl", hair: "foxGirlHair", outfit: "mika", height: .92, width: .76, head: 1, face: "happy" },
  peach: { body: "blocky", who: "girl", hair: "sisterHair", outfit: "sister", height: .90, width: .75, head: 1, face: "rosy" },
  skater: { body: "blocky", who: "boy", hair: "h6Hair", outfit: "hero", height: .96, width: .90, head: 1, face: "raisedbrow" },
  pop: { body: "blocky", who: "girl", hair: "g5Hair", outfit: "n1", height: .91, width: .78, head: 1, face: "happy" },
  midnight: { body: "blocky", who: "girl", hair: "n3Hair", outfit: "n3", height: 1.04, width: .91, head: .98, face: "shades" },
  ace: { body: "blocky", who: "boy", hair: "h7Hair", outfit: "n0", height: 1.05, width: .95, head: 1, face: "chiseled" },
} as const;
export type BodyStyle = keyof typeof BODY_STYLES;
type CastStyles = Partial<Record<"hero" | "sister" | `neighbour${0|1|2|3}`, BodyStyle>>;
// Choose characters here for the story, e.g. { sister: "peach", hero: "skater" }.
export const storyStyles: CastStyles = {};

export function styledPerson(rb: RobloxCast, style: BodyStyle, name: string = style): Person {
  const s = BODY_STYLES[style], body = rb.bodies[s.body], avatar = defaultAvatar(rb);
  if (!avatar) throw new Error("Missing the classic Roblox avatar. Run npm run roblox.");
  if (!body) throw new Error(`Missing ${s.body} for ${style}. Run npm run bodies.`);
  const hair = rb.hair[s.hair], faces = faceSets(rb, s.who);
  const { shirt, pants } = style === "mika" ? mikaUniform() :
    { shirt: rb.clothing[s.outfit + "Shirt"], pants: rb.clothing[s.outfit + "Pants"] };
  const decals = reactionDecals(rb);
  if (!hair || !shirt || !pants || (!faces[s.face]?.length && !decals[s.face])) throw new Error(`Missing Roblox wardrobe or face for ${style}. Run npm run roblox.`);
  const headwear: RobloxHair[] = [];
  if (style === "mika") {
    if (!rb.hair.whiteFoxEars) throw new Error("Mika needs whiteFoxEars. Run npm run roblox.");
    headwear.push(rb.hair.whiteFoxEars);
    const blush = faces.embarrassed.find(f => f.cheek);
    if (blush) {
      faces.happy = [...faces.happy, blush];
      if (rb.decals[reactions.pout.item] && rb.faces.faceSharpEyes) faces.pout = [...faces.pout, blush];
    }
  }
  const actor = person(name, { outline: style === "mika" ? .015 : .035, skin: skinFor(faces, s.who), shirt, pants,
    scale: { height: s.height, width: s.width, depth: s.width, head: s.head },
    roblox: { avatar, body, hair, headwear, faces, decals, restingFace: s.face } });
  return actor;
}

export function buildCast(rb: RobloxCast | null = null, styles: CastStyles = storyStyles): Cast {
  // Roblox's default blocky avatar for everyone, girls too; a catalog body bundle ("kind": "body") only when named
  const avatar = defaultAvatar(rb), decals = rb ? reactionDecals(rb) : undefined;
  const look = (who: "boy" | "girl", hair: string, shirt: string, pants: string, restingFace: string): RobloxLook | undefined =>
    rb ? (() => { const faces = faceSets(rb, who);
      return { restingFace, avatar, hair: rb.hair[hair], shirt: rb.clothing[shirt], pants: rb.clothing[pants], faces, decals, skin: skinFor(faces, who) }; })() : undefined;
  // kids: the same avatar at Roblox's smallest body scales (BodyHeightScale 0.9, BodyWidthScale 0.75)
  const kid = { shape: "classic", scale: { height: 0.9, width: 0.75, depth: 0.75 } };
  const hero = rb && !styles.hero ? person("hero", {skin:"#ffe2c5", shirt:hoodie("#131e3e","#46fcd0","CTF",17), pants:jeans(), roblox:look("boy","h6Hair","custom","n0Pants","raisedbrow")}) : rb && styles.hero ? styledPerson(rb, styles.hero, "hero") : person("hero", { ...kid, skin: "#f1c27d", shirt: hoodie("#1fa392", "#ffffff", "{ }"), pants: jeans("#2f4f7f", "#f2f2f2", "#19e3c4"), hair: hair("messy", "#5a3a22", { seed: 4 }), expression: "happy", seed: 2, roblox: look("boy", "heroHair", "heroShirt", "heroPants", "raisedbrow") });
  const sister = rb && !styles.sister ? person("sister",{skin:"#ffe6d6", shirt:winterCoat(), pants:jeans("#991124","#36263e",null),roblox:look("girl","foxGirlHair","custom","custom","rosy")}) : rb && styles.sister ? styledPerson(rb, styles.sister, "sister") : person("sister", { ...kid, skin: "#f5d0b5", shirt: tee("#ff7eb6", "★"), pants: shorts("#6a4c93"), hair: hair("pigtails", "#3b2414", { tie: "#ffd166", seed: 7 }), expression: "angry", seed: 8, roblox: look("girl", "sisterHair", "sisterShirt", "sisterPants", "neutral") });
  // Classic clothing leaves the inside faces of the R15 joints uncovered.
  if (rb && !styles.sister) sister.rig.setBodyColors({
    LeftLegColor3:"#36263e", RightLegColor3:"#36263e", LeftArmColor3:"#a41a32", RightArmColor3:"#a41a32"
  });
  const r = rng(99), hairStyles: HairStyle[] = ["swept", "bun", "afro", "slick", "buzz", "spiky"];
  const neighbours = Array.from({ length: 4 }, (_, i) => {
    const c = ["#e63946", "#3a86ff", "#f4a261", "#06d6a0", "#8338ec"][Math.floor(r() * 5)], k = r();
    const style = styles[`neighbour${i}` as keyof CastStyles];
    if (rb && style) return styledPerson(rb, style, `neighbour${i}`);
    return person(`neighbour${i}`, {
      skin: SKINS[Math.floor(r() * SKINS.length)], shape: "classic", // Roblox's default blocky body for everyone (the viral shorts' look)
      shirt: k < 0.5 ? tee(c, ["☺", "♥", "#1", "~"][i % 4]) : hoodie(c, "#ffffff", ["~/", "#", "{}", "$"][i % 4]), pants: r() < 0.6 ? jeans() : shorts(["#023047", "#6a040f"][i % 2]),
      hair: hair(hairStyles[Math.floor(r() * hairStyles.length)], ["#1a1a1a", "#3b2414", "#8a5a2b", "#d9b26f", "#b33c2a"][Math.floor(r() * 5)], { seed: 50 + i }),
      hat: i === 1 ? baseballCap("#ffb703") : undefined, face: i === 2 ? glasses() : undefined, expression: "neutral", seed: 60 + i,
      roblox: look(i % 2 ? "girl" : "boy", `n${i}Hair`, `n${i}Shirt`, `n${i}Pants`, ["chiseled", "rosy", "shades", "freckles"][i]),
    });
  });
  return { hero, sister, neighbours, all: [hero, sister, ...neighbours] };
}

/** Final pass after story motion, contacts and camera placement. */
export function refineView(p: Person, camera: THREE.Camera, frame: number, options?: VisualPoseOptions) {
  if (!p.refinement || !p.rig.object.visible) return;
  const report = p.refinement.update(camera, options);
  if (visual.visualAudit) {
    const { accessories, cheeks, issues } = p.refinement.fit;
    const cheek = cheeks[p.expression ?? "neutral"];
    const log = (data: object) => console.log("VISUAL " + JSON.stringify({ name: p.name, frame, face: p.expression, ...data },
      (_, v) => typeof v === "number" ? +v.toFixed(4) : v));
    for (const item of accessories) log({ accessory: item });
    if (cheek) log({ cheek });
    for (const arm of report.arms) if (arm.before.cost) log({ arm });
    log({ samples: report.samples, blocked: report.blocked, issues: [...issues, ...report.issues] });
  }
  return report;
}
