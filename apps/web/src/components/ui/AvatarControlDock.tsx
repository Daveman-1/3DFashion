"use client";

import { useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Ruler,
  Sliders,
  Sparkles,
  User,
} from "lucide-react";
import type {
  AnimationPresetId,
  AvatarGender,
  AvatarPresentationMode,
} from "@atelier3d/shared";
import { getAvatarManifest } from "@/lib/avatar-manifest";
import { useViewerStore } from "@/store/viewer-store";

export function AvatarControlDock() {
  const gender = useViewerStore((s) => s.gender);
  const presentation = useViewerStore((s) => s.presentation);
  const animationPreset = useViewerStore((s) => s.animationPreset);
  const isPlaying = useViewerStore((s) => s.isPlaying);
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const measurements = useViewerStore((s) => s.measurements);
  const activeProfileMode = useViewerStore((s) => s.activeProfileMode);
  const savedProfile = useViewerStore((s) => s.savedProfile);

  const setGender = useViewerStore((s) => s.setGender);
  const setPresentation = useViewerStore((s) => s.setPresentation);
  const setAnimationPreset = useViewerStore((s) => s.setAnimationPreset);
  const togglePlay = useViewerStore((s) => s.togglePlay);
  const setShowCreatorModal = useViewerStore((s) => s.setShowCreatorModal);
  const setShowBodyCustomizer = useViewerStore((s) => s.setShowBodyCustomizer);
  const activateSavedProfile = useViewerStore((s) => s.activateSavedProfile);

  const [collapsed, setCollapsed] = useState(false);

  const manifest = getAvatarManifest(gender, presentation);
  const isDark = lightingPreset === "editorial-contrast";

  const surfaceClass = isDark
    ? "border-white/10 bg-zinc-900/75 text-zinc-100"
    : "border-zinc-900/10 bg-white/80 text-zinc-900 shadow-lg shadow-zinc-900/5";

  const mutedText = isDark ? "text-zinc-400" : "text-zinc-500";
  const subtleSurface = isDark ? "bg-white/[0.07]" : "bg-zinc-900/[0.045]";
  const activePill = isDark
    ? "bg-white text-zinc-950 shadow-sm"
    : "bg-zinc-900 text-white shadow-sm";

  const motionOptions: { id: AnimationPresetId; label: string }[] = [
    ...manifest.recommendedMotions.map((m) => ({ id: m.id, label: m.label })),
    { id: "static-reference", label: "Static A-Pose" },
  ];

  return (
    <aside
      aria-label="Human model controls"
      className={`pointer-events-auto fixed left-4 top-20 z-20 w-[calc(100vw-2rem)] max-w-[300px] rounded-2xl border backdrop-blur-xl transition-all sm:left-7 sm:top-24 ${surfaceClass}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full ${subtleSurface}`}
          >
            {activeProfileMode === "personalized" ? (
              <Sparkles className="h-4 w-4 text-amber-500" />
            ) : (
              <User className="h-4 w-4" />
            )}
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-60">
              {activeProfileMode === "personalized"
                ? "Personalized Avatar"
                : "3D Human Model"}
            </p>
            <h1 className="text-sm font-semibold leading-tight">
              {activeProfileMode === "personalized"
                ? savedProfile?.name ?? "My 3D Model"
                : manifest.displayName}{" "}
              ·{" "}
              <span className="font-normal opacity-80">
                {gender === "female" ? "Female" : "Male"}
              </span>
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={
            collapsed ? "Expand model controls" : "Collapse model controls"
          }
          className={`rounded-full p-1.5 transition hover:opacity-100 ${mutedText}`}
        >
          {collapsed ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronUp className="h-4 w-4" />
          )}
        </button>
      </div>

      {!collapsed && (
        <div
          className={`space-y-4 border-t px-4 pb-4 pt-3.5 ${
            isDark ? "border-white/10" : "border-zinc-900/10"
          }`}
        >
          {/* Saved Personalized Avatar Quick Recall OR Scan CTA */}
          <div className="space-y-1.5">
            {savedProfile && (
              <button
                type="button"
                onClick={activateSavedProfile}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  activeProfileMode === "personalized"
                    ? isDark
                      ? "border-amber-300/60 bg-amber-300/15 text-amber-200"
                      : "border-emerald-700/30 bg-emerald-50 text-emerald-900"
                    : isDark
                      ? "border-white/10 bg-white/5 hover:bg-white/10"
                      : "border-zinc-900/10 bg-white/70 hover:bg-white"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  {savedProfile.name}
                </span>
                <span className="text-[10px] opacity-70">
                  {savedProfile.measurements.heightCm}cm
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCreatorModal(true)}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                isDark
                  ? "bg-white text-zinc-950 hover:bg-zinc-200"
                  : "bg-zinc-900 text-white hover:bg-zinc-800"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              {savedProfile ? "Rescan From Camera / Photo" : "Scan Your Photo to 3D"}
            </button>
          </div>

          {/* Gender Switcher */}
          <div>
            <label
              className={`mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] ${mutedText}`}
            >
              Base Models
            </label>
            <div
              className={`grid grid-cols-2 gap-1 rounded-xl p-1 ${subtleSurface}`}
            >
              {(["female", "male"] as AvatarGender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                    gender === g && activeProfileMode === "preset"
                      ? activePill
                      : `${mutedText} hover:text-current`
                  }`}
                >
                  {g === "female" ? "Female (Elena)" : "Male (Marcus)"}
                </button>
              ))}
            </div>
          </div>

          {/* Presentation Mode */}
          <div>
            <label
              className={`mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] ${mutedText}`}
            >
              Presentation Layer
            </label>
            <div
              className={`grid grid-cols-2 gap-1 rounded-xl p-1 ${subtleSurface}`}
            >
              {(
                [
                  { id: "base", label: "Base Anatomy" },
                  { id: "studio", label: "Studio Attire" },
                ] as { id: AvatarPresentationMode; label: string }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setPresentation(mode.id)}
                  className={`rounded-lg py-1.5 text-xs font-medium transition ${
                    presentation === mode.id
                      ? activePill
                      : `${mutedText} hover:text-current`
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Natural Motion Selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${mutedText}`}
              >
                Natural Motion
              </label>
              {animationPreset !== "static-reference" && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition ${subtleSurface}`}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-2.5 w-2.5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-2.5 w-2.5" /> Play
                    </>
                  )}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {motionOptions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAnimationPreset(m.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                    animationPreset === m.id
                      ? isDark
                        ? "border-white bg-white text-zinc-950"
                        : "border-zinc-900 bg-zinc-900 text-white"
                      : isDark
                        ? "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                        : "border-zinc-900/10 bg-white/60 text-zinc-700 hover:bg-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Anthropometric Measurements Preview */}
          <div className={`rounded-xl p-3 ${subtleSurface}`}>
            <div className="mb-2 flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] ${mutedText}`}
              >
                <Ruler className="h-3 w-3" /> Live Proportions
              </span>
              <button
                type="button"
                onClick={() => setShowBodyCustomizer(true)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold underline underline-offset-2 opacity-80 hover:opacity-100"
              >
                <Sliders className="h-2.5 w-2.5" />
                Customize
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-xs font-semibold">
                  {measurements.heightCm} cm
                </div>
                <div className={`text-[10px] ${mutedText}`}>Height</div>
              </div>
              <div>
                <div className="text-xs font-semibold">
                  {measurements.chestCm} cm
                </div>
                <div className={`text-[10px] ${mutedText}`}>Chest</div>
              </div>
              <div>
                <div className="text-xs font-semibold">
                  {measurements.waistCm} cm
                </div>
                <div className={`text-[10px] ${mutedText}`}>Waist</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
