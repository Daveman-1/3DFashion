import * as THREE from "three";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

/**
 * Canonical facial control points pairing MediaPipe 478-landmark indices
 * with exact normalized UV coordinates (top-left origin) on the shared
 * Rocketbox head UV layout (identical across female-base, male-base,
 * female-studio, and male-studio).
 */
interface ControlPoint {
  mpIndex: number;
  u: number;
  v: number;
}

const CONTROL_POINTS: ControlPoint[] = [
  // 0–4: Forehead & temples
  { mpIndex: 10, u: 0.5, v: 0.165 },   // 0: forehead top center
  { mpIndex: 109, u: 0.425, v: 0.175 }, // 1: forehead left-mid
  { mpIndex: 338, u: 0.575, v: 0.175 }, // 2: forehead right-mid
  { mpIndex: 67, u: 0.36, v: 0.2 },     // 3: forehead left-outer
  { mpIndex: 297, u: 0.64, v: 0.2 },    // 4: forehead right-outer

  // 5–10: Eyebrows
  { mpIndex: 70, u: 0.382, v: 0.258 },  // 5: left brow outer
  { mpIndex: 105, u: 0.428, v: 0.244 }, // 6: left brow arch
  { mpIndex: 107, u: 0.474, v: 0.254 }, // 7: left brow inner
  { mpIndex: 336, u: 0.526, v: 0.254 }, // 8: right brow inner
  { mpIndex: 334, u: 0.572, v: 0.244 }, // 9: right brow arch
  { mpIndex: 300, u: 0.618, v: 0.258 }, // 10: right brow outer

  // 11–18: Eye socket outer rims (inner socket triangles are skipped to preserve 3D eyes)
  { mpIndex: 33, u: 0.398, v: 0.283 },  // 11: left eye outer corner
  { mpIndex: 159, u: 0.432, v: 0.266 }, // 12: left eye top lid
  { mpIndex: 133, u: 0.465, v: 0.282 }, // 13: left eye inner corner
  { mpIndex: 145, u: 0.432, v: 0.298 }, // 14: left eye bottom lid
  { mpIndex: 362, u: 0.535, v: 0.282 }, // 15: right eye inner corner
  { mpIndex: 386, u: 0.568, v: 0.266 }, // 16: right eye top lid
  { mpIndex: 263, u: 0.602, v: 0.283 }, // 17: right eye outer corner
  { mpIndex: 374, u: 0.568, v: 0.298 }, // 18: right eye bottom lid

  // 19–23: Nose bridge, tip, wings, subnasale
  { mpIndex: 168, u: 0.5, v: 0.278 },   // 19: glabella / nose bridge
  { mpIndex: 1, u: 0.5, v: 0.338 },     // 20: nose tip
  { mpIndex: 98, u: 0.464, v: 0.352 },  // 21: left nostril wing
  { mpIndex: 327, u: 0.536, v: 0.352 }, // 22: right nostril wing
  { mpIndex: 2, u: 0.5, v: 0.362 },     // 23: subnasale

  // 24–27: Mouth / lips
  { mpIndex: 61, u: 0.446, v: 0.404 },  // 24: left mouth corner
  { mpIndex: 0, u: 0.5, v: 0.388 },     // 25: upper lip center
  { mpIndex: 291, u: 0.554, v: 0.404 }, // 26: right mouth corner
  { mpIndex: 17, u: 0.5, v: 0.422 },    // 27: lower lip center

  // 28–34: Cheeks, jawline, and chin
  { mpIndex: 234, u: 0.322, v: 0.325 }, // 28: left cheekbone
  { mpIndex: 454, u: 0.678, v: 0.325 }, // 29: right cheekbone
  { mpIndex: 172, u: 0.345, v: 0.425 }, // 30: left jaw angle
  { mpIndex: 149, u: 0.415, v: 0.478 }, // 31: left lower jaw
  { mpIndex: 152, u: 0.5, v: 0.496 },   // 32: chin center
  { mpIndex: 378, u: 0.585, v: 0.478 }, // 33: right lower jaw
  { mpIndex: 397, u: 0.655, v: 0.425 }, // 34: right jaw angle
];

/**
 * Clean non-overlapping facial triangulation over CONTROL_POINTS.
 * Eye-socket interiors (11-12-13-14 and 15-16-17-18) are intentionally omitted
 * so the 3D eyelids and rotating eyeballs render naturally.
 */
const FACE_TRIANGLES: [number, number, number][] = [
  // Forehead band
  [0, 1, 7],
  [0, 7, 8],
  [0, 8, 2],
  [1, 3, 6],
  [1, 6, 7],
  [3, 5, 6],
  [2, 8, 9],
  [2, 9, 4],
  [4, 9, 10],

  // Brow to eye upper rim & glabella
  [5, 11, 12],
  [5, 12, 6],
  [6, 12, 13],
  [6, 13, 7],
  [7, 13, 19],
  [7, 19, 8],
  [8, 19, 15],
  [8, 15, 9],
  [9, 15, 16],
  [9, 16, 10],
  [10, 16, 17],

  // Temples & cheeks outer
  [3, 28, 5],
  [5, 28, 11],
  [4, 10, 29],
  [10, 17, 29],

  // Nose & mid-face
  [13, 14, 21],
  [13, 21, 19],
  [19, 21, 20],
  [19, 20, 22],
  [19, 22, 15],
  [15, 22, 18],
  [21, 23, 20],
  [20, 23, 22],

  // Under-eye & upper cheeks
  [11, 28, 14],
  [28, 30, 14],
  [14, 30, 24],
  [14, 24, 21],
  [17, 18, 29],
  [29, 18, 34],
  [18, 22, 26],
  [18, 26, 34],

  // Philtrum & lips
  [21, 24, 25],
  [21, 25, 23],
  [23, 25, 22],
  [22, 25, 26],
  [24, 27, 25],
  [25, 27, 26],

  // Lower cheeks, jawline, chin
  [30, 31, 24],
  [24, 31, 27],
  [31, 32, 27],
  [27, 32, 33],
  [27, 33, 26],
  [26, 33, 34],
];

// Outer silhouette polygon for smooth feathered alpha blending into the 3D head skin
const OUTER_CONTOUR_INDICES = [
  0, 1, 3, 28, 30, 31, 32, 33, 34, 29, 4, 2,
];

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  // Expand destination triangle by ~0.75px outward from its centroid to eliminate hairline seams
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const expand = (x: number, y: number): [number, number] => {
    const vx = x - cx;
    const vy = y - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [x + (vx / len) * 0.75, y + (vy / len) * 0.75];
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  const denom = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1);
  if (Math.abs(denom) < 1e-3) return;

  const a = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) / denom;
  const b = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) / denom;
  const c = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) / denom;
  const d = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) / denom;
  const e =
    (dx0 * (sx1 * sy2 - sx2 * sy1) +
      dx1 * (sx2 * sy0 - sx0 * sy2) +
      dx2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;
  const f =
    (dy0 * (sx1 * sy2 - sx2 * sy1) +
      dy1 * (sx2 * sy0 - sx0 * sy2) +
      dy2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(
    clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean,
    16
  );
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Projects the user's actual face from their photo onto the 3D avatar's head UV
 * texture using MediaPipe 478 landmarks, with feathered edge blending, hair tinting,
 * and optional iris tinting.
 */
export async function createFaceProjectedHeadTexture(options: {
  baseHeadCanvas: HTMLCanvasElement;
  flipY: boolean;
  wrapS: THREE.Wrapping;
  wrapT: THREE.Wrapping;
  anisotropy: number;
  photoDataUrl: string;
  faceLandmarks: NormalizedLandmark[];
  hairColorHex: string | null;
  eyeColorHex?: string | null;
}): Promise<THREE.CanvasTexture | null> {
  const {
    baseHeadCanvas,
    flipY,
    wrapS,
    wrapT,
    anisotropy,
    photoDataUrl,
    faceLandmarks,
    hairColorHex,
    eyeColorHex,
  } = options;

  if (faceLandmarks.length < 460) return null;

  const userImg = await loadImageElement(photoDataUrl);
  const srcW = userImg.naturalWidth || userImg.width;
  const srcH = userImg.naturalHeight || userImg.height;
  if (!srcW || !srcH) return null;

  const dstW = baseHeadCanvas.width;
  const dstH = baseHeadCanvas.height;

  // 1. Copy graded base head texture as our seamless skin/ears/neck canvas
  const outCanvas = document.createElement("canvas");
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const outCtx = outCanvas.getContext("2d", { willReadFrequently: true });
  if (!outCtx) return null;
  outCtx.drawImage(baseHeadCanvas, 0, 0);

  // 2. Optionally grade the scalp & bun hair regions toward the user's detected hair tone
  if (hairColorHex) {
    applyHairTintToHeadCanvas(outCtx, dstW, dstH, hairColorHex);
  }

  // 3. Warp user's actual facial features onto a separate layer using 35-point triangulation
  const warpCanvas = document.createElement("canvas");
  warpCanvas.width = dstW;
  warpCanvas.height = dstH;
  const warpCtx = warpCanvas.getContext("2d");
  if (!warpCtx) return null;

  // Slight horizontal flip safety: MediaPipe landmarks match the image coordinate space directly
  const srcPts = CONTROL_POINTS.map((cp) => {
    const lm = faceLandmarks[cp.mpIndex];
    return { x: lm.x * srcW, y: lm.y * srcH };
  });
  const dstPts = CONTROL_POINTS.map((cp) => ({
    x: cp.u * dstW,
    y: cp.v * dstH,
  }));

  for (const [i0, i1, i2] of FACE_TRIANGLES) {
    const s0 = srcPts[i0];
    const s1 = srcPts[i1];
    const s2 = srcPts[i2];
    const d0 = dstPts[i0];
    const d1 = dstPts[i1];
    const d2 = dstPts[i2];

    drawTexturedTriangle(
      warpCtx,
      userImg,
      s0.x,
      s0.y,
      s1.x,
      s1.y,
      s2.x,
      s2.y,
      d0.x,
      d0.y,
      d1.x,
      d1.y,
      d2.x,
      d2.y
    );
  }

  // 4. Create a soft feathered inner-face mask so borders melt seamlessly into the 3D head
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = dstW;
  maskCanvas.height = dstH;
  const maskCtx = maskCanvas.getContext("2d");
  if (!maskCtx) return null;

  maskCtx.filter = `blur(${Math.round(dstW * 0.018)}px)`;
  maskCtx.fillStyle = "#ffffff";
  maskCtx.beginPath();
  // Shrink polygon slightly inward before blurring so blur fades cleanly before outer triangle edges
  const faceCenterX = 0.5 * dstW;
  const faceCenterY = 0.34 * dstH;
  OUTER_CONTOUR_INDICES.forEach((ptIdx, idx) => {
    const pt = dstPts[ptIdx];
    const ix = faceCenterX + (pt.x - faceCenterX) * 0.9;
    const iy = faceCenterY + (pt.y - faceCenterY) * 0.9;
    if (idx === 0) maskCtx.moveTo(ix, iy);
    else maskCtx.lineTo(ix, iy);
  });
  maskCtx.closePath();
  maskCtx.fill();

  // Punch soft holes over the 3D eye sockets so eyelids/eyeballs never get covered
  maskCtx.globalCompositeOperation = "destination-out";
  maskCtx.filter = `blur(${Math.round(dstW * 0.005)}px)`;
  maskCtx.beginPath();
  maskCtx.ellipse(
    0.432 * dstW,
    0.281 * dstH,
    0.03 * dstW,
    0.015 * dstH,
    0,
    0,
    Math.PI * 2
  );
  maskCtx.ellipse(
    0.568 * dstW,
    0.281 * dstH,
    0.03 * dstW,
    0.015 * dstH,
    0,
    0,
    Math.PI * 2
  );
  maskCtx.fill();

  // Apply mask to warped face layer
  warpCtx.globalCompositeOperation = "destination-in";
  warpCtx.drawImage(maskCanvas, 0, 0);

  // 5. Composite user's warped face onto the graded 3D head texture
  outCtx.save();
  outCtx.globalCompositeOperation = "source-over";
  outCtx.globalAlpha = 0.94;
  outCtx.drawImage(warpCanvas, 0, 0);
  outCtx.restore();

  // 6. Optional subtle eyeball iris tint on the Rocketbox iris circle at (0.264, 0.931)
  if (eyeColorHex) {
    outCtx.save();
    outCtx.globalCompositeOperation = "color";
    outCtx.globalAlpha = 0.65;
    outCtx.fillStyle = eyeColorHex;
    outCtx.beginPath();
    outCtx.arc(0.264 * dstW, 0.931 * dstH, 0.022 * dstW, 0, Math.PI * 2);
    outCtx.fill();
    outCtx.restore();
  }

  const texture = new THREE.CanvasTexture(outCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = flipY;
  texture.wrapS = wrapS;
  texture.wrapT = wrapT;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Tints scalp & bun hair regions in the Rocketbox head UV atlas toward the user's hair color
 * while preserving hair strand micro-contrast.
 */
export function applyHairTintToHeadCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hairColorHex: string
) {
  const [tr, tg, tb] = hexToRgb(hairColorHex);
  const targetLuma = 0.299 * tr + 0.587 * tg + 0.114 * tb;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;

      // Determine whether pixel lies in scalp/side hair or bottom-right bun/ponytail UV zone
      const inTopScalp =
        v < 0.24 && (v < 0.13 || Math.abs(u - 0.5) > 0.19 - (0.24 - v) * 0.45);
      const inSideHair = v >= 0.15 && v < 0.39 && (u < 0.24 || u > 0.76);
      const inBunZone = v > 0.65 && u > 0.48;

      if (!inTopScalp && !inSideHair && !inBunZone) continue;

      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      // Skip pure black UV padding background
      if (luma < 14) continue;

      // Preserve strand detail by modulating luminance around base hair brightness
      const detail = Math.max(0.45, Math.min(1.65, luma / 115));
      const nr = Math.min(255, tr * detail * 0.92 + (targetLuma < 50 ? 6 : 0));
      const ng = Math.min(255, tg * detail * 0.92 + (targetLuma < 50 ? 5 : 0));
      const nb = Math.min(255, tb * detail * 0.92 + (targetLuma < 50 ? 5 : 0));

      const blend = 0.78;
      data[idx] = Math.round(r + (nr - r) * blend);
      data[idx + 1] = Math.round(g + (ng - g) * blend);
      data[idx + 2] = Math.round(b + (nb - b) * blend);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}
