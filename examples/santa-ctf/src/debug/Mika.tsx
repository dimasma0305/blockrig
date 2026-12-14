import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { styledPerson, refineView } from "../cast/characters";
import { useRobloxCast, type RobloxCast } from "../cast/roblox";
import { Rooftop } from "./Rooftop";
import { idle } from "../cast/clips";
import { act, place } from "../direction/performance";

const ease = (a: number, b: number, t: number) => {
  const k = THREE.MathUtils.clamp((t-a)/(b-a), 0, 1);
  return k*k*(3-2*k);
};

function Portrait({ rb }: { rb: RobloxCast }) {
  const { camera } = useThree();
  const frame = useCurrentFrame(), t = frame / useVideoConfig().fps;
  const p = useMemo(() => styledPerson(rb, "mika"), [rb]);
  const close = ease(.55,1.7,t) - ease(2.9,4,t);
  const shy = ease(1.22,1.77,t) - ease(2.33,2.67,t);
  const wave = 1 - ease(.34,.85,t) + ease(2.51,2.98,t);
  const turn = Math.sin(t*Math.PI/2);
  const face = frame < 24 ? "happy" : frame < 45 ? "pout" : frame < 76 ? "embarrassed" : frame < 103 ? "laugh" : "happy";
  place(p, 0, 0, .24);
  act(p, [{ clip: idle }], t, face);
  const n = (joint: string, x: number, y: number, z: number) => p.rig.nudgeJoint(joint,x,y,z);
  n("UpperTorso", -.04-.11*shy,.19*turn,.025);
  n("Neck", .05-.1*shy, -.2-.18*turn,-.12-.11*shy+.07*turn);
  n("RightUpperArm", .22+.35*shy, 0, .1 + 1.12*wave);
  n("RightLowerArm", .12+1.47*shy+1.66*wave, .4*wave, -.36*shy + wave*(.32*Math.cos(4*Math.PI*t)-.21));
  n("LeftUpperArm", -.12+.58*shy+.13*turn, 0, -.09);
  n("LeftLowerArm", .22+1.24*shy,0,.36*shy);
  n("LeftUpperLeg", .03, .15, -.068);
  n("RightUpperLeg", -.03,-.11, .048);
  camera.position.set(1.3*turn, 3.25+1.32*close, 12.2 - 5.1*close);
  camera.lookAt(0, 3+1.44*close, 0);
  camera.updateMatrixWorld();
  refineView(p, camera, frame);
  return <>
    <hemisphereLight args={["#fff5fb", "#ffc1dc", 1.26]} />
    <directionalLight position={[4, 7, 6]} color="#fff3dc" intensity={2.15} />
    <directionalLight position={[-3, 4, -4]} color="#ffd3c8" intensity={5.1} />
    <Rooftop t={t}/>
    <primitive object={p.rig.object} />
  </>;
}

export function Mika() {
  const rb = useRobloxCast(true);
  const { width, height } = useVideoConfig();
  return <AbsoluteFill style={{ background: "linear-gradient(#8976d6,#fec0d6 58%,#ffedcb)" }}>
    {rb && <ThreeCanvas width={width} height={height} dpr={1}
      gl={{ alpha: true, antialias: true, outputColorSpace: THREE.SRGBColorSpace }}
      camera={{ position: [0,3,12], fov: 34 }}>
      <Portrait rb={rb}/>
    </ThreeCanvas>}
  </AbsoluteFill>;
}
