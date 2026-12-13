// The cast (docs/visuals.md "Cast"), built with BlockRig's avatar mode: BodyColors, drawn Shirt/Pants
// templates, hair and accessories on Roblox attachments, live drawn faces. All original.
import * as THREE from "three";
import { createRig } from "blockrig";
import { avatarRig, defaultAvatar } from "blockrig/roblox";
import { hoodie, tee, jeans, shorts } from "./wardrobe";
import { hair, outlined, AT, type HairStyle } from "./props";
import { rng } from "blockrig/video";
import { avatarAmbient, mouthSet } from "blockrig/video";
import type { RobloxCast, RobloxHead, RobloxHair, RobloxBody } from "./roblox";

export type Person = { rig: any; face: any; name: string; dynamic?: boolean; faceSets?: Record<string, THREE.Object3D[]>; mouths?: Record<string, CanvasImageSource> };
/** Roblox catalog items for one character (local videos only): a dynamic head, hair, classic shirt and pants. */
export type RobloxLook = { avatar?: RobloxBody | null; body?: RobloxBody; head?: RobloxHead; hair?: RobloxHair; shirt?: HTMLImageElement; pants?: HTMLImageElement; faces?: Record<string, RobloxHair[]>; skin?: string };
export type Cast = { hero: Person; heroTeam: Person; aiko: Person; aikoN: Person; tm1: Person; tm2: Person; tm3: Person; members: Person[]; grandma: Person; baby: Person; crowd: Person[];
  all: Person[]; anims: Record<string, any>; masks: Map<Person, THREE.Object3D | null>; glasses: THREE.Object3D | null; headset: THREE.Object3D | null };

const skin = (c: string) => ({ HeadColor3: c, TorsoColor3: c, LeftArmColor3: c, RightArmColor3: c, LeftLegColor3: c, RightLegColor3: c });
const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac", "#f5d0b5", "#a5683f", "#6b4226"];

export function person(name: string, o: {
  skin: string; shirt: HTMLCanvasElement; pants: HTMLCanvasElement; shape?: string; scale?: object; rigType?: "R6" | "R15";
  hair?: THREE.Object3D; hat?: THREE.Object3D; face?: THREE.Object3D; back?: THREE.Object3D; expression?: string; seed?: number; roblox?: RobloxLook;
}): Person {
  const rb = o.roblox;
  if (rb) {
    // Roblox items: dynamic head (expressions through FaceControls), catalog hair, classic shirt and pants
    // only Roblox meshes (blockrig/roblox avatarRig, strict): Roblox's default blocky avatar, or a body bundle when one
    // is named, a dynamic head or else the classic head, and clothing composited through Roblox's compositing meshes
    const rig: any = rb.avatar || rb.body
      ? avatarRig({ avatar: rb.avatar, body: rb.body, head: rb.head ?? undefined, skin: rb.skin ?? o.skin, clothing: { shirt: rb.shirt ?? o.shirt, pants: rb.pants ?? o.pants }, scale: o.scale as any, outline: 0.035, shadows: true })
      : createRig({ rigType: (o as any).rigType, shape: o.shape as any, scale: o.scale as any, bodyColors: skin(rb.skin ?? o.skin), clothing: { shirt: rb.shirt ?? o.shirt, pants: rb.pants ?? o.pants },
        bodyParts: rb.head ? { Head: { mesh: rb.head.mesh, size: rb.head.size, attachments: rb.head.attachments, map: rb.head.map ?? undefined } } : undefined, outline: 0.035, shadows: true } as any);
    // hair casts no shadow: on a face it reads as a gray mask (Roblox draws faces unshadowed by hair)
    // (white anime hair, on the cute characters, under the nursery lamp went over the bloom threshold and haloed Mom:
    // tinted darker, it still reads white)
    if (rb.hair) { const hm = rig.addAccessory(rb.hair.mesh, { attachment: rb.hair.attachment, map: rb.hair.map, scale: rb.hair.scale, offset: rb.hair.offset, color: rb.head ? 0xd0d0d0 : 0xffffff }); hm?.traverse?.((o: any) => { o.castShadow = false; }); }
    else if (o.hair) rig.attachTo(o.hair, "HairAttachment");
    if (o.back) rig.attachTo(o.back, "BodyBackAttachment", AT([0, 0, -0.32]));
    // face accessories (one set per emotion, e.g. angry = sharp eyes + anger vein): all attached, shown per shot by act()
    let faceSets: Record<string, THREE.Object3D[]> | undefined;
    if (rb.faces && !rb.head) {
      const made = new Map<RobloxHair, THREE.Object3D>();
      faceSets = Object.fromEntries(Object.entries(rb.faces).map(([emotion, items]) => [emotion, items.filter(Boolean).map((f) => {
        // (a face decal's white plate is made transparent when it loads: src/cast/roblox.ts faceTexture)
        if (!made.has(f)) { const m = rig.addAccessory(f.mesh, { attachment: f.attachment, map: f.map, scale: f.scale, offset: f.offset }); m.visible = false; made.set(f, m);
          // a face stays readable in dim shots: its own image glows a little (a plain white plate read as a gray mask)
          m.traverse((o: any) => { const mt = o.material; if (mt && "emissive" in mt && f.map) { mt.emissive = new THREE.Color(0xffffff); mt.emissiveMap = f.map; mt.emissiveIntensity = 0.35; mt.needsUpdate = true; } }); }
        return made.get(f)!;
      })]));
    }
    avatarAmbient(rig.object);
    // an anime dynamic head stays readable: long hair wraps it, and the ambient occlusion pass read that as a cave and
    // grayed the whole face (Roblox has no AO), so the face takes none (N8AO cannotReceiveAO, kit/post.ts), and its
    // skin and painted face glow a little in the dim room, as the face accessories do
    if (rb.head) rig.object.traverse((o: any) => { if ((o.name === "Head" || o.name === "HeadTexture") && o.material && "emissive" in o.material) {
      o.userData.cannotReceiveAO = true; const m = o.material; m.emissive = new THREE.Color(o.name === "Head" ? (rb.skin ?? "#fcf3f0") : 0xffffff); if (o.name === "HeadTexture") m.emissiveMap = m.map; m.emissiveIntensity = 0.08; m.needsUpdate = true; } });
    return { rig, face: null, name, dynamic: !!rb.head, faceSets };
  }
  const face = null; // faces are Roblox's only (BlockRig): without the Roblox items the head has no face
  const rig = createRig({ rigType: o.rigType, shape: o.shape as any, scale: o.scale as any, bodyColors: skin(o.skin), clothing: { shirt: o.shirt, pants: o.pants }, face, outline: 0.035, shadows: true });
  if (o.hair) rig.attachTo(o.hair, "HairAttachment");
  if (o.hat) rig.attachTo(o.hat, "HatAttachment");
  if (o.face) rig.attachTo(o.face, "FaceFrontAttachment", AT([0, -0.1, 0]));
  if (o.back) rig.attachTo(o.back, "BodyBackAttachment", AT([0, 0, -0.32]));
  avatarAmbient(rig.object);
  return { rig, face, name };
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
export const HAIR = { boy: ["heroHair", "n0Hair", "n2Hair", "h4Hair", "h5Hair", "h6Hair", "h7Hair", "dadHair", "tm1Hair", "kidAHair"], girl: ["aikoHair", "sisterHair", "n1Hair", "n3Hair", "g5Hair", "g6Hair", "momHair", "tm2Hair", "kidBHair", "grannyHair"] };

export function buildCast(rb: RobloxCast | null = null): Cast {
  const F = (...names: string[]) => names.map((n) => rb?.faces[n]).filter(Boolean) as RobloxHair[];
  const or = (...names: string[]) => { const f = names.map((n) => rb?.faces[n]).find(Boolean); return f ? [f] : []; };
  const boyFaces = () => ({ neutral: F("faceAnime"), happy: F("faceFang"), grin: F("faceFang"), laugh: or("faceLaugh", "faceFang"), smug: F("faceFang"), wink: F("faceFang"),
    embarrassed: [...F("faceAnime"), ...F("faceBlush")], determined: F("faceRanker"), angry: F("faceRanker"), furious: [...F("faceRanker"), ...F("faceAngerVein")], shocked: F("facePotato"), scared: F("facePotato"),
    sad: F("faceCrying"), hurt: F("faceCrying"), sleepy: or("faceSleepy", "faceAnime"), dazed: or("faceDizzy", "facePotato") });
  const girlFaces = () => ({ neutral: F("faceSparkle"), happy: F("faceSmile"), grin: F("faceSmile"), laugh: or("faceLaugh", "faceSmile"), smug: F("faceHearts"), wink: F("faceHearts"),
    embarrassed: [...F("faceHearts"), ...F("faceBlush")], determined: F("faceSharpEyes"), angry: F("faceSharpEyes", "faceAngerVein"), furious: F("faceSharpEyes", "faceAngerVein"), shocked: F("faceChibi"), scared: F("faceChibi"),
    sad: F("faceCrying"), hurt: F("faceCrying"), sleepy: or("faceSleepy", "faceSparkle"), dazed: or("faceDizzy", "faceChibi") });
  // the blush sticker sits at a plain face's cheeks; the "fun" faces' eyes are huge and low, so on them it landed
  // across the eyes (found 2026-12-03): on those it goes lower and a little forward
  const blushLow = (l?: RobloxHair[]) => l?.map((f) => f === rb?.faces.faceBlush ? { ...f, offset: [(f.offset?.[0] ?? 0), (f.offset?.[1] ?? 0) - 0.16, (f.offset?.[2] ?? 0) - 0.03] } : f);
  // me: the over-acting main character with a funny "template" face per beat (blockrig docs/reference-shorts.md)
  const heroFaces = () => { const b: Record<string, RobloxHair[]> = boyFaces(), pick = (...n: string[]) => { const f = F(...n); return f.length ? f : undefined; };
    const fun: Record<string, RobloxHair[] | undefined> = { happy: pick("funGrin"), grin: pick("funTeeth"), laugh: pick("funLaugh"), smug: pick("funSmirk"), wink: pick("funSmirk"),
      shocked: pick("funShock"), gasp: pick("funGasp"), scared: pick("funScream"), panic: pick("funScream"), goofy: pick("funGoofy"), dazed: pick("funDerp"),
      nervous: pick("funNervous"), embarrassed: blushLow(pick("funNervous", "faceBlush")), deadpan: pick("funDeadpan"), sad: pick("funCry"), hurt: pick("funCry"), sob: pick("funSob") };
    for (const [k, v] of Object.entries(fun)) if (v) b[k] = v;
    return b; };
  const skinFor = (faces: Record<string, RobloxHair[]>, who: "boy" | "girl") => faces.neutral?.find((f) => f.plate)?.plate ?? (who === "boy" ? "#f0cdb0" : "#fcf3f0");
  // Roblox's default blocky avatar for everyone, girls too (assets/manifest.json "blocky": { "kind": "default" })
  const avatar = defaultAvatar(rb);
  const look = (who: "boy" | "girl" | "me", hair: string, shirt: string | null, pants: string | null, head?: string): RobloxLook | undefined =>
    rb ? (() => { const faces = who === "me" ? heroFaces() : who === "boy" ? boyFaces() : girlFaces(), h = head ? rb.heads?.[head] : undefined;
      return { avatar, head: h, hair: rb.hair[hair], shirt: shirt ? rb.clothing[shirt] : undefined, pants: pants ? rb.clothing[pants] : undefined, faces, skin: h ? "#f9dccb" : skinFor(faces, who === "girl" ? "girl" : "boy") }; })() : undefined;
  const P = (name: string, seed: number, l?: RobloxLook) => person(name, { shape: "classic", skin: SKINS[seed % SKINS.length], shirt: tee("#3a3f52", "#"), pants: jeans(), hair: hair("messy", "#2a1a10", { seed }), seed, roblox: l });
  // me: an ordinary CTF player (hoodie, jeans, a gaming headset), later in the team's black coat
  const hero = P("hero", 2, look("me", "heroHair", "heroShirt", "heroPants"));
  const heroTeam = P("heroTeam", 2, look("me", "heroHair", "coatA", "teamPants"));
  // Aiko, Sekai's leader: the cute anime dynamic head, long black hime-cut hair; by day round glasses and a soft
  // sweater at the café, by night a black coat, skirt and boots, and a black domino mask
  const aiko = P("aiko", 31, look("girl", "aikoHair", "momShirt", "momPants", "momHead"));
  const aikoN = P("aikoN", 31, look("girl", "aikoHair", "coatA", "aikoSkirt", "momHead"));
  const tm1 = P("tm1", 12, look("boy", "tm1Hair", "coatB", "teamPants"));
  const tm2 = P("tm2", 13, look("girl", "g6Hair", "coatC", "teamPants"));
  const tm3 = P("tm3", 14, look("boy", "h5Hair", "coatB", "teamPants"));
  // the rest of Project Sekai (the user's list of members), masked on the roof behind the four; beluga is the Roblox
  // "Beluga cat meme" avatar (its own cat body and head, at the user's request) in the team coat
  const MEMBERS: [string, "boy" | "girl", string, string][] = [["beluga", "boy", "", "coatC"], ["trixter", "boy", "n0Hair", "coatB"], ["zzoru", "boy", "h4Hair", "coatC"],
    ["water", "girl", "n1Hair", "coatB"], ["prefetch", "boy", "h6Hair", "coatB"], ["unvariant", "girl", "g5Hair", "coatC"], ["mard", "boy", "dadHair", "coatB"]];
  const members = MEMBERS.map(([n, who, h, coat], i) => {
    const l = look(who, h, coat, "teamPants");
    if (n === "beluga" && l && rb?.bodies.belugaBody) Object.assign(l, { body: rb.bodies.belugaBody, head: rb.heads?.belugaHead, hair: undefined, skin: "#ffffff" });
    return P(n, 60 + i, l);
  });
  const grandma = P("grandma", 4, look("girl", "grannyHair", "n3Shirt", "n3Pants"));
  const baby = P("baby", 2, look("boy", "kidAHair", "babyShirt", "babyPants"));
  // the street crowd: everyone hacks
  const CROWD: [string, "boy" | "girl", string, string][] = [["n0Hair", "boy", "n0Shirt", "n0Pants"], ["n1Hair", "girl", "n1Shirt", "n1Pants"], ["n2Hair", "boy", "n2Shirt", "n2Pants"],
    ["n3Hair", "girl", "n3Shirt", "n3Pants"], ["h4Hair", "boy", "dadShirt", "dadPants"], ["g5Hair", "girl", "sisterShirt", "sisterPants"], ["h6Hair", "boy", "kidShirt", "n2Pants"],
    ["sisterHair", "girl", "kidShirt2", "n1Pants"], ["h7Hair", "boy", "n2Shirt", "dadPants"], ["momHair", "girl", "momShirt", "momPants"], ["dadHair", "boy", "heroShirt", "n0Pants"], ["kidBHair", "girl", "n1Shirt", "sisterPants"]];
  const crowd = CROWD.map(([h, who, s, p], i) => P(`crowd${i}`, 40 + i, look(who, h, s, p)));
  const all = [hero, heroTeam, aiko, aikoN, tm1, tm2, tm3, ...members, grandma, baby, ...crowd];
  // masks and glasses: Roblox catalog accessories on the face attachment, shown per shot by the performance
  const wear = (q: Person, key: string) => { const a = rb?.hair[key]; if (!a) return null; const m = q.rig.addAccessory(a.mesh, { attachment: a.attachment, map: a.map, scale: a.scale, offset: a.offset }); m?.traverse?.((o: any) => { o.castShadow = false; }); return m ?? null; };
  const masks = new Map<Person, THREE.Object3D | null>([[aikoN, wear(aikoN, "maskDomino")], [tm1, wear(tm1, "maskFox")], [tm2, wear(tm2, "maskDomino")], [tm3, wear(tm3, "maskDomino")], ...members.filter((q) => q.name !== "beluga").map((q, i) => [q, wear(q, i % 2 ? "maskDomino" : "maskFox")] as [Person, THREE.Object3D | null])]); // beluga: the cat face is the mask
  const glasses = wear(aiko, "aikoGlasses"), headset = wear(hero, "headset");
  const mouths = mouthSet((rb as any)?.decals ?? {});
  for (const q of all) if (q.dynamic) q.mouths = mouths;
  return { hero, heroTeam, aiko, aikoN, tm1, tm2, tm3, members, grandma, baby, crowd, all, masks, glasses, headset, anims: rb?.animations ?? {} };
}
