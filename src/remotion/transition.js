/** BlockRig extra. Render an active transitionAt sample as a single overlay. */
export function transitionStyle(sample) {
  const { kind, amount, colour, progress } = sample;
  const style = { pointerEvents: "none", background: colour ?? "#10152c", opacity: amount };
  const cover = 1 - Math.abs(2 * progress - 1);
  if (kind === "blink" || kind === "wipe") style.opacity = cover > 0 ? amount / cover : 0;
  if (kind === "flare") {
    const x = 35 + progress * 30;
    style.background = `radial-gradient(ellipse at ${x}% 40%, #fffefa 8%, ${colour ?? "#ffdaa1"} 48%, #8471c9 104%)`;
  } else if (kind === "blink") {
    // Both lids meet at the centre of the frame.
    const y = 50 * cover, arc = 14 * cover * (1 - cover);
    style.clipPath = `polygon(0 0,100% 0,100% ${y}%,50% ${y-arc}%,0 ${y}%,0 ${100-y}%,50% ${100-y+arc}%,100% ${100-y}%,100% 100%,0 100%)`;
  } else if (kind === "wipe") {
    // The leading edge exits before the trailing edge uncovers the new scene.
    const x = 240 * (progress < .5 ? progress : progress - .5) - 10;
    style.clipPath = progress < .5
      ? `polygon(0 0,${x+10}% 0,${x-10}% 100%,0 100%)`
      : `polygon(${x+10}% 0,100% 0,100% 100%,${x-10}% 100%)`;
  }
  return style;
}
