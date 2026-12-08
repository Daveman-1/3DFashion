"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Eye, EyeOff, Loader2, Sparkles, X } from "lucide-react";
import type { GarmentSlot } from "@atelier3d/shared";
import { getProductById } from "@/lib/marketplace-catalog";
import {
  buildOutfitSignature,
  useMarketplaceStore,
} from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";

/**
 * High-Speed Identity-Locked Photorealistic 3D Try-On Orchestrator.
 *
 * - Checks server & client caches first (< 50ms instant return if already built).
 * - Runs nano-banana-2 (`1000ms` poll) and immediately reveals an Instant Studio Fit view
 *   right on stage (~10-14s), while Meshy builds the 360° 3D .glb in parallel (~55s, `1500ms` poll)
 *   using direct CDN URL pass-through without multi-MB base64 roundtrips.
 */
export function AutoPhotorealTryOnOverlay() {
  const wornOutfit = useMarketplaceStore((s) => s.wornOutfit);
  const photorealTryOnGlbs = useMarketplaceStore((s) => s.photorealTryOnGlbs);
  const photorealPreviewImages = useMarketplaceStore(
    (s) => s.photorealPreviewImages
  );
  const setPhotorealTryOnResult = useMarketplaceStore(
    (s) => s.setPhotorealTryOnResult
  );

  const customGlbUrl = useViewerStore((s) => s.customGlbUrl);
  const activeTryOnGlbUrl = useViewerStore((s) => s.activeTryOnGlbUrl);
  const customerRefUrl = useViewerStore((s) => s.customerRefUrl);
  const studioBaseUrl = useViewerStore((s) => s.studioBaseUrl);
  const hasCustomerRefPhoto = useViewerStore((s) => s.hasCustomerRefPhoto);
  const setCustomerRefUrls = useViewerStore((s) => s.setCustomerRefUrls);
  const gender = useViewerStore((s) => s.gender);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeRunKeyRef = useRef<string | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [showInstantStage, setShowInstantStage] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const outfitKey = buildOutfitSignature(wornOutfit, customGlbUrl);
  const hasWornItems = outfitKey.length > 0;
  const cachedGlb = outfitKey ? photorealTryOnGlbs[outfitKey] : undefined;
  const cachedPreview = outfitKey ? photorealPreviewImages[outfitKey] : undefined;

  const startTryOnPipeline = useCallback(
    async (targetKey: string, overridePersonDataUrl?: string) => {
      if (!targetKey || activeRunKeyRef.current === targetKey) return;

      const entries = (["full", "top", "bottom", "outerwear"] as GarmentSlot[])
        .map((slot) => ({ slot, sel: useMarketplaceStore.getState().wornOutfit[slot] }))
        .filter(
          (e): e is { slot: GarmentSlot; sel: NonNullable<typeof e.sel> } =>
            Boolean(e.sel)
        );
      if (entries.length === 0) return;

      activeRunKeyRef.current = targetKey;
      setIsRunning(true);
      setShowInstantStage(true);
      setError(null);
      setProgress(12);
      setStage("Step 1/2 · Tailoring outfit onto your locked avatar…");

      try {
        const garments = entries
          .map(({ slot, sel }) => {
            const p = getProductById(sel.productId);
            if (!p) return null;
            const color =
              p.colorways.find((c) => c.id === sel.colorwayId) ?? p.colorways[0];
            return {
              name: p.name,
              imageUrl: p.imageUrl,
              colorwayName: color.name,
              slot,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        const tryOnRes = await fetch("/api/ai/try-on-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "garment-tryon",
            personImageDataUrl: overridePersonDataUrl,
            customerRefUrl,
            studioBaseUrl,
            cacheKey: targetKey,
            gender,
            garments,
          }),
        });
        const tryOnData = (await tryOnRes.json()) as {
          cachedGlbUrl?: string;
          imageDataUrl?: string;
          remoteImageUrl?: string | null;
          customerRefUrl?: string;
          studioBaseUrl?: string;
          error?: string;
        };

        if (!tryOnRes.ok) {
          throw new Error(tryOnData.error || "Identity-locked virtual try-on failed.");
        }

        if (tryOnData.customerRefUrl && (overridePersonDataUrl || !studioBaseUrl)) {
          await setCustomerRefUrls({
            customerRefUrl: tryOnData.customerRefUrl,
            studioBaseUrl: tryOnData.studioBaseUrl ?? null,
          });
        }

        // Fast path: server cache hit returns finished 3D GLB immediately
        if (tryOnData.cachedGlbUrl) {
          setPhotorealTryOnResult(targetKey, {
            glbUrl: tryOnData.cachedGlbUrl,
            ...(tryOnData.imageDataUrl ? { previewImage: tryOnData.imageDataUrl } : {}),
          });
          setProgress(100);
          setIsRunning(false);
          activeRunKeyRef.current = null;
          return;
        }

        if (!tryOnData.imageDataUrl) {
          throw new Error("Identity-locked virtual try-on returned no preview.");
        }

        setPhotorealTryOnResult(targetKey, {
          previewImage: tryOnData.imageDataUrl,
        });
        setProgress(35);
        setStage("Step 2/2 · Instant preview ready · Finalizing 360° 3D rotation…");

        const startRes = await fetch("/api/avatars/generate-3d", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: [tryOnData.remoteImageUrl || tryOnData.imageDataUrl],
            provider: "meshy",
            poseMode: "a-pose",
          }),
        });
        const start = (await startRes.json()) as {
          taskId?: string;
          error?: string;
        };
        if (!startRes.ok || !start.taskId) {
          throw new Error(start.error || "Meshy 3D generation failed to start.");
        }

        const taskId = start.taskId;
        for (let i = 0; i < 110; i++) {
          await new Promise((r) => setTimeout(r, 1500));
          const pollRes = await fetch(
            `/api/avatars/generate-3d?provider=meshy&taskId=${encodeURIComponent(taskId)}&meshyMulti=0&cacheKey=${encodeURIComponent(targetKey)}`
          );
          const poll = (await pollRes.json()) as {
            status?: string;
            progress?: number;
            glbUrl?: string;
            error?: string;
          };

          if (poll.status === "succeeded" && poll.glbUrl) {
            setPhotorealTryOnResult(targetKey, { glbUrl: poll.glbUrl });
            setProgress(100);
            setIsRunning(false);
            activeRunKeyRef.current = null;
            return;
          }
          if (poll.status === "failed" || poll.error) {
            throw new Error(poll.error || "Meshy 3D try-on failed.");
          }
          setProgress((prev) =>
            Math.max(prev, Math.min(96, 35 + Math.round((poll.progress ?? 0) * 0.6)))
          );
        }

        throw new Error("Timed out waiting for Meshy 3D model.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "3D try-on failed.");
        setIsRunning(false);
        activeRunKeyRef.current = null;
      }
    },
    [customerRefUrl, studioBaseUrl, gender, setCustomerRefUrls, setPhotorealTryOnResult]
  );

  useEffect(() => {
    if (
      customGlbUrl &&
      hasWornItems &&
      hasCustomerRefPhoto &&
      !cachedGlb &&
      !activeTryOnGlbUrl &&
      !isRunning &&
      dismissedKey !== outfitKey &&
      !error
    ) {
      void startTryOnPipeline(outfitKey);
    }
  }, [
    customGlbUrl,
    hasWornItems,
    hasCustomerRefPhoto,
    cachedGlb,
    activeTryOnGlbUrl,
    isRunning,
    dismissedKey,
    outfitKey,
    error,
    startTryOnPipeline,
  ]);

  useEffect(() => {
    setError(null);
  }, [outfitKey]);

  useEffect(() => {
    activeRunKeyRef.current = null;
    setIsRunning(false);
    setDismissedKey(null);
    setError(null);
  }, [customGlbUrl]);

  const handlePhotoChosen = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void startTryOnPipeline(outfitKey, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  if (!customGlbUrl || !hasWornItems || activeTryOnGlbUrl) return null;
  if (dismissedKey === outfitKey && !isRunning) return null;

  const selectedNames = (["full", "top", "bottom", "outerwear"] as GarmentSlot[])
    .map((slot) => wornOutfit[slot])
    .filter(Boolean)
    .map((s) => getProductById(s!.productId)?.name)
    .filter(Boolean)
    .join(" + ");

  return (
    <>
      {/* Instant Fit Stage Preview (~10-14s while 360° 3D builds smoothly in background) */}
      {isRunning && cachedPreview && showInstantStage && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center p-16 sm:p-24">
          <div className="pointer-events-auto relative max-h-[68vh] overflow-hidden rounded-3xl border border-zinc-900/15 bg-[#eae6df] shadow-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cachedPreview}
              alt={`Instant studio fit preview for ${selectedNames}`}
              className="max-h-[66vh] w-auto object-contain"
            />
            <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300 backdrop-blur-md">
                <Sparkles className="h-3 w-3" />
                Instant Fit Ready · Building 360° 3D ({progress}%)
              </span>
              <button
                type="button"
                onClick={() => setShowInstantStage(false)}
                className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-zinc-900 shadow-sm hover:bg-white"
              >
                <EyeOff className="h-3 w-3" />
                Hide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Status / Photo Link Bar */}
      <div className="pointer-events-auto fixed bottom-24 left-1/2 z-30 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-zinc-900/15 bg-white/95 p-4 text-zinc-900 shadow-2xl backdrop-blur-xl">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handlePhotoChosen(e.target.files?.[0])}
        />

        {isRunning ? (
          <div className="flex items-center gap-3.5">
            {cachedPreview ? (
              <button
                type="button"
                onClick={() => setShowInstantStage((v) => !v)}
                className="group relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-900/10 shadow-sm"
                title="Toggle large stage preview"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cachedPreview}
                  alt="Locked avatar outfit preview"
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-black/60 py-0.5 text-[9px] font-semibold text-white">
                  <Eye className="mr-0.5 h-2.5 w-2.5" />
                  {showInstantStage ? "Hide" : "Show"}
                </span>
              </button>
            ) : (
              <div className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-amber-300">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="truncate">Wearing {selectedNames}</span>
                <span className="ml-2 font-mono text-[11px]">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                <div
                  className="h-full rounded-full bg-zinc-900 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] text-zinc-600">{stage}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Identity-Locked 3D Try-On
                </div>
                <h3 className="mt-0.5 text-sm font-semibold">
                  {hasCustomerRefPhoto
                    ? `Ready to wear ${selectedNames}`
                    : "Link your photo once for boutique 3D fitting"}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                  {hasCustomerRefPhoto
                    ? "Instant studio preview in ~12s, followed seamlessly by rotatable 360° 3D."
                    : "Select your photo once so we can lock your exact face, hair & pose and tailor every shop garment cleanly."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDismissedKey(outfitKey)}
                aria-label="Dismiss try-on prompt"
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  hasCustomerRefPhoto
                    ? void startTryOnPipeline(outfitKey)
                    : fileInputRef.current?.click()
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
              >
                {hasCustomerRefPhoto ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    Try On in 3D
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5 text-amber-300" />
                    Select My Photo &amp; Try On
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
