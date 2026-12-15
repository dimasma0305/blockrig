# BlockRig physics choices

The library bakes in studs and seconds. Its render path only reads saved samples. The [shot guide](../examples/template/.agents/skills/blockrig-api/references/physics.md) describes the public options.

## Repeat the comparisons

Run `npm run benchmark:physics` in the repository root. These results were measured locally on Windows with Node 24.9.0 and Rapier 3D compat 0.21.0. Times are medians of five runs after warm-up. They include building the scene and recording the clip. The short rigid trials are sensitive to JIT warm-up, so use the error measurements to choose quality and measure time again with the production scene.

| Experiment | Method | Measurement | Bake time |
|---|---|---:|---:|
| Standing wave | First-order Rusanov | 0.00015490 studs RMS height error | 2.11 ms |
| Same wave | MUSCL, HLL, SSP RK2 | 0.00001380 studs RMS height error | 6.27 ms |
| Loaded chain | Standard | 0.14036 studs peak extension | 11.43 ms |
| Same chain | High | 0.01623 studs peak extension | 10.36 ms |
| Cushion drop | Lattice constraints | 0.06358 studs peak depression | 158.44 ms |
| Same drop | Neo-Hookean FEM | 0.00971 studs peak depression | 322.00 ms |
| Same drop | Corotational FEM | 0.00985 studs peak depression | 309.98 ms |

- The 48 × 4 closed tank has unit depth, gravity 4 and a cosine perturbation of 0.001 studs. The small-amplitude solution returns to its initial depth profile after 0.5 seconds. Both runs conserved volume within 3 × 10⁻¹⁷ cubic studs. The second-order method gave 11.2 times lower error on this case. See [shallow water waves](https://www.clawpack.org/riemann_book/html/Shallow_water.html) and [Kurganov and Petrova on second-order shallow water schemes](https://people.tamu.edu/~gpetrova/KPSV.pdf). BlockRig implements a flat, wet bed with reflecting walls.
- Nine suspended links carry an eightfold end mass for one second. High quality reduced peak extension by 88%. It is the default for scenes with joints. Other scenes use standard quality. [Augmented Vertex Block Descent](https://graphics.cs.utah.edu/research/projects/avbd/Augmented_VBD-SIGGRAPH25.pdf) is a candidate for a separate solver comparison. This benchmark compares two configurations of Rapier.
- A two-unit mass lands on a pinned 7 × 3 × 5 pad. The lattice uses 18 Hz. The FEM runs specify Young’s modulus 100 and Poisson ratio 0.32. These materials have different stiffness. Deflection measures response, not error against a real fabric. For Santa’s upholstery the goal was visible local compression with the authored pose preserved, so the shot uses the lattice.

## Node and Bun

Run `npm run benchmark:runtimes` in the checkout after installing dependencies. It runs fresh processes, compares SHA-256 digests and rotates runtime order over six trials after a warm-up. Output stays in a temporary directory. The Santa bake runs only when `examples/santa-ctf/out/physics-capture/poses.json` exists. Use `npm run benchmark:runtimes -- --verify` for a single comparison without local capture data.

Median Windows wall times in milliseconds, including process start and file output. These measurements use direct script execution and exclude npm startup.

| Workload | Node 24.9.0 | Bun 1.2.23 | Bun 1.4.5 |
|---|---:|---:|---:|
| Feature guide | 101.7 | 143.7 | 79.1 |
| Compile template story | 162.7 | 145.4 | 83.0 |
| Bake nine PhysicsLab examples | 1405.7 | 1760.5 | 1215.5 |
| Bake Santa using captured poses | 1037.6 | 1218.2 | 821.1 |

All four outputs matched byte for byte. The template and Santa project pin Bun locally for preparation. Santa also uses Bun for the browser capture before baking. Run `node scripts/physics.mjs` in either project to compare the bake using Node. Santa needs a previous capture for that command.

A separate 48-frame Santa render at 720 × 1280 gave identical JPEG and staging hashes in three trials per runtime. Median times were 9.04 seconds for Node and 8.87 seconds for Bun. That small difference excludes full-film encoding. The full render CLI, regression suite and `benchmark:physics` remain on Node. The isolated FEM drops in the solver benchmark took longer on Bun in both trials.

## Other acceptance checks

Run `node --test test/physics*.test.js` from Git Bash. The tests also cover the following behaviors.

| Behavior | Check |
|---|---|
| Rigid contacts and weight | Gravity, momentum transfer, friction, rebound, off-center torque, inertia and tipping follow the configured material and mass. |
| Character contacts | A moving posed hand displaces a prop. A bent R15 release keeps its initial bend. R6 and R15 releases replay in arbitrary frame order. |
| Breakable seams | A centered load holds. Moving it along the same shelf breaks the joint through moment stress. Translating the shelf preserves the stress. |
| Cloth and wind | Pressure acts on the deformed triangles. Reversing the wind reverses deflection. Edge-on wind gives negligible motion. A finite-difference check measures divergence. |
| Buoyancy and drag | Light and dense cubes diverge in the same fluid. A submerged sphere uses cap volume. A single centered quadratic drag sample agrees with the constant-flow analytic solution. |

The fluid solver drives objects one way. Airflow has no obstacle wakes. Fracture follows authored seams. Body clearance checks use simplified shapes. Keep these limitations in mind for close-ups.
