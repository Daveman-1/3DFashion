import type {
  AvatarGender,
  AvatarModelManifest,
  AvatarPresentationMode,
  CameraPresetId,
  MotionClipAsset,
  StudioLightingPresetId,
} from "@atelier3d/shared";

export const FEMALE_MOTIONS: MotionClipAsset[] = [
  {
    id: "idle-breathe",
    label: "Standing Calm",
    description: "Relaxed fitting-room stance with natural breathing rhythm.",
    gender: "female",
    glbUrl: "/models/motions/f-idle-breathe.glb",
    durationSeconds: 10.0,
  },
  {
    id: "idle-neutral",
    label: "Natural Idle",
    description: "Subtle posture shifts and relaxed arm movement.",
    gender: "female",
    glbUrl: "/models/motions/f-idle-neutral.glb",
    durationSeconds: 15.5,
  },
  {
    id: "idle-move",
    label: "Active Shift",
    description: "Natural weight shift to inspect balance and joint motion.",
    gender: "female",
    glbUrl: "/models/motions/f-idle-move.glb",
    durationSeconds: 6.7,
  },
  {
    id: "look-around",
    label: "Look Around",
    description: "Gentle head and shoulder turn to inspect silhouette and drape.",
    gender: "female",
    glbUrl: "/models/motions/f-look-around.glb",
    durationSeconds: 4.5,
  },
];

export const MALE_MOTIONS: MotionClipAsset[] = [
  {
    id: "idle-breathe",
    label: "Standing Calm",
    description: "Relaxed fitting-room stance with natural breathing rhythm.",
    gender: "male",
    glbUrl: "/models/motions/m-idle-breathe.glb",
    durationSeconds: 10.0,
  },
  {
    id: "idle-neutral",
    label: "Natural Idle",
    description: "Subtle posture shifts and natural upper-body balance.",
    gender: "male",
    glbUrl: "/models/motions/m-idle-neutral.glb",
    durationSeconds: 11.7,
  },
  {
    id: "idle-move",
    label: "Active Shift",
    description: "Relaxed standing movement to evaluate proportion and posture.",
    gender: "male",
    glbUrl: "/models/motions/m-idle-waiting.glb",
    durationSeconds: 47.0,
  },
  {
    id: "look-around",
    label: "Look Around",
    description: "Natural head and torso turn to check 360-degree proportions.",
    gender: "male",
    glbUrl: "/models/motions/m-look-around.glb",
    durationSeconds: 4.7,
  },
];

export const AVATAR_MANIFEST: AvatarModelManifest[] = [
  {
    id: "female-base",
    displayName: "Elena",
    subtitle: "Female Base Anatomy Model",
    gender: "female",
    presentation: "base",
    glbUrl: "/models/avatars/female-base.glb",
    skeletonStandard: "Bip01",
    defaultMeasurements: {
      heightCm: 170,
      weightKg: 59,
      chestCm: 88,
      waistCm: 67,
      hipsCm: 94,
      shoulderWidthCm: 40,
      inseamCm: 79,
    },
    skinToneLabel: "Fair Warm",
    hairStyleLabel: "Studio Updo Bun",
    sourceAttribution: "Microsoft Rocketbox Avatar Library (MIT)",
    license: "MIT",
    recommendedMotions: FEMALE_MOTIONS,
  },
  {
    id: "male-base",
    displayName: "Marcus",
    subtitle: "Male Base Anatomy Model",
    gender: "male",
    presentation: "base",
    glbUrl: "/models/avatars/male-base.glb",
    skeletonStandard: "Bip01",
    defaultMeasurements: {
      heightCm: 181,
      weightKg: 78,
      chestCm: 101,
      waistCm: 82,
      hipsCm: 98,
      shoulderWidthCm: 47,
      inseamCm: 83,
    },
    skinToneLabel: "Light Neutral",
    hairStyleLabel: "Short Tapered Crop",
    sourceAttribution: "Microsoft Rocketbox Avatar Library (MIT)",
    license: "MIT",
    recommendedMotions: MALE_MOTIONS,
  },
  {
    id: "female-studio",
    displayName: "Elena",
    subtitle: "Female Studio Activewear Look",
    gender: "female",
    presentation: "studio",
    glbUrl: "/models/avatars/female-studio.glb",
    skeletonStandard: "Bip01",
    defaultMeasurements: {
      heightCm: 169,
      weightKg: 58,
      chestCm: 87,
      waistCm: 66,
      hipsCm: 93,
      shoulderWidthCm: 39,
      inseamCm: 78,
    },
    skinToneLabel: "Light Olive",
    hairStyleLabel: "Low Ponytail",
    sourceAttribution: "Microsoft Rocketbox Avatar Library (MIT)",
    license: "MIT",
    recommendedMotions: FEMALE_MOTIONS,
  },
  {
    id: "male-studio",
    displayName: "Marcus",
    subtitle: "Male Tailored Casual Look",
    gender: "male",
    presentation: "studio",
    glbUrl: "/models/avatars/male-studio.glb",
    skeletonStandard: "Bip01",
    defaultMeasurements: {
      heightCm: 182,
      weightKg: 79,
      chestCm: 102,
      waistCm: 83,
      hipsCm: 99,
      shoulderWidthCm: 47,
      inseamCm: 83,
    },
    skinToneLabel: "Light Neutral",
    hairStyleLabel: "Styled Undercut",
    sourceAttribution: "Microsoft Rocketbox Avatar Library (MIT)",
    license: "MIT",
    recommendedMotions: MALE_MOTIONS,
  },
];

export function getAvatarManifest(
  gender: AvatarGender,
  presentation: AvatarPresentationMode
): AvatarModelManifest {
  const match = AVATAR_MANIFEST.find(
    (entry) => entry.gender === gender && entry.presentation === presentation
  );
  return match ?? AVATAR_MANIFEST[0];
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  "full-body": {
    id: "full-body",
    label: "Full Body",
    position: [0.35, 1.05, 3.05],
    target: [0, 0.92, 0],
  },
  front: {
    id: "front",
    label: "Front",
    position: [0, 1.02, 2.85],
    target: [0, 0.92, 0],
  },
  "side-left": {
    id: "side-left",
    label: "Left Profile",
    position: [-2.85, 1.02, 0.1],
    target: [0, 0.92, 0],
  },
  "side-right": {
    id: "side-right",
    label: "Right Profile",
    position: [2.85, 1.02, 0.1],
    target: [0, 0.92, 0],
  },
  rear: {
    id: "rear",
    label: "Rear",
    position: [0, 1.02, -2.85],
    target: [0, 0.92, 0],
  },
  portrait: {
    id: "portrait",
    label: "Face & Hair",
    position: [0.18, 1.58, 0.92],
    target: [0, 1.52, 0],
  },
  "hands-detail": {
    id: "hands-detail",
    label: "Hands & Feet",
    position: [0.85, 0.72, 1.65],
    target: [0, 0.62, 0],
  },
};

export interface StudioLightingConfig {
  id: StudioLightingPresetId;
  label: string;
  bgColor: string;
  fogColor: string;
  floorColor: string;
  keyColor: string;
  keyIntensity: number;
  fillColor: string;
  fillIntensity: number;
  rimColor: string;
  rimIntensity: number;
  ambientIntensity: number;
  envIntensity: number;
}

export const LIGHTING_PRESETS: Record<
  StudioLightingPresetId,
  StudioLightingConfig
> = {
  "daylight-atelier": {
    id: "daylight-atelier",
    label: "Daylight Atelier",
    bgColor: "#eae6df",
    fogColor: "#eae6df",
    floorColor: "#e2ddd5",
    keyColor: "#fff8ee",
    keyIntensity: 2.35,
    fillColor: "#dce9f8",
    fillIntensity: 0.95,
    rimColor: "#ffffff",
    rimIntensity: 1.35,
    ambientIntensity: 0.35,
    envIntensity: 0.78,
  },
  "warm-boutique": {
    id: "warm-boutique",
    label: "Warm Boutique",
    bgColor: "#e5dcd1",
    fogColor: "#e5dcd1",
    floorColor: "#dad0c3",
    keyColor: "#ffe7c8",
    keyIntensity: 2.45,
    fillColor: "#f3e3d3",
    fillIntensity: 0.85,
    rimColor: "#ffdab3",
    rimIntensity: 1.25,
    ambientIntensity: 0.32,
    envIntensity: 0.72,
  },
  "editorial-contrast": {
    id: "editorial-contrast",
    label: "Editorial Studio",
    bgColor: "#18181b",
    fogColor: "#18181b",
    floorColor: "#202024",
    keyColor: "#fff4e6",
    keyIntensity: 2.7,
    fillColor: "#8ea8cc",
    fillIntensity: 0.65,
    rimColor: "#d9e8ff",
    rimIntensity: 1.85,
    ambientIntensity: 0.22,
    envIntensity: 0.6,
  },
};
