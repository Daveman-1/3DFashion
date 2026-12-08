import * as THREE from "three";

interface CachedTextureSource {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  baseSkinRgb: [number, number, number];
}

const sourceCache = new WeakMap<THREE.Texture, CachedTextureSource>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(
    clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean,
    16
  );
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a soft [0..1] skin probability mask in YCbCr chrominance space
 * so clothing, eyes, lips, and background remain untouched while skin shifts cleanly.
 */
function skinMaskWeight(r: number, g: number, b: number): number {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

  if (y < 28) return 0;

  // Exclude magenta/pink/purple/blue fabric (where B > G) and pure neutral white/gray
  if (b > g + 4) return 0;
  if (r - b < 10) return 0;

  const cbW = smoothstep(70, 84, cb) * (1 - smoothstep(124, 136, cb));
  const crW = smoothstep(126, 136, cr) * (1 - smoothstep(172, 184, cr));
  const warmGuard = r > g - 2 && r > b + 8 ? 1 : 0;
  return cbW * crW * warmGuard;
}

function extractSource(texture: THREE.Texture): CachedTextureSource | null {
  const cached = sourceCache.get(texture);
  if (cached) return cached;

  const img = texture.image as
    | HTMLImageElement
    | HTMLCanvasElement
    | ImageBitmap
    | undefined;
  if (!img) return null;

  const width =
    "naturalWidth" in img ? img.naturalWidth || img.width : img.width;
  const height =
    "naturalHeight" in img ? img.naturalHeight || img.height : img.height;
  if (!width || !height) return null;

  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const w = Math.max(16, Math.round(width * scale));
  const h = Math.max(16, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const pixels = imgData.data;

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let weightSum = 0;

  for (let i = 0; i < pixels.length; i += 16) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const wMask = skinMaskWeight(r, g, b);
    if (wMask > 0.35) {
      sumR += r * wMask;
      sumG += g * wMask;
      sumB += b * wMask;
      weightSum += wMask;
    }
  }

  const baseSkinRgb: [number, number, number] =
    weightSum > 20
      ? [sumR / weightSum, sumG / weightSum, sumB / weightSum]
      : [210, 170, 145];

  const entry: CachedTextureSource = { width: w, height: h, pixels, baseSkinRgb };
  sourceCache.set(texture, entry);
  return entry;
}

/**
 * Produces a 2D canvas with skin pixels graded toward `skinToneHex`
 * (or unmodified original pixels if `skinToneHex` is null).
 */
export function createSkinGradedCanvas(
  originalTexture: THREE.Texture,
  skinToneHex: string | null
): HTMLCanvasElement | null {
  const src = extractSource(originalTexture);
  if (!src) return null;

  const canvas = document.createElement("canvas");
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const out = ctx.createImageData(src.width, src.height);
  const dst = out.data;
  const pixels = src.pixels;

  if (!skinToneHex) {
    dst.set(pixels);
    ctx.putImageData(out, 0, 0);
    return canvas;
  }

  const [targetR, targetG, targetB] = hexToRgb(skinToneHex);
  const [baseR, baseG, baseB] = src.baseSkinRgb;

  const ratioR = Math.max(0.24, Math.min(1.6, targetR / Math.max(20, baseR)));
  const ratioG = Math.max(0.18, Math.min(1.6, targetG / Math.max(20, baseG)));
  const ratioB = Math.max(0.15, Math.min(1.6, targetB / Math.max(20, baseB)));

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];

    const mask = skinMaskWeight(r, g, b);
    if (mask > 0.02) {
      const nr = Math.min(255, r * ratioR);
      const ng = Math.min(255, g * ratioG);
      const nb = Math.min(255, b * ratioB);

      dst[i] = Math.round(r + (nr - r) * mask);
      dst[i + 1] = Math.round(g + (ng - g) * mask);
      dst[i + 2] = Math.round(b + (nb - b) * mask);
    } else {
      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
    }
    dst[i + 3] = a;
  }

  ctx.putImageData(out, 0, 0);
  return canvas;
}

export function createSkinGradedTexture(
  originalTexture: THREE.Texture,
  skinToneHex: string
): THREE.CanvasTexture | null {
  const canvas = createSkinGradedCanvas(originalTexture, skinToneHex);
  if (!canvas) return null;

  const graded = new THREE.CanvasTexture(canvas);
  graded.colorSpace = THREE.SRGBColorSpace;
  graded.flipY = originalTexture.flipY;
  graded.wrapS = originalTexture.wrapS;
  graded.wrapT = originalTexture.wrapT;
  graded.anisotropy = originalTexture.anisotropy;
  graded.needsUpdate = true;
  return graded;
}
