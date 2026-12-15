// Original clothing, drawn in code on Roblox's classic 585x559 Shirt/Pants template (BlockRig composites them
// onto the body like Roblox does). Every face gets light-to-dark shading and a fabric grain so nothing reads flat.
import { TEMPLATE, TEMPLATE_SIZE } from "blockrig";
import { rng } from "blockrig/video";

type Rect = [number, number, number, number];
type Faces = Record<"U" | "D" | "F" | "B" | "L" | "R", Rect>;
const [TW, TH] = TEMPLATE_SIZE as [number, number];
const T = TEMPLATE as unknown as Record<"Torso" | "RightLimb" | "LeftLimb", Faces>;
const SIDES = ["F", "B", "L", "R"] as const;
const LIMBS = [T.RightLimb, T.LeftLimb];

function sheet(paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = TW; c.height = TH;
  const g = c.getContext("2d")!; paint(g); return c;
}
// fill part of a face (from..to of its height) with a colour, shaded top-light to bottom-dark, with grain
function cloth(g: CanvasRenderingContext2D, [x, y, w, h]: Rect, colour: string, from = 0, to = 1, seed = 1) {
  const y0 = y + h * from, hh = h * (to - from);
  g.fillStyle = colour; g.fillRect(x, y0, w, hh);
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, "rgba(255,255,255,0.10)"); grad.addColorStop(0.5, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,0.22)");
  g.fillStyle = grad; g.fillRect(x, y0, w, hh);
  const r = rng(seed + x * 7 + y);
  for (let i = 0; i < (w * hh) / 18; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)"; g.fillRect(x + r() * w, y0 + r() * hh, 1.2, 1.2); }
}
const band = (g: CanvasRenderingContext2D, [x, y, w, h]: Rect, colour: string, from: number, to: number, ribs = false) => {
  g.fillStyle = colour; g.fillRect(x, y + h * from, w, h * (to - from));
  if (ribs) { g.fillStyle = "rgba(0,0,0,0.18)"; for (let i = x + 2; i < x + w; i += 4) g.fillRect(i, y + h * from, 1.4, h * (to - from)); }
};
const seam = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, colour = "rgba(0,0,0,0.35)", width = 1.5, dash = [4, 3]) => {
  g.save(); g.strokeStyle = colour; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore();
};
const text = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, colour: string, font = "800 SIZEpx 'Consolas', monospace") => {
  g.save(); g.font = font.replace("SIZE", String(size)); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = colour; g.fillText(s, x, y); g.restore();
};

// Original matching pieces on Roblox's classic clothing layout.
// https://create.roblox.com/docs/reference/engine/classes/Shirt#ShirtTemplate
// https://create.roblox.com/docs/reference/engine/classes/Pants#PantsTemplate
export function mikaUniform() {
  const knit = "#b19ade", trim = "#493668", milk = "#fff5f3", ribbon = "#ee4773";
  const shirt = sheet(g => {
    for (const f of Object.values(T.Torso)) cloth(g, f, knit);
    for (const f of SIDES) {
      band(g, T.Torso[f], "#8972b9", .86, .95, true);
      band(g, T.Torso[f], trim, .95, 1);
      for (const limb of LIMBS) {
        cloth(g, limb.U, knit);
        const face = limb[f];
        cloth(g, face, knit, 0, .84);
        band(g, face, milk, .66, .84, true);
        for (const y of [.69, .77]) band(g, face, trim, y, y + .023);
      }
    }
    band(g, T.Torso.B, trim, 0, .32);
    band(g, T.Torso.B, milk, .26, .28);
    const [x,y,w] = T.Torso.F;
    g.save(); g.translate(x+w/2,y);
    function patch(fill: string, ...points: number[]) {
      g.beginPath();
      for (let j=0; j<points.length; j+=2) g.lineTo(points[j], points[j+1]);
      g.closePath(); g.fillStyle=fill; g.fill();
    }
    seam(g,0,53,0,111,"#7864a2",2,[]);
    for (const row of [76,94]) {
      g.fillStyle=trim; g.beginPath(); g.arc(0,row,4,0,7); g.fill();
      g.fillStyle="#ffdb82"; g.beginPath(); g.arc(0,row-1,2.6,0,7); g.fill();
    }
    patch(trim,-61,0, 61,0, 0,58);
    patch(milk,-54,0,54,0,0,49);
    patch(trim,-48,0,48,0,0,44);
    patch(milk,-34,0,34,0,0,36);
    for (let side=0; side<2; side++) {
      g.scale(-1,1);
      patch("#b12554",1,39,16,43,24,72,12,67,5,74);
      patch(ribbon,2,39,14,43,19,66,11,62,7,66);
      patch("#ad2451",0,36,30,25,33,47,29,56,0,46);
      patch(ribbon,0,36,29,24,31,44,27,52,0,44);
      patch("#ff9dbb",3,38,26,30,18,38);
      patch("#ca3158",2,41,25,45,17,40);
    }
    patch("#ffca6e",0,29,10,40,0,51,-10,40);
    patch("#fff6cb",0,33,6,40,0,47,-6,40);
    g.restore();
  });
  const pants = sheet(g => {
    for (const limb of LIMBS) {
      cloth(g, limb.U, trim);
      for (const face of SIDES) {
        const rect = limb[face], [x,y,w,h] = rect;
        cloth(g,rect,milk);
        band(g,rect,"#b59ad8",.48,.51);
        band(g,rect,"#b59ad8",.54,.55);
        cloth(g,rect,trim,0,.44);
        for (let i=0; i<w; i+=16) {
          const pleat=g.createLinearGradient(x+i,y,x+i+16,y);
          pleat.addColorStop(0,"#251e42"); pleat.addColorStop(.32,"#675186"); pleat.addColorStop(1,trim);
          g.fillStyle=pleat; g.fillRect(x+i,y,16,h*.44);
        }
        band(g,rect,"#e6d1ff",.38,.395);
      }
    }
    boots(g,"#3c264a",.83);
  });
  return { shirt, pants };
}

// ---- shirts ----
export function hoodie(base: string, accent: string, logo = "{ }", seed = 1, back = "") {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.8, seed + 3); band(g, L[s], shade(base, -0.25), 0.73, 0.8, true); } cloth(g, L.U, base); }
    const [fx, fy, fw, fh] = T.Torso.F;
    band(g, T.Torso.F, shade(base, -0.25), 0.9, 1, true);
    // kangaroo pocket and drawstrings
    g.fillStyle = shade(base, -0.12); g.beginPath(); g.moveTo(fx + 22, fy + fh * 0.88); g.lineTo(fx + 32, fy + fh * 0.62); g.lineTo(fx + fw - 32, fy + fh * 0.62); g.lineTo(fx + fw - 22, fy + fh * 0.88); g.closePath(); g.fill();
    seam(g, fx + 32, fy + fh * 0.62, fx + fw - 32, fy + fh * 0.62);
    g.strokeStyle = "#f1f1f1"; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx + fw / 2 + s * 12, fy + 4); g.lineTo(fx + fw / 2 + s * 14, fy + 40); g.stroke(); g.fillStyle = "#cfcfcf"; g.fillRect(fx + fw / 2 + s * 14 - 2, fy + 40, 4, 7); }
    // hood round the neck, on the top and the back
    band(g, T.Torso.F, shade(base, -0.18), 0, 0.06); band(g, T.Torso.B, shade(base, -0.18), 0, 0.22); cloth(g, T.Torso.U, shade(base, -0.1));
    text(g, logo, fx + fw / 2, fy + 52, 30, accent);
    if (back) { const [bx, by, bw] = T.Torso.B; text(g, back, bx + bw / 2, by + 70, 26, accent); }
    seam(g, fx, fy + 8, fx + fw, fy + 8);
  });
}
export function teamJacket(base: string, accent: string, num: string, team = "0xDEAD", seed = 2) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) {
      for (const s of SIDES) { cloth(g, L[s], base, 0, 0.8, seed); band(g, L[s], shade(base, -0.3), 0.74, 0.8, true); }
      for (const s of ["L", "R"] as const) { const [x, y, w, h] = L[s]; g.fillStyle = accent; g.fillRect(x + w / 2 - 5, y, 10, h * 0.74); }
      cloth(g, L.U, accent);
    }
    const [fx, fy, fw, fh] = T.Torso.F;
    g.fillStyle = accent; g.beginPath(); g.moveTo(fx, fy + fh * 0.35); g.lineTo(fx + fw, fy + fh * 0.1); g.lineTo(fx + fw, fy + fh * 0.22); g.lineTo(fx, fy + fh * 0.47); g.fill();
    g.fillStyle = "#d8d8d8"; g.fillRect(fx + fw / 2 - 1.5, fy, 3, fh); // zip
    band(g, T.Torso.F, shade(base, -0.3), 0.9, 1, true);
    text(g, num, fx + fw * 0.75, fy + fh * 0.62, 22, "#ffffff");
    const [bx, by, bw, bh] = T.Torso.B; text(g, team, bx + bw / 2, by + 26, 18, accent); text(g, num, bx + bw / 2, by + bh * 0.58, 58, "#ffffff");
    band(g, T.Torso.F, accent, 0, 0.05); band(g, T.Torso.B, accent, 0, 0.05);
  });
}
export function chefJacket(seed = 3) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, "#f4f1ea", 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], "#f4f1ea", 0, 0.5, seed); band(g, L[s], "#e2ddd2", 0.42, 0.5); } cloth(g, L.U, "#f4f1ea"); } // rolled sleeves: forearms bare
    const [fx, fy, fw, fh] = T.Torso.F;
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { g.fillStyle = "#2b2b2b"; g.beginPath(); g.arc(fx + fw / 2 + s * 18, fy + 22 + i * 16, 3.4, 0, 7); g.fill(); }
    // checked apron over the belly and the back strings
    const ax = fx + 14, ay = fy + fh * 0.55, aw = fw - 28, ah = fh * 0.45;
    for (let i = 0; i < aw; i += 10) for (let j = 0; j < ah; j += 10) { g.fillStyle = ((i + j) / 10) % 2 ? "#c0392b" : "#f6e6e3"; g.fillRect(ax + i, ay + j, 10, 10); }
    g.fillStyle = "#c0392b"; g.fillRect(fx, ay - 4, fw, 6); band(g, T.Torso.B, "#c0392b", 0.55, 0.6);
  });
}
export function uniformShirt(tie: string, seed = 4) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, "#f5f7fb", 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], "#f5f7fb", 0, 0.3, seed); band(g, L[s], "#dde3ee", 0.26, 0.3); } cloth(g, L.U, "#f5f7fb"); } // short sleeves
    const [fx, fy, fw, fh] = T.Torso.F;
    g.fillStyle = tie; g.beginPath(); g.moveTo(fx + fw / 2 - 7, fy + 10); g.lineTo(fx + fw / 2 + 7, fy + 10); g.lineTo(fx + fw / 2 + 9, fy + fh * 0.6); g.lineTo(fx + fw / 2, fy + fh * 0.68); g.lineTo(fx + fw / 2 - 9, fy + fh * 0.6); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(fx + fw / 2 - 26, fy); g.lineTo(fx + fw / 2, fy + 14); g.lineTo(fx + fw / 2 + 26, fy); g.fill(); // collar
    g.fillStyle = "#2e5aac"; g.fillRect(fx + 18, fy + 26, 22, 18); text(g, "S", fx + 29, fy + 35, 12, "#ffd166"); // school badge
  });
}
export function tee(base: string, print: string, seed = 5) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.32, seed); band(g, L[s], shade(base, -0.2), 0.28, 0.32); } cloth(g, L.U, base); }
    const [fx, fy, fw] = T.Torso.F; text(g, print, fx + fw / 2, fy + 58, print.length > 4 ? 20 : 34, shade(base, 0.6));
    band(g, T.Torso.F, shade(base, -0.2), 0, 0.04);
  });
}

// ---- shirts for the character presets (blockrig/video CHARACTER_PRESETS; src/cast/presets.ts) ----
/** A cropped top: the belly shows the skin under it (the Shirt template is left clear there), short sleeves. */
export function crop(base: string, accent = "#ffffff", seed = 9) {
  return sheet((g) => {
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0, 0.62, seed);
    cloth(g, T.Torso.U, base);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.26, seed); band(g, L[s], accent, 0.22, 0.26); } cloth(g, L.U, base); }
    for (const s of SIDES) band(g, T.Torso[s], accent, 0.57, 0.62, true);
    const [fx, fy, fw] = T.Torso.F; g.fillStyle = accent; g.beginPath(); g.moveTo(fx + fw / 2 - 20, fy); g.lineTo(fx + fw / 2, fy + 18); g.lineTo(fx + fw / 2 + 20, fy); g.fill(); // v-neck
  });
}
/** An open jacket over a hoodie or tee (`inner`), with a print on the inner shirt. */
export function jacket(base: string, inner = "#ffffff", print = "", seed = 10) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.8, seed); band(g, L[s], shade(base, -0.25), 0.74, 0.8); } cloth(g, L.U, base); }
    const [fx, fy, fw, fh] = T.Torso.F;
    cloth(g, [fx + fw * 0.3, fy, fw * 0.4, fh], inner, 0, 1, seed + 1);
    if (print) text(g, print, fx + fw / 2, fy + fh * 0.42, 22, shade(inner, -0.6));
    for (const s of [0.3, 0.7]) seam(g, fx + fw * s, fy, fx + fw * s, fy + fh, "rgba(255,255,255,0.55)", 2, []);
    for (const s of [-1, 1]) { g.fillStyle = shade(base, -0.2); g.fillRect(fx + fw / 2 + s * fw * 0.32 - 9, fy + fh * 0.6, 18, 16); } // pockets
    band(g, T.Torso.F, shade(base, -0.25), 0.92, 1); band(g, T.Torso.B, shade(base, -0.25), 0.92, 1);
    g.fillStyle = shade(base, 0.15); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx + fw / 2 + s * fw * 0.2, fy); g.lineTo(fx + fw / 2 + s * fw * 0.36, fy); g.lineTo(fx + fw / 2 + s * fw * 0.22, fy + 30); g.fill(); } // lapels
  });
}
/** A polo shirt: collar, placket and buttons, short sleeves. */
export function polo(base: string, accent = "#ffffff", seed = 11) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.3, seed); band(g, L[s], accent, 0.26, 0.3); } cloth(g, L.U, base); }
    const [fx, fy, fw] = T.Torso.F;
    g.fillStyle = accent; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx + fw / 2, fy + 4); g.lineTo(fx + fw / 2 + s * 30, fy); g.lineTo(fx + fw / 2 + s * 26, fy + 14); g.fill(); }
    g.fillStyle = shade(base, -0.2); g.fillRect(fx + fw / 2 - 5, fy + 4, 10, 34);
    for (let i = 0; i < 3; i++) { g.fillStyle = "#f2f2f2"; g.beginPath(); g.arc(fx + fw / 2, fy + 12 + i * 10, 2.4, 0, 7); g.fill(); }
    g.fillStyle = accent; g.fillRect(fx + fw * 0.7, fy + 34, 14, 10); // a little logo
  });
}
/** A buttoned cardigan over a shirt (`inner`), long sleeves, two pockets. */
export function cardigan(base: string, inner = "#ffffff", seed = 12) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.82, seed); band(g, L[s], shade(base, -0.2), 0.76, 0.82, true); } cloth(g, L.U, base); }
    const [fx, fy, fw, fh] = T.Torso.F;
    g.fillStyle = inner; g.beginPath(); g.moveTo(fx + fw / 2 - 22, fy); g.lineTo(fx + fw / 2 + 22, fy); g.lineTo(fx + fw / 2, fy + fh * 0.35); g.fill();
    seam(g, fx + fw / 2, fy + fh * 0.35, fx + fw / 2, fy + fh, "rgba(0,0,0,0.4)", 2, []);
    for (let i = 0; i < 4; i++) { g.fillStyle = shade(base, -0.45); g.beginPath(); g.arc(fx + fw / 2 + 6, fy + fh * 0.42 + i * 18, 3.4, 0, 7); g.fill(); }
    for (const s of [-1, 1]) { g.fillStyle = shade(base, -0.12); g.fillRect(fx + fw / 2 + s * 34 - 14, fy + fh * 0.66, 28, 22); }
    for (const s of SIDES) band(g, T.Torso[s], shade(base, -0.2), 0.9, 1, true);
  });
}
/** A baby's onesie top (use with onesiePants in the same colour). */
export function onesie(base: string, print = "", seed = 13) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.35, seed); band(g, L[s], "#ffffff", 0.3, 0.35); } cloth(g, L.U, base); }
    const [fx, fy, fw, fh] = T.Torso.F;
    g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(fx + fw / 2, fy + 6, 30, 12, 0, 0, 7); g.fill(); // round bib collar
    for (let i = 0; i < 3; i++) { g.fillStyle = shade(base, -0.35); g.beginPath(); g.arc(fx + fw / 2, fy + fh * 0.35 + i * 18, 3, 0, 7); g.fill(); }
    if (print) text(g, print, fx + fw * 0.72, fy + fh * 0.5, 26, "#ffffff");
  });
}
/** A superhero suit: full sleeves with gloves, a chest emblem in a diamond. */
export function suit(base: string, accent: string, emblem = "S", seed = 14) {
  return sheet((g) => {
    for (const f of Object.values(T.Torso)) cloth(g, f, base, 0, 1, seed);
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.72, seed); cloth(g, L[s], accent, 0.72, 1, seed); band(g, L[s], shade(accent, -0.25), 0.72, 0.76); } cloth(g, L.U, base); cloth(g, L.D, accent); }
    const [fx, fy, fw, fh] = T.Torso.F, cx = fx + fw / 2, cy = fy + fh * 0.4;
    g.fillStyle = accent; g.beginPath(); g.moveTo(cx, cy - 34); g.lineTo(cx + 40, cy); g.lineTo(cx, cy + 34); g.lineTo(cx - 40, cy); g.closePath(); g.fill();
    g.strokeStyle = shade(accent, 0.5); g.lineWidth = 4; g.stroke();
    text(g, emblem, cx, cy + 2, 36, base, "900 SIZEpx 'Arial Black', sans-serif");
    for (const s of [-1, 1]) { g.fillStyle = shade(base, 0.15); g.fillRect(cx + s * 52 - 3, fy, 6, fh * 0.8); } // muscle lines
  });
}

// ---- pants (legs use the limb rects; the torso's bottom is the belt line) ----
function shoes(g: CanvasRenderingContext2D, colour: string, stripe: string) {
  for (const L of LIMBS) {
    for (const s of SIDES) { cloth(g, L[s], colour, 0.86, 1); band(g, L[s], "#e9e9e9", 0.95, 1); }
    for (const s of ["L", "R"] as const) { const [x, y, w, h] = L[s]; g.strokeStyle = stripe; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 8, y + h * 0.93); g.quadraticCurveTo(x + w / 2, y + h * 0.86, x + w - 6, y + h * 0.89); g.stroke(); }
    cloth(g, L.D, "#e9e9e9");
  }
}
export function cargo(base: string, shoe = "#f2f2f2", stripe = "#00e5ff", seed = 6) {
  return sheet((g) => {
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.86, seed); band(g, L[s], shade(base, -0.25), 0.8, 0.86, true); } cloth(g, L.U, base); }
    for (const L of LIMBS) for (const s of ["L", "R"] as const) { const [x, y, w, h] = L[s]; g.fillStyle = shade(base, -0.12); g.fillRect(x + 8, y + h * 0.32, w - 16, h * 0.18); seam(g, x + 8, y + h * 0.32, x + w - 8, y + h * 0.32); }
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
    band(g, T.Torso.F, "#1d1d1d", 0.8, 0.84); band(g, T.Torso.B, "#1d1d1d", 0.8, 0.84);
    shoes(g, shoe, stripe);
  });
}
/** A null stripe pairs the trousers with winter boots. */
export function jeans(base = "#2f4f7f", shoe = "#f2f2f2", stripe: string | null = "#ff2e88", seed = 7) {
  return sheet((g) => {
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.86, seed); const [x, y, w, h] = L[s]; seam(g, x + w / 2, y, x + w / 2, y + h * 0.86, "rgba(230,180,90,0.55)", 1.2); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 6, y + h * 0.42, w - 12, h * 0.1); } cloth(g, L.U, base); }
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
    band(g, T.Torso.F, "#3d2b1f", 0.8, 0.84); band(g, T.Torso.B, "#3d2b1f", 0.8, 0.84);
    if (stripe === null) {
      boots(g, shoe, .74);
      for (const L of LIMBS) for (const s of SIDES) band(g, L[s], "#927383", .94, .96);
    }
    else shoes(g, shoe, stripe);
  });
}
export function shorts(base: string, sock = "#ffffff", shoe = "#222831", seed = 8) {
  return sheet((g) => {
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.3, seed); band(g, L[s], sock, 0.72, 0.86); } cloth(g, L.U, base); }
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
    shoes(g, shoe, "#ffd166");
  });
}

// ---- pants for the character presets ----
function boots(g: CanvasRenderingContext2D, colour: string, from = 0.84) {
  for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], colour, from, 1); band(g, L[s], shade(colour, -0.4), 0.96, 1); } cloth(g, L.D, shade(colour, -0.4)); }
}
/** A skirt over bare legs (or to the ankle with `long`), with shoes. */
export function skirt(base: string, shoe = "#1b1b1b", long = false, seed = 15) {
  return sheet((g) => {
    const to = long ? 0.8 : 0.34;
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, to, seed); band(g, L[s], shade(base, -0.3), to - 0.04, to); } cloth(g, L.U, base); }
    for (const L of LIMBS) for (const s of SIDES) { const [x, y, w, h] = L[s]; for (let i = 1; i < 4; i++) seam(g, x + (w * i) / 4, y, x + (w * i) / 4, y + h * to, "rgba(0,0,0,0.18)", 1.2, []); } // pleats
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
    band(g, T.Torso.F, shade(base, -0.35), 0.8, 0.84); band(g, T.Torso.B, shade(base, -0.35), 0.8, 0.84);
    boots(g, shoe, long ? 0.86 : 0.8);
  });
}
/** Plain trousers with a crease and dark shoes (khakis, slacks). */
export function slacks(base: string, shoe = "#3b2414", seed = 16) {
  return sheet((g) => {
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 0.88, seed); const [x, y, w, h] = L[s]; seam(g, x + w / 2, y + 4, x + w / 2, y + h * 0.88, "rgba(0,0,0,0.25)", 1.2, []); } cloth(g, L.U, base); }
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
    band(g, T.Torso.F, "#2b2b2b", 0.8, 0.84); band(g, T.Torso.B, "#2b2b2b", 0.8, 0.84);
    boots(g, shoe, 0.88);
  });
}
/** Superhero tights with tall boots and a belt. */
export function tights(base: string, boot: string, belt = "#ffd166", seed = 17) {
  return sheet((g) => {
    for (const L of LIMBS) { for (const s of SIDES) cloth(g, L[s], base, 0, 0.58, seed); cloth(g, L.U, base); }
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
    band(g, T.Torso.F, belt, 0.8, 0.86); band(g, T.Torso.B, belt, 0.8, 0.86); band(g, T.Torso.L, belt, 0.8, 0.86); band(g, T.Torso.R, belt, 0.8, 0.86);
    const [fx, fy, fw, fh] = T.Torso.F; g.fillStyle = shade(belt, -0.3); g.fillRect(fx + fw / 2 - 10, fy + fh * 0.8, 20, fh * 0.06); // buckle
    boots(g, boot, 0.58);
    for (const L of LIMBS) for (const s of SIDES) band(g, L[s], shade(boot, 0.25), 0.58, 0.62);
  });
}
/** The legs of a baby's onesie, with soft feet. */
export function onesiePants(base: string, seed = 18) {
  return sheet((g) => {
    for (const L of LIMBS) { for (const s of SIDES) { cloth(g, L[s], base, 0, 1, seed); band(g, L[s], "#ffffff", 0.86, 1); } cloth(g, L.U, base); cloth(g, L.D, "#ffffff"); }
    for (const s of SIDES) cloth(g, T.Torso[s], base, 0.8, 1, seed);
  });
}

/** lighten (+) or darken (-) a #rrggbb colour */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return "#" + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("");
}

export function winterCoat(){
  return sheet(g=>{
    for(const f of Object.values(T.Torso))cloth(g,f,"#cb1026");
    for(const key of SIDES){
      const f=T.Torso[key];
      band(g,f,"#fff5e7",0,.13,true);
      band(g,f,"#341525",.68,.83);
      band(g,f,"#fff5e7",.9,1,true);
    }
    // The shoulder and mitten ends have separate squares on the shirt template.
    // https://create.roblox.com/docs/avatar/classic-clothing
    for(const limb of LIMBS){
      cloth(g,limb.U,"#cf1025");
      cloth(g,limb.D,"#f9eddf");
      for(const side of SIDES){
        const f=limb[side];
        cloth(g,f,"#cf1025");
        band(g,f,"#fff3e8",.66,.83,true);
        cloth(g,f,"#f9eddf",.83,1);
      }
    }
    const [x,y,w,h]=T.Torso.F;
    g.fillStyle="#ffe9d6";g.fillRect(x+w/2-6,y,12,h*.67);
    for(const v of [.21,.39,.57]){
      g.fillStyle="#efaa28";g.beginPath();g.arc(x+w/2,y+h*v,5,0,7);g.fill();
    }
    g.strokeStyle="#ffdb72";g.lineWidth=4;g.strokeRect(x+w/2-15,y+h*.68,30,h*.15);
  });
}
