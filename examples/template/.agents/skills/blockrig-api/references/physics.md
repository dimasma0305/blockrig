# Offline physics for story shots

This optional BlockRig extra lives in the shared library. Choose a short continuous interval. Write positions and sizes in world studs, time in seconds, angles in radians except hinge limits in degrees. Y is up. Keep narrative events, prop names, materials and shot-specific callbacks in the video.

```js
import R from "@dimforge/rapier3d-compat";
import { bakePhysics, samplePhysics } from "blockrig/physics";

await R.init();
const clip = bakePhysics(R, {
  duration: 1,
  bodies: [
    { id: "table", anchored: true, p: [0, -.25, 0], size: [12, .5, 6] },
    { id: "gift", p: [0, 4, 0], size: [1, 1, 1], mass: 2, elasticity: .4 }
  ],
  impulses: [{ time: .05, id: "gift", impulse: [4, 0, 0], point: [0, 4.2, 0] }]
});
if (!clip.events.length) throw Error("No impact");
console.log(samplePhysics(clip, "gift", .3).com);
```

## `blockrig/physics`

| Names | How to use them |
|---|---|
| `bakePhysics` | Run in a script with initialized Rapier 3D. Save the returned plain data with JSON. The default gravity is 196.2, the step rate is 120 Hz and CCD is on. Provide a duration and unique body IDs. Impulses run on the first step starting at or after their time. |
| `samplePhysics`, `applyPhysics` | Read one body with `samplePhysics(clip,id,t)` or set independent Three.js objects with `applyPhysics(clip,t,{gift:mesh})` before staging checks. Time clamps to the bake interval. Use uniform positive parent scale. |
| `captureBody`, `physicsActor` | In `physicsActor("Kai",t=>{poseKai(t);return captureBody(rig)})` reset the pose and finish all IK, limb and contact corrections inside the callback. Append the returned bodies and joints to the scene. Assign a different group from 1 to 15 per actor. Parts in one group ignore one another. Pose drivers push props and retain their marks. |
| `applyRagdoll` | Pass `{ragdoll:true}` to physicsActor for a dynamic release from the initial pose. Call `applyRagdoll(rig,"Kai",clip,t)` on a dedicated matching rig before drawing. Set `limbLimits:true` for R15 elbow and knee hinges with a 140 degree flexion range. Existing overbends are allowed at release to prevent snapping. Remaining sockets rotate freely. Non-neighboring parts collide on a released rig. Use authored animation for constrained acting. |
| `applySurface` | Use `applySurface(clip,id,t,geometry)` with a dedicated BufferGeometry and identity mesh transform. It refreshes world-space positions, indices, normals and bounds. Keep UVs on a matching grid. |
| `bakeWater`, `sampleWater` | Provide duration, XZ grid and initial(x,z) returning positive depth and optional XZ flow. The first bed corner defaults to [0,0,0], cell width 1, gravity 196.2, density 1 and output rate 30 Hz. Use sampleWater(clip,t,p) to read height, depth, velocity and hydrostatic gauge pressure, or null outside. |
| `windAt`, `fluidLoads` | Sample world wind with windAt(field,t,p). Use fluidLoads as the loads callback factory for a rigid prop. Set airDensity explicitly for lift or drag. Provide water and probes with local offset, volume, draft and area for buoyancy. Default area, draft and drag are 1. Volume, lift and air density default to 0. The local lift normal defaults to +Y. |

## `blockrig/physics types`

| Names | How to use them |
|---|---|
| `WaterClip`, `WindField` | A water frame stores depth and two horizontal momenta per cell, X fastest. A wind field supplies a world velocity vector, gust speed and deterministic seed, all zero by default. |
| `SoftSurface` | Add to scene.soft. Cloth uses origin p and two full spans u, v. Cushions use center p and size. Grid dimensions count nodes. Defaults are mass 1, frequency 16 Hz, damping ratio .6, drag .4 and radius .02. Choose pinned nodes with pin(rest,index), animate them with target(t,rest,index) and supply per-particle force(t,p,v,index). Use Rapier 0.21 with SoftBodyDesc. Storage scales with surface vertices and ticks. |
| `PhysicsBody` | Choose one full box size or sphere radius, or compound parts with local offsets and orientations. Supply mass or density (default 1), elasticity (0), friction (.5) and optional staticFriction (defaults to friction). Optional loads(t,frame,properties) returns one or more world forces and torques per tick. Position p and quaternion q use XYZ and XYZW order. |
| `PhysicsScene`, `PhysicsJoint` | Put bodies, impulse cues and joints in the scene. Joint endpoints a and b are body IDs. Local anchors default to the centers of the body frames. Neighbor contacts default off. Choose WeldConstraint, BallSocketConstraint, HingeConstraint with local axis and optional limits, RopeConstraint with length, or SpringConstraint with freeLength, stiffness and damping. |
| `PhysicsClip`, `PhysicsFrame` | Tracks contain p, q, linear velocity v, angular velocity w, finite-difference acceleration a and world center of mass com. Initial acceleration is zero. Properties report collider mass, local center and principal inertia. Events record positive normal impulses including resting support. |

For fracture, assemble pre-cut pieces in a tree of WeldConstraint joints. Set positive `area` in square studs and `breakStress` in force per square stud. The child side must be dynamic. Inspect `clip.seams` for peak reaction stress and time of separation. The load estimate balances subtree momentum, gravity, forces and rigid normal impulses. For a lever or cantilever set `sectionModulus` in cubic studs. The estimated angular reaction about the attachment then contributes moment magnitude divided by this modulus. This scalar failure rule ignores tangential friction and local crack propagation. Use isolated rigid assemblies for this approximation.

The shallow water solver assumes a wet flat bed and closed walls. Its internal time steps adapt to cell width and wave speed. Props sample the flow without feeding wakes back into it. Use the same gravity for water and props. Split the displaced volume among probes to get tipping forces. Keep the displacement columns vertical. For a ball, `sphereRadius` derives area, volume and spherical cap displacement. A single centered sample integrates quadratic drag analytically in steady flow. Lift uses a supplied coefficient and gusts approximate turbulence. Test multiple or offset probes with smaller time steps under high drag.

## Pick a solver for the shot

Run `npm run physics` with the project dependencies installed. The script uses the local Bun version. To isolate a runtime difference, compare the saved output with `node scripts/physics.mjs` on the same input. At the repository root, `npm ci` is enough for `npm run benchmark:runtimes`. It runs copies of the bake scripts in the root package and compares Node and Bun output hashes and timings. Use `npm run benchmark:runtimes -- --verify` for the CI hash check.

| Shot | Start here | Tradeoff |
|---|---|---|
| Stacks, fast impacts, heavy links | Set `quality:"high"` for eight solver iterations, two internal PGS iterations and up to four CCD substeps. Jointed scenes select it automatically. | `"standard"` uses Rapier defaults for other scenes. Check penetration and anchor drift at the intended speed. |
| Constrained acting | Kinematic poses retain the authored marks. Set `fromPose:true` on a hinge to measure limits relative to its captured orientation. | Use a separate ragdoll for an uncontrolled fall. |
| Flags or a hanging cloth | Set `air:{wind:[0,0,3],density:.4,gust:1,seed:7}` to integrate two-sided normal pressure from local relative velocity on deformed triangles. | Self contacts default on. Disable with `selfContacts:false` only if folds remain separated. Gusts are advected divergence-free modes, with no obstacle wakes. |
| Cushion close-up | Start with `model:"constraints"` for visible compression. Use `"corotational"` for rotating elastic solids or `"neoHookean"` for large elastic strain. | The FEM models accept `youngModulus` (2500) and `poissonRatio` (.32). Calibrate deflection with the intended load. They can be stiffer and slower at the same grid size. |
| Ripple or pressure front | The default `method:"muscl"` combines limited slopes, HLL fluxes and SSP RK2 with adaptive time steps. | `"rusanov"` is cheaper and damps short waves faster. Both need a fully wet basin. |

From the BlockRig root run `npm run benchmark:physics`. It reports median warm bake times, error after one small wave period, peak extension of a nine-link chain, and peak and resting deflection for the same cushion drop. Compare like scenes on the same machine. The deformation values describe material response, not a ranking of accuracy. For a visual check run `npm run physics` in the template and open PhysicsLab.

Rapier approximates the Roblox mechanisms. Material coefficients are averaged. Tangential slip above .025 studs/s selects kinetic friction on that collider for the following tick. Rigid collision shapes are boxes and balls. Angular velocity and torque use world axes. Avoid scaling a rig after capture. Use the same solver version and initial state when rebaking.

Storage grows with bodies × seconds × Hz, plus contact events. Omit irrelevant bodies, keep the solver in the offline script, and load the saved data once. Rebuild after pose, timing or set changes. For a baseline or opt-out, leave the original pose path active and skip playback.
