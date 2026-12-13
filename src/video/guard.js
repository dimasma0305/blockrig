// The last word on any camera, hand-made or solved: it never sits inside a wall, a car, a parasol or a person's hair,
// nothing solid stands between it and what it looks at, and the faces the shot is about are in the frame, not a few
// studs off its edge. Call it on the Cam every frame, after drift and before applyCamera:
//
//   const view = guardCamera(cameraFor(shot, p), { solids: [world.root], people: rigs, faces: heads });
//   applyCamera(camera, view, frame);
//
// Found 2026-12-03 (examples/sekai): hand-placed cameras that were right when written ended up inside a tower's
// facade, a café parasol or a teammate's head once the staging moved, and two-shots missed one face by a stud.
// Each fix here is continuous in the camera's own motion (no search that jumps between answers frame to frame).
import * as THREE from "three";
import { solidBoxes, reallyHit } from "./obstacles.js";
import { ZONES } from "./zones.js";
import { withChoices, resolveChoices } from "./choice.js";

const UP = new THREE.Vector3(0, 1, 0), DEG = Math.PI / 180;
/** The detours tried around an obstacle, the least first: higher, to either side, both. */
const TURNS = []; for (let k = 1; k <= 9; k++) { const a = k * 7 * DEG; TURNS.push([a, 0], [0, a], [0, -a], [a, a], [a, -a]); }
const _o = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3();

/**
 * Where the segment from `a` to `b` enters and leaves a box grown by `grow` studs: { enter, exit } in studs from `a`
 * (enter < 0 when `a` is inside), or null when it misses.
 */
function crossing(x, a, b, grow) {
  _o.copy(a).applyMatrix4(x.inverse); _b.copy(b).applyMatrix4(x.inverse);
  const len = a.distanceTo(b); if (len < 1e-6) return null;
  // the box's own scale per axis: `grow` studs are grow / scale in its frame
  const m = x.matrix.elements, sc = [Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])];
  let t0 = -Infinity, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const o = _o.getComponent(k), d = _b.getComponent(k) - o, h = x.half.getComponent(k) + grow / (sc[k] || 1);
    if (Math.abs(d) < 1e-9) { if (o < -h || o > h) return null; continue; }
    let u = (-h - o) / d, v = (h - o) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null;
  }
  if (t1 < 0 || t0 > 1) return null;
  return { enter: t0 * len, exit: t1 * len };
}
const contains = (x, p) => { _s.copy(p).applyMatrix4(x.inverse); return Math.abs(_s.x) <= x.half.x && Math.abs(_s.y) <= x.half.y && Math.abs(_s.z) <= x.half.z; };

/** How far along the line from `pos` to `target` the camera must move to see `target` clearly (0 = fine). */
function clearance(pos, target, walls, bodies, o) {
  const len = pos.distanceTo(target); let need = 0;
  // BlockRig extra. Sweep the four near-plane corners from the lens. A
  // post grazing the image can miss the central sight line on a wide lens.
  // Match applyCamera's 0.3 stud near plane, vertical field of view and roll.
  // https://create.roblox.com/docs/reference/engine/classes/Camera#FieldOfView
  if (o.protectLens && len > .3) {
    const f = target.clone().sub(pos).normalize();
    const right = f.clone().cross(UP).normalize().applyAxisAngle(f,-o.roll);
    const up = right.clone().cross(f), half = .3 * Math.tan(o.fov * DEG / 2);
    const corners = [];
    for (const dx of [-1,1]) for (const dy of [-1,1])
      corners.push(pos.clone().addScaledVector(f,.3).addScaledVector(right,dx*half*o.aspect).addScaledVector(up,dy*half));
    for (const x of [...walls,...bodies]) {
      if (contains(x,target) || x.box.distanceToPoint(pos) > pos.distanceTo(corners[0])) continue;
      const c = crossing(x,pos,target,Math.hypot(1,o.aspect)*half);
      if (c && c.exit > need && corners.some(p => crossing(x,pos,p,0) && reallyHit(x.owner,pos,p))) {
        need = c.exit; o.by = x.owner;
      }
    }
  }
  // walls: anything solid on the front part of the line; the last few studs before the target are the scene itself
  // (the table in front of a face, the desk under a laptop) and stay
  const front = Math.max(0, len - Math.max(o.keep, len * 0.25));
  for (const x of walls) {
    if (contains(x, target)) continue; // what the shot looks at (a screen on a wall, the floor under a pin)
    const c = crossing(x, pos, target, o.margin); if (!c) continue;
    if (c.enter < front && c.exit > need && reallyHit(x.owner, pos, target)) { need = c.exit; o.by = x.owner; }
  }
  // people: a head, hair or a body in the foreground is a framing (over the shoulder); only being inside one is wrong
  for (const x of bodies) {
    if (contains(x, target)) continue;
    const c = crossing(x, pos, target, o.margin * 0.5); if (c && c.enter <= 0 && c.exit > need) { need = c.exit; o.by = x.owner; }
  }
  return need;
}

/** A point's place in a camera's frame (fractions from left / top, z = depth along the view). */
function screen(p, pos, target, fov, aspect) {
  const f = _s.copy(target).sub(pos).normalize(), r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const d = p.clone().sub(pos), z = d.dot(f), tv = Math.tan((fov * DEG) / 2), th = tv * aspect;
  return { x: (d.dot(r) / (z * th) + 1) / 2, y: (1 - d.dot(u) / (z * tv)) / 2, z };
}

/**
 * @param {{ pos: THREE.Vector3, target: THREE.Vector3, fov: number, shake?: number, roll?: number }} cam
 * @param {{ solids?: THREE.Object3D[], people?: THREE.Object3D[], faces?: THREE.Vector3[], aspect?: number,
 *   margin?: number, protectLens?: boolean, keep?: number, minDistance?: number, maxTurn?: number, frame?: { x: [number, number], y: [number, number] },
 *   near?: { x: [number, number], y: [number, number] } }} [o]
 *   solids: the world (a wall on the line pushes the camera past it); people: rigs (only being inside one counts);
 *   faces: head points the shot is about (or { head, forward }: a face turned away is left out): one just off the
 *   frame (inside `near`) is brought inside `frame`;
 *   protectLens: test the four near-plane corners for clipping as well as the centre ray.
 *   margin: studs kept off any surface (the near plane is 0.3); keep: studs before the target that are the scene;
 *   minDistance: the closest the camera may be pushed to its target before it rises over the obstacle instead.
 * @returns the Cam, moved and re-aimed as little as needed (`guarded`: what changed)
 */
export function guardCamera(cam, o = {}) {
  const opt = { fov: cam.fov, roll: cam.roll ?? 0, by: null, solids: [], people: [], faces: [], aspect: 9 / 16, margin: 0.45, keep: 2.5, minDistance: 1.6,
    frame: { x: [0.08, ZONES.buttons.x[0] - 0.02], y: [ZONES.top + 0.02, 0.6] }, near: { x: [-0.45, 1.45], y: [-0.35, 1.25] }, maxTurn: 18, head: 0.75, ...o };
  let pos = cam.pos.clone(), target = cam.target.clone();
  const len = pos.distanceTo(target), guarded = [];
  // turn: [up, yaw] radians around the target, given (guardShot picks one for a whole shot); noTurn: never pick one here
  const rot = (p0, up, yaw) => { const d = p0.clone().sub(target).applyAxisAngle(UP, yaw), s2 = new THREE.Vector3().crossVectors(d, UP).normalize(); return target.clone().add(d.applyAxisAngle(s2, up)); };
  if (opt.turn && (opt.turn[0] || opt.turn[1])) pos = rot(pos, opt.turn[0], opt.turn[1]);
  if (len > 0.3) {
    // everything a camera on a sphere of this size around the target could meet
    const walls = opt.solids.length ? solidBoxes(opt.solids, { center: target, radius: len + 3, minSize: 0.5 }) : [];
    const bodies = opt.people.length ? solidBoxes(opt.people, { center: target, radius: len + 3, minSize: 0.15 }) : [];
    const nameOf = (x) => { for (let q = x; q; q = q.parent) { const n = q.userData?.label || q.name; if (n) return n; } return "something"; };
    // what the shot looks at (a billboard, a screen, a tower) is solid too: the target point sits inside it, so it
    // never counts as an obstacle, but the camera may not be inside it or be pushed through its face (found
    // 2026-12-03: a crane up to a billboard, pushed past a shop roof, went straight through the board)
    // (its box, not its triangles: a camera sliding along a board's plane crosses no triangle but is inside it)
    const holders = walls.filter((x) => contains(x, target));
    {
      const dir = pos.clone().sub(target).normalize(), far = target.clone().addScaledVector(dir, len + 1000);
      let out = 0, who = null;
      for (const x of holders) { const c = crossing(x, target, far, opt.margin); if (c && c.exit > out) { out = c.exit; who = x.owner; } }
      if (out > len - 0.05) { pos = target.clone().addScaledVector(dir, out + 0.05); guarded.push(`out of ${nameOf(who)}`); }
    }
    const L = pos.distanceTo(target);
    // how close a camera at `p` may come along its line: short of the target's own surface, and `minDistance`
    const roomAt = (p) => { const l = p.distanceTo(target); let r = l - opt.minDistance; for (const x of holders) { const c = crossing(x, p, target, opt.margin); if (c && c.enter > 0) r = Math.min(r, c.enter - 0.05); } return r; };
    const need = clearance(pos, target, walls, bodies, opt), by = opt.by;
    if (need > 0) {
      const len = L, room = roomAt(pos), d0 = pos.clone().sub(target);
      // a short step forward (out of a parasol's edge, past a lamp post) keeps the shot as it was
      if (need + 0.05 <= Math.min(room, len * 0.2) || opt.noTurn) { pos.lerp(target, Math.min(need + 0.05, Math.max(0, room)) / len); guarded.push(`in front of ${nameOf(by)}`); }
      else {
        // else the same shot from a little higher or a little to the side (the same distance and lens, the least
        // change first), and only then a step forward through what is left
        const tries = [];
        for (const t of TURNS) tries.push(t);
        let best = null;
        for (const [up, yaw] of tries) {
          const d = d0.clone().applyAxisAngle(UP, yaw), s2 = new THREE.Vector3().crossVectors(d, UP).normalize();
          const p = target.clone().add(d.applyAxisAngle(s2, up));
          if (p.y < target.y - len * 0.2 && up === 0) continue;
          const n = clearance(p, target, walls, bodies, opt);
          if (n === 0) { best = p; break; }
          if (!best && n + 0.05 <= Math.min(roomAt(p), len * 0.2)) best = p.lerp(target, (n + 0.05) / len);
        }
        if (best) { pos = best; guarded.push(`around ${nameOf(by)}`); }
        else { pos.lerp(target, Math.min(need + 0.05, Math.max(0, room)) / len); guarded.push(`in front of ${nameOf(by)}`); }
      }
    }
  }
  // the faces the shot is about: one a little off the frame is turned into it (the least turn that fits them all)
  // a face may come with the way it looks ({ head, forward }, blockrig/video rigSubject): one turned away from the
  // camera is the back of a head (a shot from behind someone), nothing to aim at (found 2026-12-04: the face guard
  // tipped a shot from behind me down onto my hair, and the team in front slid up under the logo)
  const faces = (opt.faces ?? []).filter(Boolean).filter((f) => !f.forward || f.forward.clone().normalize().dot(pos.clone().sub(f.head).normalize()) > -0.2).map((f) => f.head ?? f);
  if (faces.length) {
    const near = faces.filter((p) => { const q = screen(p, pos, target, cam.fov, opt.aspect); return q.z > 2.5 && q.x > opt.near.x[0] && q.x < opt.near.x[1] && q.y > opt.near.y[0] && q.y < opt.near.y[1]; });
    // the whole head inside, not just its middle: a face point on the frame's edge left half the head cut off (found
    // 2026-12-04, examples/sekai k28: walking up close, only my hair and shoulder were left in the frame). `head`:
    // studs of head (and hair) around the point that must be in the frame too
    const tv = Math.tan((cam.fov * DEG) / 2);
    const inside = (t) => near.every((p) => { const q = screen(p, pos, t, cam.fov, opt.aspect); if (q.z <= 0) return false;
      const hy = Math.min(0.2, opt.head / (2 * q.z * tv)), hx = Math.min(0.2, hy / opt.aspect);
      return q.x - hx >= opt.frame.x[0] && q.x + hx <= opt.frame.x[1] && q.y - hy >= opt.frame.y[0] && q.y + hy * 0.5 <= opt.frame.y[1]; });
    if (near.length && !inside(target)) {
      // the aim that centres them (their middle at a third of the height), then the least step towards it that fits
      const c = near.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / near.length);
      const d0 = target.clone().sub(pos), L = d0.length(); d0.normalize();
      const dc = c.clone().sub(pos).normalize(), right = new THREE.Vector3().crossVectors(dc, UP).normalize();
      const d1 = dc.applyAxisAngle(right, -Math.atan(0.3 * Math.tan((cam.fov * DEG) / 2))); // look a little below them
      const aim = (k) => pos.clone().addScaledVector(d0.clone().lerp(d1, k).normalize(), L);
      let lo = 0, hi = 1;
      if (inside(aim(1))) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (inside(aim(m))) hi = m; else lo = m; } }
      // a small correction only: a face far off the frame (or right beside the lens) was left out on purpose
      const turn = d0.angleTo(aim(hi).sub(pos).normalize()) / DEG;
      if (turn <= opt.maxTurn) { target = aim(hi); guarded.push("aimed at the faces"); }
    }
  }
  return guarded.length || (opt.turn && (opt.turn[0] || opt.turn[1])) ? { ...cam, pos, target, guarded } : cam;
}

/**
 * guardCamera for a whole shot, the same fix on every frame. guardCamera alone decides per frame, so a moving camera
 * near a wall could be stepped in front of it on one frame, lifted around it on the next and back again: the picture
 * jumped (found 2026-12-04, examples/sekai: a crane past a café parasol, a fly-by past a tower). This samples the shot,
 * guards each sample, spreads every fix to its neighbours (the largest nearby, then smoothed) and applies that
 * smooth correction to the frame's own camera: one continuous move through the shot.
 *
 *   const view = guardShot(`${shot.id}:${shot.dur}`, p, (q) => {        // q: 0..1 through the shot
 *     perform(shot, q * shot.dur, q, cast, world);                       // pose the scene at q (frame-pure)
 *     return { cam: cameraFor(shot, q, q * shot.dur, cast, world), opts: { solids: [world.root], people, faces } };
 *   });
 *
 * `sample` must pose the scene for q (it is called for the samples once per shot and render tab, then for `p` last,
 * which leaves the scene posed for this frame). Returns the Cam with `guarded` (every fix used in the shot).
 * @param {string} key the shot (id and length: a re-timed shot is sampled again)
 * @param {number} p this frame's progress through the shot (0..1)
 * @param {(q: number) => { cam: any, opts?: any }} sample
 * BlockRig extra. Optional cuts in normalized shot time start new camera
 * moves. A reverse angle must never inherit a detour from the previous setup.
 * @param {{ samples?: number, cuts?: number[] }} [o] samples per continuous move (default 48)
 */
export function guardShot(key, p, sample, { samples = 48, cuts = [] } = {}) {
  let start=0, end=1;
  if(cuts.length){
    let previous=0;
    for(const cut of cuts){
      if(!Number.isFinite(cut) || cut<=previous || cut>=1)
        throw new RangeError("Expected ascending cuts inside (0,1)");
      if(cut<=p) start=cut;
      else if(end===1) end=cut;
      previous=cut;
    }
    key=JSON.stringify([key,start,end]);
  }
  const progress=(p-start)/(end-start);
  // Sample just inside the outgoing angle. The final requested pose is
  // always sampled at its original p, even at the exact cut.
  const at=u=>u===1 && end<1 ? end-(end-start)*1e-8 : start+(end-start)*u;
  const n = Math.max(2, Math.ceil(samples));
  let plan = PLANS.get(key);
  if (!plan || plan.n !== n) {
    // the choices the camera helpers make (choice.js: screenShot's angle) are voted on by every sample, then fixed
    // for the whole shot, and the samples taken again with them
    const take = () => { const S = []; for (let i = 0; i <= n; i++) { const { cam, opts } = sample(at(i / n)); const g = guardCamera(cam, { ...opts }); S.push({ cam, opts, g }); } return S; };
    const votes = new Map(); let S = withChoices({ votes }, take), fixed = null;
    if (votes.size) { fixed = resolveChoices(votes); S = withChoices({ fixed }, take); }
    // a detour (higher, to a side) is chosen once for the whole shot: per frame, one frame went left of a wall and the
    // next right of it. The first detour (least first) that leaves every sample clear, else the one that needs the
    // least stepping in; with it, each sample only steps in front of what is left
    // A step forward through something is a jump too (one frame before a thin canopy, the next past it), so any
    // step or detour in the shot looks for one detour that needs the fewest steps (no detour first: a shot that only
    // steps out of a lamp post's edge keeps its angle)
    let turn = null;
    const stepped = (g) => (g.guarded ?? []).some((k) => k.startsWith("in front of") || k.startsWith("around"));
    if (S.some((x) => stepped(x.g))) {
      let best = Infinity;
      for (const t of [[0, 0], ...TURNS]) {
        let cost = 0;
        for (const x of S) { const g = guardCamera(x.cam, { ...x.opts, turn: t, noTurn: true }), d = rot0(x.cam, t).distanceTo(g.pos); if (d > 0.01) cost += 10 + d; if (cost >= best) break; }
        if (cost < best - 1e-6) { best = cost; turn = t; }
        if (cost < 1e-3) break;
      }
      if (turn && !turn[0] && !turn[1]) turn = null;
      for (const x of S) x.g = guardCamera(x.cam, { ...x.opts, turn, noTurn: true });
    }
    const dp = S.map((x) => x.g.pos.clone().sub(x.cam.pos)), dt = S.map((x) => x.g.target.clone().sub(x.cam.target)), used = new Set();
    for (const x of S) for (const k of x.g.guarded ?? []) used.add(k);
    if (turn) used.add(`a detour of ${Math.round(turn[0] / DEG)} up / ${Math.round(turn[1] / DEG)} round for the whole shot`);
    // the largest fix within one sample either side (a fix is never cut short by a neighbour that needed none),
    // then a [1 2 3 2 1] smoothing: continuous, and at least most of each sample's own fix
    // (two samples' fixes can differ by studs: one steps in front of a wall, the next rises over it; a change of fix
    // eases in over about a quarter of the shot)
    // the spread is as wide as the smoothing, so smoothing never shrinks a fix at its own sample (found 2026-12-04:
    // a thin parasol canopy crossed in 3 frames was averaged with unfixed neighbours and the camera went through it)
    const K = Math.max(2, Math.round(n / 8)), R = K;
    const spread = (a) => a.map((_, i) => { let best = a[i]; for (let j = i - R; j <= i + R; j++) if (a[j] && a[j].lengthSq() > best.lengthSq()) best = a[j]; return best.clone(); });
    const smooth = (a) => a.map((_, i) => { const v = new THREE.Vector3(); let w = 0; for (let k = -K; k <= K; k++) { const x = a[i + k]; if (x) { const c = K + 1 - Math.abs(k); v.addScaledVector(x, c); w += c; } } return v.multiplyScalar(1 / w); });
    plan = { n, dp: smooth(spread(dp)), dt: smooth(spread(dt)), guarded: [...used], fixed };
    if (PLANS.size > 400) PLANS.clear();
    PLANS.set(key, plan);
  }
  const { cam } = plan.fixed ? withChoices({ fixed: plan.fixed }, () => sample(p)) : sample(p), u = Math.min(1, Math.max(0, progress)) * plan.n, i = Math.min(plan.n - 1, Math.floor(u)), f = u - i;
  const pos = cam.pos.clone().add(plan.dp[i].clone().lerp(plan.dp[i + 1], f)), target = cam.target.clone().add(plan.dt[i].clone().lerp(plan.dt[i + 1], f));
  return plan.guarded.length ? { ...cam, pos, target, guarded: plan.guarded } : cam;
}
const PLANS = new Map();
const rot0 = (cam, [up, yaw]) => { const d = cam.pos.clone().sub(cam.target).applyAxisAngle(UP, yaw), s2 = new THREE.Vector3().crossVectors(d, UP).normalize(); return cam.target.clone().add(d.applyAxisAngle(s2, up)); };
