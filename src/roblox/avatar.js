// Characters from Roblox's own assets: the default blocky avatar (its body meshes, classic head, clothing
// compositing), a catalog body bundle or dynamic head when one is named, and Roblox's animations in place of
// hand-made clips. Nothing here is drawn by BlockRig: avatarRig builds strict rigs.
import { createRig } from "../rig.js";
import { maskClip, UPPER_BODY } from "../retarget.js";

/** Roblox's default avatar in a loaded cast (fetchRoblox "kind": "default"): the body with `default`, or null. */
export function defaultAvatar(rb) {
  const bodies = Object.values(rb?.bodies ?? {});
  return bodies.find((b) => b.default) ?? bodies.find((b) => b.composite && b.head) ?? null;
}

const skinColors = (c) => ({ HeadColor3: c, TorsoColor3: c, LeftArmColor3: c, RightArmColor3: c, LeftLegColor3: c, RightLegColor3: c });
/**
 * A rig made only of Roblox meshes: the default avatar's body (or `body`, a catalog body bundle), a dynamic `head`
 * (else the default avatar's classic head), classic clothing composited through Roblox's compositing meshes, and
 * `strict`, so a part BlockRig would otherwise draw is an error. Other options go to createRig.
 * @param {{ avatar: any, body?: any, head?: { mesh: any, size: number[], attachments: object, map?: any }, skin?: string,
 *   bodyColors?: object, clothing?: { shirt?: any, pants?: any, tshirt?: any }, strict?: boolean } & Record<string, any>} o
 */
export function avatarRig({ avatar, body, head, skin, bodyColors, clothing, strict = true, ...rest }) {
  if (!avatar && !body) throw new Error("blockrig: avatarRig needs Roblox's default avatar (defaultAvatar(rb)) or a body bundle");
  const parts = (body ?? avatar).parts, classic = body?.head ?? avatar?.head;
  const Head = head ? { mesh: head.mesh, size: head.size, attachments: head.attachments, map: head.map ?? undefined }
    : classic ? { mesh: classic.mesh, size: classic.size, attachments: classic.attachments } : undefined;
  return createRig({
    bodyParts: { ...parts, ...(Head ? { Head } : {}) }, composite: avatar?.composite ?? body?.composite,
    bodyColors: bodyColors ?? (skin ? skinColors(skin) : undefined), clothing: clothing ?? {}, strict, ...rest,
  });
}

/**
 * Roblox's animations for clips a video uses, by clip name: the Roblox asset (an Animation, an emote or Roblox's own
 * default animation), the manifest key it downloads to, which joints it moves ("upper": above the hips, so an emote on
 * a seated character keeps its legs; "arms": the arms only, so a close-up keeps the face on the camera) and a weight
 * (Roblox's walk is made for a 16 studs/s jog: softer for a stroll, as Roblox's own Animate script does).
 * Add them to assets/manifest.json with `"kind": "animation"` (see `entries`).
 */
export const ROBLOX_ANIMATIONS = {
  idle: { key: "animIdle", id: 507766388, about: "idle (Roblox's default R15 animation)" },
  walk: { key: "animWalk", id: 507777826, weight: 0.55, about: "walk (Roblox's default R15 animation)" },
  sit: { key: "animSit", id: 2506281703, about: "sit (Roblox's default R15 animation)" },
  wave: { key: "animWave", id: 507770239, mask: "upper", loop: false, about: "/e wave" },
  point: { key: "animPoint", id: 507770453, mask: "upper", loop: false, about: "/e point" },
  cheer: { key: "animCheer", id: 507770677, loop: false, about: "/e cheer" },
  laugh: { key: "animLaugh", id: 507770818, mask: "upper", loop: false, about: "/e laugh" },
  celebrate: { key: "animDance", id: 507776043, about: "/e dance2" },
  type: { key: "animType", id: 71267870091365, mask: "upper", about: "Typing (catalog emote)" },
  gasp: { key: "animShocked", id: 124594509997508, mask: "arms", about: "Shocked (catalog emote)" },
  armsOut: { key: "animShocked", id: 124594509997508, mask: "arms", about: "Shocked (catalog emote)" },
  handsToFace: { key: "animShook", id: 107441483310642, mask: "upper", loop: false, about: "Shook (catalog emote)" },
  panic: { key: "animShook", id: 107441483310642, mask: "upper", loop: false, about: "Shook (catalog emote)" },
  crossArms: { key: "animCrossArms", id: 120083676685180, mask: "upper", about: "Arms Crossed (catalog emote)" },
  armsCrossed: { key: "animCrossArms", id: 120083676685180, mask: "upper", about: "Arms Crossed (catalog emote)" },
  chinThink: { key: "animThink", id: 124584711308900, mask: "upper", about: "Thinking (catalog emote)" },
  smug: { key: "animThink", id: 124584711308900, mask: "upper", about: "Thinking (catalog emote)" },
  shy: { key: "animShy", id: 3576717965, mask: "upper", loop: false, about: "Shy (Roblox catalog emote)" },
  slump: { key: "animSad", id: 4849502101, mask: "upper", about: "Sad (Roblox catalog emote)" },
  facepalm: { key: "animFacepalm", id: 98397659371921, mask: "upper", about: "Facepalm (catalog emote)" },
  applaud: { key: "animApplaud", id: 5915779043, mask: "upper", about: "Applaud (Roblox catalog emote, free)" },
};
/** The manifest entries for ROBLOX_ANIMATIONS (or a table of your own): { animWalk: { assetId, kind: "animation", ... } }. */
ROBLOX_ANIMATIONS.entries = function entries(table = ROBLOX_ANIMATIONS) {
  const out = {};
  for (const a of Object.values(table)) if (a && a.key && !out[a.key]) out[a.key] = { assetId: a.id, kind: "animation", ...(a.loop === false ? { loop: false } : {}), about: a.about };
  return out;
};
Object.defineProperty(ROBLOX_ANIMATIONS, "entries", { enumerable: false });

const ARMS = UPPER_BODY.filter((j) => /Arm|Hand/.test(j));
const cache = new WeakMap();
/**
 * The Roblox animation for one of your clips (by its name), as a clip ready to play: masked to the joints it may move,
 * keeping your clip's name and priority, so gestures still go over the idle. Null when there is none (or it isn't
 * downloaded): keep your own clip.
 * @param {{ name?: string, priority?: string }} clip your clip
 * @param {Record<string, any>} anims loaded Roblox animations by manifest key (loadRobloxCast(...).animations)
 */
export function robloxAnimationFor(clip, anims, table = ROBLOX_ANIMATIONS) {
  const m = clip && table[clip.name], a = m && anims?.[m.key];
  if (!a) return null;
  let per = cache.get(a); if (!per) cache.set(a, (per = new Map()));
  const k = `${clip.name}|${clip.priority}|${m.mask ?? ""}`;
  if (!per.has(k)) per.set(k, { ...(m.mask ? maskClip(a, m.mask === "arms" ? ARMS : UPPER_BODY) : a), name: clip.name, priority: clip.priority ?? a.priority });
  return per.get(k);
}
/** A poseAt layer with its clip swapped for the Roblox animation (and its weight), or the layer as it is. */
export function robloxLayer(layer, anims, table = ROBLOX_ANIMATIONS) {
  const c = robloxAnimationFor(layer.clip, anims, table);
  if (!c) return layer;
  return { ...layer, clip: c, weight: (layer.weight ?? 1) * (table[layer.clip.name].weight ?? 1) };
}
