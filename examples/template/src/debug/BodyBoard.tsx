import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BODY_STYLES, styledPerson, refineView, type BodyStyle } from "../cast/characters";
import { useRobloxCast, type RobloxCast } from "../cast/roblox";
import { idle } from "../cast/clips";
import { act, place } from "../direction/performance";

const cards: { style: BodyStyle; title: string; detail: string; color: string }[] = [
  { style: "peach", title: "Peach", detail: "Pink twin tails", color: "#ed84a4" },
  { style: "skater", title: "Skater", detail: "Denim hoodie", color: "#95cdff" },
  { style: "pop", title: "Pop", detail: "Purple flames", color: "#c4acff" },
  { style: "midnight", title: "Midnight", detail: "Black boots", color: "#94e0d3" },
  { style: "ace", title: "Ace", detail: "Silver chain", color: "#ffc17a" },
];

function Models({ rb }: { rb: RobloxCast }) {
  const { camera } = useThree();
  camera.position.set(0, 3.45, 180);
  camera.rotation.set(0, 0, 0);
  camera.updateMatrixWorld();
  const cast = useMemo(() => cards.map(c => styledPerson(rb, c.style)), [rb]);
  const { fps } = useVideoConfig(), frame = useCurrentFrame(), t = frame / fps;
  const turn = Math.max(0, Math.min(1, (t - 1) / 3.5));
  return <>
    <hemisphereLight args={["#fff9f7", "#eccddd", 1.8]} />
    <directionalLight position={[-4, 7, 6]} intensity={2.15} />
    <directionalLight position={[3, 5, -4]} intensity={2.8} color="#dfeaff" />
    {cast.map((p, i) => {
      const angle = (2 - i) * .13 + Math.PI * (1 - Math.cos(turn * Math.PI));
      place(p, (i - 2) * 4.8, 0, angle);
      act(p, [{ clip: idle }], t + i * .45, BODY_STYLES[cards[i].style].face);
      const joint = (bone: string, x: number, y: number, z: number) => p.rig.nudgeJoint(bone, x, y, z);
      if (p.name === "peach") {
        joint("Neck", .05, -.12, -.18);
        joint("RightUpperArm", .55, 0, .18);
        joint("RightLowerArm", 1.62, 0, -.32);
        joint("LeftLowerArm", .35, 0, 0);
      } else if (p.name === "skater") {
        joint("UpperTorso", 0, .17, -.06);
        joint("Neck", .02, -.19, .04);
        joint("LeftLowerArm", .54, 0, .3);
      } else if (p.name === "pop") {
        joint("Neck", .06, .09, .13);
        joint("LeftUpperArm", .52, 0, -.10);
        joint("LeftLowerArm", 1.85, 0, .45);
      } else if (p.name === "midnight") {
        joint("UpperTorso", 0, -.20, .045);
        joint("Neck", .02, .24, -.09);
        joint("RightUpperArm", -.3, 0, -.15);
        joint("LeftUpperArm", -.12, 0, .16);
      } else {
        joint("UpperTorso", 0, -.16, 0);
        joint("Neck", -.06, .2, 0);
        joint("LeftLowerArm", .32, 0, .06);
      }
      refineView(p, camera, frame);
      return <primitive key={p.name} object={p.rig.object} />;
    })}
  </>;
}

/** Each column spans 4.8 studs. Keep all feet on one baseline so height differences are visible. */
export function BodyBoard() {
  const rb = useRobloxCast(true);
  return <AbsoluteFill style={{ background: "#161521", fontFamily: "Arial, sans-serif", color: "#f8f7ff" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "32px 42px" }}>
      <b style={{ fontSize: 56, letterSpacing: -2 }}>Classic Roblox lineup</b>
      <b style={{ fontSize: 24, letterSpacing: 5, color: "#ccc9e2" }}>BLOCKRIG  /  R15</b>
    </div>
    <div style={{ display: "flex", padding: "0 20px" }}>
      {cards.map(({ style, title, detail, color }, i) =>
        <div key={style} style={{ flex: 1, margin: "0 9px", height: 728, borderRadius: 32, overflow: "hidden",
          background: `radial-gradient(ellipse at 50% 68%, #ffffff77, transparent 72%), ${color}`, color: "#171726", position: "relative" }}>
          <b style={{ position: "absolute", left: 26, top: 18, fontSize: 28, opacity: .65 }}>0{i + 1}</b>
          <div style={{ position: "absolute", left: "12%", width: "76%", top: 531, height: 48,
            background: "radial-gradient(ellipse, #23133155, transparent 70%)" }} />
          <div style={{ position: "absolute", bottom: 0, width: "100%", height: 128, background: "#ffffff66", textAlign: "center" }}>
            <div style={{ fontWeight: 800, fontSize: 44, paddingTop: 13, letterSpacing: -1 }}>{title}</div>
            <div style={{ fontSize: 25, paddingTop: 4 }}>{detail}</div>
          </div>
        </div>)}
    </div>
    {rb && <div style={{ position: "absolute", left: 20, top: 10 }}>
      <ThreeCanvas width={1960} height={784} dpr={1} gl={{ alpha: true, antialias: true, outputColorSpace: THREE.SRGBColorSpace }}
        camera={{ position: [0, 3.45, 180], fov: 2 * Math.atan(4.8 / 180) * 180 / Math.PI }}>
        <Models rb={rb} />
      </ThreeCanvas>
    </div>}
  </AbsoluteFill>;
}
