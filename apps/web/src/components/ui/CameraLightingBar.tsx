"use client";

import { Camera, RotateCcw, RotateCw, Sun } from "lucide-react";
import type { CameraPresetId, StudioLightingPresetId } from "@atelier3d/shared";
import { CAMERA_PRESETS, LIGHTING_PRESETS } from "@/lib/avatar-manifest";
import { useViewerStore } from "@/store/viewer-store";

const CAMERA_BUTTONS: CameraPresetId[] = [
  "full-body",
  "front",
  "side-left",
  "side-right",
  "rear",
  "portrait",
  "hands-detail",
];

const LIGHTING_SWATCHES: { id: StudioLightingPresetId; swatch: string }[] = [
  { id: "daylight-atelier", swatch: "#f5f1ea" },
  { id: "warm-boutique", swatch: "#e7cfa8" },
  { id: "editorial-contrast", swatch: "#27272a" },
];

export function CameraLightingBar() {
  const cameraPreset = useViewerStore((s) => s.cameraPreset);
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const autoRotate = useViewerStore((s) => s.autoRotate);

  const selectCameraPreset = useViewerStore((s) => s.selectCameraPreset);
  const setLightingPreset = useViewerStore((s) => s.setLightingPreset);
  const toggleAutoRotate = useViewerStore((s) => s.toggleAutoRotate);

  const isDark = lightingPreset === "editorial-contrast";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-3 sm:bottom-6">
      <div
        className={`pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border px-3 py-2 backdrop-blur-xl transition-colors sm:rounded-full sm:px-4 ${
          isDark
            ? "border-white/10 bg-zinc-900/75 text-zinc-200"
            : "border-zinc-900/10 bg-white/80 text-zinc-800 shadow-lg shadow-zinc-900/5"
        }`}
      >
        {/* Camera Angle Presets */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <Camera className="mr-1 hidden h-3.5 w-3.5 opacity-50 sm:block" />
          {CAMERA_BUTTONS.map((id) => {
            const preset = CAMERA_PRESETS[id];
            const active = cameraPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectCameraPreset(id)}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? isDark
                      ? "bg-white text-zinc-950"
                      : "bg-zinc-900 text-white"
                    : isDark
                      ? "text-zinc-300 hover:bg-white/10"
                      : "text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-900"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="hidden h-4 w-px bg-current opacity-15 sm:block" />

        {/* 360° Turntable & Reset */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleAutoRotate}
            aria-pressed={autoRotate}
            title="Toggle 360-degree turntable rotation"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              autoRotate
                ? isDark
                  ? "bg-amber-300 text-zinc-950"
                  : "bg-zinc-900 text-white"
                : isDark
                  ? "text-zinc-300 hover:bg-white/10"
                  : "text-zinc-600 hover:bg-zinc-900/5"
            }`}
          >
            <RotateCw className={`h-3 w-3 ${autoRotate ? "animate-spin" : ""}`} />
            <span>360°</span>
          </button>

          <button
            type="button"
            onClick={() => selectCameraPreset("full-body")}
            title="Reset camera view"
            className={`rounded-full p-1.5 transition ${
              isDark
                ? "text-zinc-300 hover:bg-white/10"
                : "text-zinc-600 hover:bg-zinc-900/5"
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="hidden h-4 w-px bg-current opacity-15 sm:block" />

        {/* Studio Lighting Swatches */}
        <div className="flex items-center gap-1.5">
          <Sun className="h-3.5 w-3.5 opacity-50" />
          {LIGHTING_SWATCHES.map(({ id, swatch }) => {
            const active = lightingPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setLightingPreset(id)}
                title={LIGHTING_PRESETS[id].label}
                aria-label={`Switch lighting to ${LIGHTING_PRESETS[id].label}`}
                className={`h-5 w-5 rounded-full border transition ${
                  active
                    ? isDark
                      ? "scale-110 border-white ring-2 ring-white/40"
                      : "scale-110 border-zinc-900 ring-2 ring-zinc-900/20"
                    : "border-zinc-500/40 hover:scale-105"
                }`}
                style={{ backgroundColor: swatch }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
