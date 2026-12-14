// Character presets (blockrig/video CHARACTER_PRESETS): a docs/visuals.md "Cast" row that names a preset becomes a
// finished character here. `blockrig docs` copies those rows into story.json (story.cast); buildPresets builds them:
//   | vixen | fox-baddie | smug |          (Id | Preset | Default face)
//   const { people, pets } = buildPresets(story.cast, rb, lib);   people.vixen is a Person, pets.rex a glTF model
// Every human preset is Roblox's default blocky R15 avatar at the preset's body scales. With the Roblox items
// downloaded, the preset's manifest keys (`roblox`: hair, shirt, pants, faces) replace the drawn parts; whatever has
// no catalog item yet (grey hair, capes, fox ears and tail, a cane...) stays drawn (src/cast/props.ts, wardrobe.ts).
// Pets have no rig (BlockRig rigs are humanoid R15 / R6): they are the video's animated glTF models (src/world/assets.ts).
import * as THREE from "three";
import { createFace } from "blockrig";
import { castPreset, CHARACTER_PRESETS, type CastRow, type CharacterPreset, type PresetPart } from "blockrig/video";
import { defaultAvatar } from "blockrig/roblox";
import { person, faceSets, reactionDecals, skinFor, type Person, type RobloxLook } from "./characters";
import { hoodie, tee, jeans, shorts, cargo, crop, jacket, polo, cardigan, onesie, suit, skirt, slacks, tights, onesiePants, teamJacket, uniformShirt } from "./wardrobe";
import { hair, glasses, headphones, baseballCap, foxEars, foxTail, cape, mask, bow, pacifier, cane, AT, type HairStyle } from "./props";
import * as C from "./clips";
import type { RobloxCast, RobloxHair } from "./roblox";
import type { AssetLibrary } from "../kit/assets";

export type Pet = { name: string; object: THREE.Object3D; clip: string };
export type PresetPerson = Person & { preset: CharacterPreset & { name: string; id: string }; pose: any };

// the clip a preset's `pose` names (src/cast/clips.ts), idle when the video has none by that name
const CLIPS = C as unknown as Record<string, any>;
export const POSE_NAMES = Object.keys(C).filter((k) => CLIPS[k]?.keyframes);

function shirtOf(p: PresetPart | undefined, accent: string) {
  if (!p) return document.createElement("canvas"); // nothing drawn: the body colours show (the classic noob)
  const a = p.accent ?? accent, print = p.print ?? "";
  switch (p.kind) {
    case "hoodie": return hoodie(p.colour, a, print);
    case "crop": return crop(p.colour, a);
    case "jacket": return jacket(p.colour, a, print);
    case "polo": return polo(p.colour, a);
    case "cardigan": return cardigan(p.colour, a);
    case "onesie": return onesie(p.colour, print);
    case "suit": return suit(p.colour, a, print || "S");
    case "team": return teamJacket(p.colour, a, print || "1");
    case "uniform": return uniformShirt(a);
    default: return tee(p.colour, print || "★");
  }
}
function pantsOf(p: PresetPart | undefined) {
  if (!p) return document.createElement("canvas");
  switch (p.kind) {
    case "shorts": return shorts(p.colour, "#ffffff", p.shoe ?? "#222831");
    case "skirt": return skirt(p.colour, p.shoe, !!p.long);
    case "slacks": return slacks(p.colour, p.shoe);
    case "tights": return tights(p.colour, p.shoe ?? "#e63946", p.belt);
    case "onesie": return onesiePants(p.colour);
    case "cargo": return cargo(p.colour, p.shoe);
    default: return jeans(p.colour, p.shoe ?? "#f2f2f2");
  }
}
function accessory(kind: string, colour: string): THREE.Object3D | null {
  switch (kind) {
    case "foxEars": return foxEars(colour);
    case "foxTail": return foxTail(colour);
    case "cape": return cape(colour);
    case "mask": return mask(colour);
    case "bow": return bow(colour);
    case "pacifier": return pacifier(colour);
    case "cane": return cane(colour);
    case "glasses": return glasses(colour);
    case "headphones": return headphones(colour, colour);
    case "cap": return baseballCap(colour);
    default: return null;
  }
}

/** One preset (a cast row or a preset name) as a Person: rig, faces, accessories, default face and pose. */
export function presetPerson(row: CastRow | string, rb: RobloxCast | null = null): PresetPerson {
  const p = castPreset(row), accent = p.accent ?? "#ffffff", who = p.look ?? "boy", r = p.roblox ?? {};
  if (p.body === "model") throw new Error(`preset "${p.name}" is a pet: build it with presetPet`);
  let roblox: RobloxLook | undefined;
  if (rb) {
    const faces = r.faces === false ? undefined : { ...faceSets(rb, who), ...Object.fromEntries(Object.entries(r.faces ?? {}).map(([k, v]) => [k, v.map((n) => rb.faces[n]).filter(Boolean) as RobloxHair[]])) };
    // a face painted on a skin plate is worn on that skin; else the preset's own skin
    const plate = faces ? skinFor(faces, who) : undefined, platePainted = faces?.neutral?.some((f) => f.plate);
    const headwear = (p.accessories ?? []).flatMap(a => {
      const item = a.roblox && rb.hair[a.roblox];
      return item && item.attachment.name === "HatAttachment" ? [item] : [];
    });
    const restingFace = r.faces === undefined && who === "boy" ? "raisedbrow" : undefined;
    roblox = { restingFace, headwear, avatar: defaultAvatar(rb), hair: r.hair ? rb.hair[r.hair] : undefined, shirt: r.shirt ? rb.clothing[r.shirt] : undefined, pants: r.pants ? rb.clothing[r.pants] : undefined, faces, decals: faces ? reactionDecals(rb) : undefined, skin: platePainted ? plate : p.skin };
  }
  const hairObj = p.hair ? hair(p.hair.style as HairStyle, p.hair.colour, { tie: p.hair.tie, seed: p.name.length }) : undefined;
  const q = person(p.id, {
    shape: "classic", scale: p.scale, skin: p.skin ?? "#f1c27d", bodyColors: p.bodyColors, shirt: shirtOf(p.shirt, accent), pants: pantsOf(p.pants),
    hair: hairObj, expression: p.face, roblox,
  }) as PresetPerson;
  // Only an explicit faces: false requests the stock avatar decal.
  // (a Decal named face on the Head, as Roblox shows it)
  if (rb && r.faces === false) { const img = defaultAvatar(rb)?.head?.face; if (img) { const f = createFace({ images: { neutral: img } }); f.set("neutral"); q.rig.addFaceDecal(f); } }
  for (const a of p.accessories ?? []) {
    // a downloaded catalog accessory (assets/manifest.json "roblox", npm run roblox) replaces the drawn stand-in
    const item = rb && a.roblox ? rb.hair[a.roblox] : undefined;
    if (item && roblox?.headwear?.includes(item)) continue;
    if (item) { q.rig.addAccessory(item.mesh, { attachment: item.attachment, map: item.map, scale: item.scale, offset: item.offset }); continue; }
    const obj = accessory(a.kind, a.colour ?? accent); if (!obj) continue;
    if (a.attachment === "RightGripAttachment") q.rig.attachTo(obj, a.attachment, AT([0, 0, 0]));
    else q.rig.attachTo(obj, a.attachment);
  }
  q.preset = p; q.pose = CLIPS[p.pose ?? "idle"]?.keyframes ? CLIPS[p.pose ?? "idle"] : C.idle;
  return q;
}

/** A pet preset as the video's glTF model (needs the asset library), posed by its own clip. */
export function presetPet(row: CastRow | string, lib: AssetLibrary): Pet {
  const p = castPreset(row);
  if (p.body !== "model" || !p.model) throw new Error(`preset "${p.name}" is not a pet`);
  return { name: p.id, object: lib.model(p.model.name, { height: p.model.height }), clip: p.pose ?? p.model.clip ?? "Idle" };
}

/** Every cast row that names a preset: `{ people, pets }` by id (pets only when `lib` is given). */
export function buildPresets(rows: CastRow[] | undefined, rb: RobloxCast | null = null, lib: AssetLibrary | null = null) {
  const people: Record<string, PresetPerson> = {}, pets: Record<string, Pet> = {};
  for (const row of rows ?? []) {
    if (CHARACTER_PRESETS[row.preset]?.body === "model") { if (lib) pets[row.id] = presetPet(row, lib); }
    else people[row.id] = presetPerson(row, rb);
  }
  return { people, pets };
}
