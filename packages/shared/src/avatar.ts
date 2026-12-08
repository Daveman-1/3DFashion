export type AvatarGender = "female" | "male";

export type AvatarPresentationMode = "base" | "studio";

export type AnimationPresetId =
  | "idle-breathe"
  | "idle-neutral"
  | "idle-move"
  | "look-around"
  | "static-reference";

export type CameraPresetId =
  | "full-body"
  | "front"
  | "side-left"
  | "side-right"
  | "rear"
  | "portrait"
  | "hands-detail";

export type StudioLightingPresetId =
  | "daylight-atelier"
  | "warm-boutique"
  | "editorial-contrast";

export interface BodyMeasurements {
  heightCm: number;
  weightKg: number;
  chestCm: number;
  waistCm: number;
  hipsCm: number;
  shoulderWidthCm: number;
  inseamCm: number;
}

export interface FaceProportions {
  /** Normalized [-1, 1]: narrower (-1) to wider (+1) cheekbones */
  cheekWidth: number;
  /** Normalized [-1, 1]: tapered (-1) to broader (+1) jawline */
  jawWidth: number;
}

export interface AvatarAppearanceConfig {
  /** Hex skin tone target (e.g. "#d4a37f"), or null for base model skin */
  skinToneHex: string | null;
  /** Optional subtle hair tint hex, or null for base model hair */
  hairColorHex: string | null;
  faceProportions: FaceProportions;
}

export interface ReconstructionMetadata {
  mode: "avaturn" | "full-body" | "portrait" | "manual";
  confidence: number;
  poseLandmarksDetected: number;
  faceLandmarksDetected: number;
  notes: string[];
  createdAt: string;
}

export interface PersonalizedAvatarProfile {
  id: string;
  name: string;
  gender: AvatarGender;
  presentation: AvatarPresentationMode;
  sourceProvider?: "avaturn" | "upload" | "mediapipe" | "preset";
  customGlbUrl?: string | null;
  avaturnAvatarId?: string | null;
  /** Isolated per-avatar reference photo & canonical A-pose studio base paths */
  customerRefUrl?: string | null;
  studioBaseUrl?: string | null;
  measurements: BodyMeasurements;
  appearance: AvatarAppearanceConfig;
  reconstruction: ReconstructionMetadata;
}

export interface MotionClipAsset {
  id: Exclude<AnimationPresetId, "static-reference">;
  label: string;
  description: string;
  gender: AvatarGender;
  glbUrl: string;
  durationSeconds: number;
}

export interface AvatarModelManifest {
  id: string;
  displayName: string;
  subtitle: string;
  gender: AvatarGender;
  presentation: AvatarPresentationMode;
  glbUrl: string;
  skeletonStandard: "Bip01" | "Humanoid" | "SMPLX";
  defaultMeasurements: BodyMeasurements;
  skinToneLabel: string;
  hairStyleLabel: string;
  sourceAttribution: string;
  license: string;
  recommendedMotions: MotionClipAsset[];
}

export interface AvatarRuntimeMetrics {
  triangles: number;
  meshes: number;
  bones: number;
  morphTargets: number;
  materials: number;
  heightMeters: number;
}
