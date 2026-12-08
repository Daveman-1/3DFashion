import * as THREE from "three";
import type { FabricType, GarmentColorway } from "@atelier3d/shared";

interface FabricMaterialEntry {
  material: THREE.MeshPhysicalMaterial;
  textures: THREE.Texture[];
}

const materialCache = new Map<string, FabricMaterialEntry>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(
    clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean,
    16
  );
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return a < 1
    ? `rgba(${c(r)},${c(g)},${c(b)},${a})`
    : `rgb(${c(r)},${c(g)},${c(b)})`;
}

function createKenteAlbedoCanvas(colorway: GarmentColorway): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const primary = colorway.primaryHex;
  const secondary = colorway.secondaryHex ?? "#eab308";
  const accent = colorway.accentHex ?? "#c23b22";

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  // Geometric stepped Kente/Ankara jacquard blocks
  const cell = 32;
  const palette = [primary, secondary, accent, "#0d9488", "#18181b", "#fef3c7"];
  for (let row = 0; row < size / cell; row++) {
    for (let col = 0; col < size / cell; col++) {
      const band = Math.floor(row / 2) % 4;
      const diag = (row + col) % 6;
      const mirror = Math.abs((col % 8) - 4);
      let fill = primary;

      if (band === 0) {
        fill = diag % 2 === 0 ? secondary : diag === 3 ? accent : primary;
      } else if (band === 1) {
        fill = mirror <= 1 ? accent : mirror === 2 ? secondary : primary;
      } else if (band === 2) {
        fill = (row + col * 2) % 3 === 0 ? palette[3] : secondary;
      } else {
        fill = col % 2 === row % 2 ? primary : palette[4];
      }

      ctx.fillStyle = fill;
      ctx.fillRect(col * cell, row * cell, cell, cell);

      // Stepped diamond motif inside accent cells
      if ((row + col) % 3 === 0) {
        ctx.fillStyle = (row + col) % 2 === 0 ? secondary : accent;
        ctx.beginPath();
        const cx = col * cell + cell / 2;
        const cy = row * cell + cell / 2;
        ctx.moveTo(cx, cy - cell * 0.36);
        ctx.lineTo(cx + cell * 0.36, cy);
        ctx.lineTo(cx, cy + cell * 0.36);
        ctx.lineTo(cx - cell * 0.36, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Fine horizontal & vertical woven thread lines for authentic hand-loomed texture
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (let y = 0; y < size; y += 4) {
    ctx.fillRect(0, y, size, 1);
  }
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let x = 0; x < size; x += 6) {
    ctx.fillRect(x, 0, 1, size);
  }

  return canvas;
}

function createWovenAlbedoCanvas(
  fabricType: FabricType,
  colorway: GarmentColorway
): HTMLCanvasElement {
  if (colorway.pattern === "kente" || fabricType === "kente-jacquard") {
    return createKenteAlbedoCanvas(colorway);
  }

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const [r, g, b] = hexToRgb(colorway.primaryHex);
  ctx.fillStyle = colorway.primaryHex;
  ctx.fillRect(0, 0, size, size);

  if (fabricType === "selvedge-denim") {
    // Diagonal indigo twill with ecru weft flecks
    ctx.strokeStyle = rgbStr(r + 24, g + 28, b + 36, 0.24);
    ctx.lineWidth = 1.5;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(245, 240, 228, 0.08)";
    for (let y = 0; y < size; y += 5) {
      for (let x = (y * 3) % 11; x < size; x += 13) {
        ctx.fillRect(x, y, 4, 1);
      }
    }
  } else if (fabricType === "belgian-linen") {
    // Organic cross-hatch flax slub weave
    for (let y = 0; y < size; y += 4) {
      const shade = ((y * 17) % 18) - 9;
      ctx.fillStyle = rgbStr(r + shade, g + shade, b + shade, 0.35);
      ctx.fillRect(0, y, size, 2);
    }
    for (let x = 0; x < size; x += 5) {
      const shade = ((x * 23) % 16) - 8;
      ctx.fillStyle = rgbStr(r + shade, g + shade, b + shade, 0.25);
      ctx.fillRect(x, 0, 2, size);
    }
  } else if (fabricType === "wool-twill") {
    // Fine diagonal worsted twill
    ctx.strokeStyle = rgbStr(r + 16, g + 16, b + 16, 0.14);
    ctx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    if (colorway.pattern === "pinstripe") {
      ctx.fillStyle = colorway.secondaryHex ?? "rgba(255,255,255,0.22)";
      for (let x = 16; x < size; x += 32) {
        ctx.fillRect(x, 0, 2, size);
      }
    }
  } else if (fabricType === "nappa-leather") {
    // Subtle pebbled lambskin tone variation
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        const n = Math.sin(x * 0.37 + y * 0.51) * 9;
        ctx.fillStyle = rgbStr(r + n, g + n, b + n, 0.45);
        ctx.beginPath();
        ctx.arc(x + ((y % 16) === 0 ? 0 : 4), y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (fabricType === "silk-satin") {
    // Soft luminous satin luster bands
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, rgbStr(r + 14, g + 12, b + 10, 0.16));
    grad.addColorStop(0.5, rgbStr(r - 10, g - 10, b - 10, 0.1));
    grad.addColorStop(1, rgbStr(r + 14, g + 12, b + 10, 0.16));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else {
    // Cotton poplin tight micro-weave
    ctx.fillStyle = rgbStr(r - 8, g - 8, b - 8, 0.12);
    for (let y = 0; y < size; y += 4) ctx.fillRect(0, y, size, 1);
    for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 1, size);
  }

  return canvas;
}

function createFabricBumpCanvas(fabricType: FabricType): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  if (fabricType === "nappa-leather") {
    for (let y = 0; y < size; y += 6) {
      for (let x = 0; x < size; x += 6) {
        const v = 115 + Math.round(Math.sin(x * 0.7 + y * 0.9) * 32);
        ctx.fillStyle = rgbStr(v, v, v);
        ctx.beginPath();
        ctx.arc(x + ((y % 12) === 0 ? 0 : 3), y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (fabricType === "selvedge-denim" || fabricType === "wool-twill") {
    ctx.strokeStyle = "#a6a6a6";
    ctx.lineWidth = 1.5;
    for (let i = -size; i < size * 2; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
  } else {
    // Fine woven thread cross-grain
    ctx.fillStyle = "#9e9e9e";
    for (let y = 0; y < size; y += 3) ctx.fillRect(0, y, size, 1);
    ctx.fillStyle = "#686868";
    for (let x = 0; x < size; x += 3) ctx.fillRect(x, 0, 1, size);
  }

  return canvas;
}

export function getFabricPhysicalMaterial(
  fabricType: FabricType,
  colorway: GarmentColorway
): THREE.MeshPhysicalMaterial {
  const cacheKey = `${fabricType}:${colorway.id}:${colorway.primaryHex}:${colorway.pattern ?? "solid"}`;
  const existing = materialCache.get(cacheKey);
  if (existing) return existing.material;

  const albedoCanvas = createWovenAlbedoCanvas(fabricType, colorway);
  const bumpCanvas = createFabricBumpCanvas(fabricType);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(
    colorway.pattern === "kente" ? 2.4 : 3.5,
    colorway.pattern === "kente" ? 3.2 : 3.5
  );

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);

  const propsByFabric: Record<
    FabricType,
    {
      roughness: number;
      metalness: number;
      sheen: number;
      sheenRoughness: number;
      clearcoat: number;
      bumpScale: number;
    }
  > = {
    "kente-jacquard": {
      roughness: 0.68,
      metalness: 0.04,
      sheen: 0.45,
      sheenRoughness: 0.55,
      clearcoat: 0.0,
      bumpScale: 0.008,
    },
    "silk-satin": {
      roughness: 0.34,
      metalness: 0.05,
      sheen: 0.85,
      sheenRoughness: 0.28,
      clearcoat: 0.14,
      bumpScale: 0.0025,
    },
    "wool-twill": {
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.72,
      clearcoat: 0.0,
      bumpScale: 0.007,
    },
    "selvedge-denim": {
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.25,
      sheenRoughness: 0.82,
      clearcoat: 0.0,
      bumpScale: 0.0095,
    },
    "belgian-linen": {
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.3,
      sheenRoughness: 0.78,
      clearcoat: 0.0,
      bumpScale: 0.008,
    },
    "nappa-leather": {
      roughness: 0.42,
      metalness: 0.06,
      sheen: 0.2,
      sheenRoughness: 0.45,
      clearcoat: 0.24,
      bumpScale: 0.006,
    },
    "cotton-poplin": {
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.32,
      sheenRoughness: 0.68,
      clearcoat: 0.0,
      bumpScale: 0.004,
    },
  };

  const p = propsByFabric[fabricType];
  const material = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: p.bumpScale,
    roughness: p.roughness,
    metalness: p.metalness,
    sheen: p.sheen,
    sheenRoughness: p.sheenRoughness,
    sheenColor: new THREE.Color(colorway.secondaryHex ?? "#ffffff"),
    clearcoat: p.clearcoat,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
    envMapIntensity: 0.7,
  });

  materialCache.set(cacheKey, { material, textures: [map, bumpMap] });
  return material;
}

const photoMaterialCache = new Map<string, THREE.MeshPhysicalMaterial>();

/**
 * Loads a clean studio garment photograph, extracts a pure seamless cloth textile patch
 * (avoiding background voids, inner linings, and armhole gaps), and mirror-tiles it
 * onto the conformal 3D garment mesh while preserving fabric PBR sheen & bump.
 */
export function getPhotoGarmentMaterial(
  imageUrl: string | undefined,
  fabricType: FabricType,
  colorway: GarmentColorway,
  isPrimaryColorway: boolean
): THREE.MeshPhysicalMaterial {
  const baseMat = getFabricPhysicalMaterial(fabricType, colorway);
  if (!imageUrl || !isPrimaryColorway || typeof window === "undefined") {
    return baseMat;
  }

  const key = `${imageUrl}:${fabricType}:${colorway.id}:v2`;
  const cached = photoMaterialCache.get(key);
  if (cached) return cached;

  const mat = baseMat.clone();
  photoMaterialCache.set(key, mat);

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const size = 512;
    const raw = document.createElement("canvas");
    raw.width = size;
    raw.height = size;
    const rCtx = raw.getContext("2d", { willReadFrequently: true });
    if (!rCtx) return;
    rCtx.drawImage(img, 0, 0, size, size);
    const d = rCtx.getImageData(0, 0, size, size).data;

    // Sample corner studio backdrop RGB
    const corners = [0, (size - 1) * 4, (size - 1) * size * 4, (size * size - 1) * 4];
    let bgR = 0,
      bgG = 0,
      bgB = 0;
    for (const cIdx of corners) {
      bgR += d[cIdx];
      bgG += d[cIdx + 1];
      bgB += d[cIdx + 2];
    }
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;

    const isBgPixel = (idx: number) => {
      const dr = d[idx] - bgR;
      const dg = d[idx + 1] - bgG;
      const db = d[idx + 2] - bgB;
      return dr * dr + dg * dg + db * db < 28 * 28;
    };

    const [targetR, targetG, targetB] = hexToRgb(colorway.primaryHex);

    // Candidate safe cloth windows inside front product photography:
    // Avoid center V-neck/fly lining (0.45..0.55 on tops) and avoid outer sleeve gaps (<0.30 or >0.70)
    const candidates: Array<[number, number, number, number]> = [
      [0.33, 0.50, 0.11, 0.22], // Left lower torso / skirt panel
      [0.56, 0.50, 0.11, 0.22], // Right lower torso / skirt panel
      [0.35, 0.36, 0.10, 0.22], // Thigh / trouser leg panel
      [0.42, 0.58, 0.16, 0.20], // Lower bodice / front dress center
    ];

    let bestBox: [number, number, number, number] | null = null;
    let bestScore = Infinity;

    for (const [nx, ny, nw, nh] of candidates) {
      const x0 = Math.round(nx * size);
      const y0 = Math.round(ny * size);
      const w = Math.round(nw * size);
      const h = Math.round(nh * size);

      let bgHits = 0;
      let sumR = 0,
        sumG = 0,
        sumB = 0;
      let count = 0;

      for (let y = y0; y < y0 + h; y += 2) {
        for (let x = x0; x < x0 + w; x += 2) {
          const idx = (y * size + x) * 4;
          if (isBgPixel(idx)) bgHits++;
          sumR += d[idx];
          sumG += d[idx + 1];
          sumB += d[idx + 2];
          count++;
        }
      }

      // Skip patches containing any studio background pixels
      if (bgHits > count * 0.04) continue;
      const avgR = sumR / count;
      const avgG = sumG / count;
      const avgB = sumB / count;
      const colorDist = Math.hypot(avgR - targetR, avgG - targetG, avgB - targetB);
      if (colorDist < bestScore) {
        bestScore = colorDist;
        bestBox = [x0, y0, w, h];
      }
    }

    if (!bestBox || bestScore > 125) return;

    const [sx, sy, sw, sh] = bestBox;
    const tileSize = 128;
    const out = document.createElement("canvas");
    out.width = tileSize * 2;
    out.height = tileSize * 2;
    const oCtx = out.getContext("2d");
    if (!oCtx) return;

    // 2x2 mirrored tile eliminates seams across UV repeat boundaries
    oCtx.drawImage(raw, sx, sy, sw, sh, 0, 0, tileSize, tileSize);
    oCtx.save();
    oCtx.translate(tileSize * 2, 0);
    oCtx.scale(-1, 1);
    oCtx.drawImage(raw, sx, sy, sw, sh, 0, 0, tileSize, tileSize);
    oCtx.restore();
    oCtx.save();
    oCtx.translate(0, tileSize * 2);
    oCtx.scale(1, -1);
    oCtx.drawImage(raw, sx, sy, sw, sh, 0, 0, tileSize, tileSize);
    oCtx.restore();
    oCtx.save();
    oCtx.translate(tileSize * 2, tileSize * 2);
    oCtx.scale(-1, -1);
    oCtx.drawImage(raw, sx, sy, sw, sh, 0, 0, tileSize, tileSize);
    oCtx.restore();

    const photoTex = new THREE.CanvasTexture(out);
    photoTex.colorSpace = THREE.SRGBColorSpace;
    photoTex.wrapS = THREE.RepeatWrapping;
    photoTex.wrapT = THREE.RepeatWrapping;
    photoTex.repeat.set(1.6, 1.8);
    photoTex.needsUpdate = true;

    mat.map = photoTex;
    mat.needsUpdate = true;
  };
  img.src = imageUrl;

  return mat;
}
