// Automatic shots: say what a shot is ("close on her", "over my shoulder onto her", "push in on the two of us") and
// the library finds a camera that works: faces where they read best (the upper third, clear of the captions and the
// app's buttons, the right size), turned to the camera, not hidden behind a laptop lid or a chair, never under the
// floor or through a wall, on the same side of the conversation as the shot before, and smooth over the shot.
//
//   const plan = planShot({ type: "close", subject: "xor" }, (p) => sceneAt(p), { occluders: [world.root] });
//   applyCamera(camera, plan(p), frame);                       // every frame; solved once per shot
//   cameraIntent("over my shoulder onto her", { me: "hero", her: "xor" })   // -> { type: "overShoulder", ... }
//
// A scene is { subjects: { name: { head, forward, root? } }, floor?, bounds?, occluders? }: head points and facing
// (rigSubject), and what may hide them. The solver searches the angle around the subjects, the tilt and the distance,
// scores every candidate, and keeps the best; a shot is solved at its start and end (and at `keys`) and the camera
// follows its subjects in between (it is stored relative to them), so a walk is tracked and a push is smooth.
import * as THREE from "three";
import { captionBand, ZONES } from "./zones.js";
import { solidBoxes, segmentHits } from "./obstacles.js";

/** Shot intents and their rules: head size (a 1.2-stud head's share of the frame height), where faces sit (from the
 *  top), the lens, the tilt range (degrees, + looks down) and the angles to search from the subject's facing. */
export const SHOT_TYPES = {
  close:        { size: 0.22, faceY: 0.34, fov: 38, pitch: [-12, 18], yaw: [-55, 55] },
  medium:       { size: 0.12, faceY: 0.33, fov: 42, pitch: [-8, 22], yaw: [-60, 60] },
  wide:         { size: 0.05, faceY: 0.36, fov: 48, pitch: [8, 35], yaw: [-70, 70] },
  establishing: { size: 0.035, faceY: 0.4, fov: 52, pitch: [15, 40], yaw: [-80, 80] },
  twoShot:      { size: 0.09, faceY: 0.34, fov: 44, pitch: [-5, 25], yaw: [-50, 50] },
  overShoulder: { size: 0.15, faceY: 0.34, fov: 40, pitch: [-5, 20], yaw: [-35, 35] },
  reaction:     { size: 0.26, faceY: 0.36, fov: 36, pitch: [-10, 15], yaw: [-40, 40] },
  tracking:     { size: 0.1, faceY: 0.34, fov: 44, pitch: [-5, 20], yaw: [-70, 70] },
  lowAngle:     { size: 0.13, faceY: 0.3, fov: 44, pitch: [-28, -10], yaw: [-45, 45] },
};

const DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** Where a world point lands from a camera at `pos` looking at `target` (fractions from left / top; z = depth). */
function project(p, pos, target, fov, aspect) {
  const f = _a.copy(target).sub(pos).normalize(), r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const d = _b.copy(p).sub(pos), z = d.dot(f), tv = Math.tan((fov * DEG) / 2), th = tv * aspect;
  return { x: (d.dot(r) / (z * th) + 1) / 2, y: (1 - d.dot(u) / (z * tv)) / 2, z };
}

/** The target that puts `mid` at `faceY` from the top (and centred across) for a camera at `pos`. */
function aimFor(pos, mid, faceY, fov) {
  const dir = mid.clone().sub(pos), dist = dir.length(); dir.normalize();
  const right = new THREE.Vector3().crossVectors(dir, UP).normalize();
  const tilt = Math.atan((faceY - 0.5) * 2 * Math.tan((fov * DEG) / 2)); // look below the face to lift it in frame
  return pos.clone().add(dir.applyAxisAngle(right, tilt).multiplyScalar(dist));
}

/** Is the straight line from the camera to `p` blocked by a solid box (not one owned by anything in `ignore`)? */
function blocked(pos, p, boxes, ignore) {
  if (!boxes?.length) return false;
  return !!segmentHits(boxes, pos, p, ignore, 0.05, 0.35);
}

/**
 * Score a camera for a shot (lower is better; Infinity = unusable) and say what is wrong with it.
 * @returns {{ score: number, issues: string[] }}
 */
// a face the shot can't use: hidden, off screen, behind the camera, under the captions, or turned away
const HARD = /hidden|off screen|behind the camera|under the captions|facing away/;
// the whole-shot check re-solves a hidden face at once, and these only when they last (a turn away while sitting
// down doesn't send the camera chasing round her)
const BLOCKED = /hidden|off screen|behind the camera|under the captions/, LASTING = /facing away|foreground|in front of the lens/;
const _lens = new THREE.Vector3();
function ownedBy(o, set) { for (let p = o; p; p = p.parent) if (set.has(p)) return true; return false; }
function nameOf(o) { for (let p = o; p; p = p.parent) if (p.name) return p.name; return "something"; }

export function scoreShot(cam, need, o = {}) {
  const { faces, rule, aspect = 9 / 16, avoid = [captionBand()], x = [0.1, ZONES.buttons.x[0] - 0.02], floor = -Infinity, bounds = null, occluders = null, ignore = new Set(), side = null, line = null } = o;
  const issues = []; let s = 0;
  if (cam.pos.y < floor + 0.4) return { score: Infinity, issues: ["under the floor"] };
  if (bounds && !bounds.containsPoint(cam.pos)) return { score: Infinity, issues: ["outside the room"] };
  const tv = Math.tan((cam.fov * DEG) / 2);
  faces.forEach((f, i) => {
    const q = project(f.head, cam.pos, cam.target, cam.fov, aspect);
    if (q.z <= 0.3) { s += 1e6; issues.push(`${f.name}: behind the camera`); return; }
    const req = need[i] !== false; // false: may leave the frame (an over-the-shoulder foreground)
    if (q.x < 0 || q.x > 1 || q.y < 0 || q.y > 1) { if (req) { s += 1e4; issues.push(`${f.name}: off screen`); } return; }
    if (!req) { // the over-the-shoulder foreground: a shoulder at the side of the frame, not a head over the middle
      const fg = 1.2 / (2 * q.z * tv);
      if (fg > 0.45) { s += 600 * (fg - 0.45); issues.push(`${f.name}: foreground too close`); }
      if (Math.abs(q.x - 0.5) < 0.2 && fg > 0.12) { s += 900 * (0.2 - Math.abs(q.x - 0.5)) + 60; issues.push(`${f.name}: foreground in the middle`); }
      return;
    }
    if (q.x < x[0] || q.x > x[1]) { s += 400 * Math.min(Math.abs(q.x - x[0]), Math.abs(q.x - x[1])) + 40; issues.push(`${f.name}: at the edge`); }
    for (const [a, b] of avoid) if (q.y > a - 0.03 && q.y < b + 0.02) { s += 300; issues.push(`${f.name}: under the captions`); }
    s += 120 * Math.abs(q.y - rule.faceY);
    const size = 1.2 / (2 * q.z * tv); s += 60 * Math.abs(Math.log(size / rule.size));
    if (f.forward) { const d = f.forward.clone().normalize().dot(cam.pos.clone().sub(f.head).normalize()); if (d < -0.15) { s += 500; issues.push(`${f.name}: facing away`); } else s += 40 * (1 - d); }
    if (blocked(cam.pos, f.head, occluders, f.root ? new Set([...ignore, f.root]) : ignore)) { s += 2000; issues.push(`${f.name}: hidden`); }
  });
  // something right in front of the lens (a bystander, someone the shot isn't about, a chair back): not the shot's
  // own people. A person counts as one shape (their parts' boxes together), not part by part.
  if (occluders && occluders.length) {
    const own = new Set(faces.map((f) => f.root).filter(Boolean));
    const people = new Map(); for (const r of o.people ?? []) if (!own.has(r)) people.set(r, null);
    const things = [];
    for (const b of occluders) {
      if (own.size && ownedBy(b.owner, own)) continue;
      let who = null; for (let p = b.owner; p && !who; p = p.parent) if (people.has(p)) who = p;
      if (who) { const u = people.get(who); people.set(who, u ? u.union(b.box) : b.box.clone()); }
      else things.push({ box: b.box, owner: b.owner });
    }
    for (const [who, box] of people) if (box) things.push({ box, owner: who });
    let worst = 0, what = null; const subjectDist = Math.min(...faces.filter((f, i) => need[i] !== false).map((f) => f.head.distanceTo(cam.pos)));
    for (const { box, owner } of things) {
      const r = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) / 2;
      if (r > 4 || box.containsPoint(cam.pos)) continue; // walls, floors, a whole table: the set, not a thing in the way
      const near = Math.max(0.3, box.distanceToPoint(cam.pos)); if (near > 0.6 * subjectDist) continue;
      // how much of the middle of the frame its outline covers (a head poking up from below counts, not its centre)
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, behind = 0;
      for (let i = 0; i < 8; i++) {
        _lens.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
        const q = project(_lens, cam.pos, cam.target, cam.fov, aspect);
        if (q.z <= 0.05) { behind++; continue; }
        x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
      }
      if (behind === 8 || x0 === Infinity) continue;
      const [cx0, cx1, cy0, cy1] = [0.15, 0.85, 0.1, 0.9]; // the middle of the frame, where the story is
      const w = Math.max(0, Math.min(x1, cx1) - Math.max(x0, cx0)), h = Math.max(0, Math.min(y1, cy1) - Math.max(y0, cy0));
      const cover = (w * h) / ((cx1 - cx0) * (cy1 - cy0));
      if (cover > worst) { worst = cover; what = owner; }
    }
    if (worst > 0.12) { s += 3000 * (worst - 0.12) + 300; issues.push(`${nameOf(what)}: in front of the lens`); }
  }
  // the 180-degree rule: stay on the same side of the line between two people as the shot before
  if (side != null && line) { const [a, b] = line, n = new THREE.Vector3().crossVectors(b.clone().sub(a), UP), sd = Math.sign(n.dot(cam.pos.clone().sub(a))); if (sd && sd !== side) { s += 250; issues.push("crosses the line"); } }
  return { score: s, issues };
}

/**
 * Find the camera for one moment of a shot.
 * @param {{ type: string, subject?: string, other?: string, subjects?: string[], push?: number, size?: number, from?: THREE.Vector3, prefer?: { yaw?: number } }} intent
 * @param {{ subjects: Record<string, { head: THREE.Vector3, forward?: THREE.Vector3, root?: THREE.Object3D }>, floor?: number, bounds?: THREE.Box3, occluders?: THREE.Object3D[] }} scene
 * @param {{ aspect?: number, side?: number, prev?: any, steps?: number, sizeScale?: number }} [o]
 * @returns {{ pos: THREE.Vector3, target: THREE.Vector3, fov: number, shake: 0, score: number, issues: string[], params: object }}
 */
// what a shot needs at one moment: its rule, the faces (and which must be seen), where they are, the side it looks
// from, and the scoring context (shared by shoot and shotIssues)
function setupShot(intent, scene, o = {}) {
  const rule = { ...(SHOT_TYPES[intent.type] ?? SHOT_TYPES.medium), ...(intent.size ? { size: intent.size } : {}) };
  if (o.sizeScale) rule.size *= o.sizeScale;
  const S = scene.subjects, get = (n) => { const q = S[n]; if (!q) throw new Error(`shoot: no subject "${n}"`); return { name: n, ...q }; };
  const main = intent.subject ? [get(intent.subject)] : (intent.subjects ?? Object.keys(S)).map(get);
  const other = intent.other ? get(intent.other) : null;
  // the faces in the frame (need: true) and an over-the-shoulder foreground that may be cut (need: false)
  const faces = intent.type === "overShoulder" && other ? [...main, other] : main, need = faces.map((f) => f !== other);
  const mid = main.reduce((a, f) => a.add(f.head), new THREE.Vector3()).multiplyScalar(1 / main.length);
  // the direction the shot looks from: the subjects' facing (averaged), an over-the-shoulder from behind the other
  // person, a two-shot from the open side of the pair, or a hint
  let base;
  if (intent.from) base = intent.from.clone().setY(0).normalize();
  else if (intent.type === "overShoulder" && other) base = other.head.clone().sub(mid).setY(0).normalize();
  else if (main.length > 1) { const ab = main[1].head.clone().sub(main[0].head).setY(0); base = new THREE.Vector3(-ab.z, 0, ab.x).normalize(); const fw = main.reduce((a, f) => a.add(f.forward ?? new THREE.Vector3()), new THREE.Vector3()); if (fw.dot(base) < 0) base.negate(); }
  else base = (main[0].forward ?? new THREE.Vector3(0, 0, 1)).clone().setY(0).normalize();
  if (base.lengthSq() < 1e-6) base.set(0, 0, 1);
  const tv = Math.tan((rule.fov * DEG) / 2), aspect = o.aspect ?? 9 / 16;
  const ignore = new Set(); // a person never hides their own face (scoreShot adds each face's own body to its ray), but can hide someone else's
  const line = main.length > 1 ? [main[0].head, main[1].head] : other ? [main[0].head, other.head] : null;
  const common = { faces, rule, aspect, floor: scene.floor ?? -Infinity, bounds: scene.bounds ?? null, occluders: solidBoxes(scene.occluders, { center: mid, radius: 60 }), people: Object.values(S).map((q) => q.root).filter(Boolean), ignore, side: o.side ?? null, line };
  return { rule, main, other, faces, need, mid, base, tv, aspect, common };
}

/**
 * What is wrong with a camera for a shot at one moment (the solver's own rules): e.g. ["her: hidden", "me: off
 * screen", "her: under the captions"]; an empty list is a good camera.
 */
export function shotIssues(intent, scene, cam, o = {}) {
  const { need, common } = setupShot(intent, scene, o);
  return scoreShot(cam, need, common).issues;
}

export function shoot(intent, scene, o = {}) {
  const { rule, other, faces, need, mid, base, tv, aspect, common } = setupShot(intent, scene, o);
  let best = null;
  const steps = o.steps ?? 13, [y0, y1] = rule.yaw, [p0, p1] = rule.pitch;
  const tries = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < 5; j++) tries.push([y0 + ((y1 - y0) * i) / (steps - 1), p0 + ((p1 - p0) * j) / 4]);
  const search = (tries) => { for (const [yaw, pitch] of tries) {
    const dir = base.clone().applyAxisAngle(UP, yaw * DEG); const right = new THREE.Vector3().crossVectors(dir, UP).normalize(); dir.applyAxisAngle(right, pitch * DEG);
    // the distance that gives a head its size, backed off until every needed face fits across the frame
    let D = 1.2 / (2 * tv * rule.size);
    for (let k = 0; k < 12; k++) {
      const pos = mid.clone().addScaledVector(dir, D), target = aimFor(pos, mid, rule.faceY, rule.fov);
      const fits = faces.every((f, i) => { if (!need[i]) return true; const q = project(f.head, pos, target, rule.fov, aspect); return q.z > 0 && q.x > 0.12 && q.x < 0.84; });
      if (fits) break; D *= 1.15;
    }
    if (intent.type === "overShoulder" && other) D = Math.max(D, other.head.distanceTo(mid) + 2.2); // behind the other person, a couple of studs back
    const pos = mid.clone().addScaledVector(dir, D);
    // a low angle on someone sitting would go under the floor: keep the angle's side, lift the camera onto the floor
    if (scene.floor != null && pos.y < scene.floor + 0.5) pos.y = scene.floor + 0.5;
    const target = aimFor(pos, mid, rule.faceY, rule.fov);
    const cam = { pos, target, fov: rule.fov };
    let { score, issues } = scoreShot(cam, need, common);
    score += 0.8 * Math.abs(yaw) + 0.3 * Math.abs(pitch - (p0 + p1) / 2); // prefer the plain angle
    if (o.prev) score += 3 * Math.abs(yaw - o.prev.yaw) + 2 * Math.abs(pitch - o.prev.pitch); // continuity within a shot
    if (!best || score < best.score) best = { ...cam, shake: 0, score, issues, params: { yaw, pitch, D, base: base.clone(), mid: mid.clone() } };
  } };
  search(tries);
  if (best && best.issues.some((x) => HARD.test(x) || /in front of the lens|foreground in the middle/.test(x)) && o.around !== false) {
    const more = [];
    for (let i = 0; i < 24; i++) { const yaw = -180 + 15 * i; if (yaw >= y0 && yaw <= y1) continue; for (let j = 0; j < 5; j++) more.push([yaw, p0 + ((p1 - p0) * j) / 4]); }
    search(more);
  }
  return best;
}

/**
 * Plan a whole shot: solved at its start and end (and at `keys`), stored relative to its subjects, so the camera
 * follows them (a walk is tracked) and eases between the keys; `intent.push` pushes in (0.3 = heads 30% bigger by the
 * end). Returns `(p) => Cam` for p in 0..1. Call it with a fresh scene each frame through `sceneAt`.
 * @param {object} intent see shoot
 * @param {(p: number) => object} sceneAt the scene at a point of the shot (subjects' heads, facing, occluders)
 * @param {{ keys?: number[], aspect?: number, side?: number }} [o]
 */
export function planShot(intent, sceneAt, o = {}) {
  const solveAt = (k, prev) => {
    const s = shoot(intent, sceneAt(k), { ...o, prev, sizeScale: 1 + (intent.push ?? 0) * k });
    return { k, ...s.params, fov: s.fov, issues: s.issues };
  };
  const solved = [];
  let prev = null;
  for (const k of [...new Set([0, ...(o.keys ?? []), 1])].sort((x, y) => x - y)) { const e = solveAt(k, prev); solved.push(e); prev = e; }
  const rule = { ...(SHOT_TYPES[intent.type] ?? SHOT_TYPES.medium) };
  const camAt = (p, sc) => {
    const t = Math.max(0, Math.min(1, p));
    let i = 0; while (i < solved.length - 2 && t > solved[i + 1].k) i++;
    const A = solved[i], B = solved[Math.min(i + 1, solved.length - 1)], u = B.k > A.k ? (t - A.k) / (B.k - A.k) : 0, e = u * u * (3 - 2 * u);
    const S = sc.subjects;
    const main = intent.subject ? [S[intent.subject]] : (intent.subjects ?? Object.keys(S)).map((n) => S[n]);
    const mid = main.reduce((a, f) => a.add(f.head), new THREE.Vector3()).multiplyScalar(1 / main.length);
    // follow the subjects: the same angle and distance around where they are now
    const yaw = A.yaw + (B.yaw - A.yaw) * e, pitch = A.pitch + (B.pitch - A.pitch) * e, D = A.D + (B.D - A.D) * e;
    const base = A.base.clone().lerp(B.base, e).normalize();
    const dir = base.clone().applyAxisAngle(UP, yaw * DEG); const right = new THREE.Vector3().crossVectors(dir, UP).normalize(); dir.applyAxisAngle(right, pitch * DEG);
    const pos = mid.clone().addScaledVector(dir, D), fov = A.fov + (B.fov - A.fov) * e;
    if (sc.floor != null && pos.y < sc.floor + 0.5) pos.y = sc.floor + 0.5; // never under the floor as they move
    return { pos, target: aimFor(pos, mid, intent.faceY ?? rule.faceY, fov), fov, shake: 0 };
  };
  // check the whole shot, not only its keys: between them the camera follows its subjects and something can come in
  // front of a face (an arm, a laptop lid, the other person) or a face can drift under the captions. Where it does,
  // solve again there (a new key), up to `o.fixes` times.
  const blocked = (iss) => iss.some((x) => BLOCKED.test(x)), bad = (iss) => blocked(iss) || iss.some((x) => LASTING.test(x));
  const samples = o.samples ?? 32, lasting = o.lasting ?? 3; // samples in a row (~10% of the shot)
  for (let fix = 0; fix < (o.fixes ?? 12); fix++) {
    let worst = null;
    // a grid over the shot, and the middle of every gap between keys (where an angle swings through what's in the way)
    const ts = [...Array.from({ length: samples - 1 }, (_, j) => (j + 1) / samples), ...solved.slice(1).map((k, i) => (k.k + solved[i].k) / 2)].sort((x, y) => x - y);
    // the first stretch of bad moments: a hidden face counts at once, a turn away or a thing at the lens when it lasts;
    // solved at the middle of the stretch, not its first moment (else the camera chases a moving face in small steps)
    let run = [], hard = false;
    for (const t of ts) {
      if (solved.some((k) => Math.abs(k.k - t) < 1e-3)) continue; // the keys themselves are solved already
      const sc = sceneAt(t), iss = shotIssues(intent, sc, camAt(t, sc), o);
      if (bad(iss)) { run.push(t); hard ||= blocked(iss); continue; }
      if (run.length && (hard || run.length >= lasting)) break;
      run = []; hard = false;
    }
    if (run.length && (hard || run.length >= lasting)) worst = run[Math.floor(run.length / 2)];
    if (worst == null) break;
    const before = [...solved].reverse().find((k) => k.k < worst) ?? solved[0];
    solved.push(solveAt(worst, before)); solved.sort((x, y) => x.k - y.k);
  }
  const plan = (p) => camAt(p, sceneAt(Math.max(0, Math.min(1, p))));
  plan.keys = solved;
  return plan;
}

const NAMED = /\b(?:on|onto|at|of|beside|behind)\s+(?:the\s+)?(me|him|her|them|us|[a-z][\w-]*)\b/gi; // ("over my shoulder" names an owner, read apart)
/**
 * Read a story camera note into a shot intent: "close on her", "over my shoulder onto her", "push in on the two of
 * us", "tracking beside me", "wide, then tracking beside me", "low angle on him", "on me and the empty chair".
 * `names` maps the words a note uses (me, her, him...) to subject names. Returns null for a note about a thing
 * (a screen, a phone): those stay hand-made.
 */
export function cameraIntent(note, names = {}) {
  const n = String(note ?? "").toLowerCase();
  if (!n || /\bscreen\b|\bmonitor\b|\bchat\b/.test(n)) return null;
  const who = (w) => names[w] ?? (w === "us" || w === "them" ? null : w);
  const named = [...n.matchAll(NAMED)].map((m) => m[1]);
  const two = /\btwo of us\b|\bboth\b|\bus\b|\bthem\b|\bside by side\b/.test(n);
  const push = /\bpush(?:es|ing)? in\b/.test(n) ? 0.35 : 0;
  if (/over (?:my|his|her|their) shoulder/.test(n)) {
    const owner = /over my shoulder/.test(n) ? who("me") : /over his shoulder/.test(n) ? who("him") : who("her");
    const onto = named.map(who).find((x) => x && x !== owner) ?? null;
    return { type: "overShoulder", subject: onto, other: owner, push };
  }
  const subjects = two ? [who("me"), names.partner ?? who("her")].filter(Boolean) : null;
  const subject = two ? undefined : who(named.find((w) => who(w)) ?? "me");
  const base = { push, ...(subjects ? { subjects } : { subject }) };
  if (/\bwide\b|\bestablish/.test(n) && !/then/.test(n)) return { type: "establishing", ...base };
  if (/\btrack/.test(n)) return { type: "tracking", ...base };
  if (/\blow angle\b/.test(n)) return { type: "lowAngle", ...base };
  if (/\bclose\b|\bpunch/.test(n)) return { type: subjects ? "twoShot" : "close", ...base };
  if (subjects) return { type: "twoShot", ...base };
  return { type: "medium", ...base };
}

/**
 * Plan every shot's camera up front, in story order, from the same starting state: call it once when the world and
 * cast are built, before any frame renders. A renderer draws frames in several tabs at once; a shot solved lazily, on
 * whichever frame a tab reaches it first, saw the world as that tab left it (moving birds, cars, a crowd) and could pick
 * a different camera in each tab, so the shot flickered between angles. Solved here, every tab gets the same plans.
 * @param {{ id: string, intent: object, sceneAt: (p: number) => object, keys?: number[] }[]} shots
 * @returns {Map<string, ReturnType<typeof planShot>>}
 */
export function planShots(shots, o = {}) {
  const out = new Map();
  for (const s of shots) { if (!s?.intent) continue; try { out.set(s.id, planShot(s.intent, s.sceneAt, { ...o, keys: s.keys ?? o.keys })); } catch { /* a shot whose subjects aren't there: hand-made */ } }
  return out;
}
