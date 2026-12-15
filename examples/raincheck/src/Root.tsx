import { Composition } from "remotion";
import { T } from "./story";
import { RainCheck } from "./RainCheck";

export const RemotionRoot = () => <Composition id="Story" component={RainCheck}
  durationInFrames={T.TOTAL_FRAMES} fps={T.FPS} width={T.WIDTH} height={T.HEIGHT}
  defaultProps={{collide:false}} />;
