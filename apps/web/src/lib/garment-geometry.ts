import * as THREE from "three";
import type { AvatarGender, GarmentSilhouetteId } from "@atelier3d/shared";

interface ProfileRing {
  /** Normalized vertical coordinate in meters for a 1.70m female / 1.81m male baseline */
  y: number;
  /** Half-width (X radius) in meters */
  rx: number;
  /** Half-depth (Z radius) in meters */
  rz: number;
  /** Forward/back Z offset (bust prominence / lumbar hollow / glute curve) */
  zOffset?: number;
  /** Natural cloth fold amplitude along circumference */
  foldAmp?: number;
  /** Fold wave frequency */
  foldFreq?: number;
}

/**
 * Generates an anatomical lofted cloth surface from vertical cross-section rings,
 * supporting open front panels (coats/blazers), high leg slits (gowns), and organic drape folds.
 */
function buildLoftedClothGeometry(
  rings: ProfileRing[],
  options: {
    radialSegments?: number;
    /** Optional angle opening callback: returns [startAngle, endAngle] where 0 = +Z front */
    openingAtRow?: (t: number) => number;
    /** Shifts the opening angle (0 = front center, +0.55 = front-left thigh slit) */
    openingCenterAngle?: number;
    /** Subtle asymmetric neckline cutoff on top rings */
    asymmetricStrap?: boolean;
  } = {}
): THREE.BufferGeometry {
  const segs = options.radialSegments ?? 56;
  const rows = rings.length;
  const openingCenter = options.openingCenterAngle ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const ring = rings[r];
    const t = rows > 1 ? r / (rows - 1) : 0;
    const halfOpen = options.openingAtRow ? options.openingAtRow(t) : 0;

    // Sweep circumference from (openingCenter + halfOpen) to (openingCenter + 2PI - halfOpen)
    const startAngle = openingCenter + halfOpen;
    const sweep = Math.max(0.4, Math.PI * 2 - halfOpen * 2);

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const theta = startAngle + u * sweep;

      // Angle 0 points along +Z (front center), PI/2 along +X (viewer right / model left)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Natural garment folds & subtle seam ripples
      const foldAmp = ring.foldAmp ?? 0.0025;
      const foldFreq = ring.foldFreq ?? 8;
      const fold =
        Math.sin(theta * foldFreq + t * 2.5) * foldAmp +
        Math.cos(theta * (foldFreq * 0.5) - t * 1.8) * (foldAmp * 0.45);

      // Subtle bust / chest anatomical shaping on front face (cosT > 0)
      const rx = ring.rx + fold;
      const rz = ring.rz + fold;

      let y = ring.y;
      if (options.asymmetricStrap && t > 0.84) {
        // One-shoulder diagonal neckline sweeping up over the right shoulder (+X side)
        const diagFactor = (t - 0.84) / 0.16;
        const slope = Math.max(-0.075, Math.min(0.085, sinT * 0.085));
        y += slope * diagFactor;
      }

      const x = sinT * rx;
      const z = cosT * rz + (ring.zOffset ?? 0);

      positions.push(x, y, z);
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
 * Generates an anatomical tapered tubular sleeve or trouser leg along a 3D centerline.
 */
function buildTaperedLimbTube(
  points: { x: number; y: number; z: number; rx: number; rz: number }[],
  radialSegments = 28
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const t = i / (points.length - 1);

    // Compute local tangent for clean perpendicular cross-section
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tangent = new THREE.Vector3(
      next.x - prev.x,
      next.y - prev.y,
      next.z - prev.z
    ).normalize();

    const refUp = Math.abs(tangent.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(refUp, tangent).normalize();
    const forward = new THREE.Vector3().crossVectors(tangent, right).normalize();

    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments;
      const angle = u * Math.PI * 2;
      const fold = Math.sin(angle * 4 + t * 5) * 0.002;
      const cx = Math.cos(angle) * (pt.rx + fold);
      const cz = Math.sin(angle) * (pt.rz + fold);

      const vx = pt.x + right.x * cx + forward.x * cz;
      const vy = pt.y + right.y * cx + forward.y * cz;
      const vz = pt.z + right.z * cx + forward.z * cz;

      positions.push(vx, vy, vz);
      uvs.push(u, t * 2);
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

export interface BuiltGarmentGeometries {
  parts: THREE.BufferGeometry[];
  /** Vertical reference Y below which hem cloth gently sways during animation */
  swayStartY: number;
}

/**
 * Constructs anatomical 3D garment geometries calibrated for 1.70m female / 1.81m male baseline.
 * Layer offset (`layerEase`) separates outerwear cleanly over tops/dresses without Z-fighting.
 */
export function buildGarmentGeometries(
  silhouette: GarmentSilhouetteId,
  gender: AvatarGender,
  layerEase = 0
): BuiltGarmentGeometries {
  const isMale = gender === "male";
  const wMul = isMale ? 1.09 : 1.0;
  const hMul = isMale ? 1.04 : 1.0;
  const e = layerEase;

  if (silhouette === "one-shoulder-slit-gown") {
    const gown = buildLoftedClothGeometry(
      [
        { y: 0.08, rx: 0.25 + e, rz: 0.21 + e, zOffset: -0.01, foldAmp: 0.011, foldFreq: 9 },
        { y: 0.34, rx: 0.22 + e, rz: 0.18 + e, zOffset: -0.01, foldAmp: 0.008, foldFreq: 9 },
        { y: 0.62, rx: 0.195 + e, rz: 0.155 + e, zOffset: -0.01, foldAmp: 0.004, foldFreq: 8 },
        { y: 0.86, rx: 0.198 + e, rz: 0.145 + e, zOffset: -0.014, foldAmp: 0.0025 },
        { y: 0.96, rx: 0.182 + e, rz: 0.132 + e, zOffset: -0.01, foldAmp: 0.002 },
        { y: 1.07, rx: 0.142 + e, rz: 0.112 + e, zOffset: -0.002, foldAmp: 0.0018 },
        { y: 1.18, rx: 0.158 + e, rz: 0.132 + e, zOffset: 0.012, foldAmp: 0.0018 },
        { y: 1.27, rx: 0.168 + e, rz: 0.142 + e, zOffset: 0.018, foldAmp: 0.0015 },
        { y: 1.35, rx: 0.156 + e, rz: 0.118 + e, zOffset: 0.008, foldAmp: 0.001 },
      ],
      {
        radialSegments: 64,
        asymmetricStrap: true,
        openingCenterAngle: 0.42, // Dramatic front-left thigh slit
        openingAtRow: (t) => (t < 0.56 ? (1 - t / 0.56) * 0.48 : 0),
      }
    );

    // Sculpted one-shoulder strap curving smoothly over the right collarbone
    const strap = buildTaperedLimbTube(
      [
        { x: 0.09, y: 1.33, z: 0.09, rx: 0.022, rz: 0.007 },
        { x: 0.105, y: 1.41, z: 0.045, rx: 0.022, rz: 0.007 },
        { x: 0.095, y: 1.445, z: -0.01, rx: 0.021, rz: 0.007 },
        { x: 0.08, y: 1.38, z: -0.075, rx: 0.02, rz: 0.007 },
        { x: 0.055, y: 1.30, z: -0.105, rx: 0.02, rz: 0.007 },
      ],
      14
    );

    return { parts: [gown, strap], swayStartY: 0.78 };
  }

  if (silhouette === "silk-midi-dress") {
    const dress = buildLoftedClothGeometry(
      [
        { y: 0.42, rx: 0.245 + e, rz: 0.205 + e, zOffset: -0.008, foldAmp: 0.012, foldFreq: 10 },
        { y: 0.68, rx: 0.21 + e, rz: 0.165 + e, zOffset: -0.01, foldAmp: 0.006, foldFreq: 9 },
        { y: 0.89, rx: 0.198 + e, rz: 0.145 + e, zOffset: -0.014, foldAmp: 0.0025 },
        { y: 1.07, rx: 0.148 + e, rz: 0.116 + e, zOffset: -0.002, foldAmp: 0.002 },
        { y: 1.24, rx: 0.168 + e, rz: 0.142 + e, zOffset: 0.018, foldAmp: 0.0018 },
        { y: 1.33, rx: 0.152 + e, rz: 0.116 + e, zOffset: 0.008, foldAmp: 0.0015 },
      ],
      { radialSegments: 60 }
    );

    const strapL = buildTaperedLimbTube(
      [
        { x: -0.095, y: 1.31, z: 0.088, rx: 0.009, rz: 0.005 },
        { x: -0.102, y: 1.43, z: 0.01, rx: 0.009, rz: 0.005 },
        { x: -0.092, y: 1.32, z: -0.095, rx: 0.009, rz: 0.005 },
      ],
      10
    );
    const strapR = buildTaperedLimbTube(
      [
        { x: 0.095, y: 1.31, z: 0.088, rx: 0.009, rz: 0.005 },
        { x: 0.102, y: 1.43, z: 0.01, rx: 0.009, rz: 0.005 },
        { x: 0.092, y: 1.32, z: -0.095, rx: 0.009, rz: 0.005 },
      ],
      10
    );

    return { parts: [dress, strapL, strapR], swayStartY: 0.82 };
  }

  if (silhouette === "pleated-midi-skirt") {
    const skirt = buildLoftedClothGeometry(
      [
        { y: 0.44, rx: 0.28 + e, rz: 0.24 + e, zOffset: -0.01, foldAmp: 0.015, foldFreq: 22 },
        { y: 0.68, rx: 0.235 + e, rz: 0.195 + e, zOffset: -0.01, foldAmp: 0.011, foldFreq: 22 },
        { y: 0.88, rx: 0.205 + e, rz: 0.155 + e, zOffset: -0.012, foldAmp: 0.006, foldFreq: 22 },
        { y: 1.03, rx: 0.154 + e, rz: 0.12 + e, zOffset: -0.004, foldAmp: 0.002, foldFreq: 22 },
        { y: 1.08, rx: 0.148 + e, rz: 0.115 + e, zOffset: -0.002, foldAmp: 0.001 },
      ],
      { radialSegments: 72 }
    );
    return { parts: [skirt], swayStartY: 0.9 };
  }

  if (
    silhouette === "tailored-trousers" ||
    silhouette === "selvedge-jeans" ||
    silhouette === "tailored-shorts"
  ) {
    const isDenim = silhouette === "selvedge-jeans";
    const isShorts = silhouette === "tailored-shorts";
    const legEase = (isDenim ? 0.01 : isShorts ? 0.016 : 0.014) + e;

    const hipYoke = buildLoftedClothGeometry(
      [
        { y: 0.81 * hMul, rx: 0.192 * wMul + e, rz: 0.145 * wMul + e, zOffset: -0.01, foldAmp: 0.002 },
        { y: 0.93 * hMul, rx: 0.198 * wMul + e, rz: 0.148 * wMul + e, zOffset: -0.012, foldAmp: 0.002 },
        { y: 1.04 * hMul, rx: 0.165 * wMul + e, rz: 0.128 * wMul + e, zOffset: -0.004, foldAmp: 0.0015 },
      ],
      { radialSegments: 48 }
    );

    const legX = isMale ? 0.096 : 0.09;
    const makeLeg = (sign: number) =>
      buildTaperedLimbTube(
        isShorts
          ? [
              { x: sign * legX, y: 0.85 * hMul, z: -0.005, rx: 0.098 * wMul + legEase, rz: 0.1 * wMul + legEase },
              { x: sign * (legX + 0.004), y: 0.70 * hMul, z: -0.004, rx: 0.09 * wMul + legEase, rz: 0.092 * wMul + legEase },
              { x: sign * (legX + 0.005), y: 0.56 * hMul, z: -0.005, rx: 0.086 * wMul + legEase, rz: 0.088 * wMul + legEase },
            ]
          : [
              { x: sign * legX, y: 0.85 * hMul, z: -0.005, rx: 0.095 * wMul + legEase, rz: 0.098 * wMul + legEase },
              { x: sign * (legX + 0.004), y: 0.62 * hMul, z: -0.004, rx: 0.08 * wMul + legEase, rz: 0.082 * wMul + legEase },
              { x: sign * (legX + 0.006), y: 0.42 * hMul, z: -0.008, rx: 0.072 * wMul + legEase, rz: 0.074 * wMul + legEase },
              { x: sign * (legX + 0.006), y: 0.12 * hMul, z: -0.01, rx: 0.068 * wMul + legEase, rz: 0.07 * wMul + legEase },
            ],
        28
      );

    return { parts: [hipYoke, makeLeg(-1), makeLeg(1)], swayStartY: isShorts ? 0.65 : 0.35 };
  }

  if (
    silhouette === "fitted-blouse" ||
    silhouette === "structured-shirt" ||
    silhouette === "crew-tshirt"
  ) {
    const isShirt = silhouette === "structured-shirt";
    const isTee = silhouette === "crew-tshirt";
    const torso = buildLoftedClothGeometry(
      [
        { y: (isShirt || isTee ? 0.91 : 0.96) * hMul, rx: (isTee ? 0.178 : 0.172) * wMul + e, rz: (isTee ? 0.136 : 0.132) * wMul + e, zOffset: -0.004, foldAmp: 0.003 },
        { y: 1.07 * hMul, rx: (isShirt || isTee ? 0.168 : 0.148) * wMul + e, rz: (isShirt || isTee ? 0.132 : 0.118) * wMul + e, zOffset: -0.002, foldAmp: 0.0025 },
        { y: 1.24 * hMul, rx: (isTee ? 0.184 : 0.18) * wMul + e, rz: 0.148 * wMul + e, zOffset: isMale ? 0.008 : 0.018, foldAmp: 0.002 },
        { y: 1.37 * hMul, rx: (isTee ? 0.192 : 0.188) * wMul + e, rz: 0.126 * wMul + e, zOffset: 0.004, foldAmp: 0.0015 },
        { y: 1.42 * hMul, rx: 0.115 * wMul + e, rz: 0.09 * wMul + e, zOffset: 0.0, foldAmp: 0.001 },
      ],
      { radialSegments: 52 }
    );

    const parts = [torso];

    if (isShirt) {
      const collar = buildLoftedClothGeometry(
        [
          { y: 1.41 * hMul, rx: 0.088 * wMul, rz: 0.082 * wMul },
          { y: 1.455 * hMul, rx: 0.082 * wMul, rz: 0.078 * wMul },
        ],
        { radialSegments: 32, openingAtRow: () => 0.25 }
      );
      parts.push(collar);

      const armX = 0.185 * wMul;
      const makeSleeve = (sign: number) =>
        buildTaperedLimbTube(
          [
            { x: sign * armX, y: 1.36 * hMul, z: -0.005, rx: 0.068 + e, rz: 0.07 + e },
            { x: sign * (armX + 0.055), y: 1.18 * hMul, z: -0.008, rx: 0.058 + e, rz: 0.058 + e },
            { x: sign * (armX + 0.088), y: 0.97 * hMul, z: 0.005, rx: 0.048 + e, rz: 0.048 + e },
          ],
          22
        );
      parts.push(makeSleeve(-1), makeSleeve(1));
    } else if (isTee) {
      // Relaxed short sleeves for crew-neck T-shirt / camp-collar resort shirt
      const armX = 0.184 * wMul;
      const makeShortSleeve = (sign: number) =>
        buildTaperedLimbTube(
          [
            { x: sign * armX, y: 1.36 * hMul, z: -0.005, rx: 0.072 + e, rz: 0.074 + e },
            { x: sign * (armX + 0.048), y: 1.22 * hMul, z: -0.008, rx: 0.066 + e, rz: 0.066 + e },
          ],
          20
        );
      parts.push(makeShortSleeve(-1), makeShortSleeve(1));
    }

    return { parts, swayStartY: 1.02 * hMul };
  }

  // Outerwear: tailored-blazer | structured-trench | cropped-jacket
  const isTrench = silhouette === "structured-trench";
  const isCropped = silhouette === "cropped-jacket";
  const coatEase = 0.022 + e;
  const hemY = isTrench ? 0.44 * hMul : isCropped ? 0.99 * hMul : 0.84 * hMul;

  const coatRings: ProfileRing[] = isTrench
    ? [
        { y: hemY, rx: 0.265 * wMul + coatEase, rz: 0.215 * wMul + coatEase, zOffset: -0.008, foldAmp: 0.01, foldFreq: 8 },
        { y: 0.72 * hMul, rx: 0.225 * wMul + coatEase, rz: 0.175 * wMul + coatEase, zOffset: -0.01, foldAmp: 0.006, foldFreq: 8 },
        { y: 0.94 * hMul, rx: 0.205 * wMul + coatEase, rz: 0.152 * wMul + coatEase, zOffset: -0.01, foldAmp: 0.003 },
        { y: 1.08 * hMul, rx: 0.174 * wMul + coatEase, rz: 0.138 * wMul + coatEase, zOffset: -0.002, foldAmp: 0.0025 },
        { y: 1.26 * hMul, rx: 0.194 * wMul + coatEase, rz: 0.154 * wMul + coatEase, zOffset: isMale ? 0.01 : 0.018, foldAmp: 0.002 },
        { y: 1.39 * hMul, rx: 0.202 * wMul + coatEase, rz: 0.132 * wMul + coatEase, zOffset: 0.004, foldAmp: 0.0015 },
        { y: 1.44 * hMul, rx: 0.118 * wMul + coatEase, rz: 0.095 * wMul + coatEase, zOffset: 0.0, foldAmp: 0.001 },
      ]
    : [
        { y: hemY, rx: 0.198 * wMul + coatEase, rz: 0.15 * wMul + coatEase, zOffset: -0.008, foldAmp: 0.004 },
        { y: 1.06 * hMul, rx: 0.174 * wMul + coatEase, rz: 0.138 * wMul + coatEase, zOffset: -0.002, foldAmp: 0.0025 },
        { y: 1.25 * hMul, rx: 0.194 * wMul + coatEase, rz: 0.154 * wMul + coatEase, zOffset: isMale ? 0.01 : 0.018, foldAmp: 0.002 },
        { y: 1.39 * hMul, rx: 0.202 * wMul + coatEase, rz: 0.132 * wMul + coatEase, zOffset: 0.004, foldAmp: 0.0015 },
        { y: 1.44 * hMul, rx: 0.118 * wMul + coatEase, rz: 0.095 * wMul + coatEase, zOffset: 0.0, foldAmp: 0.001 },
      ];

  const coatBody = buildLoftedClothGeometry(coatRings, {
    radialSegments: 56,
    // Crisp tailored open-front V-placket
    openingAtRow: (t) => (t > 0.55 ? 0.22 + (t - 0.55) * 0.35 : 0.16),
  });

  const collar = buildLoftedClothGeometry(
    [
      { y: 1.40 * hMul, rx: 0.112 * wMul + coatEase * 0.5, rz: 0.098 * wMul + coatEase * 0.5 },
      { y: 1.47 * hMul, rx: 0.104 * wMul + coatEase * 0.5, rz: 0.092 * wMul + coatEase * 0.5 },
    ],
    { radialSegments: 32, openingAtRow: () => 0.55 }
  );

  const armX = 0.198 * wMul;
  const makeCoatSleeve = (sign: number) =>
    buildTaperedLimbTube(
      [
        { x: sign * armX, y: 1.37 * hMul, z: -0.005, rx: 0.076 + coatEase * 0.4, rz: 0.078 + coatEase * 0.4 },
        { x: sign * (armX + 0.058), y: 1.18 * hMul, z: -0.008, rx: 0.065 + coatEase * 0.4, rz: 0.066 + coatEase * 0.4 },
        { x: sign * (armX + 0.092), y: 0.96 * hMul, z: 0.006, rx: 0.056 + coatEase * 0.4, rz: 0.056 + coatEase * 0.4 },
      ],
      24
    );

  return {
    parts: [coatBody, collar, makeCoatSleeve(-1), makeCoatSleeve(1)],
    swayStartY: isTrench ? 0.85 * hMul : 0.96 * hMul,
  };
}
