// The cast (docs/visuals.md "Cast"), built with BlockRig's avatar mode: BodyColors, drawn Shirt/Pants
// templates, hair and accessories on Roblox attachments, live drawn faces. All original.
import * as THREE from "three";
import { createRig } from "blockrig";
import { avatarRig, defaultAvatar } from "blockrig/roblox";
import { hoodie, tee, jeans, shorts } from "./wardrobe";
import { hair, outlined, AT, type HairStyle } from "./props";
import { partyHat } from "../world/storyProps";
import { rng } from "blockrig/video";
import { avatarAmbient, mouthSet } from "blockrig/video";
import type { RobloxCast, RobloxHead, RobloxHair, RobloxBody } from "./roblox";

export type Person = { rig: any; face: any; name: string; dynamic?: boolean; faceSets?: Record<string, THREE.Object3D[]>; mouths?: Record<string, CanvasImageSource> };
/** Roblox catalog items for one character (local videos only): a dynamic head, hair, classic shirt and pants. */
export type RobloxLook = { avatar?: RobloxBody | null; body?: RobloxBody; head?: RobloxHead; hair?: RobloxHair; shirt?: HTMLImageElement; pants?: HTMLImageElement; faces?: Record<string, RobloxHair[]>; skin?: string };
export type Cast = { hero: Person; baby: Person; pj: Person; mom: Person; dad: Person; friend: Person; tm1: Person; tm2: Person; xor: Person; kids: Person[]; all: Person[]; anims: Record<string, any>;
  headsets: THREE.Object3D[]; hat: THREE.Object3D };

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
export const HAIR = { boy: ["heroHair", "n0Hair", "n2Hair", "h4Hair", "h5Hair", "h6Hair", "h7Hair"], girl: ["sisterHair", "n1Hair", "n3Hair", "g5Hair", "g6Hair"] };

export function buildCast(rb: RobloxCast | null = null): Cast {
  // Roblox items (the default once downloaded): anime face accessories per emotion, anime hair, classic clothing
  const F = (...names: string[]) => names.map((n) => rb?.faces[n]).filter(Boolean) as RobloxHair[];
  const or = (...names: string[]) => { const f = names.map((n) => rb?.faces[n]).find(Boolean); return f ? [f] : []; };
  const boyFaces = () => ({ neutral: F("faceAnime"), happy: F("faceFang"), grin: F("faceFang"), laugh: or("faceLaugh", "faceFang"), smug: F("faceFang"), wink: F("faceFang"),
    embarrassed: [...F("faceAnime"), ...F("faceBlush")], determined: F("faceRanker"), angry: F("faceRanker"), furious: [...F("faceRanker"), ...F("faceAngerVein")], shocked: F("facePotato"), scared: F("facePotato"),
    sad: F("faceCrying"), hurt: F("faceCrying"), sleepy: or("faceSleepy", "faceAnime"), dazed: or("faceDizzy", "facePotato") });
  const girlFaces = () => ({ neutral: F("faceSparkle"), happy: F("faceSmile"), grin: F("faceSmile"), laugh: or("faceLaugh", "faceSmile"), smug: F("faceHearts"), wink: F("faceHearts"),
    embarrassed: [...F("faceHearts"), ...F("faceBlush")], determined: F("faceSharpEyes"), angry: F("faceSharpEyes", "faceAngerVein"), furious: F("faceSharpEyes", "faceAngerVein"), shocked: F("faceChibi"), scared: F("faceChibi"),
    sad: F("faceCrying"), hurt: F("faceCrying"), sleepy: or("faceSleepy", "faceSparkle"), dazed: or("faceDizzy", "faceChibi") });
  // me: the reference shorts' main character over-acts with a funny "template" face per beat (blockrig
  // docs/reference-shorts.md): a jaw-drop for shock, a sweat drop for nervous, a deadpan stare, a sobbing face...
  // Falls back to the boy's faces for anything not downloaded.
  const heroFaces = () => { const b: Record<string, RobloxHair[]> = boyFaces(), pick = (...n: string[]) => { const f = F(...n); return f.length ? f : undefined; };
    const fun: Record<string, RobloxHair[] | undefined> = { happy: pick("funGrin"), grin: pick("funTeeth"), laugh: pick("funLaugh"), smug: pick("funSmirk"), wink: pick("funSmirk"),
      shocked: pick("funShock"), gasp: pick("funGasp"), scared: pick("funScream"), panic: pick("funScream"), goofy: pick("funGoofy"), dazed: pick("funDerp"),
      nervous: pick("funNervous"), embarrassed: pick("funNervous", "faceBlush"), deadpan: pick("funDeadpan"),
      sad: pick("funCry"), hurt: pick("funCry"), sob: pick("funSob") };
    for (const [k, v] of Object.entries(fun)) if (v) b[k] = v;
    return b; };
  const skinFor = (faces: Record<string, RobloxHair[]>, who: "boy" | "girl") => faces.neutral?.find((f) => f.plate)?.plate ?? (who === "boy" ? "#f0cdb0" : "#fcf3f0");
  // hair made for a smaller ("mini") head: grown around the head's centre so it sits on our classic head instead of
  // over the face (Mom's bun hair is ~30% smaller than the others). Scale is applied in the handle's space before its
  // offset, so the head centre (P + R * -headHairAttachment, in handle space) is held still: offset = C * (1 - s)
  const HAIR_GROW: Record<string, number> = {};
  const grown = (name: string) => {
    const h = rb?.hair[name], s = HAIR_GROW[name]; if (!h || !s) return h;
    const head = rb!.heads?.girlHead ?? rb!.heads?.boyHead, at = (head?.attachments?.HairAttachment ?? [0, 0.6, 0]) as number[];
    const P = h.attachment.cframe.pos as number[], R = h.attachment.cframe.rot as number[], d = at.map((x) => -x);
    const C = [0, 1, 2].map((i) => P[i] + R[i * 3] * d[0] + R[i * 3 + 1] * d[1] + R[i * 3 + 2] * d[2]);
    const k = (h.scale ?? [1, 1, 1]) as number[];
    return { ...h, scale: k.map((x) => x * s), offset: C.map((c, i) => c * (1 - s) + (h.offset?.[i] ?? 0) * s) };
  };
  // the cute characters wear an anime dynamic head (blockrig docs/reference-shorts.md: they blink, glance and talk,
  // performance.ts act()); everyone else keeps face accessories swapped per shot, the "template" faces
  // Roblox's default avatar (assets/manifest.json "blocky": { "kind": "default" }): everyone's body and classic head
  const avatar = defaultAvatar(rb);
  const look = (who: "boy" | "girl" | "me", hair: string, shirt: string | null, pants: string | null, head?: string, body?: string): RobloxLook | undefined =>
    rb ? (() => { const faces = who === "me" ? heroFaces() : who === "boy" ? boyFaces() : girlFaces(), h = head ? rb.heads?.[head] : undefined;
      // Roblox's default blocky avatar for everyone, girls too (the viral shorts' look): its real R15 meshes and
      // classic head ("kind": "default" in assets/manifest.json); a catalog body bundle only when one is named
      const b = body ? rb.bodies?.[body] : undefined;
      return { avatar, body: b, head: h, hair: grown(hair), shirt: shirt ? rb.clothing[shirt] : undefined, pants: pants ? rb.clothing[pants] : undefined, faces, skin: h ? "#fcf3f0" : skinFor(faces, who === "girl" ? "girl" : "boy") }; })() : undefined;
  // this video's people are all adults (CTF players at a world final): the copied nasa video's child shape is gone
  const kid = { shape: "classic" };
  // me: the same face, hair and skin at every age (scaled per shot by performance.ts); the baby wears a onesie-like
  // tee and shorts, and at five dinosaur pyjamas (drawn: no free Roblox dinosaur pyjamas)
  const hero = person("hero", { ...kid, skin: "#f1c27d", shirt: hoodie("#1fa392", "#ffffff", "{ }"), pants: jeans("#2f4f7f", "#f2f2f2", "#19e3c4"), hair: hair("messy", "#5a3a22", { seed: 4 }), seed: 2, roblox: look("me", "heroHair", "heroShirt", "heroPants") });
  const baby = person("baby", { ...kid, skin: "#f1c27d", shirt: tee("#1fa392", "~"), pants: shorts("#2f4f7f"), hair: hair("messy", "#5a3a22", { seed: 4 }), seed: 2, roblox: look("boy", "heroHair", "babyShirt", "babyPants") });
  const pj = person("pj", { ...kid, skin: "#f1c27d", shirt: tee("#57b85a", "🦖"), pants: shorts("#3f8f45"), hair: hair("messy", "#5a3a22", { seed: 4 }), seed: 2, roblox: look("boy", "heroHair", null, null) });
  const mom = person("mom", { shape: "classic", skin: "#f5d0b5", shirt: tee("#e5989b", "♥"), pants: jeans(), hair: hair("bun", "#3b2414", { seed: 7 }), seed: 8, roblox: look("girl", "momHair", "momShirt", "momPants", "momHead") });
  const dad = person("dad", { shape: "classic", skin: "#f1c27d", shirt: tee("#3a86ff", "#"), pants: jeans(), hair: hair("slick", "#3b2414", { seed: 9 }), seed: 9, roblox: look("boy", "dadHair", "dadShirt", "dadPants") });
  // my best friend is a kurenaif simp: every warm face of his is heart eyes and a blush
  const simp = (l: RobloxLook | undefined) => { if (l?.faces) { const hearts = [...F("faceHearts"), ...F("faceBlush")]; if (hearts.length) for (const k of ["happy", "grin", "smug", "wink", "laugh", "embarrassed"]) l.faces[k] = hearts; } return l; };
  const friend = person("friend", { ...kid, skin: "#f5d0b5", shirt: hoodie("#6b2fb3", "#ffffff", "kf"), pants: jeans(), hair: hair("spiky", "#1a1a1a", { seed: 5 }), seed: 5, roblox: simp(look("boy", "n0Hair", "n0Shirt", "n0Pants")) });
  const tm1 = person("tm1", { ...kid, skin: "#e0ac69", shirt: tee("#06d6a0", "1"), pants: shorts("#023047"), hair: hair("swept", "#8a5a2b", { seed: 12 }), seed: 12, roblox: look("boy", "tm1Hair", "kidShirt", "babyPants") });
  const tm2 = person("tm2", { ...kid, skin: "#ffdbac", shirt: tee("#ff7eb6", "2"), pants: shorts("#6a4c93"), hair: hair("pigtails", "#1a1a1a", { seed: 13 }), seed: 13, roblox: look("girl", "tm2Hair", "kidShirt2", "n1Pants", "tm2Head") });
  const kids = [person("kidA", { ...kid, skin: "#c68642", shirt: tee("#ffb703", "★"), pants: shorts("#023047"), hair: hair("afro", "#1a1a1a", { seed: 20 }), seed: 20, roblox: look("boy", "kidAHair", "n2Shirt", "n2Pants") }),
    person("kidB", { ...kid, skin: "#ffdbac", shirt: tee("#8338ec", "☺"), pants: shorts("#6a040f"), hair: hair("pigtails", "#d9b26f", { seed: 21 }), seed: 21, roblox: look("girl", "kidBHair", "n1Shirt", "n1Pants", "kidBHead") })];
  // a warm, rosy skin for a cute head (the default near-white reads as pasty under the warm grade)
  const warm = (l?: RobloxLook): RobloxLook | undefined => l && { ...l, skin: "#f9dccb" };
  // xorQueen, my crypto teammate: the cute anime dynamic head (red eyes, blush), long black hair with gaming headphones, a pastel cat sweater and skirt, the default blocky body
  const xor = person("xor", { shape: "classic", skin: "#ffdbac", shirt: tee("#2b2d42", "♦"), pants: jeans(), hair: hair("swept", "#5a3a22", { seed: 31 }), seed: 31, roblox: warm(look("girl", "g5Hair", "momShirt", "momPants", rb?.heads?.xorHead ? "xorHead" : "tm2Head")) });
  // the gaming headsets (preschool) and the birthday hat: worn on attachments, shown per shot
  const headsets: THREE.Object3D[] = [];
  for (const q of [hero, friend, tm1, tm2]) {
    const hs = rb?.hair.headset;
    if (hs) { const m = q.rig.addAccessory(hs.mesh, { attachment: hs.attachment, map: hs.map, scale: hs.scale, offset: hs.offset }); m.visible = false; m.userData.owner = q.name; headsets.push(m); }
  }
  const hat = partyHat(); hero.rig.attachTo(hat, "HatAttachment", AT([0, -0.15, 0])); hat.visible = false;
  const all = [hero, baby, pj, mom, dad, friend, tm1, tm2, xor, ...kids];
  // cute heads lip-sync with mouth pictures from the Roblox Creator Store (decals "mouthA", "mouthO"... in
  // assets/manifest.json); without them they keep their own painted mouth
  const mouths = mouthSet((rb as any)?.decals ?? {});
  for (const q of all) if (q.dynamic) q.mouths = mouths;
  return { hero, baby, pj, mom, dad, friend, tm1, tm2, xor, kids, headsets, hat, all, anims: rb?.animations ?? {} }; // anims: Roblox animations (assets/manifest.json kind "animation")
}
