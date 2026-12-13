// A cute character's face, alive in one call per frame: the shot's expression, blinks, pupils that look at what the
// character sees, and a mouth that lip-syncs the words with mouth pictures (Roblox decals) swapped per sound.
//
//   const face = liveFace(rig, { mouths: mouthSet(roblox.decals), iris: "#ff2d55", seed: 31 })   // once
//   face.update({ t, clock, expression: "happy", words, sees: [heroHead, laptop], speaker: heroHead })  // every frame
//
// What she looks at, automatically: the one speaking (when it isn't her), else whatever in `sees` is most in front
// of her face; nothing in view: her own glances. Small eye darts keep a held look alive.
import * as THREE from "three";
import { facsLive, gazeAt, restMouth, visemeAt, visemeFacs, VISEMES } from "../facs.js";
import { paintedFace } from "./mouth.js";

/**
 * The mouth pictures in a set of images named `<prefix><shape>` (e.g. Roblox decals "mouthA", "mouthO", "mouthMBP"
 * from assets/manifest.json): `{ A: img, O: img, MBP: img, ... }` for paintedFace / liveFace.
 */
export function mouthSet(images = {}, prefix = "mouth") {
  const out = {};
  for (const v of VISEMES) if (images[prefix + v]) out[v] = images[prefix + v];
  // a pack rarely has every sound: the nearest shape stands in (sized as the missing one, see MOUTH_SIZE)
  for (const [v, alts] of Object.entries(MOUTH_FALLBACK)) if (!out[v]) { const a = alts.find((x) => out[x]); if (a) out[v] = out[a]; }
  return out;
}
/** The shape that stands in for a missing mouth picture, nearest first. */
export const MOUTH_FALLBACK = { A: ["D", "E", "O"], D: ["A", "E"], E: ["A", "D"], S: ["E", "A"], L: ["E", "A"], O: ["U", "A"], U: ["O", "E"], MBP: [], FV: ["MBP"], rest: ["MBP"], smile: ["MBP"] };

/** Expressions that blush (the painted face's cheeks), and how much. */
export const BLUSH = { embarrassed: 1, shy: 1, love: 0.8, flustered: 1, nervous: 0.4 };
const _p = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _box = new THREE.Box3();
function headOf(rig) {
  let head = null;
  rig.object.traverse((o) => { if (!head && o.name === "HeadTexture") head = o.parent; });
  if (!head) rig.object.traverse((o) => { if (!head && o.name === "Head") head = o; });
  return head;
}
const pointOf = (x, out) => (x?.isVector3 ? out.copy(x) : x?.isObject3D ? (x.updateWorldMatrix(true, false), _box.setFromObject(x).isEmpty() ? x.getWorldPosition(out) : _box.getCenter(out)) : null);

/**
 * Where the pupils point to look at `target` (a world point or an Object3D): `{ x, y, yaw }` in -1..1 (x toward the
 * character's left, which is the face texture's right; y up), or null when it is behind her. `yaw` is the raw angle.
 */
export function gazeToward(rig, target, { maxYaw = 0.6, maxPitch = 0.45 } = {}) {
  const head = headOf(rig); if (!head || !pointOf(target, _p)) return null;
  head.updateWorldMatrix(true, false);
  _box.setFromObject(head).getCenter(_e); // the eyes: about the head's middle
  const d = _p.sub(_e).applyQuaternion(head.getWorldQuaternion(_q).invert()); // into head space (the face looks to -Z)
  const yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  if (Math.abs(yaw) > 1.7) return null;
  const c = (v) => Math.max(-1, Math.min(1, v));
  return { x: c(yaw / maxYaw), y: c(pitch / maxPitch), yaw };
}

/**
 * @param {any} rig a rig with a dynamic head
 * @param {{ mouths?: Record<string, CanvasImageSource>, iris?: string, seed?: number, gazeRange?: number, mouthWidth?: number, painted?: boolean }} [o]
 *   mouths: pictures per mouth shape (mouthSet(decals)); iris: a vivid iris colour; seed: this character's own beat
 *   for blinks and glances; painted: false for a head with a modelled mouth and eyes (FACS only, no painting)
 */
export function liveFace(rig, { mouths = {}, iris, seed = 0, gazeRange = 0.5, mouthWidth, mouthSizes, painted: paint = true } = {}) {
  const painted = paint ? paintedFace(rig, { mouths, iris, mouthWidth, mouthSizes }) : null;
  let looking = null;
  return {
    painted,
    /** What she is looking at now (the target from `sees` / `speaker`), or null. */
    get looking() { return looking; },
    /**
     * t: seconds into the line (the mouth); clock: the video's time (blinks and glances; defaults to t); expression:
     * a FACS_EXPRESSIONS name; words: her own line's words (empty while others talk); sees: what is around her;
     * speaker: who is talking (looked at first); look: aim the eyes by hand ({ x, y } in -1..1).
     */
    update({ t, clock = t, expression = "neutral", amount = 1, words = [], sees = [], speaker = null, look = null }) {
      // what she looks at: the speaker, else the thing most in front of her
      let aim = look;
      looking = null;
      if (!aim) {
        const cands = [speaker, ...sees].filter(Boolean);
        let best = null, bestScore = Infinity;
        for (const c of cands) {
          const g = gazeToward(rig, c); if (!g) continue;
          const score = Math.abs(g.yaw) - (c === speaker ? 10 : 0);
          if (score < bestScore && (c === speaker || Math.abs(g.yaw) < 1.2)) { best = { c, g }; bestScore = score; }
        }
        if (best) {
          looking = best.c;
          const dart = gazeAt(clock, seed + 7, 0.1); // small darts while holding a look
          aim = { x: best.g.x + dart.x, y: best.g.y + dart.y };
        }
      }
      // FaceControls name the eyes from her side (EyesLookRight: to her right): the opposite of aim.x
      const fc = facsLive({ t, clock, expression, amount, seed, gazeRange, look: aim ? { x: -aim.x, y: aim.y } : undefined, gaze: true });
      const rest = restMouth(expression), shape = visemeAt(t, words, { rest });
      if (!painted) Object.assign(fc, visemeFacs(shape)); // a modelled mouth: FaceControls do the talking
      Object.assign(rig.faceControls, fc);
      rig.applyFaceControls?.();
      if (painted) {
        // eyes in the texture's terms: x toward the image's right (her left)
        const lx = aim ? aim.x : (fc.EyesLookLeft ?? 0) - (fc.EyesLookRight ?? 0), ly = aim ? aim.y : (fc.EyesLookUp ?? 0) - (fc.EyesLookDown ?? 0);
        // every shape with a picture shows it, the closed ones between words too ("~" at rest, "O" when shocked);
        // a shape without one keeps the head's own painted mouth
        painted.set({ blink: [fc.LeftEyeClosed, fc.RightEyeClosed], look: { x: lx, y: ly }, mouth: shape, blush: BLUSH[expression] ?? 0 });
      }
      return { shape, looking };
    },
  };
}
