/** BlockRig extra. Probe FFmpeg on this machine for the selected output size. */
export function streamEncoder(width: number, height: number): "h264_nvenc" | "libx264";
/** BlockRig extra. A single ordered capture request, with exclusive shot ends. */
export function streamShots(options: {
  shots: readonly { start: number; end: number; file: string }[];
  fps: number;
  imageFormat?: "jpeg" | "png";
  encoder?: "h264_nvenc" | "libx264";
  capture: (request: {
    frames: number[];
    outputDir: null;
    imageFormat: "jpeg" | "png";
    onFrameBuffer: (buffer: Uint8Array, frame: number) => Promise<void>;
  }) => Promise<unknown>;
}): Promise<void>;
