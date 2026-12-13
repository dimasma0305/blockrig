// https://create.roblox.com/docs/reference/engine/classes/KeyframeSequence
// https://create.roblox.com/docs/reference/engine/classes/Pose#CFrame

/** BlockRig extra. Original R15 emote. Alternate high and low hands like a Pacu Jalur dancer,
 * scoop up into a floating sit, then let the shoulders settle. Use groundRig with preserveLift. */
export function auraDance({ bpm = 150, style } = {}) {
  if (!Number.isFinite(bpm) || bpm <= 0) throw new RangeError("Expected a positive bpm");
  const beat = 60 / bpm;
  const keyframes = [];
  const rot = (x, y = 0, z = 0) => ({ r: [x, y, z], ease: "Cubic", dir: "InOut" });
  // BlockRig extra. An original bow dance with a deliberately unhurried head,
  // counter-rotating shoulders, and wrists that turn just behind the elbows.
  if (style === "pacu") {
    const low = [.32, .16, .18, .56, -.23], out = [.57, -.23, .93, .55, -.38];
    const across = [1.02, .66, .11, .83, -.78], high = [1.32, -.24, .64, 1.12, -.22];
    const curl = [.68, .46, .06, 1.55, -.76], fan = [.23, -.33, 1.32, .25, -.15];
    const side = [.52, -.18, 1.01, 1.97, -.09];
    function step(t, right, left, turn, dip, nod = 0, seat = 0, lift = 0) {
      const poses = {
        HumanoidRootPart: { p: [0, lift, 0], ease: "Cubic", dir: "InOut" },
        UpperTorso: rot(.08 - dip * .36, turn, -.23 * turn),
        Neck: rot(nod, -.78 * turn, .17 * turn),
      };
      for (const s of [-1, 1]) {
        const limb = s > 0 ? "Right" : "Left";
        const [pitch, yaw, roll, bend, twist] = s > 0 ? right : left;
        poses[limb + "UpperArm"] = rot(pitch, s * yaw, s * roll);
        poses[limb + "LowerArm"] = rot(bend, 0, s * twist);
        poses[limb + "Hand"] = rot(-.29 + .18 * Math.sin(2 * Math.PI * t - s), 0, -.22 * s);
        poses[limb + "UpperLeg"] = rot(dip + seat * (s > 0 ? 1.9 : 1.46), -.16 * s, .19 * s);
        poses[limb + "LowerLeg"] = rot(-2 * dip - seat * (s > 0 ? 1.8 : 1.36), 0, s > 0 ? -seat : 0);
        poses[limb + "Foot"] = rot(dip - .15 * seat);
      }
      keyframes.push({ t: t * beat, poses });
    }
    // Two alternating rolls, then open both arms and freeze on the upbeat.
    for (const t of [0, 2]) {
      step(t, high, low, .35, .26, -.16);
      step(t + .42, across, out, .06, .1, .06);
      step(t + .74, low, curl, -.18, .17);
      step(t + 1, low, high, -.35, .26, -.16);
      step(t + 1.42, out, across, -.06, .1, .06);
      step(t + 1.74, curl, low, .18, .17);
    }
    step(4, side, low, .28, .22, -.14);
    step(4.55, side, low, .25, .14, .05);
    step(5, across, across, -.14, .32, -.21);
    step(5.5, out, out, -.29, .19);
    step(6, fan, fan, -.19, .06, .18);
    step(6.8, fan, fan, .18, .11, .1);
    step(7.6, low, low, 0, .35, -.4);
    step(8, curl, low, .16, .2, -.26);
    step(8.48, high, fan, .04, .08, .09, .15, .6);
    step(9.15, fan, fan, -.18, 0, .04, .7, 1.55);
    step(9.92, side, low, -.28, 0, -.17, 1, 2.05);
    step(10.7, side, low, -.21, 0, -.08, 1, 1.82);
    step(11.8, side, low, -.18, 0, -.12, 1, 1.98);
    step(12.16, curl, low, -.12, 0, -.23, 1, 1.81);
    step(13, curl, low, -.18, 0, -.12, 1, 1.96);
    step(14, curl, low, -.18, 0, -.18, 1, 1.85);
    return { name: "pacu", priority: "Action", loop: false, length: 14 * beat, keyframes };
  }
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
