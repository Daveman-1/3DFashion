"use client";

import {
  Camera,
  Check,
  RotateCcw,
  Save,
  Sliders,
  X,
} from "lucide-react";
import type { BodyMeasurements } from "@atelier3d/shared";
import { useViewerStore } from "@/store/viewer-store";

const SKIN_TONE_PRESETS: { label: string; hex: string | null }[] = [
  { label: "Original", hex: null },
  { label: "Porcelain", hex: "#f2d6c3" },
  { label: "Fair Warm", hex: "#e6bfa3" },
  { label: "Light Olive", hex: "#d6a885" },
  { label: "Golden Tan", hex: "#c38e66" },
  { label: "Warm Caramel", hex: "#a9714b" },
  { label: "Chestnut", hex: "#855233" },
  { label: "Deep Espresso", hex: "#5a3522" },
];

const MEASUREMENT_SLIDERS: {
  key: keyof BodyMeasurements;
  label: string;
  unit: string;
  min: number;
  max: number;
}[] = [
  { key: "heightCm", label: "Height", unit: "cm", min: 148, max: 205 },
  { key: "weightKg", label: "Weight", unit: "kg", min: 42, max: 135 },
  { key: "chestCm", label: "Chest", unit: "cm", min: 74, max: 136 },
  { key: "waistCm", label: "Waist", unit: "cm", min: 54, max: 124 },
  { key: "hipsCm", label: "Hips", unit: "cm", min: 80, max: 138 },
  { key: "shoulderWidthCm", label: "Shoulder Width", unit: "cm", min: 34, max: 58 },
  { key: "inseamCm", label: "Leg Length (Inseam)", unit: "cm", min: 65, max: 98 },
];

export function BodyCustomizerDrawer() {
  const showBodyCustomizer = useViewerStore((s) => s.showBodyCustomizer);
  const setShowBodyCustomizer = useViewerStore((s) => s.setShowBodyCustomizer);
  const setShowCreatorModal = useViewerStore((s) => s.setShowCreatorModal);
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const measurements = useViewerStore((s) => s.measurements);
  const appearance = useViewerStore((s) => s.appearance);
  const customGlbUrl = useViewerStore((s) => s.customGlbUrl);
  const sourceProvider = useViewerStore((s) => s.sourceProvider);
  const facePhotoDataUrl = useViewerStore((s) => s.facePhotoDataUrl);
  const faceProjectionEnabled = useViewerStore((s) => s.faceProjectionEnabled);
  const lastReconstruction = useViewerStore((s) => s.lastReconstruction);
  const saveStatus = useViewerStore((s) => s.saveStatus);

  const updateMeasurement = useViewerStore((s) => s.updateMeasurement);
  const setSkinToneHex = useViewerStore((s) => s.setSkinToneHex);
  const setFaceProjectionEnabled = useViewerStore(
    (s) => s.setFaceProjectionEnabled
  );
  const selectCameraPreset = useViewerStore((s) => s.selectCameraPreset);
  const setFaceProportion = useViewerStore((s) => s.setFaceProportion);
  const resetCustomization = useViewerStore((s) => s.resetCustomization);
  const saveCurrentAsPersonalizedAvatar = useViewerStore(
    (s) => s.saveCurrentAsPersonalizedAvatar
  );

  if (!showBodyCustomizer) return null;

  const isDark = lightingPreset === "editorial-contrast";

  return (
    <aside
      aria-label="Real-time body customization"
      className={`pointer-events-auto fixed right-4 top-20 z-20 flex max-h-[calc(100vh-8rem)] w-[calc(100vw-2rem)] max-w-[330px] flex-col overflow-hidden rounded-2xl border backdrop-blur-xl sm:right-7 sm:top-24 ${
        isDark
          ? "border-white/10 bg-zinc-900/82 text-zinc-100"
          : "border-zinc-900/10 bg-white/86 text-zinc-900 shadow-xl shadow-zinc-900/5"
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b px-4 py-3.5 ${
          isDark ? "border-white/10" : "border-zinc-900/10"
        }`}
      >
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 opacity-70" />
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">
              Body & Appearance
            </h2>
            <p className="text-[10px] opacity-65">
              Updates 3D human anatomy in real time
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowBodyCustomizer(false)}
          aria-label="Close body customizer"
          className="rounded-full p-1 opacity-60 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-xs">
        {/* Photo scan status banner or quick launch */}
        {lastReconstruction ? (
          <div
            className={`space-y-2 rounded-xl border p-2.5 text-[11px] ${
              isDark
                ? "border-emerald-400/25 bg-emerald-950/40 text-emerald-200"
                : "border-emerald-700/20 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span>
                {customGlbUrl
                  ? sourceProvider === "avaturn"
                    ? "Avaturn Photorealistic 3D Model"
                    : "Custom Imported 3D Model"
                  : "Photo Reconstruction Active"}
              </span>
              <span>{Math.round(lastReconstruction.confidence * 100)}%</span>
            </div>
            {facePhotoDataUrl && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={facePhotoDataUrl}
                    alt="Uploaded face source"
                    className="h-8 w-8 rounded-full border border-current/20 object-cover"
                  />
                  <span className="text-[11px] font-medium">
                    Face Texture Match
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFaceProjectionEnabled(!faceProjectionEnabled)
                  }
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                    faceProjectionEnabled
                      ? "bg-emerald-700 text-white"
                      : "bg-black/15 opacity-75"
                  }`}
                >
                  {faceProjectionEnabled ? "ON" : "OFF"}
                </button>
              </div>
            )}
            <div className="flex gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => selectCameraPreset("portrait")}
                className="flex-1 rounded-lg bg-black/10 py-1 text-[10px] font-semibold hover:bg-black/15"
              >
                Inspect Face
              </button>
              <button
                type="button"
                onClick={() => selectCameraPreset("full-body")}
                className="flex-1 rounded-lg bg-black/10 py-1 text-[10px] font-semibold hover:bg-black/15"
              >
                Full Body
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreatorModal(true)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
              isDark
                ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
                : "border-zinc-900/15 bg-zinc-900/[0.04] text-zinc-900 hover:bg-zinc-900/[0.08]"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Scan With Camera / Upload Photo
          </button>
        )}

        {/* Real-time Measurement Sliders */}
        <div className="space-y-3">
          {MEASUREMENT_SLIDERS.map((slider) => {
            const value = measurements[slider.key];
            return (
              <div key={slider.key}>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-medium opacity-80">
                    {slider.label}
                  </label>
                  <span className="font-mono text-[11px] font-semibold">
                    {value} {slider.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  step={1}
                  value={value}
                  onChange={(e) =>
                    updateMeasurement(slider.key, Number(e.target.value))
                  }
                  className="h-1.5 w-full cursor-pointer accent-zinc-900"
                />
              </div>
            );
          })}
        </div>

        {/* Skin Tone Selector */}
        <div
          className={`border-t pt-3.5 ${
            isDark ? "border-white/10" : "border-zinc-900/10"
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-65">
              Skin Tone Calibration
            </span>
            <label className="cursor-pointer text-[10px] underline opacity-75 hover:opacity-100">
              Custom
              <input
                type="color"
                value={appearance.skinToneHex ?? "#d9b398"}
                onChange={(e) => setSkinToneHex(e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {appearance.skinToneHex &&
              !SKIN_TONE_PRESETS.some(
                (t) => t.hex?.toLowerCase() === appearance.skinToneHex?.toLowerCase()
              ) && (
                <button
                  type="button"
                  title={`Matched from photo (${appearance.skinToneHex})`}
                  onClick={() => setSkinToneHex(appearance.skinToneHex)}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] transition ${
                    isDark
                      ? "border-emerald-400 bg-emerald-400/15"
                      : "border-emerald-700 bg-emerald-50"
                  }`}
                >
                  <span
                    className="h-5 w-5 rounded-full border border-black/15"
                    style={{ backgroundColor: appearance.skinToneHex }}
                  />
                  <span className="max-w-full truncate font-semibold">
                    Photo
                  </span>
                </button>
              )}
            {SKIN_TONE_PRESETS.map((tone) => {
              const active = appearance.skinToneHex === tone.hex;
              return (
                <button
                  key={tone.label}
                  type="button"
                  title={tone.label}
                  onClick={() => setSkinToneHex(tone.hex)}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] transition ${
                    active
                      ? isDark
                        ? "border-white bg-white/15"
                        : "border-zinc-900 bg-zinc-900/5"
                      : isDark
                        ? "border-white/10 hover:border-white/30"
                        : "border-zinc-900/10 hover:border-zinc-900/30"
                  }`}
                >
                  <span
                    className="h-5 w-5 rounded-full border border-black/15"
                    style={{
                      background:
                        tone.hex ??
                        "linear-gradient(135deg, #f0d5c2 0%, #c79a7d 100%)",
                    }}
                  />
                  <span className="truncate max-w-full opacity-80">
                    {tone.label.split(" ")[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtle Facial Structure Sliders */}
        <div
          className={`space-y-2.5 border-t pt-3.5 ${
            isDark ? "border-white/10" : "border-zinc-900/10"
          }`}
        >
          <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] opacity-65">
            Facial Structure
          </span>
          <div>
            <div className="mb-1 flex justify-between text-[11px]">
              <span className="opacity-80">Cheekbone Fullness</span>
              <span className="font-mono">
                {appearance.faceProportions.cheekWidth.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={appearance.faceProportions.cheekWidth}
              onChange={(e) =>
                setFaceProportion("cheekWidth", Number(e.target.value))
              }
              className="h-1.5 w-full cursor-pointer accent-zinc-900"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px]">
              <span className="opacity-80">Jawline Width</span>
              <span className="font-mono">
                {appearance.faceProportions.jawWidth.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={appearance.faceProportions.jawWidth}
              onChange={(e) =>
                setFaceProportion("jawWidth", Number(e.target.value))
              }
              className="h-1.5 w-full cursor-pointer accent-zinc-900"
            />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div
        className={`flex items-center gap-2 border-t px-4 py-3 ${
          isDark ? "border-white/10" : "border-zinc-900/10"
        }`}
      >
        <button
          type="button"
          onClick={resetCustomization}
          title="Reset to default proportions"
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
            isDark
              ? "border-white/15 hover:bg-white/10"
              : "border-zinc-900/15 hover:bg-zinc-900/5"
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
        <button
          type="button"
          onClick={() => void saveCurrentAsPersonalizedAvatar()}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            saveStatus === "saved"
              ? "bg-emerald-700 text-white"
              : isDark
                ? "bg-white text-zinc-950 hover:bg-zinc-200"
                : "bg-zinc-900 text-white hover:bg-zinc-800"
          }`}
        >
          {saveStatus === "saved" ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Saved to Profile
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" />
              Save My Avatar
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
