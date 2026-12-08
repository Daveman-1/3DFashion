"use client";

import {
  FaceLandmarker,
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type {
  AvatarGender,
  BodyMeasurements,
  FaceProportions,
  ReconstructionMetadata,
} from "@atelier3d/shared";

export interface PhotoAnalysisOutput {
  measurements: BodyMeasurements;
  skinToneHex: string | null;
  hairColorHex: string | null;
  eyeColorHex: string | null;
  faceProportions: FaceProportions;
  metadata: ReconstructionMetadata;
  poseLandmarks: NormalizedLandmark[];
  faceLandmarks: NormalizedLandmark[];
}

let poseLandmarkerPromise: Promise<PoseLandmarker> | null = null;
let faceLandmarkerPromise: Promise<FaceLandmarker> | null = null;

function isHarmlessMediaPipeLog(args: unknown[]): boolean {
  const text = args
    .map((a) => (typeof a === "string" ? a : String(a ?? "")))
    .join(" ");
  return (
    /INFO:\s*Created TensorFlow Lite XNNPACK delegate/i.test(text) ||
    /^[IW]\d{4}\s+\d{2}:\d{2}:\d{2}/.test(text) ||
    /gl_context|OpenGL error checking|vision_wasm_internal/i.test(text)
  );
}

async function runWithFilteredMediaPipeLogs<T>(
  fn: () => Promise<T> | T
): Promise<T> {
  const originalError = console.error;
  const originalWarn = console.warn;

  console.error = (...args: unknown[]) => {
    if (isHarmlessMediaPipeLog(args)) return;
    originalError.apply(console, args);
  };
  console.warn = (...args: unknown[]) => {
    if (isHarmlessMediaPipeLog(args)) return;
    originalWarn.apply(console, args);
  };

  try {
    return await fn();
  } finally {
    console.error = originalError;
    console.warn = originalWarn;
  }
}

async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!poseLandmarkerPromise) {
    poseLandmarkerPromise = runWithFilteredMediaPipeLogs(async () => {
      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      return PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/mediapipe/models/pose_landmarker_lite.task",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numPoses: 1,
        minPoseDetectionConfidence: 0.3,
        minPosePresenceConfidence: 0.3,
      });
    }).catch((err) => {
      poseLandmarkerPromise = null;
      throw err;
    });
  }
  return poseLandmarkerPromise;
}

async function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = runWithFilteredMediaPipeLogs(async () => {
      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      return FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/mediapipe/models/face_landmarker.task",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numFaces: 1,
        minFaceDetectionConfidence: 0.2,
        minFacePresenceConfidence: 0.2,
        outputFaceBlendshapes: false,
      });
    }).catch((err) => {
      faceLandmarkerPromise = null;
      throw err;
    });
  }
  return faceLandmarkerPromise;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function dist2D(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  width: number,
  height: number
): number {
  const dx = (a.x - b.x) * width;
  const dy = (a.y - b.y) * height;
  return Math.hypot(dx, dy);
}

function dist3D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

/**
 * Samples median skin RGB from cheek and forehead 478-point facial landmarks.
 */
function sampleSkinToneFromFace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  face: NormalizedLandmark[]
): string | null {
  if (face.length < 460) return null;

  const sampleIndices = [
    50, 101, 118, 119, 120, 121, 205, 206, // Left cheek
    280, 330, 347, 348, 349, 350, 425, 426, // Right cheek
    10, 67, 103, 109, 297, 332, 338, 151, // Forehead
  ];

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const idx of sampleIndices) {
    const lm = face[idx];
    if (!lm) continue;
    const cx = Math.round(lm.x * width);
    const cy = Math.round(lm.y * height);

    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const px = clamp(cx + dx, 0, width - 1);
        const py = clamp(cy + dy, 0, height - 1);
        const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
        if (a < 200) continue;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        // Include deep rich skin tones (down to luma ~24) while excluding pitch black/blown white
        if (luma < 22 || luma > 246) continue;
        rs.push(r);
        gs.push(g);
        bs.push(b);
      }
    }
  }

  if (rs.length < 12) return null;
  return rgbToHex(median(rs), median(gs), median(bs));
}

/**
 * Fallback skin tone sampler using PoseLandmarker head landmarks (nose/cheeks/mouth)
 * when 478-point FaceLandmarker cannot lock onto a small or angled face.
 */
function sampleSkinToneFromPoseHead(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pose: NormalizedLandmark[]
): string | null {
  if (pose.length < 11) return null;
  const nose = pose[0];
  const lEye = pose[2];
  const rEye = pose[5];
  const lMouth = pose[9];
  const rMouth = pose[10];
  if (!nose || !lEye || !rEye) return null;

  const eyeSpan = Math.max(8, dist2D(lEye, rEye, width, height));
  const cheekRadius = Math.max(3, Math.round(eyeSpan * 0.28));

  // Sample cheeks directly below eyes and flanking the nose
  const sampleCenters = [
    { x: nose.x * width - eyeSpan * 0.45, y: nose.y * height + eyeSpan * 0.12 },
    { x: nose.x * width + eyeSpan * 0.45, y: nose.y * height + eyeSpan * 0.12 },
    { x: nose.x * width, y: nose.y * height - eyeSpan * 0.35 }, // Forehead bridge
  ];
  if (lMouth && rMouth) {
    sampleCenters.push({
      x: ((lMouth.x + rMouth.x) / 2) * width,
      y: ((lMouth.y + rMouth.y) / 2) * height + eyeSpan * 0.32, // Chin
    });
  }

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const c of sampleCenters) {
    const cx = Math.round(c.x);
    const cy = Math.round(c.y);
    for (let dy = -cheekRadius; dy <= cheekRadius; dy += 2) {
      for (let dx = -cheekRadius; dx <= cheekRadius; dx += 2) {
        const px = clamp(cx + dx, 0, width - 1);
        const py = clamp(cy + dy, 0, height - 1);
        const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
        if (a < 200) continue;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma < 22 || luma > 240) continue;
        // Basic warm human skin hue filter so background walls are ignored
        if (r < g - 6 || r < b) continue;
        rs.push(r);
        gs.push(g);
        bs.push(b);
      }
    }
  }

  if (rs.length < 8) return null;
  return rgbToHex(median(rs), median(gs), median(bs));
}

/**
 * Estimates natural hair color above the forehead while ignoring bright hats/headwraps
 * (e.g., vibrant red/blue scarves). Falls back to complexion-appropriate dark hair if
 * a colorful head covering is detected.
 */
function sampleHairColorFromFace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  face: NormalizedLandmark[],
  skinToneHex: string | null
): string | null {
  const defaultDarkFromSkin = (): string | null => {
    if (!skinToneHex) return null;
    const clean = skinToneHex.replace("#", "");
    const n = parseInt(clean, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    // Darker skin tones typically pair naturally with deep espresso/black hair when headwrap obscures hair
    return luma < 145 ? "#1b1512" : null;
  };

  if (face.length < 460) return defaultDarkFromSkin();
  const topForehead = face[10];
  const chin = face[152];
  if (!topForehead || !chin) return defaultDarkFromSkin();

  const faceHeightPx = Math.abs(chin.y - topForehead.y) * height;
  if (faceHeightPx < 20) return defaultDarkFromSkin();

  const cx = Math.round(topForehead.x * width);
  const hairY = Math.round(topForehead.y * height - faceHeightPx * 0.15);
  const spanX = Math.round(faceHeightPx * 0.22);

  if (hairY < 2 || hairY >= height - 2) return defaultDarkFromSkin();

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (let x = cx - spanX; x <= cx + spanX; x += 2) {
    for (let y = hairY - 4; y <= hairY + 4; y += 2) {
      const px = clamp(x, 0, width - 1);
      const py = clamp(y, 0, height - 1);
      const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
      if (a < 200) continue;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > 225) continue; // Ignore white studio backgrounds
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
  }

  if (rs.length < 8) return defaultDarkFromSkin();
  const mr = median(rs);
  const mg = median(gs);
  const mb = median(bs);
  const [hue, sat, light] = rgbToHsl(mr, mg, mb);

  // Reject vibrant non-hair headwear (bright red/orange/green/blue scarves or hats)
  const isUnnaturalHeadwear =
    sat > 0.46 && (hue < 14 || hue > 48 || light > 0.38);
  if (isUnnaturalHeadwear) {
    return defaultDarkFromSkin() ?? "#231c18";
  }

  return rgbToHex(mr, mg, mb);
}

function sampleEyeColorFromFace(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  face: NormalizedLandmark[]
): string | null {
  if (face.length < 478) return null;
  const irisIndices = [469, 470, 471, 472, 474, 475, 476, 477];
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const idx of irisIndices) {
    const lm = face[idx];
    if (!lm) continue;
    const px = clamp(Math.round(lm.x * width), 0, width - 1);
    const py = clamp(Math.round(lm.y * height), 0, height - 1);
    const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
    if (a < 200) continue;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma < 14 || luma > 215) continue;
    rs.push(r);
    gs.push(g);
    bs.push(b);
  }

  if (rs.length < 3) return null;
  return rgbToHex(median(rs), median(gs), median(bs));
}

function estimateFaceProportions(
  face: NormalizedLandmark[],
  width: number,
  height: number
): FaceProportions {
  if (face.length < 460) {
    return { cheekWidth: 0, jawWidth: 0 };
  }
  const leftCheek = face[234];
  const rightCheek = face[454];
  const forehead = face[10];
  const chin = face[152];
  const leftJaw = face[172];
  const rightJaw = face[397];

  const faceHeight = dist2D(forehead, chin, width, height);
  const cheekSpan = dist2D(leftCheek, rightCheek, width, height);
  const jawSpan = dist2D(leftJaw, rightJaw, width, height);

  if (faceHeight < 10 || cheekSpan < 10) {
    return { cheekWidth: 0, jawWidth: 0 };
  }

  const widthRatio = cheekSpan / faceHeight;
  const jawRatio = jawSpan / cheekSpan;

  return {
    cheekWidth: Number(clamp((widthRatio - 0.78) * 3.8, -1, 1).toFixed(2)),
    jawWidth: Number(clamp((jawRatio - 0.77) * 4.5, -1, 1).toFixed(2)),
  };
}

/**
 * Two-stage zoomed head crop: when a full-body photo makes the face too small for
 * single-pass FaceLandmarker detection, crops a crisp zoomed region around the pose
 * head landmarks from the original full-resolution image, detects all 478 landmarks,
 * and projects them back into full-photo normalized [0..1] coordinates.
 */
function detectFaceWithHeadZoomCrop(
  faceDetector: FaceLandmarker,
  originalSource: HTMLImageElement | HTMLCanvasElement,
  origW: number,
  origH: number,
  pose: NormalizedLandmark[]
): NormalizedLandmark[] {
  if (pose.length < 13) return [];
  const nose = pose[0];
  const lShoulder = pose[11];
  const rShoulder = pose[12];
  if (!nose) return [];

  const shoulderSpanPx =
    lShoulder && rShoulder
      ? Math.max(
          origW * 0.08,
          dist2D(lShoulder, rShoulder, origW, origH)
        )
      : origW * 0.18;

  // Build a generous square crop centered on the head (top of scalp down to upper neck)
  const cropSide = Math.round(clamp(shoulderSpanPx * 1.9, 140, Math.min(origW, origH)));
  const centerX = nose.x * origW;
  const centerY = nose.y * origH - cropSide * 0.04;

  const cropX = clamp(Math.round(centerX - cropSide / 2), 0, Math.max(0, origW - cropSide));
  const cropY = clamp(Math.round(centerY - cropSide / 2), 0, Math.max(0, origH - cropSide));
  const actualW = Math.min(cropSide, origW - cropX);
  const actualH = Math.min(cropSide, origH - cropY);
  if (actualW < 40 || actualH < 40) return [];

  // Upscale crop to a crisp 512px square so MediaPipe BlazeFace locks reliably
  const cropCanvas = document.createElement("canvas");
  cropCanvas.width = 512;
  cropCanvas.height = 512;
  const cropCtx = cropCanvas.getContext("2d");
  if (!cropCtx) return [];

  cropCtx.drawImage(
    originalSource,
    cropX,
    cropY,
    actualW,
    actualH,
    0,
    0,
    512,
    512
  );

  const croppedResult = faceDetector.detect(cropCanvas);
  const croppedFace = croppedResult.faceLandmarks?.[0];
  if (!croppedFace || croppedFace.length < 460) return [];

  // Map zoomed crop landmarks back to full-photo normalized [0..1] coordinates
  return croppedFace.map((lm) => ({
    x: (cropX + lm.x * actualW) / origW,
    y: (cropY + lm.y * actualH) / origH,
    z: lm.z * (actualW / origW),
    visibility: lm.visibility,
  }));
}

export function estimateMeasurementsFromHeightWeight(
  heightCm: number,
  weightKg: number,
  gender: AvatarGender
): BodyMeasurements {
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);

  if (gender === "female") {
    const chestCm = clamp(
      Math.round(52 + bmi * 1.65 + (heightCm - 165) * 0.16),
      74,
      130
    );
    const waistCm = clamp(
      Math.round(35 + bmi * 1.55 + (heightCm - 165) * 0.1),
      54,
      118
    );
    const hipsCm = clamp(
      Math.round(58 + bmi * 1.7 + (heightCm - 165) * 0.18),
      80,
      138
    );
    const shoulderWidthCm = clamp(
      Math.round(33 + bmi * 0.28 + (heightCm - 165) * 0.12),
      34,
      52
    );
    const inseamCm = clamp(Math.round(heightCm * 0.46), 65, 96);
    return {
      heightCm: Math.round(heightCm),
      weightKg: Math.round(weightKg),
      chestCm,
      waistCm,
      hipsCm,
      shoulderWidthCm,
      inseamCm,
    };
  }

  const chestCm = clamp(
    Math.round(58 + bmi * 1.82 + (heightCm - 178) * 0.18),
    82,
    138
  );
  const waistCm = clamp(
    Math.round(42 + bmi * 1.75 + (heightCm - 178) * 0.12),
    64,
    128
  );
  const hipsCm = clamp(
    Math.round(60 + bmi * 1.58 + (heightCm - 178) * 0.15),
    82,
    134
  );
  const shoulderWidthCm = clamp(
    Math.round(38 + bmi * 0.34 + (heightCm - 178) * 0.15),
    39,
    58
  );
  const inseamCm = clamp(Math.round(heightCm * 0.458), 68, 98);
  return {
    heightCm: Math.round(heightCm),
    weightKg: Math.round(weightKg),
    chestCm,
    waistCm,
    hipsCm,
    shoulderWidthCm,
    inseamCm,
  };
}

export async function analyzeUserPhotoForAvatar(
  imageSource: HTMLImageElement | HTMLCanvasElement,
  input: {
    heightCm: number;
    weightKg: number;
    gender: AvatarGender;
  }
): Promise<PhotoAnalysisOutput> {
  const rawW =
    imageSource instanceof HTMLImageElement
      ? imageSource.naturalWidth || imageSource.width
      : imageSource.width;
  const rawH =
    imageSource instanceof HTMLImageElement
      ? imageSource.naturalHeight || imageSource.height
      : imageSource.height;

  const scale = Math.min(1, 1024 / Math.max(rawW, rawH));
  const width = Math.max(64, Math.round(rawW * scale));
  const height = Math.max(64, Math.round(rawH * scale));

  const workCanvas = document.createElement("canvas");
  workCanvas.width = width;
  workCanvas.height = height;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas for photo analysis.");
  }
  ctx.drawImage(imageSource, 0, 0, width, height);

  const [poseDetector, faceDetector] = await Promise.all([
    getPoseLandmarker(),
    getFaceLandmarker(),
  ]);

  const { poseResult, initialFaceLandmarks } =
    await runWithFilteredMediaPipeLogs(() => {
      const pRes = poseDetector.detect(workCanvas);
      const fRes = faceDetector.detect(workCanvas);
      return {
        poseResult: pRes,
        initialFaceLandmarks: fRes.faceLandmarks?.[0] ?? [],
      };
    });

  const poseLandmarks = poseResult.landmarks?.[0] ?? [];
  const worldLandmarks = poseResult.worldLandmarks?.[0] ?? [];

  // Stage 2: If full-body photo made face too small for pass 1, zoom-crop head from original image!
  let faceLandmarks = initialFaceLandmarks;
  let usedHeadZoomCrop = false;
  if (faceLandmarks.length < 460 && poseLandmarks.length >= 13) {
    const zoomed = await runWithFilteredMediaPipeLogs(() =>
      detectFaceWithHeadZoomCrop(
        faceDetector,
        imageSource,
        rawW,
        rawH,
        poseLandmarks
      )
    );
    if (zoomed.length >= 460) {
      faceLandmarks = zoomed;
      usedHeadZoomCrop = true;
    }
  }

  const baseline = estimateMeasurementsFromHeightWeight(
    input.heightCm,
    input.weightKg,
    input.gender
  );
  const measurements: BodyMeasurements = { ...baseline };
  const notes: string[] = [];

  // Sample skin tone from 478 face landmarks OR fall back to Pose head landmarks
  const skinToneHex =
    sampleSkinToneFromFace(ctx, width, height, faceLandmarks) ??
    sampleSkinToneFromPoseHead(ctx, width, height, poseLandmarks);
  const hairColorHex = sampleHairColorFromFace(
    ctx,
    width,
    height,
    faceLandmarks,
    skinToneHex
  );
  const eyeColorHex = sampleEyeColorFromFace(ctx, width, height, faceLandmarks);
  const faceProportions = estimateFaceProportions(faceLandmarks, width, height);

  if (faceLandmarks.length >= 460) {
    notes.push(
      usedHeadZoomCrop
        ? `Zoom-detected ${faceLandmarks.length} facial landmarks from full-body photo — your face, skin tone, and eye color will project onto the 3D avatar.`
        : `Detected ${faceLandmarks.length} facial landmarks — your face, skin tone, and eye color will project onto the 3D avatar.`
    );
  } else if (skinToneHex) {
    notes.push(
      "Sampled your skin tone from head landmarks. Upload a closer front-facing portrait if you also want your facial features projected onto the 3D head."
    );
  } else {
    notes.push(
      "Could not detect a clear face; use the Skin Tone swatches in Body & Appearance to fine-tune."
    );
  }

  let mode: ReconstructionMetadata["mode"] = "manual";
  let confidence = 0.45;

  if (poseLandmarks.length >= 29) {
    const nose = poseLandmarks[0];
    const lShoulder = poseLandmarks[11];
    const rShoulder = poseLandmarks[12];
    const lHip = poseLandmarks[23];
    const rHip = poseLandmarks[24];
    const lAnkle = poseLandmarks[27];
    const rAnkle = poseLandmarks[28];

    const shouldersVisible =
      (lShoulder.visibility ?? 0) > 0.45 && (rShoulder.visibility ?? 0) > 0.45;
    const hipsVisible =
      (lHip.visibility ?? 0) > 0.45 && (rHip.visibility ?? 0) > 0.45;
    const anklesVisible =
      (lAnkle.visibility ?? 0) > 0.35 && (rAnkle.visibility ?? 0) > 0.35;

    if (shouldersVisible && hipsVisible && anklesVisible) {
      mode = "full-body";
      const midAnkleY = ((lAnkle.y + rAnkle.y) / 2) * height;
      const midHipY = ((lHip.y + rHip.y) / 2) * height;
      const headTopY = nose.y * height - (midAnkleY - nose.y * height) * 0.085;
      const bodyPxHeight = Math.max(
        120,
        midAnkleY + (midAnkleY - headTopY) * 0.045 - headTopY
      );
      const cmPerPx = input.heightCm / bodyPxHeight;

      // Use 3D worldLandmarks when available so 3/4 angled stances don't foreshorten shoulders!
      let visualShoulder = baseline.shoulderWidthCm;
      let shoulderToHipRatio = input.gender === "male" ? 1.24 : 1.06;

      if (worldLandmarks.length >= 29) {
        const wShoulder = dist3D(worldLandmarks[11], worldLandmarks[12]);
        const wHip = dist3D(worldLandmarks[23], worldLandmarks[24]);
        const wLeg =
          (dist3D(worldLandmarks[23], worldLandmarks[27]) +
            dist3D(worldLandmarks[24], worldLandmarks[28])) /
          2;
        if (wShoulder > 0.15 && wLeg > 0.3) {
          // Ratio of 3D shoulder span to 3D leg length is rotation-invariant
          const shoulderToLeg = wShoulder / wLeg;
          visualShoulder = shoulderToLeg * (input.heightCm * 0.47) * 1.15;
          if (wHip > 0.1) shoulderToHipRatio = wShoulder / wHip;
        }
      } else {
        const shoulderPx = dist2D(lShoulder, rShoulder, width, height);
        const hipPx = dist2D(lHip, rHip, width, height);
        visualShoulder = shoulderPx * cmPerPx * 1.18;
        if (hipPx > 5) shoulderToHipRatio = shoulderPx / hipPx;
      }

      const legPx = Math.max(40, midAnkleY - midHipY);
      const visualInseam = legPx * cmPerPx * 0.94;

      measurements.shoulderWidthCm = Math.round(
        clamp(visualShoulder * 0.55 + baseline.shoulderWidthCm * 0.45, 36, 56)
      );
      measurements.inseamCm = Math.round(
        clamp(visualInseam * 0.6 + baseline.inseamCm * 0.4, 65, 98)
      );

      const taperDelta = clamp(
        shoulderToHipRatio - (input.gender === "male" ? 1.24 : 1.06),
        -0.22,
        0.22
      );
      measurements.chestCm = Math.round(
        clamp(baseline.chestCm + taperDelta * 22, 74, 138)
      );
      measurements.hipsCm = Math.round(
        clamp(baseline.hipsCm - taperDelta * 20, 80, 138)
      );

      confidence = faceLandmarks.length >= 460 ? 0.92 : 0.8;
      notes.push(
        "Full-body 33-point 3D skeleton detected — proportions calibrated from your photo."
      );
    } else if (shouldersVisible) {
      mode = "portrait";
      confidence = faceLandmarks.length >= 460 ? 0.82 : 0.68;
      notes.push(
        "Upper-body portrait detected — face and skin tone calibrated from photo; full-body measurements estimated from height & weight."
      );
    }
  } else if (faceLandmarks.length >= 460) {
    mode = "portrait";
    confidence = 0.78;
    notes.push(
      "Portrait detected — face, skin tone, and facial structure mapped onto the 3D avatar."
    );
  }

  return {
    measurements,
    skinToneHex,
    hairColorHex,
    eyeColorHex,
    faceProportions,
    metadata: {
      mode,
      confidence,
      poseLandmarksDetected: poseLandmarks.length,
      faceLandmarksDetected: faceLandmarks.length,
      notes,
      createdAt: new Date().toISOString(),
    },
    poseLandmarks,
    faceLandmarks,
  };
}

const POSE_CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

export function drawLandmarkOverlay(
  canvas: HTMLCanvasElement,
  poseLandmarks: NormalizedLandmark[],
  faceLandmarks: NormalizedLandmark[]
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);

  if (poseLandmarks.length >= 29) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = Math.max(2, width * 0.004);
    for (const [aIdx, bIdx] of POSE_CONNECTIONS) {
      const a = poseLandmarks[aIdx];
      const b = poseLandmarks[bIdx];
      if (!a || !b) continue;
      if ((a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }

    const highlightPairs: [number, number][] = [
      [11, 12],
      [23, 24],
    ];
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = Math.max(2.5, width * 0.0055);
    for (const [aIdx, bIdx] of highlightPairs) {
      const a = poseLandmarks[aIdx];
      const b = poseLandmarks[bIdx];
      if (!a || !b) continue;
      if ((a.visibility ?? 1) < 0.45 || (b.visibility ?? 1) < 0.45) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }

    for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const lm = poseLandmarks[idx];
      if (!lm || (lm.visibility ?? 1) < 0.35) continue;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(
        lm.x * width,
        lm.y * height,
        Math.max(3.5, width * 0.007),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  if (faceLandmarks.length > 450) {
    ctx.fillStyle = "rgba(56, 189, 248, 0.9)";
    for (let i = 0; i < faceLandmarks.length; i += 4) {
      const lm = faceLandmarks[i];
      ctx.beginPath();
      ctx.arc(
        lm.x * width,
        lm.y * height,
        Math.max(1.2, width * 0.0024),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
}
