// https://create.roblox.com/docs/reference/engine/classes/KeyframeSequence
// https://create.roblox.com/docs/reference/engine/classes/Pose#CFrame

/** BlockRig extra. Original R15 emote. Alternate high and low hands like a Pacu Jalur dancer,
 * scoop up into a floating sit, then let the shoulders settle. Use groundRig with preserveLift. */
export function auraDance({ bpm = 150 } = {}) {
  if (!Number.isFinite(bpm) || bpm <= 0) throw new RangeError("Expected a positive bpm");
  const beat = 60 / bpm;
  const keyframes = [];
  const rot = (x, y = 0, z = 0) => ({ r: [x, y, z], ease: "Cubic", dir: "InOut" });
  // Each arm travels a different half of an oval. The elbows lead the wrists on the return.
  const sweep = [
    [0.68, 0.64, 0.15, 0.72, -0.62],
    [1.05, 0.18, 0.55, 0.88, -0.35],
    [1.5, -0.12, 0.26, 1.08, -0.14],
    [1.28, 0.5, 0.02, 0.95, -0.56],
  ];
  for (let i = 0; i <= 8; i++) {
    const sway = Math.cos(i * Math.PI / 2), dip = i % 2 ? 0.06 : 0.21;
    const poses = { UpperTorso: rot(-0.05, 0.26 * sway, -0.09 * sway),
      Neck: rot(-0.07 - dip * 0.5, -0.23 * sway, 0.06 * sway), HumanoidRootPart: { p: [0, 0, 0] } };
    for (const side of [-1, 1]) {
      const arm = side > 0 ? "Right" : "Left";
      const [x, y, z, elbow, roll] = sweep[(i + (side > 0 ? 0 : 2)) % 4];
      poses[arm + "UpperArm"] = rot(x, y * side, z * side);
      poses[arm + "LowerArm"] = rot(elbow, 0, roll * side);
      poses[arm + "Hand"] = rot(-0.17, 0, -0.09 * side);
      poses[arm + "UpperLeg"] = rot(dip, -0.08 * side, 0.12 * side);
      poses[arm + "LowerLeg"] = rot(-2 * dip);
      poses[arm + "Foot"] = rot(dip);
    }
    keyframes.push({ t: i * beat / 2, poses });
  }
  // The higher knee breaks the silhouette. Keep the other shin hanging under its knee.
  function float(at, lift, seat, reach, nod) {
    keyframes.push({ t: at * beat, poses: {
      HumanoidRootPart: { p: [0, lift, 0], ease: "Cubic", dir: "InOut" },
      UpperTorso: rot(seat * 0.16, -0.18, 0.04), Neck: rot(nod, 0.2, -0.08),
      LeftUpperLeg: rot(1.48 * seat, 0.17, -0.24), LeftLowerLeg: rot(-1.38 * seat), LeftFoot: rot(-0.1),
      RightUpperLeg: rot(1.88 * seat, -0.22, 0.22), RightLowerLeg: rot(-1.75 * seat, 0, -1.04 * seat), RightFoot: rot(-0.18),
      LeftUpperArm: rot(0.33, 0, -reach), LeftLowerArm: rot(0.28, 0, 0.1), LeftHand: rot(-0.18),
      RightUpperArm: rot(0.95, 0.38, reach * 0.65), RightLowerArm: rot(1.55, 0.28, -0.52), RightHand: rot(-0.22),
    } });
  }
  float(4.6, 0.44, 0.38, 1.1, 0.14);
  float(5.45, 1.99, 1.03, 0.55, -0.29);
  float(6, 1.82, 1, 0.18, -0.24);
  float(7, 1.94, 1, 0.2, -0.15);
  float(8, 1.83, 1, 0.18, -0.19);
  return { name: "auraDance", priority: "Action", loop: false, length: 8 * beat, keyframes };
}
