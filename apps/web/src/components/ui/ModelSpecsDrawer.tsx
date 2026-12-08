"use client";

import { Cpu, Layers, X } from "lucide-react";
import { getAvatarManifest } from "@/lib/avatar-manifest";
import { useViewerStore } from "@/store/viewer-store";

export function ModelSpecsDrawer() {
  const showSpecsDrawer = useViewerStore((s) => s.showSpecsDrawer);
  const toggleSpecsDrawer = useViewerStore((s) => s.toggleSpecsDrawer);
  const gender = useViewerStore((s) => s.gender);
  const presentation = useViewerStore((s) => s.presentation);
  const customGlbUrl = useViewerStore((s) => s.customGlbUrl);
  const sourceProvider = useViewerStore((s) => s.sourceProvider);
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const metrics = useViewerStore((s) => s.metrics);

  if (!showSpecsDrawer) return null;

  const manifest = getAvatarManifest(gender, presentation);
  const isDark = lightingPreset === "editorial-contrast";

  return (
    <aside
      aria-label="3D model technical specifications"
      className={`pointer-events-auto fixed right-4 top-20 z-20 max-h-[calc(100vh-8rem)] w-[calc(100vw-2rem)] max-w-[310px] overflow-y-auto rounded-2xl border p-4 backdrop-blur-xl sm:right-7 sm:top-24 ${
        isDark
          ? "border-white/10 bg-zinc-900/80 text-zinc-100"
          : "border-zinc-900/10 bg-white/85 text-zinc-900 shadow-lg shadow-zinc-900/5"
      }`}
    >
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 opacity-70" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">
            3D Asset Telemetry
          </h2>
        </div>
        <button
          type="button"
          onClick={toggleSpecsDrawer}
          aria-label="Close technical specifications"
          className="rounded-full p-1 opacity-60 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className={`space-y-4 border-t pt-3 text-xs ${
          isDark ? "border-white/10" : "border-zinc-900/10"
        }`}
      >
        <div>
          <p className="font-semibold">{manifest.subtitle}</p>
          <p className="mt-0.5 opacity-70">
            Skin: {manifest.skinToneLabel} · Hair: {manifest.hairStyleLabel}
          </p>
        </div>

        {/* Live WebGL Mesh Metrics */}
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`rounded-xl p-2.5 ${
              isDark ? "bg-white/[0.07]" : "bg-zinc-900/[0.04]"
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider opacity-60">
              Triangles
            </div>
            <div className="mt-0.5 text-sm font-semibold">
              {metrics ? metrics.triangles.toLocaleString() : "—"}
            </div>
          </div>
          <div
            className={`rounded-xl p-2.5 ${
              isDark ? "bg-white/[0.07]" : "bg-zinc-900/[0.04]"
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider opacity-60">
              Skeleton Rig
            </div>
            <div className="mt-0.5 text-sm font-semibold">
              {metrics ? `${metrics.bones} bones` : "—"}
            </div>
          </div>
          <div
            className={`rounded-xl p-2.5 ${
              isDark ? "bg-white/[0.07]" : "bg-zinc-900/[0.04]"
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider opacity-60">
              Face Blendshapes
            </div>
            <div className="mt-0.5 text-sm font-semibold">
              {metrics ? metrics.morphTargets : "—"}
            </div>
          </div>
          <div
            className={`rounded-xl p-2.5 ${
              isDark ? "bg-white/[0.07]" : "bg-zinc-900/[0.04]"
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider opacity-60">
              Scale Height
            </div>
            <div className="mt-0.5 text-sm font-semibold">
              {metrics ? `${metrics.heightMeters} m` : "—"}
            </div>
          </div>
        </div>

        {/* Asset Manifest Info */}
        <div
          className={`space-y-1.5 border-t pt-3 ${
            isDark ? "border-white/10" : "border-zinc-900/10"
          }`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-60">
            <Layers className="h-3 w-3" /> Canonical Asset Manifest
          </div>
          <div className="flex justify-between gap-2">
            <span className="opacity-60">Format</span>
            <span className="font-mono text-[11px]">GLB (Meshopt + WebP)</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="opacity-60">Rig Standard</span>
            <span className="font-mono text-[11px]">
              {customGlbUrl ? "Humanoid (Avaturn/Mixamo)" : manifest.skeletonStandard}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="opacity-60">Asset Path</span>
            <span className="truncate font-mono text-[11px]">
              {customGlbUrl
                ? customGlbUrl.startsWith("data:")
                  ? `${sourceProvider} (embedded GLB)`
                  : customGlbUrl
                : manifest.glbUrl}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="opacity-60">License</span>
            <span>{manifest.license}</span>
          </div>
        </div>

        <p
          className={`rounded-xl border p-2.5 text-[11px] leading-relaxed opacity-75 ${
            isDark ? "border-white/10" : "border-zinc-900/10"
          }`}
        >
          Commercial studio GLBs from Blender, Character Creator, or Daz3D can
          replace any entry in{" "}
          <code className="font-mono">src/lib/avatar-manifest.ts</code> without
          modifying viewer components.
        </p>
      </div>
    </aside>
  );
}
