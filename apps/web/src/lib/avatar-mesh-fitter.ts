import * as THREE from "three";
import type { AvatarGender, GarmentSilhouetteId } from "@atelier3d/shared";

const RADIAL_SECTORS = 72;
const BAND_COUNT = 72;

export interface TorsoSliceProfile {
  y: number;
  cx: number;
  cz: number;
  /** Surface radius at each radial angle sector (theta = s / RADIAL_SECTORS * 2PI, 0 = +Z front) */
  radii: Float32Array;
  halfWidthX: number;
  halfDepthZ: number;
}

export interface LimbSliceSample {
  y: number;
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export interface AvatarBodyProfile {
  heightMeters: number;
  isRigged: boolean;
  landmarks: {
    crotchY: number;
    hipY: number;
    waistY: number;
    armpitY: number;
    chestY: number;
    shoulderY: number;
    neckY: number;
    neckRx: number;
    neckRz: number;
    neckCx: number;
    neckCz: number;
    shoulderHalfW: number;
  };
  torsoSlices: TorsoSliceProfile[];
  lowerHullSlices: TorsoSliceProfile[];
  leftLeg: LimbSliceSample[];
  rightLeg: LimbSliceSample[];
  leftArm: LimbSliceSample[];
  rightArm: LimbSliceSample[];
}

interface Vec3Point {
  x: number;
  y: number;
  z: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Splits horizontal X-sorted points into disconnected body part clusters
 * whenever neighboring X distance exceeds `gapMeters`.
 */
function clusterByX(points: Vec3Point[], gapMeters = 0.024): Vec3Point[][] {
  if (points.length === 0) return [];
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const clusters: Vec3Point[][] = [];
  let cur: Vec3Point[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].x - sorted[i - 1].x > gapMeters) {
      if (cur.length >= 4) clusters.push(cur);
      cur = [sorted[i]];
    } else {
      cur.push(sorted[i]);
    }
  }
  if (cur.length >= 4) clusters.push(cur);
  return clusters;
}

/**
 * Above the crotch, a human torso never splits vertically down the sternum/belly.
 * If sparse vertices or a pectoral crease create two close central clusters near x = 0,
 * merge them into one unified Center Torso cluster while keeping detached Left/Right arms separate.
 */
function mergeTorsoCoreClusters(clusters: Vec3Point[][]): Vec3Point[][] {
  if (clusters.length <= 1) return clusters;
  const withBounds = clusters.map((pts) => ({ pts, b: clusterBounds(pts) }));
  const core: Vec3Point[] = [];
  const outer: Vec3Point[][] = [];

  for (const item of withBounds) {
    const crossesCenter = item.b.minX < 0.12 && item.b.maxX > -0.12;
    const isNarrowOuterArm =
      item.b.halfW < 0.095 &&
      (item.b.minX > 0.155 || item.b.maxX < -0.155);

    if (crossesCenter && !isNarrowOuterArm) {
      core.push(...item.pts);
    } else {
      outer.push(item.pts);
    }
  }

  if (core.length > 0) {
    const merged = [core, ...outer];
    merged.sort((a, b) => clusterBounds(a).cx - clusterBounds(b).cx);
    return merged;
  }
  return clusters;
}

function clusterBounds(pts: Vec3Point[]) {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity,
    sumX = 0,
    sumZ = 0;

  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    sumX += p.x;
    sumZ += p.z;
  }

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cx: sumX / pts.length,
    cz: sumZ / pts.length,
    halfW: (maxX - minX) * 0.5,
    halfD: (maxZ - minZ) * 0.5,
  };
}

/**
 * Computes a complete 360-degree radial outer surface contour for a cluster of vertices.
 * Guarantees every sector radius >= max radial vertex distance inside that sector.
 */
function buildRadialContour(y: number, pts: Vec3Point[]): TorsoSliceProfile {
  const b = clusterBounds(pts);
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const raw = new Float32Array(RADIAL_SECTORS);
  const hasSample = new Uint8Array(RADIAL_SECTORS);

  for (const p of pts) {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const r = Math.hypot(dx, dz);
    let theta = Math.atan2(dx, dz);
    if (theta < 0) theta += Math.PI * 2;
    const exactSector = (theta / (Math.PI * 2)) * RADIAL_SECTORS;
    const s0 = Math.floor(exactSector) % RADIAL_SECTORS;
    const s1 = (s0 + 1) % RADIAL_SECTORS;

    if (r > raw[s0]) {
      raw[s0] = r;
      hasSample[s0] = 1;
    }
    if (r > raw[s1]) {
      raw[s1] = r;
      hasSample[s1] = 1;
    }
  }

  const fallbackR = Math.max(0.05, Math.min(b.halfW, b.halfD));
  for (let s = 0; s < RADIAL_SECTORS; s++) {
    if (hasSample[s]) continue;
    let prev = s;
    let next = s;
    let pDist = 0;
    let nDist = 0;
    while (pDist < RADIAL_SECTORS && !hasSample[prev]) {
      prev = (prev - 1 + RADIAL_SECTORS) % RADIAL_SECTORS;
      pDist++;
    }
    while (nDist < RADIAL_SECTORS && !hasSample[next]) {
      next = (next + 1) % RADIAL_SECTORS;
      nDist++;
    }
    if (hasSample[prev] && hasSample[next]) {
      raw[s] = lerp(raw[prev], raw[next], pDist / Math.max(1, pDist + nDist));
    } else {
      raw[s] = fallbackR;
    }
  }

  const radii = new Float32Array(RADIAL_SECTORS);
  for (let s = 0; s < RADIAL_SECTORS; s++) {
    const prev = raw[(s - 1 + RADIAL_SECTORS) % RADIAL_SECTORS];
    const next = raw[(s + 1) % RADIAL_SECTORS];
    const smoothed = prev * 0.22 + raw[s] * 0.56 + next * 0.22;
    radii[s] = Math.max(raw[s], smoothed);
  }

  return {
    y,
    cx,
    cz,
    radii,
    halfWidthX: b.halfW,
    halfDepthZ: b.halfD,
  };
}

/**
 * Samples the actual 3D geometry of the currently loaded avatar scene so any
 * garment mesh wraps conformally around that exact person's body with zero clipping.
 */
export function extractAvatarBodyProfile(
  avatarRoot: THREE.Object3D,
  groundOffsetY: number,
  heightMeters: number,
  isRigged: boolean
): AvatarBodyProfile {
  avatarRoot.updateMatrixWorld(true);
  const allPts: Vec3Point[] = [];
  const tmp = new THREE.Vector3();

  avatarRoot.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const pos = mesh.geometry?.attributes?.position;
    if (!pos) return;

    const step = Math.max(1, Math.floor(pos.count / 32000));
    for (let i = 0; i < pos.count; i += step) {
      tmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      tmp.y += groundOffsetY;
      if (Number.isFinite(tmp.x) && Number.isFinite(tmp.y) && Number.isFinite(tmp.z)) {
        allPts.push({ x: tmp.x, y: tmp.y, z: tmp.z });
      }
    }
  });

  const H = Math.max(1.2, heightMeters);
  const bandHalfH = 0.024 * H;

  const bandPoints: Vec3Point[][] = [];
  const bandClusters: Vec3Point[][][] = [];
  const bandYs: number[] = [];

  for (let b = 0; b < BAND_COUNT; b++) {
    const y = lerp(0.03 * H, 0.96 * H, b / (BAND_COUNT - 1));
    bandYs.push(y);
    const pts = allPts.filter((p) => Math.abs(p.y - y) <= bandHalfH);
    bandPoints.push(pts);
    bandClusters.push(clusterByX(pts, 0.024));
  }

  // 1. Detect Neck Y & exact neck dimensions
  let neckY = 0.85 * H;
  let neckRx = 0.072;
  let neckRz = 0.072;
  let neckCx = 0;
  let neckCz = 0;
  let minNeckW = Infinity;

  for (let b = 0; b < BAND_COUNT; b++) {
    const y = bandYs[b];
    if (y < 0.74 * H || y > 0.91 * H) continue;
    const cs = mergeTorsoCoreClusters(bandClusters[b]);
    if (cs.length === 0) continue;
    const center = cs.reduce((best, c) =>
      Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
    );
    const cb = clusterBounds(center);
    const w = cb.halfW * 2;
    if (w > 0.06 && w < minNeckW) {
      minNeckW = w;
      neckY = y;
      neckRx = clamp(cb.halfW, 0.055, 0.095);
      neckRz = clamp(cb.halfD, 0.055, 0.095);
      neckCx = cb.cx;
      neckCz = cb.cz;
    }
  }

  // 2. Detect Shoulder Y & true shoulder width (at acromion/deltoid shelf just below neck)
  let shoulderY = neckY - 0.065 * H;
  let shoulderFullHalfW = 0.21;
  for (let b = BAND_COUNT - 1; b >= 0; b--) {
    const y = bandYs[b];
    if (y >= neckY - 0.035 || y < 0.65 * H) continue;
    const cs = mergeTorsoCoreClusters(bandClusters[b]);
    if (cs.length === 0) continue;
    const center = cs.reduce((best, c) =>
      Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
    );
    const cb = clusterBounds(center);
    if (cb.halfW >= 0.175) {
      shoulderY = y;
      shoulderFullHalfW = cb.halfW;
      break;
    }
  }

  // 3. Detect Crotch Y
  let crotchY = 0.45 * H;
  for (let b = BAND_COUNT - 1; b >= 0; b--) {
    const y = bandYs[b];
    if (y > 0.56 * H || y < 0.18 * H) continue;
    const legCands = bandClusters[b].filter((c) => Math.abs(clusterBounds(c).cx) < 0.25);
    if (legCands.length >= 2) {
      const left = legCands.find((c) => clusterBounds(c).cx < -0.015);
      const right = legCands.find((c) => clusterBounds(c).cx > 0.015);
      if (left && right) {
        crotchY = y + 0.018;
        break;
      }
    }
  }

  // Merge central torso fragments above crotch so sternum/abdominal gaps never split torso
  const torsoMergedClusters = bandClusters.map((cs, b) =>
    bandYs[b] > crotchY + 0.015 ? mergeTorsoCoreClusters(cs) : cs
  );

  // 4. Detect Armpit Y
  let armpitY = shoulderY - 0.19 * H;
  let armpitTorsoHalfW = 0.175;
  for (let b = BAND_COUNT - 1; b >= 0; b--) {
    const y = bandYs[b];
    if (y >= shoulderY - 0.04 || y <= crotchY + 0.08) continue;
    const cs = torsoMergedClusters[b];
    if (cs.length >= 3) {
      const center = cs.reduce((best, c) =>
        Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
      );
      const cb = clusterBounds(center);
      if (Math.abs(cb.cx) < 0.08 && cb.halfW >= 0.10) {
        armpitY = y;
        armpitTorsoHalfW = cb.halfW;
        break;
      }
    }
  }

  // 5. Detect Hip Y (Pass 1) then Waist Y strictly ABOVE Hip Y (Pass 2)
  let hipY = lerp(crotchY, armpitY, 0.36);
  let maxHipW = -Infinity;

  for (let b = 0; b < BAND_COUNT; b++) {
    const y = bandYs[b];
    if (y < crotchY + 0.03 || y > armpitY - 0.03) continue;
    const cs = torsoMergedClusters[b];
    if (cs.length === 0) continue;
    const center = cs.reduce((best, c) =>
      Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
    );
    const cb = clusterBounds(center);
    if (cb.halfW > maxHipW) {
      maxHipW = cb.halfW;
      hipY = y;
    }
  }

  let waistY = lerp(hipY, armpitY, 0.62);
  let minWaistW = Infinity;

  for (let b = 0; b < BAND_COUNT; b++) {
    const y = bandYs[b];
    if (y < hipY + 0.03 || y > armpitY + 0.02) continue;
    const cs = torsoMergedClusters[b];
    if (cs.length === 0) continue;
    const center = cs.reduce((best, c) =>
      Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
    );
    const cb = clusterBounds(center);
    if (cb.halfW < minWaistW) {
      minWaistW = cb.halfW;
      waistY = y;
    }
  }

  const chestY = lerp(armpitY, shoulderY, 0.52);
  const shoulderSeamHalfW = clamp(
    Math.min(shoulderFullHalfW * 0.9, armpitTorsoHalfW * 1.2),
    0.165,
    0.24
  );

  const torsoSlices: TorsoSliceProfile[] = [];
  const lowerHullSlices: TorsoSliceProfile[] = [];
  const leftLeg: LimbSliceSample[] = [];
  const rightLeg: LimbSliceSample[] = [];
  const leftArmRaw: LimbSliceSample[] = [];
  const rightArmRaw: LimbSliceSample[] = [];

  for (let b = 0; b < BAND_COUNT; b++) {
    const y = bandYs[b];
    const cs = torsoMergedClusters[b];

    if (y <= crotchY + 0.06) {
      const legPts = bandPoints[b].filter((p) => Math.abs(p.x) < 0.26);
      if (legPts.length >= 8) {
        lowerHullSlices.push(buildRadialContour(y, legPts));
      }
      const legCands = bandClusters[b].filter((c) => Math.abs(clusterBounds(c).cx) < 0.26);
      const lC = legCands.find((c) => clusterBounds(c).cx < -0.01);
      const rC = legCands.find((c) => clusterBounds(c).cx > 0.01);
      if (lC) {
        const lb = clusterBounds(lC);
        leftLeg.push({ y, x: lb.cx, z: lb.cz, rx: lb.halfW, rz: lb.halfD });
      }
      if (rC) {
        const rb = clusterBounds(rC);
        rightLeg.push({ y, x: rb.cx, z: rb.cz, rx: rb.halfW, rz: rb.halfD });
      }
    }

    if (y >= crotchY - 0.04 && y <= shoulderY + 0.03) {
      let torsoPts: Vec3Point[] = [];
      if (cs.length >= 3) {
        torsoPts = cs.reduce((best, c) =>
          Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
        );
      } else if (cs.length > 0) {
        const rawCenter = cs.reduce((best, c) =>
          Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
        );
        if (y > armpitY) {
          const t = clamp((y - armpitY) / Math.max(0.05, shoulderY - armpitY), 0, 1);
          const torsoHalfLimit = lerp(armpitTorsoHalfW * 1.06, shoulderSeamHalfW, t);
          torsoPts = rawCenter.filter((p) => Math.abs(p.x) <= torsoHalfLimit);
          if (torsoPts.length < 8) torsoPts = rawCenter;
        } else {
          torsoPts = rawCenter;
        }
      }

      if (torsoPts.length >= 8) {
        torsoSlices.push(buildRadialContour(y, torsoPts));
      }
    }

    if (y >= crotchY * 0.85 && y <= armpitY + 0.04 && cs.length >= 3) {
      const center = cs.reduce((best, c) =>
        Math.abs(clusterBounds(c).cx) < Math.abs(clusterBounds(best).cx) ? c : best
      );
      const leftC = cs.filter((c) => c !== center && clusterBounds(c).cx < -0.15);
      const rightC = cs.filter((c) => c !== center && clusterBounds(c).cx > 0.15);
      if (leftC.length > 0) {
        const lb = clusterBounds(leftC[0]);
        leftArmRaw.push({ y, x: lb.cx, z: lb.cz, rx: lb.halfW, rz: lb.halfD });
      }
      if (rightC.length > 0) {
        const rb = clusterBounds(rightC[rightC.length - 1]);
        rightArmRaw.push({ y, x: rb.cx, z: rb.cz, rx: rb.halfW, rz: rb.halfD });
      }
    }
  }

  // Synthesize anatomically proportioned arm paths tucked cleanly inside the shoulder socket
  const buildArmPath = (sign: number, raw: LimbSliceSample[]): LimbSliceSample[] => {
    const sorted = [...raw].sort((a, b) => b.y - a.y); // top-down
    const socketX = sign * Math.max(0.145, shoulderSeamHalfW * 0.84);
    const socketY = shoulderY - 0.055;

    if (sorted.length >= 2) {
      const topArm = sorted[0];
      const botArm = sorted[sorted.length - 1];
      const wristY = Math.min(botArm.y, hipY + 0.02);
      const dx = botArm.x - topArm.x;
      const dy = botArm.y - topArm.y;
      const slopeX = Math.abs(dy) > 0.05 ? clamp(dx / dy, -0.58, 0.58) : -sign * 0.25;

      const capRx = clamp(topArm.rx, 0.045, 0.068);
      const capRz = clamp(topArm.rz, 0.045, 0.07);
      const endRx = clamp(botArm.rx, 0.036, 0.058);
      const endRz = clamp(botArm.rz, 0.036, 0.058);

      return [
        { y: socketY - 0.01, x: socketX, z: topArm.z * 0.5, rx: capRx * 0.92, rz: capRz * 0.92 },
        { y: socketY + 0.005, x: sign * shoulderSeamHalfW * 1.03, z: topArm.z * 0.8, rx: capRx, rz: capRz },
        { y: topArm.y, x: topArm.x, z: topArm.z, rx: capRx, rz: capRz },
        { y: wristY, x: topArm.x + (wristY - topArm.y) * slopeX, z: botArm.z, rx: endRx, rz: endRz },
      ];
    }

    return [
      { y: socketY - 0.01, x: socketX, z: 0, rx: 0.054, rz: 0.056 },
      { y: socketY + 0.005, x: sign * shoulderSeamHalfW * 1.03, z: 0, rx: 0.058, rz: 0.06 },
      { y: armpitY - 0.04, x: sign * (shoulderSeamHalfW + 0.055), z: -0.005, rx: 0.054, rz: 0.056 },
      { y: hipY + 0.02, x: sign * (shoulderSeamHalfW + 0.12), z: 0.008, rx: 0.044, rz: 0.046 },
    ];
  };

  return {
    heightMeters: H,
    isRigged,
    landmarks: {
      crotchY,
      hipY,
      waistY,
      armpitY,
      chestY,
      shoulderY,
      neckY,
      neckRx,
      neckRz,
      neckCx,
      neckCz,
      shoulderHalfW: shoulderSeamHalfW,
    },
    torsoSlices,
    lowerHullSlices,
    leftLeg,
    rightLeg,
    leftArm: buildArmPath(-1, leftArmRaw),
    rightArm: buildArmPath(1, rightArmRaw),
  };
}

function sampleProfileAtY(
  slices: TorsoSliceProfile[],
  y: number,
  fallbackRx = 0.16,
  fallbackRz = 0.13
): { cx: number; cz: number; radii: Float32Array } {
  const out = new Float32Array(RADIAL_SECTORS);
  if (slices.length === 0) {
    for (let s = 0; s < RADIAL_SECTORS; s++) {
      const th = (s / RADIAL_SECTORS) * Math.PI * 2;
      out[s] = Math.hypot(Math.sin(th) * fallbackRx, Math.cos(th) * fallbackRz);
    }
    return { cx: 0, cz: 0, radii: out };
  }

  if (y <= slices[0].y) {
    out.set(slices[0].radii);
    return { cx: slices[0].cx, cz: slices[0].cz, radii: out };
  }
  const last = slices[slices.length - 1];
  if (y >= last.y) {
    out.set(last.radii);
    return { cx: last.cx, cz: last.cz, radii: out };
  }

  let idx = 0;
  while (idx < slices.length - 2 && slices[idx + 1].y < y) idx++;
  const a = slices[idx];
  const b = slices[idx + 1];
  const t = (y - a.y) / Math.max(0.0001, b.y - a.y);

  for (let s = 0; s < RADIAL_SECTORS; s++) {
    out[s] = lerp(a.radii[s], b.radii[s], t);
  }
  return {
    cx: lerp(a.cx, b.cx, t),
    cz: lerp(a.cz, b.cz, t),
    radii: out,
  };
}

function sampleLimbAtY(
  samples: LimbSliceSample[],
  y: number,
  fallbackSign: number
): LimbSliceSample {
  if (samples.length === 0) {
    return { y, x: fallbackSign * 0.095, z: -0.005, rx: 0.07, rz: 0.072 };
  }
  const sorted = samples[0].y <= samples[samples.length - 1].y ? samples : [...samples].reverse();
  if (y <= sorted[0].y) return { ...sorted[0], y };
  const last = sorted[sorted.length - 1];
  if (y >= last.y) return { ...last, y };

  let i = 0;
  while (i < sorted.length - 2 && sorted[i + 1].y < y) i++;
  const a = sorted[i];
  const b = sorted[i + 1];
  const t = (y - a.y) / Math.max(0.0001, b.y - a.y);
  return {
    y,
    x: lerp(a.x, b.x, t),
    z: lerp(a.z, b.z, t),
    rx: lerp(a.rx, b.rx, t),
    rz: lerp(a.rz, b.rz, t),
  };
}

interface FittedClothRing {
  y: number;
  cx: number;
  cz: number;
  radii: Float32Array;
  foldAmp: number;
  foldFreq: number;
}

/**
 * Lofts a conformal 3D garment mesh with smooth tiled/woven UVs so patterned jacquard,
 * denim, wool, and silk textures wrap evenly across front, sides, and back without distortions.
 */
function buildConformalLoftedCloth(
  rings: FittedClothRing[],
  options: {
    openingAtRow?: (t: number) => number;
    openingCenterAngle?: number;
    asymmetricStrap?: boolean;
  } = {}
): THREE.BufferGeometry {
  const segs = RADIAL_SECTORS;
  const rows = rings.length;
  const openingCenter = options.openingCenterAngle ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const ring = rings[r];
    const t = rows > 1 ? r / (rows - 1) : 0;
    const halfOpen = options.openingAtRow ? options.openingAtRow(t) : 0;

    const startAngle = openingCenter + halfOpen;
    const sweep = Math.max(0.4, Math.PI * 2 - halfOpen * 2);

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = startAngle + u * sweep;
      const normTheta = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const exactIdx = (normTheta / (Math.PI * 2)) * RADIAL_SECTORS;
      const i0 = Math.floor(exactIdx) % RADIAL_SECTORS;
      const i1 = (i0 + 1) % RADIAL_SECTORS;
      const frac = exactIdx - Math.floor(exactIdx);
      const baseR = lerp(ring.radii[i0], ring.radii[i1], frac);

      const fold =
        Math.sin(theta * ring.foldFreq + t * 2.4) * ring.foldAmp +
        Math.cos(theta * (ring.foldFreq * 0.5) - t * 1.6) * (ring.foldAmp * 0.4);
      const finalR = baseR + Math.max(-0.0015, fold);

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let y = ring.y;
      if (options.asymmetricStrap && t > 0.84) {
        const diag = (t - 0.84) / 0.16;
        y += clamp(sinT * 0.08, -0.07, 0.08) * diag;
      }

      positions.push(ring.cx + sinT * finalR, y, ring.cz + cosT * finalR);
      uvs.push(u * 2, t * 2);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rows - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tailored sleeve or trouser tube with smooth rounded shoulder/hem bevels
 * so sleeves emerge cleanly from the shoulder cap rather than looking boxy or detached.
 */
function buildLimbTube(
  points: LimbSliceSample[],
  radialSegments = 28,
  roundStartCap = false
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const t = i / Math.max(1, points.length - 1);
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tangent = new THREE.Vector3(
      next.x - prev.x,
      next.y - prev.y,
      next.z - prev.z
    ).normalize();

    if (roundStartCap && i === 0) {
      tangent.lerp(new THREE.Vector3(Math.sign(pt.x) * 0.85, -0.5, 0), 0.7).normalize();
    }

    const refUp =
      Math.abs(tangent.y) > 0.9
        ? new THREE.Vector3(0, 0, 1)
        : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(refUp, tangent).normalize();
    const forward = new THREE.Vector3().crossVectors(tangent, right).normalize();

    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments;
      const ang = u * Math.PI * 2;
      const fold = Math.sin(ang * 4 + t * 5) * 0.0015;
      const cx = Math.cos(ang) * (pt.rx + fold);
      const cz = Math.sin(ang) * (pt.rz + fold);

      positions.push(
        pt.x + right.x * cx + forward.x * cz,
        pt.y + right.y * cx + forward.y * cz,
        pt.z + right.z * cx + forward.z * cz
      );
      uvs.push(u * 1.5, t * 2);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = i * stride + s;
      const b = a + 1;
      const c = (i + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a contoured neck-hugging collar ring anchored strictly to neck dimensions
 * (never inheriting wide shoulder radii).
 */
function buildNeckCollar(
  profile: AvatarBodyProfile,
  clearance: number,
  openingRad: number,
  collarHeight = 0.052
): THREE.BufferGeometry {
  const { neckCx, neckCz, neckRx, neckRz, shoulderY, neckY } = profile.landmarks;
  const baseR = Math.max(neckRx, neckRz) + 0.012 + clearance * 0.25;
  const yBot = Math.min(shoulderY + 0.005, neckY - 0.04);
  const yTop = yBot + collarHeight;

  const makeRing = (y: number, scaleR: number): FittedClothRing => {
    const radii = new Float32Array(RADIAL_SECTORS);
    for (let s = 0; s < RADIAL_SECTORS; s++) {
      const th = (s / RADIAL_SECTORS) * Math.PI * 2;
      radii[s] = Math.hypot(Math.sin(th) * (baseR * 1.06), Math.cos(th) * baseR) * scaleR;
    }
    return { y, cx: neckCx, cz: neckCz, radii, foldAmp: 0, foldFreq: 4 };
  };

  return buildConformalLoftedCloth(
    [makeRing(yBot, 1.08), makeRing((yBot + yTop) * 0.5, 0.98), makeRing(yTop, 1.04)],
    { openingAtRow: (t) => openingRad * (0.65 + t * 0.35) }
  );
}

/**
 * Generates anatomical, clip-free 3D garment meshes sculpted around the loaded
 * avatar's exact body contour.
 */
export function buildConformalGarmentParts(
  silhouette: GarmentSilhouetteId,
  profile: AvatarBodyProfile,
  _gender: AvatarGender,
  easeScale: number,
  layerEase: number
): THREE.BufferGeometry[] {
  const {
    landmarks,
    torsoSlices,
    lowerHullSlices,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    heightMeters,
  } = profile;
  const { crotchY, hipY, waistY, armpitY, shoulderY, neckY } = landmarks;

  const sizeOffset = Math.max(-0.002, (easeScale - 1) * 0.065);
  const clearance = 0.011 + layerEase * 0.65 + sizeOffset;
  const sleeveClear = 0.011 + (layerEase > 0.01 ? 0.007 : 0.003) + Math.max(0, sizeOffset * 0.55);

  const sampleCombinedRing = (
    y: number,
    minSkirtR: number,
    foldAmp = 0.0022,
    foldFreq = 8
  ): FittedClothRing => {
    if (y >= crotchY) {
      const p = sampleProfileAtY(torsoSlices, y);
      const neckT = y > shoulderY ? smoothstep(shoulderY, neckY, y) : 0;
      const out = new Float32Array(RADIAL_SECTORS);
      for (let s = 0; s < RADIAL_SECTORS; s++) {
        const th = (s / RADIAL_SECTORS) * Math.PI * 2;
        const neckTargetR =
          Math.hypot(
            Math.sin(th) * (landmarks.neckRx + 0.025),
            Math.cos(th) * (landmarks.neckRz + 0.02)
          ) + clearance;
        const r = lerp(p.radii[s] + clearance, neckTargetR, neckT);
        out[s] = Math.max(r, minSkirtR);
      }
      return { y, cx: p.cx, cz: p.cz, radii: out, foldAmp, foldFreq };
    }

    const legHull = sampleProfileAtY(lowerHullSlices, y, 0.2, 0.16);
    const hipBase = sampleProfileAtY(torsoSlices, crotchY + 0.02);
    const out = new Float32Array(RADIAL_SECTORS);
    for (let s = 0; s < RADIAL_SECTORS; s++) {
      out[s] = Math.max(legHull.radii[s] + clearance + 0.012, minSkirtR);
    }
    return {
      y,
      cx: lerp(legHull.cx, hipBase.cx, 0.35),
      cz: lerp(legHull.cz, hipBase.cz, 0.35),
      radii: out,
      foldAmp,
      foldFreq,
    };
  };

  const makeRingStack = (
    yMin: number,
    yMax: number,
    steps: number,
    flareAtHem: number,
    foldAtHem: number,
    foldFreq = 9
  ): FittedClothRing[] => {
    const hipProfile = sampleProfileAtY(torsoSlices, hipY);
    const maxHipR = Math.max(...Array.from(hipProfile.radii));
    const rings: FittedClothRing[] = [];
    for (let i = 0; i < steps; i++) {
      const t = i / Math.max(1, steps - 1);
      const y = lerp(yMin, yMax, t);
      const flare = y < hipY ? (1 - y / Math.max(0.1, hipY)) * flareAtHem : 0;
      const minR = y < hipY ? maxHipR + clearance + flare : 0.05;
      const fold = lerp(foldAtHem, 0.0018, t);
      rings.push(sampleCombinedRing(y, minR, fold, foldFreq));
    }
    return rings;
  };

  const buildSleeveForArm = (arm: LimbSliceSample[], sleeveFrac: number) => {
    const start = arm[0];
    const end = arm[arm.length - 1];
    const targetEndY = lerp(armpitY, end.y, sleeveFrac);
    const samples: LimbSliceSample[] = [];

    const steps = sleeveFrac > 0.7 ? 7 : 4;
    for (let i = 0; i < steps; i++) {
      const u = i / (steps - 1);
      const y = i === 0 ? start.y : lerp(shoulderY - 0.05, targetEndY, u);
      const s = sampleLimbAtY(arm, y, Math.sign(start.x));
      const capFactor = i === 0 ? 0.9 : i === steps - 1 ? 0.94 : 1.0;
      samples.push({
        y,
        x: s.x,
        z: s.z,
        rx: (s.rx + sleeveClear) * capFactor,
        rz: (s.rz + sleeveClear) * capFactor,
      });
    }
    return buildLimbTube(samples, 26, true);
  };

  // 1. Dresses & Gowns
  if (silhouette === "one-shoulder-slit-gown") {
    const hemY = Math.max(0.06, 0.05 * heightMeters);
    const topY = lerp(armpitY, shoulderY, 0.68);
    const rings = makeRingStack(hemY, topY, 20, 0.085, 0.011, 10);
    const gown = buildConformalLoftedCloth(rings, {
      asymmetricStrap: true,
      openingCenterAngle: 0.42,
      openingAtRow: (t) => (t < 0.54 ? (1 - t / 0.54) * 0.46 : 0),
    });

    const sh = sampleProfileAtY(torsoSlices, topY);
    const rxSh = sh.radii[Math.floor(RADIAL_SECTORS * 0.25)] + clearance;
    const fzSh = sh.radii[0] + clearance;
    const bzSh = sh.radii[Math.floor(RADIAL_SECTORS * 0.5)] + clearance;
    const strapX = Math.min(rxSh * 0.62, 0.13);
    const strap = buildLimbTube([
      { y: topY - 0.02, x: sh.cx + strapX, z: sh.cz + fzSh * 0.85, rx: 0.024, rz: 0.008 },
      { y: shoulderY + 0.025, x: sh.cx + strapX * 1.05, z: sh.cz + 0.03, rx: 0.024, rz: 0.008 },
      { y: shoulderY + 0.035, x: sh.cx + strapX, z: sh.cz - 0.035, rx: 0.023, rz: 0.008 },
      { y: topY - 0.03, x: sh.cx + strapX * 0.75, z: sh.cz - bzSh * 0.9, rx: 0.022, rz: 0.008 },
    ], 14);

    return [gown, strap];
  }

  if (silhouette === "silk-midi-dress") {
    const hemY = Math.max(0.22 * heightMeters, crotchY * 0.45);
    const topY = lerp(armpitY, shoulderY, 0.64);
    const dress = buildConformalLoftedCloth(makeRingStack(hemY, topY, 18, 0.065, 0.01, 10));
    const sh = sampleProfileAtY(torsoSlices, topY);
    const rxSh = sh.radii[Math.floor(RADIAL_SECTORS * 0.25)] + clearance;
    const fzSh = sh.radii[0] + clearance;
    const bzSh = sh.radii[Math.floor(RADIAL_SECTORS * 0.5)] + clearance;
    const sx = Math.min(rxSh * 0.58, 0.12);

    const makeStrap = (sign: number) =>
      buildLimbTube([
        { y: topY - 0.015, x: sh.cx + sign * sx, z: sh.cz + fzSh * 0.85, rx: 0.01, rz: 0.006 },
        { y: shoulderY + 0.03, x: sh.cx + sign * sx * 1.04, z: sh.cz, rx: 0.01, rz: 0.006 },
        { y: topY - 0.02, x: sh.cx + sign * sx * 0.9, z: sh.cz - bzSh * 0.9, rx: 0.01, rz: 0.006 },
      ], 10);

    return [dress, makeStrap(-1), makeStrap(1)];
  }

  // 2. Pleated Skirt
  if (silhouette === "pleated-midi-skirt") {
    const hemY = Math.max(0.24 * heightMeters, crotchY * 0.5);
    const topY = waistY + 0.03;
    const skirt = buildConformalLoftedCloth(makeRingStack(hemY, topY, 16, 0.095, 0.014, 22));
    return [skirt];
  }

  // 3. Trousers / Jeans / Shorts
  if (
    silhouette === "tailored-trousers" ||
    silhouette === "selvedge-jeans" ||
    silhouette === "tailored-shorts"
  ) {
    const isShorts = silhouette === "tailored-shorts";
    const isDenim = silhouette === "selvedge-jeans";
    const legClear = 0.012 + (isDenim ? 0.006 : isShorts ? 0.014 : 0.011) + Math.max(0, sizeOffset);

    const yokeRings = makeRingStack(crotchY - 0.015, waistY + 0.02, 8, 0, 0.0018);
    const hipYoke = buildConformalLoftedCloth(yokeRings);

    const ankleY = Math.max(0.06 * heightMeters, crotchY * 0.18);
    const hemLegY = isShorts ? lerp(ankleY, crotchY, 0.62) : ankleY;

    const buildLeg = (samples: LimbSliceSample[], sign: number) => {
      const legPts: LimbSliceSample[] = [];
      const steps = isShorts ? 5 : 8;
      for (let i = 0; i < steps; i++) {
        const y = lerp(crotchY + 0.01, hemLegY, i / (steps - 1));
        const s = sampleLimbAtY(samples, y, sign);
        legPts.push({
          y,
          x: s.x,
          z: s.z,
          rx: s.rx + legClear,
          rz: s.rz + legClear,
        });
      }
      return buildLimbTube(legPts, 28);
    };

    return [hipYoke, buildLeg(leftLeg, -1), buildLeg(rightLeg, 1)];
  }

  // 4. Tops (T-Shirt / Camp Shirt / Poplin Shirt / Blouse)
  if (
    silhouette === "crew-tshirt" ||
    silhouette === "structured-shirt" ||
    silhouette === "fitted-blouse"
  ) {
    const isShirt = silhouette === "structured-shirt";
    const isTee = silhouette === "crew-tshirt";
    const hemY = lerp(hipY, waistY, 0.25);
    const topY = shoulderY + 0.01;
    const torso = buildConformalLoftedCloth(makeRingStack(hemY, topY, 16, 0, 0.002));
    const parts: THREE.BufferGeometry[] = [torso];

    if (isShirt || isTee) {
      parts.push(
        buildSleeveForArm(leftArm, isShirt ? 0.92 : 0.42),
        buildSleeveForArm(rightArm, isShirt ? 0.92 : 0.42)
      );
    }

    if (isShirt) {
      parts.push(buildNeckCollar(profile, clearance, 0.22, 0.044));
    }

    return parts;
  }

  // 5. Outerwear (Blazer / Trench Coat / Cropped Leather Jacket)
  const isTrench = silhouette === "structured-trench";
  const isCropped = silhouette === "cropped-jacket";
  const hemY = isTrench
    ? Math.max(0.24 * heightMeters, crotchY * 0.5)
    : isCropped
      ? waistY - 0.04
      : lerp(crotchY, hipY, 0.45);
  const topY = shoulderY + 0.008;

  const coatRings = makeRingStack(
    hemY,
    topY,
    22,
    isTrench ? 0.075 : 0.008,
    0.003
  );

  const coatBody = buildConformalLoftedCloth(coatRings, {
    openingAtRow: (t) => {
      if (isCropped) return 0.05 + smoothstep(0.45, 0.98, t) * 0.14;
      return 0.06 + smoothstep(0.42, 0.98, t) * 0.26;
    },
  });

  const collar = buildNeckCollar(
    profile,
    clearance,
    isCropped ? 0.24 : 0.36,
    0.048
  );

  return [
    coatBody,
    collar,
    buildSleeveForArm(leftArm, 0.94),
    buildSleeveForArm(rightArm, 0.94),
  ];
}
