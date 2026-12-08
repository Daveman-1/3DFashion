"use client";

import { create } from "zustand";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type {
  AnimationPresetId,
  AvatarAppearanceConfig,
  AvatarGender,
  AvatarPresentationMode,
  AvatarRuntimeMetrics,
  BodyMeasurements,
  CameraPresetId,
  PersonalizedAvatarProfile,
  ReconstructionMetadata,
  StudioLightingPresetId,
} from "@atelier3d/shared";
import { getAvatarManifest } from "@/lib/avatar-manifest";

const STORAGE_KEY = "atelier3d_personalized_avatar_v2";

const DEFAULT_APPEARANCE: AvatarAppearanceConfig = {
  skinToneHex: null,
  hairColorHex: null,
  faceProportions: {
    cheekWidth: 0,
    jawWidth: 0,
  },
};

interface ViewerState {
  gender: AvatarGender;
  presentation: AvatarPresentationMode;
  animationPreset: AnimationPresetId;
  isPlaying: boolean;
  cameraPreset: CameraPresetId;
  cameraNonce: number;
  lightingPreset: StudioLightingPresetId;
  autoRotate: boolean;
  showSpecsDrawer: boolean;
  showBodyCustomizer: boolean;
  showCreatorModal: boolean;
  isModelLoading: boolean;
  modelError: string | null;
  metrics: AvatarRuntimeMetrics | null;

  // Custom photorealistic GLB (Avaturn / Meshy / imported) & zero-clipping try-on GLB state
  customGlbUrl: string | null;
  activeTryOnGlbUrl: string | null;
  customerRefUrl: string | null;
  studioBaseUrl: string | null;
  hasCustomerRefPhoto: boolean;
  sourceProvider: "avaturn" | "upload" | "mediapipe" | "preset";
  avaturnAvatarId: string | null;
  measurements: BodyMeasurements;
  appearance: AvatarAppearanceConfig;
  facePhotoDataUrl: string | null;
  faceLandmarks: NormalizedLandmark[];
  eyeColorHex: string | null;
  faceProjectionEnabled: boolean;
  activeProfileMode: "preset" | "personalized";
  savedProfile: PersonalizedAvatarProfile | null;
  lastReconstruction: ReconstructionMetadata | null;
  saveStatus: "idle" | "saving" | "saved";

  setGender: (gender: AvatarGender) => void;
  setPresentation: (mode: AvatarPresentationMode) => void;
  setAnimationPreset: (preset: AnimationPresetId) => void;
  togglePlay: () => void;
  selectCameraPreset: (preset: CameraPresetId) => void;
  setLightingPreset: (preset: StudioLightingPresetId) => void;
  toggleAutoRotate: () => void;
  setAutoRotate: (enabled: boolean) => void;
  toggleSpecsDrawer: () => void;
  setShowBodyCustomizer: (open: boolean) => void;
  setShowCreatorModal: (open: boolean) => void;
  setModelLoading: (loading: boolean) => void;
  setModelError: (error: string | null) => void;
  setMetrics: (metrics: AvatarRuntimeMetrics | null) => void;
  setActiveTryOnGlbUrl: (url: string | null) => void;
  setCustomerRefUrls: (payload: {
    customerRefUrl: string | null;
    studioBaseUrl: string | null;
  }) => Promise<void>;
  setHasCustomerRefPhoto: (has: boolean) => void;

  updateMeasurement: <K extends keyof BodyMeasurements>(
    key: K,
    value: BodyMeasurements[K]
  ) => void;
  setSkinToneHex: (hex: string | null) => void;
  setHairColorHex: (hex: string | null) => void;
  setFaceProjectionEnabled: (enabled: boolean) => void;
  setFaceProportion: (key: "cheekWidth" | "jawWidth", value: number) => void;
  resetCustomization: () => void;

  applyCustomGlbAvatar: (payload: {
    glbUrl: string;
    gender: AvatarGender;
    sourceProvider: "avaturn" | "upload";
    avaturnAvatarId?: string | null;
    customerRefUrl?: string | null;
    studioBaseUrl?: string | null;
    name?: string;
  }) => Promise<void>;

  applyPhotoReconstruction: (payload: {
    gender: AvatarGender;
    measurements: BodyMeasurements;
    skinToneHex: string | null;
    hairColorHex: string | null;
    eyeColorHex: string | null;
    facePhotoDataUrl: string | null;
    faceLandmarks: NormalizedLandmark[];
    faceProportions: { cheekWidth: number; jawWidth: number };
    reconstruction: ReconstructionMetadata;
  }) => void;

  activateSavedProfile: () => void;
  saveCurrentAsPersonalizedAvatar: (name?: string) => Promise<void>;
  hydrateSavedProfile: () => Promise<void>;
}

const initialFemaleManifest = getAvatarManifest("female", "base");

export const useViewerStore = create<ViewerState>((set, get) => ({
  gender: "female",
  presentation: "base",
  animationPreset: "idle-breathe",
  isPlaying: true,
  cameraPreset: "full-body",
  cameraNonce: 0,
  lightingPreset: "daylight-atelier",
  autoRotate: false,
  showSpecsDrawer: false,
  showBodyCustomizer: false,
  showCreatorModal: false,
  isModelLoading: true,
  modelError: null,
  metrics: null,

  customGlbUrl: null,
  activeTryOnGlbUrl: null,
  customerRefUrl: null,
  studioBaseUrl: null,
  hasCustomerRefPhoto: false,
  sourceProvider: "preset",
  avaturnAvatarId: null,
  measurements: { ...initialFemaleManifest.defaultMeasurements },
  appearance: {
    ...DEFAULT_APPEARANCE,
    faceProportions: { ...DEFAULT_APPEARANCE.faceProportions },
  },
  facePhotoDataUrl: null,
  faceLandmarks: [],
  eyeColorHex: null,
  faceProjectionEnabled: true,
  activeProfileMode: "preset",
  savedProfile: null,
  lastReconstruction: null,
  saveStatus: "idle",

  setGender: (gender) => {
    const manifest = getAvatarManifest(gender, get().presentation);
    set({
      gender,
      customGlbUrl: null,
      activeTryOnGlbUrl: null,
      customerRefUrl: null,
      studioBaseUrl: null,
      hasCustomerRefPhoto: false,
      sourceProvider: "preset",
      avaturnAvatarId: null,
      activeProfileMode: "preset",
      measurements: { ...manifest.defaultMeasurements },
      appearance: {
        ...DEFAULT_APPEARANCE,
        faceProportions: { ...DEFAULT_APPEARANCE.faceProportions },
      },
      facePhotoDataUrl: null,
      faceLandmarks: [],
      eyeColorHex: null,
      lastReconstruction: null,
      isModelLoading: true,
      modelError: null,
    });
  },

  setPresentation: (presentation) =>
    set({
      presentation,
      customGlbUrl: null,
      sourceProvider: get().activeProfileMode === "personalized" ? "mediapipe" : "preset",
      isModelLoading: true,
      modelError: null,
    }),

  setAnimationPreset: (animationPreset) =>
    set({
      animationPreset,
      isPlaying: animationPreset !== "static-reference",
    }),

  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),

  selectCameraPreset: (cameraPreset) =>
    set((s) => ({
      cameraPreset,
      cameraNonce: s.cameraNonce + 1,
      autoRotate: false,
    })),

  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),
  setAutoRotate: (autoRotate) => set({ autoRotate }),
  toggleSpecsDrawer: () =>
    set((s) => ({
      showSpecsDrawer: !s.showSpecsDrawer,
      showBodyCustomizer: s.showSpecsDrawer ? s.showBodyCustomizer : false,
    })),
  setShowBodyCustomizer: (open) =>
    set((s) => ({
      showBodyCustomizer: open,
      showSpecsDrawer: open ? false : s.showSpecsDrawer,
    })),
  setShowCreatorModal: (open) => set({ showCreatorModal: open }),
  setModelLoading: (isModelLoading) => set({ isModelLoading }),
  setModelError: (modelError) => set({ modelError }),
  setMetrics: (metrics) => set({ metrics }),
  setActiveTryOnGlbUrl: (activeTryOnGlbUrl) =>
    set((s) => ({
      activeTryOnGlbUrl,
      isModelLoading:
        activeTryOnGlbUrl !== s.activeTryOnGlbUrl ? true : s.isModelLoading,
      modelError: null,
    })),
  setCustomerRefUrls: async ({ customerRefUrl, studioBaseUrl }) => {
    set({
      customerRefUrl,
      studioBaseUrl,
      hasCustomerRefPhoto: Boolean(customerRefUrl),
    });
    const saved = get().savedProfile;
    if (saved) {
      await get().saveCurrentAsPersonalizedAvatar(saved.name);
    }
  },
  setHasCustomerRefPhoto: (hasCustomerRefPhoto) => set({ hasCustomerRefPhoto }),

  updateMeasurement: (key, value) =>
    set((s) => ({
      measurements: { ...s.measurements, [key]: value },
      saveStatus: "idle",
    })),

  setSkinToneHex: (hex) =>
    set((s) => ({
      appearance: { ...s.appearance, skinToneHex: hex },
      saveStatus: "idle",
    })),

  setHairColorHex: (hex) =>
    set((s) => ({
      appearance: { ...s.appearance, hairColorHex: hex },
      saveStatus: "idle",
    })),

  setFaceProjectionEnabled: (faceProjectionEnabled) =>
    set({ faceProjectionEnabled }),

  setFaceProportion: (key, value) =>
    set((s) => ({
      appearance: {
        ...s.appearance,
        faceProportions: { ...s.appearance.faceProportions, [key]: value },
      },
      saveStatus: "idle",
    })),

  resetCustomization: () => {
    const manifest = getAvatarManifest(get().gender, get().presentation);
    set({
      measurements: { ...manifest.defaultMeasurements },
      appearance: {
        ...DEFAULT_APPEARANCE,
        faceProportions: { ...DEFAULT_APPEARANCE.faceProportions },
      },
      facePhotoDataUrl: null,
      faceLandmarks: [],
      eyeColorHex: null,
      saveStatus: "idle",
    });
  },

  applyCustomGlbAvatar: async ({
    glbUrl,
    gender,
    sourceProvider,
    avaturnAvatarId = null,
    customerRefUrl = null,
    studioBaseUrl = null,
    name = sourceProvider === "avaturn" ? "My Avaturn 3D Model" : "My Custom 3D Avatar",
  }) => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("atelier3d_photoreal_tryon_v1");
    }
    const baseManifest = getAvatarManifest(gender, "base");
    const reconstruction: ReconstructionMetadata = {
      mode: "avaturn",
      confidence: 0.98,
      poseLandmarksDetected: 0,
      faceLandmarksDetected: 0,
      notes: [
        sourceProvider === "avaturn"
          ? "Photorealistic 3D head, hair, skin, and rigged humanoid body generated via Avaturn SDK."
          : "Custom rigged 3D human GLB imported into the studio.",
      ],
      createdAt: new Date().toISOString(),
    };

    set((s) => ({
      gender,
      customGlbUrl: glbUrl,
      activeTryOnGlbUrl: null,
      customerRefUrl,
      studioBaseUrl,
      hasCustomerRefPhoto: Boolean(customerRefUrl),
      sourceProvider,
      avaturnAvatarId,
      measurements: { ...baseManifest.defaultMeasurements },
      appearance: {
        ...DEFAULT_APPEARANCE,
        faceProportions: { ...DEFAULT_APPEARANCE.faceProportions },
      },
      facePhotoDataUrl: null,
      faceLandmarks: [],
      eyeColorHex: null,
      faceProjectionEnabled: false,
      lastReconstruction: reconstruction,
      activeProfileMode: "personalized",
      showCreatorModal: false,
      showBodyCustomizer: true,
      showSpecsDrawer: false,
      isModelLoading: true,
      modelError: null,
      cameraPreset: "full-body",
      cameraNonce: s.cameraNonce + 1,
    }));

    await get().saveCurrentAsPersonalizedAvatar(name);
  },

  applyPhotoReconstruction: ({
    gender,
    measurements,
    skinToneHex,
    hairColorHex,
    eyeColorHex,
    facePhotoDataUrl,
    faceLandmarks,
    faceProportions,
    reconstruction,
  }) => {
    const needsReload =
      get().gender !== gender || Boolean(get().customGlbUrl);
    set((s) => ({
      gender,
      customGlbUrl: null,
      sourceProvider: "mediapipe",
      avaturnAvatarId: null,
      measurements: { ...measurements },
      appearance: {
        skinToneHex,
        hairColorHex,
        faceProportions: { ...faceProportions },
      },
      facePhotoDataUrl,
      faceLandmarks,
      eyeColorHex,
      faceProjectionEnabled: Boolean(facePhotoDataUrl && faceLandmarks.length >= 460),
      lastReconstruction: reconstruction,
      activeProfileMode: "personalized",
      showCreatorModal: false,
      showBodyCustomizer: true,
      showSpecsDrawer: false,
      saveStatus: "idle",
      isModelLoading: needsReload ? true : s.isModelLoading,
      cameraPreset: faceLandmarks.length >= 460 ? "portrait" : "full-body",
      cameraNonce: s.cameraNonce + 1,
    }));
  },

  activateSavedProfile: () => {
    const saved = get().savedProfile;
    if (!saved) return;
    const currentUrl = get().customGlbUrl;
    const nextUrl = saved.customGlbUrl ?? null;
    const needsReload =
      currentUrl !== nextUrl ||
      saved.gender !== get().gender ||
      saved.presentation !== get().presentation;

    set((s) => ({
      gender: saved.gender,
      presentation: saved.presentation,
      customGlbUrl: nextUrl,
      activeTryOnGlbUrl: null,
      customerRefUrl: saved.customerRefUrl ?? null,
      studioBaseUrl: saved.studioBaseUrl ?? null,
      hasCustomerRefPhoto: Boolean(saved.customerRefUrl),
      sourceProvider: saved.sourceProvider ?? (nextUrl ? "avaturn" : "mediapipe"),
      avaturnAvatarId: saved.avaturnAvatarId ?? null,
      measurements: { ...saved.measurements },
      appearance: {
        ...saved.appearance,
        faceProportions: { ...saved.appearance.faceProportions },
      },
      lastReconstruction: saved.reconstruction,
      activeProfileMode: "personalized",
      showBodyCustomizer: true,
      isModelLoading: needsReload ? true : s.isModelLoading,
      modelError: null,
      cameraPreset: "full-body",
      cameraNonce: s.cameraNonce + 1,
    }));
  },

  saveCurrentAsPersonalizedAvatar: async (name = "My 3D Avatar") => {
    const state = get();
    set({ saveStatus: "saving" });

    // Only persist durable URLs (never massive ephemeral data: URLs in localStorage)
    const durableGlbUrl =
      state.customGlbUrl && !state.customGlbUrl.startsWith("data:")
        ? state.customGlbUrl
        : null;

    const profile: PersonalizedAvatarProfile = {
      id: state.savedProfile?.id ?? "customer-avatar-1",
      name,
      gender: state.gender,
      presentation: state.presentation,
      sourceProvider: state.sourceProvider,
      customGlbUrl: durableGlbUrl,
      avaturnAvatarId: state.avaturnAvatarId,
      customerRefUrl: state.customerRefUrl,
      studioBaseUrl: state.studioBaseUrl,
      measurements: { ...state.measurements },
      appearance: {
        ...state.appearance,
        faceProportions: { ...state.appearance.faceProportions },
      },
      reconstruction: state.lastReconstruction ?? {
        mode: durableGlbUrl ? "avaturn" : "manual",
        confidence: 1,
        poseLandmarksDetected: 0,
        faceLandmarksDetected: 0,
        notes: ["Custom avatar profile saved."],
        createdAt: new Date().toISOString(),
      },
    };

    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      }
      await fetch("/api/avatars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      }).catch(() => null);
    } finally {
      set({
        savedProfile: profile,
        activeProfileMode: "personalized",
        saveStatus: "saved",
      });
    }
  },

  hydrateSavedProfile: async () => {
    if (typeof window === "undefined") return;
    try {
      let found: PersonalizedAvatarProfile | null = null;
      const res = await fetch("/api/avatars");
      if (res.ok) {
        const data = (await res.json()) as {
          avatar: PersonalizedAvatarProfile | null;
        };
        if (data?.avatar) found = data.avatar;
      }
      if (!found) {
        const localRaw = window.localStorage.getItem(STORAGE_KEY);
        if (localRaw) {
          const parsed = JSON.parse(localRaw) as PersonalizedAvatarProfile;
          if (parsed?.measurements && parsed?.gender) found = parsed;
        }
      }
      if (found) {
        set({ savedProfile: found });
        // Automatically load customer's saved 3D avatar if they haven't manually switched yet
        if (get().activeProfileMode === "preset" && found.customGlbUrl) {
          get().activateSavedProfile();
        }
      }
    } catch {
      // Ignore hydration errors on first visit
    }
  },
}));
