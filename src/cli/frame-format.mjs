import { renderQuality } from "../video/lighting.js";

/** BlockRig extra. Keep the capture, frame lookup, ffmpeg sequence and cache on the same format. */
export function frameFormat(hq, quality) {
  if (quality !== undefined) renderQuality(quality); // validate before using the name in a path
  const pattern = hq ? /(\d+)\.png$/ : /(\d+)\.jpe?g$/;
  return {
    suffix: (quality ? "-" + quality : "") + (hq ? "-hq" : ""),
    capture: hq ? { imageFormat: "png" } : { imageFormat: "jpeg", jpegQuality: 95 },
    crf: hq ? 16 : 18,
    // PNG frames arrive as RGB. Convert to limited-range HD video and identify its matrix for players.
    colour: hq ? ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_range", "tv"] : [],
    frameIndex(name) {
      const match = pattern.exec(name);
      return match ? Number(match[1]) : undefined;
    },
  };
}
