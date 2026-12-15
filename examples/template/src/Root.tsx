// Compositions: the video, plus debug tools (see src/debug/Labs.tsx). Shot plays one shot of the video with
// the debug overlay: choose it with input props { "shot": "s04" } in Studio, or `--props` on the CLI.
import { Composition, Folder, Sequence } from "remotion";
import { Video, type VideoProps } from "./Video";
import { T, FPS, WIDTH, HEIGHT, TOTAL_FRAMES } from "./story";
import { Mika } from "./debug/Mika";
import { BodyBoard } from "./debug/BodyBoard";
import { PhysicsLab } from "./debug/PhysicsLab";
import { FACE_BOARD_FRAMES, FaceBoard, Lineup, PresetLineup, PoseLab, MaterialBoard, WeatherLab, POSE_SECONDS, WEATHER_SECONDS, WEATHER_PRESET_COUNT, MapLab, MAP_SECONDS, PlanLab } from "./debug/Labs";
import { ALL } from "./cast/clips";
import { Sandbox, SANDBOX_DEFAULTS } from "./debug/Sandbox";

type ShotProps = { shot: string; debug: boolean };
const ShotView: React.FC<ShotProps> = ({ shot, debug }) => {
  const s = T.byId(shot) ?? T.SHOTS[0];
  return <Sequence from={-s.startFrame}><Video debug={debug} /></Sequence>;
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Story" component={Video} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ debug: false } as VideoProps} />
    <Folder name="Debug">
      <Composition id="PhysicsLab" component={PhysicsLab} durationInFrames={810} fps={30} width={1280} height={800} />
      <Composition id="Shot" component={ShotView} fps={FPS} width={WIDTH} height={HEIGHT} durationInFrames={1}
        defaultProps={{ shot: T.SHOTS[0].id, debug: true } as ShotProps}
        calculateMetadata={({ props }) => { const s = T.byId(props.shot) ?? T.SHOTS[0]; return { durationInFrames: Math.max(1, s.endFrame - s.startFrame) }; }} />
      <Composition id="Sandbox" component={Sandbox} durationInFrames={FPS * 30} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={SANDBOX_DEFAULTS} />
      <Composition id="FaceBoard" component={FaceBoard} durationInFrames={FACE_BOARD_FRAMES} fps={FPS} width={1920} height={620} defaultProps={{ roblox: true }} />
      <Composition id="Mika" component={Mika} durationInFrames={120} fps={30} width={1080} height={1350} />
      <Composition id="BodyBoard" component={BodyBoard} durationInFrames={FPS * 5} fps={FPS} width={2000} height={892} />
      <Composition id="Lineup" component={Lineup} durationInFrames={FPS * 4} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="PresetLineup" component={PresetLineup} durationInFrames={FPS * 4} fps={FPS} width={1920} height={1080} defaultProps={{ roblox: true }} />
      <Composition id="PoseLab" component={PoseLab} durationInFrames={Math.round(FPS * POSE_SECONDS * Object.keys(ALL).length)} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="MaterialBoard" component={MaterialBoard} durationInFrames={1} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="WeatherLab" component={WeatherLab} durationInFrames={Math.round(FPS * WEATHER_SECONDS * WEATHER_PRESET_COUNT)} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="MapLab" component={MapLab} durationInFrames={FPS * MAP_SECONDS * 3} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ roblox: true }} />
      <Composition id="PlanLab" component={PlanLab} durationInFrames={2} fps={FPS} width={WIDTH} height={HEIGHT} defaultProps={{ roblox: false }} />
    </Folder>
  </>
);
