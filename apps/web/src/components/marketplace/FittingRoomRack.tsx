"use client";

import { useRef, useState } from "react";
import {
  Bookmark,
  Box,
  Camera,
  CheckCircle2,
  Layers,
  Loader2,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { evaluateGarmentFit, type GarmentSlot } from "@atelier3d/shared";
import {
  FASHION_SHOPS,
  MARKETPLACE_PRODUCTS,
  getProductById,
  getShopById,
} from "@/lib/marketplace-catalog";
import {
  buildOutfitSignature,
  useMarketplaceStore,
} from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";

const SLOT_LABELS: Record<GarmentSlot, string> = {
  full: "Dress / Gown",
  top: "Top",
  bottom: "Bottom",
  outerwear: "Outerwear",
};

export function FittingRoomRack() {
  const showFittingRack = useMarketplaceStore((s) => s.showFittingRack);
  const setShowFittingRack = useMarketplaceStore((s) => s.setShowFittingRack);
  const wornOutfit = useMarketplaceStore((s) => s.wornOutfit);
  const compareSlotA = useMarketplaceStore((s) => s.compareSlotA);
  const compareSlotB = useMarketplaceStore((s) => s.compareSlotB);
  const activeCompareSlot = useMarketplaceStore((s) => s.activeCompareSlot);
  const savedOutfits = useMarketplaceStore((s) => s.savedOutfits);
  const digitizedGarmentGlbs = useMarketplaceStore((s) => s.digitizedGarmentGlbs);
  const setDigitizedGarmentGlb = useMarketplaceStore(
    (s) => s.setDigitizedGarmentGlb
  );
  const photorealTryOnGlbs = useMarketplaceStore((s) => s.photorealTryOnGlbs);
  const photorealPreviewImages = useMarketplaceStore(
    (s) => s.photorealPreviewImages
  );
  const setPhotorealTryOnResult = useMarketplaceStore(
    (s) => s.setPhotorealTryOnResult
  );

  const tryOnProduct = useMarketplaceStore((s) => s.tryOnProduct);
  const updateWornColorway = useMarketplaceStore((s) => s.updateWornColorway);
  const updateWornSize = useMarketplaceStore((s) => s.updateWornSize);
  const removeWornSlot = useMarketplaceStore((s) => s.removeWornSlot);
  const clearWornOutfit = useMarketplaceStore((s) => s.clearWornOutfit);
  const saveCompareSlot = useMarketplaceStore((s) => s.saveCompareSlot);
  const activateCompareSlot = useMarketplaceStore((s) => s.activateCompareSlot);
  const saveCurrentOutfit = useMarketplaceStore((s) => s.saveCurrentOutfit);
  const loadSavedOutfit = useMarketplaceStore((s) => s.loadSavedOutfit);
  const deleteSavedOutfit = useMarketplaceStore((s) => s.deleteSavedOutfit);
  const addWornOutfitToCart = useMarketplaceStore((s) => s.addWornOutfitToCart);
  const setActiveView = useMarketplaceStore((s) => s.setActiveView);
  const customShops = useMarketplaceStore((s) => s.customShops);
  const customProducts = useMarketplaceStore((s) => s.customProducts);

  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const measurements = useViewerStore((s) => s.measurements);
  const gender = useViewerStore((s) => s.gender);
  const activeTryOnGlbUrl = useViewerStore((s) => s.activeTryOnGlbUrl);
  const setActiveTryOnGlbUrl = useViewerStore((s) => s.setActiveTryOnGlbUrl);
  const customGlbUrl = useViewerStore((s) => s.customGlbUrl);
  const customerRefUrl = useViewerStore((s) => s.customerRefUrl);
  const studioBaseUrl = useViewerStore((s) => s.studioBaseUrl);
  const hasCustomerRefPhoto = useViewerStore((s) => s.hasCustomerRefPhoto);
  const setCustomerRefUrls = useViewerStore((s) => s.setCustomerRefUrls);
  const showBodyCustomizer = useViewerStore((s) => s.showBodyCustomizer);
  const showSpecsDrawer = useViewerStore((s) => s.showSpecsDrawer);

  const refPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [rackTab, setRackTab] = useState<"worn" | "browse" | "saved">("worn");
  const [rackShopFilter, setRackShopFilter] = useState<string>("all");
  const [digitizingProductId, setDigitizingProductId] = useState<string | null>(
    null
  );
  const [digitizeProgress, setDigitizeProgress] = useState<number>(0);

  const [isGeneratingTryOn, setIsGeneratingTryOn] = useState(false);
  const [tryOnStage, setTryOnStage] = useState("");
  const [tryOnProgress, setTryOnProgress] = useState(0);
  const [tryOnError, setTryOnError] = useState<string | null>(null);

  const runPhotorealistic3DTryOn = async (overridePersonDataUrl?: string) => {
    const entries = (["full", "top", "bottom", "outerwear"] as GarmentSlot[])
      .map((slot) => ({ slot, sel: wornOutfit[slot] }))
      .filter(
        (e): e is { slot: GarmentSlot; sel: NonNullable<typeof e.sel> } =>
          Boolean(e.sel)
      );

    if (entries.length === 0 || isGeneratingTryOn) return;

    if (!overridePersonDataUrl && !hasCustomerRefPhoto) {
      refPhotoInputRef.current?.click();
      return;
    }

    const outfitKey = buildOutfitSignature(wornOutfit, customGlbUrl);
    setIsGeneratingTryOn(true);
    setTryOnError(null);
    setTryOnProgress(10);
    setTryOnStage("Step 1/2 · Dressing your locked studio avatar…");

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
          cacheKey: outfitKey,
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
        throw new Error(tryOnData.error || "Identity-locked try-on failed.");
      }

      if (tryOnData.customerRefUrl && (overridePersonDataUrl || !studioBaseUrl)) {
        await setCustomerRefUrls({
          customerRefUrl: tryOnData.customerRefUrl,
          studioBaseUrl: tryOnData.studioBaseUrl ?? null,
        });
      }

      if (tryOnData.cachedGlbUrl) {
        setPhotorealTryOnResult(outfitKey, {
          glbUrl: tryOnData.cachedGlbUrl,
          ...(tryOnData.imageDataUrl ? { previewImage: tryOnData.imageDataUrl } : {}),
        });
        setTryOnProgress(100);
        setIsGeneratingTryOn(false);
        return;
      }

      if (!tryOnData.imageDataUrl) {
        throw new Error("Identity-locked try-on returned no preview.");
      }

      setPhotorealTryOnResult(outfitKey, {
        previewImage: tryOnData.imageDataUrl,
      });
      setTryOnProgress(35);
      setTryOnStage("Step 2/2 · Building 360° 3D model on Meshy…");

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
        throw new Error(start.error || "Meshy 3D try-on job failed to start.");
      }

      const taskId = start.taskId;
      for (let attempt = 0; attempt < 110; attempt++) {
        await new Promise((r) => setTimeout(r, 1500));
        const pollRes = await fetch(
          `/api/avatars/generate-3d?provider=meshy&taskId=${encodeURIComponent(taskId)}&meshyMulti=0&cacheKey=${encodeURIComponent(outfitKey)}`
        );
        const poll = (await pollRes.json()) as {
          status?: string;
          progress?: number;
          glbUrl?: string;
          error?: string;
        };
        if (poll.status === "succeeded" && poll.glbUrl) {
          setPhotorealTryOnResult(outfitKey, { glbUrl: poll.glbUrl });
          setTryOnProgress(100);
          setIsGeneratingTryOn(false);
          return;
        }
        if (poll.status === "failed" || poll.error) {
          throw new Error(poll.error || "Meshy 3D generation failed.");
        }
        setTryOnProgress((prev) =>
          Math.max(prev, Math.min(95, 35 + Math.round((poll.progress ?? 0) * 0.6)))
        );
      }
      throw new Error("Timed out waiting for Meshy 3D try-on model.");
    } catch (err) {
      setTryOnError(
        err instanceof Error ? err.message : "Photorealistic 3D try-on failed."
      );
      setIsGeneratingTryOn(false);
    }
  };

  const handleRefPhotoPicked = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void runPhotorealistic3DTryOn(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDigitizeGarmentWithMeshy = async (
    productId: string,
    imageUrl: string
  ) => {
    if (digitizingProductId) return;
    setDigitizingProductId(productId);
    setDigitizeProgress(10);

    try {
      // Convert product studio photo into base64 data URI for Meshy API
      const imgRes = await fetch(imageUrl);
      const blob = await imgRes.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const startRes = await fetch("/api/avatars/generate-3d", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: [dataUrl], provider: "meshy" }),
      });
      const start = (await startRes.json()) as {
        taskId?: string;
        error?: string;
      };
      if (!startRes.ok || !start.taskId) {
        throw new Error(start.error || "Meshy garment generation failed.");
      }

      const taskId = start.taskId;
      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((r) => setTimeout(r, 3500));
        const pollRes = await fetch(
          `/api/avatars/generate-3d?provider=meshy&taskId=${encodeURIComponent(taskId)}&meshyMulti=0`
        );
        const poll = (await pollRes.json()) as {
          status?: string;
          progress?: number;
          glbUrl?: string;
          error?: string;
        };
        if (poll.status === "succeeded" && poll.glbUrl) {
          setDigitizedGarmentGlb(productId, poll.glbUrl);
          setDigitizingProductId(null);
          return;
        }
        if (poll.status === "failed" || poll.error) {
          throw new Error(poll.error || "Meshy garment digitization failed.");
        }
        setDigitizeProgress((prev) => Math.max(prev, poll.progress ?? prev + 4));
      }
      throw new Error("Timed out waiting for Meshy 3D garment.");
    } catch (err) {
      console.error("Meshy garment digitization error:", err);
      setDigitizingProductId(null);
    }
  };

  // Yield right-side dock cleanly if Body Customizer or Model Specs drawer is open
  if (!showFittingRack || showBodyCustomizer || showSpecsDrawer) return null;

  const isDark = lightingPreset === "editorial-contrast";
  const wornEntries = (
    ["full", "top", "bottom", "outerwear"] as GarmentSlot[]
  )
    .map((slot) => ({ slot, sel: wornOutfit[slot] }))
    .filter(
      (entry): entry is { slot: GarmentSlot; sel: NonNullable<typeof entry.sel> } =>
        Boolean(entry.sel)
    );

  const wornTotalUsd = wornEntries.reduce((sum, e) => {
    const p = getProductById(e.sel.productId);
    return sum + (p?.priceUsd ?? 0);
  }, 0);

  const allShops = [...customShops, ...FASHION_SHOPS];
  const allProducts = [...customProducts, ...MARKETPLACE_PRODUCTS];

  const browseProducts = allProducts.filter(
    (p) => rackShopFilter === "all" || p.shopId === rackShopFilter
  );

  return (
    <aside
      aria-label="Virtual Fitting Room rack"
      className={`pointer-events-auto fixed right-4 top-20 z-20 flex max-h-[calc(100vh-8.5rem)] w-[calc(100vw-2rem)] max-w-[340px] flex-col overflow-hidden rounded-2xl border backdrop-blur-xl sm:right-7 sm:top-24 ${
        isDark
          ? "border-white/10 bg-zinc-900/82 text-zinc-100"
          : "border-zinc-900/10 bg-white/86 text-zinc-900 shadow-xl shadow-zinc-900/5"
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b px-4 py-3 ${
          isDark ? "border-white/10" : "border-zinc-900/10"
        }`}
      >
        <div className="flex items-center gap-2">
          <Shirt className="h-4 w-4 text-amber-500" />
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em]">
              Virtual Fitting Room
            </h2>
            <p className="text-[10px] opacity-65">
              {wornEntries.length === 0
                ? "Select garments to try on your 3D model"
                : `${wornEntries.length} garment${wornEntries.length > 1 ? "s" : ""} worn · $${wornTotalUsd}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowFittingRack(false)}
          aria-label="Hide fitting room rack"
          className="rounded-full p-1 opacity-60 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        className={`grid grid-cols-3 gap-1 border-b p-1.5 text-[11px] ${
          isDark ? "border-white/10" : "border-zinc-900/10"
        }`}
      >
        {(
          [
            { id: "worn", label: `Worn (${wornEntries.length})` },
            { id: "browse", label: "Quick Rack" },
            { id: "saved", label: `Saved (${savedOutfits.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRackTab(tab.id)}
            className={`rounded-lg py-1.5 font-semibold transition ${
              rackTab === tab.id
                ? isDark
                  ? "bg-white text-zinc-950"
                  : "bg-zinc-900 text-white"
                : "opacity-65 hover:opacity-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
        {rackTab === "worn" && (
          <>
            {wornEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-current/20 p-5 text-center">
                <Sparkles className="mx-auto h-6 w-6 text-amber-500" />
                <p className="mt-2 font-semibold">No clothes tried on yet</p>
                <p className="mt-1 text-[11px] opacity-70">
                  Browse shops in the Marketplace or switch to Quick Rack to
                  dress your 3D model.
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRackTab("browse")}
                    className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold ${
                      isDark
                        ? "bg-white text-zinc-950"
                        : "bg-zinc-900 text-white"
                    }`}
                  >
                    Open Quick Rack
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView("marketplace")}
                    className="rounded-full border border-current/20 px-3.5 py-1.5 text-[11px] font-medium"
                  >
                    Marketplace
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Hidden customer reference photo picker for instant photorealistic 3D try-on */}
                <input
                  ref={refPhotoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleRefPhotoPicked(e.target.files?.[0])}
                />

                {/* Identity-Locked Photorealistic 3D Try-On Card */}
                {customGlbUrl && (() => {
                  const outfitKey = buildOutfitSignature(wornOutfit, customGlbUrl);
                  const cachedPreview = photorealPreviewImages[outfitKey];
                  const cachedGlb = photorealTryOnGlbs[outfitKey];

                  return (
                    <div
                      className={`space-y-2.5 rounded-xl border p-3 ${
                        isDark
                          ? "border-amber-400/30 bg-amber-400/10"
                          : "border-amber-600/25 bg-amber-50/90"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                            Identity-Locked 3D Try-On
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug opacity-85">
                            {activeTryOnGlbUrl
                              ? "Showing your locked face & body wearing this garment in 360° 3D."
                              : "Keeps your face, hair & pose locked while tailoring this boutique look."}
                          </p>
                        </div>
                        {cachedPreview && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={cachedPreview}
                            alt="Identity-locked studio preview"
                            className="h-14 w-11 shrink-0 rounded-lg border border-black/15 object-cover"
                          />
                        )}
                      </div>

                      {isGeneratingTryOn ? (
                        <div className="space-y-1.5">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/15">
                            <div
                              className="h-full rounded-full bg-amber-600 transition-all duration-500"
                              style={{ width: `${tryOnProgress}%` }}
                            />
                          </div>
                          <p className="flex items-center gap-1.5 text-[10px] font-medium">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            {tryOnStage}
                          </p>
                        </div>
                      ) : activeTryOnGlbUrl ? (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveTryOnGlbUrl(null)}
                            className="flex-1 rounded-lg border border-current/20 py-1.5 text-[10px] font-semibold"
                          >
                            Back to Base Avatar
                          </button>
                          <button
                            type="button"
                            onClick={() => refPhotoInputRef.current?.click()}
                            className="rounded-lg border border-current/20 px-2.5 py-1.5 text-[10px] font-medium"
                          >
                            Change Photo
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              cachedGlb
                                ? setActiveTryOnGlbUrl(cachedGlb)
                                : void runPhotorealistic3DTryOn()
                            }
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 py-2 text-[11px] font-semibold text-white transition hover:bg-zinc-800"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                            {cachedGlb
                              ? "Load 3D Look"
                              : hasCustomerRefPhoto
                                ? "Try On Seamlessly in 3D"
                                : "Pick Your Photo & Try On"}
                          </button>
                          {hasCustomerRefPhoto && (
                            <button
                              type="button"
                              title="Use a different photo of yourself"
                              onClick={() => refPhotoInputRef.current?.click()}
                              className="rounded-lg border border-zinc-900/20 bg-white px-2.5 text-zinc-800 hover:bg-zinc-100"
                            >
                              <Camera className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      {tryOnError && (
                        <p className="text-[10px] font-medium text-red-700">
                          {tryOnError}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {wornEntries.map(({ slot, sel }) => {
                  const product = getProductById(sel.productId);
                  if (!product) return null;
                  const shop = getShopById(product.shopId);
                  const fit = evaluateGarmentFit(
                    measurements,
                    product.sizeChart,
                    sel.size
                  );

                  return (
                    <div
                      key={slot}
                      className={`space-y-2.5 rounded-xl border p-3 ${
                        isDark
                          ? "border-white/10 bg-white/[0.05]"
                          : "border-zinc-900/10 bg-zinc-900/[0.03]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="h-11 w-11 shrink-0 rounded-lg border border-black/10 bg-[#f1ede6] object-cover"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
                              {SLOT_LABELS[slot]} · {shop?.name}
                            </span>
                            <h3 className="truncate text-xs font-semibold">
                              {product.name}
                            </h3>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-bold">${product.priceUsd}</span>
                          <button
                            type="button"
                            onClick={() => removeWornSlot(slot)}
                            aria-label={`Remove ${product.name}`}
                            className="rounded-full p-1 opacity-60 hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Live Color Switcher */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-wider opacity-60">
                          Color
                        </span>
                        <div className="flex items-center gap-1.5">
                          {product.colorways.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              title={c.name}
                              onClick={() => updateWornColorway(slot, c.id)}
                              className={`h-4 w-4 rounded-full border transition ${
                                sel.colorwayId === c.id
                                  ? "scale-110 border-amber-500 ring-2 ring-amber-400/40"
                                  : "border-black/20"
                              }`}
                              style={{ backgroundColor: c.primaryHex }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Live Size Switcher */}
                      <div className="grid grid-cols-6 gap-1">
                        {product.availableSizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => updateWornSize(slot, sz)}
                            className={`rounded-md py-1 text-[10px] font-semibold transition ${
                              sel.size === sz
                                ? isDark
                                  ? "bg-white text-zinc-950"
                                  : "bg-zinc-900 text-white"
                                : isDark
                                  ? "bg-white/10 hover:bg-white/20"
                                  : "bg-white hover:bg-zinc-200"
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>

                      {/* Fit Feedback + Optional Meshy High-Detail 3D GLB Upgrade */}
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="flex items-center gap-1 opacity-80">
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-500" />
                          <span className="truncate">{fit.headline}</span>
                        </span>
                      </div>

                      {digitizedGarmentGlbs[product.id] ? (
                        <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-600">
                          <Box className="h-3 w-3" />
                          Meshy 3D Mesh (.GLB) Active
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(digitizingProductId)}
                          onClick={() =>
                            void handleDigitizeGarmentWithMeshy(
                              product.id,
                              product.imageUrl
                            )
                          }
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[10px] font-semibold transition disabled:opacity-50 ${
                            isDark
                              ? "border-white/15 bg-white/5 hover:bg-white/10"
                              : "border-zinc-900/15 bg-white hover:bg-zinc-100"
                          }`}
                        >
                          {digitizingProductId === product.id ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin text-amber-500" />
                              Digitizing Photo to Meshy 3D ({digitizeProgress}%)…
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3 w-3 text-amber-500" />
                              Upgrade Garment via Meshy 3D (.GLB)
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Outfit A / B Comparison Bar */}
                <div
                  className={`rounded-xl border p-2.5 ${
                    isDark
                      ? "border-white/10 bg-white/[0.04]"
                      : "border-zinc-900/10 bg-white"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider opacity-65">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3 w-3" /> Compare Looks on Avatar
                    </span>
                    <button
                      type="button"
                      onClick={() => saveCurrentOutfit()}
                      className="inline-flex items-center gap-1 text-amber-600 underline"
                    >
                      <Bookmark className="h-3 w-3" /> Save Look
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["A", "B"] as const).map((slotId) => {
                      const stored =
                        slotId === "A" ? compareSlotA : compareSlotB;
                      const isActive = activeCompareSlot === slotId;
                      return (
                        <div key={slotId} className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              stored
                                ? activateCompareSlot(slotId)
                                : saveCompareSlot(slotId)
                            }
                            className={`flex-1 rounded-lg py-1.5 text-[10px] font-semibold transition ${
                              isActive
                                ? "bg-amber-500 text-zinc-950"
                                : stored
                                  ? isDark
                                    ? "bg-white/15 text-white"
                                    : "bg-zinc-900/10 text-zinc-900"
                                  : "border border-dashed border-current/25 opacity-70 hover:opacity-100"
                            }`}
                          >
                            {stored ? `View Look ${slotId}` : `Pin Look ${slotId}`}
                          </button>
                          {stored && (
                            <button
                              type="button"
                              title={`Overwrite Look ${slotId} with current`}
                              onClick={() => saveCompareSlot(slotId)}
                              className="rounded-lg border border-current/15 px-1.5 text-[10px] opacity-65 hover:opacity-100"
                            >
                              Set
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {rackTab === "browse" && (
          <div className="space-y-2.5">
            {/* Shop filter pills */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setRackShopFilter("all")}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                  rackShopFilter === "all"
                    ? isDark
                      ? "bg-white text-zinc-950"
                      : "bg-zinc-900 text-white"
                    : "bg-current/5 opacity-75"
                }`}
              >
                All Shops
              </button>
              {allShops.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => setRackShopFilter(shop.id)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    rackShopFilter === shop.id
                      ? isDark
                        ? "bg-white text-zinc-950"
                        : "bg-zinc-900 text-white"
                      : "bg-current/5 opacity-75"
                  }`}
                >
                  {shop.name.split(" ")[0]}
                </button>
              ))}
            </div>

            {browseProducts.map((p) => {
              const isWorn = wornOutfit[p.slot]?.productId === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition ${
                    isWorn
                      ? "border-amber-500/60 bg-amber-500/10"
                      : isDark
                        ? "border-white/10 bg-white/[0.04]"
                        : "border-zinc-900/10 bg-white"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="h-12 w-12 shrink-0 rounded-lg border border-black/10 bg-[#f1ede6] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">
                      {p.name}
                    </div>
                    <div className="text-[10px] opacity-65">
                      ${p.priceUsd} · {SLOT_LABELS[p.slot]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      tryOnProduct(p.id, { switchToFittingRoom: false })
                    }
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold transition ${
                      isWorn
                        ? "bg-emerald-700 text-white"
                        : isDark
                          ? "bg-white text-zinc-950 hover:bg-zinc-200"
                          : "bg-zinc-900 text-white hover:bg-zinc-800"
                    }`}
                  >
                    {isWorn ? "Wearing" : "Try On"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {rackTab === "saved" && (
          <div className="space-y-2">
            {savedOutfits.length === 0 ? (
              <p className="py-6 text-center text-xs opacity-65">
                No saved outfits yet. Try on garments and click{" "}
                <strong>Save Look</strong>.
              </p>
            ) : (
              savedOutfits.map((outfit) => {
                const count = Object.keys(outfit.items).length;
                return (
                  <div
                    key={outfit.id}
                    className={`flex items-center justify-between rounded-xl border p-3 ${
                      isDark
                        ? "border-white/10 bg-white/[0.04]"
                        : "border-zinc-900/10 bg-white"
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{outfit.name}</div>
                      <div className="text-[10px] opacity-65">
                        {count} garment{count !== 1 ? "s" : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadSavedOutfit(outfit.id)}
                        className={`rounded-full px-3 py-1 text-[10px] font-semibold ${
                          isDark
                            ? "bg-white text-zinc-950"
                            : "bg-zinc-900 text-white"
                        }`}
                      >
                        Wear
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedOutfit(outfit.id)}
                        className="rounded-full p-1 opacity-60 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div
        className={`flex items-center gap-2 border-t px-3.5 py-3 ${
          isDark ? "border-white/10" : "border-zinc-900/10"
        }`}
      >
        {wornEntries.length > 0 ? (
          <>
            <button
              type="button"
              onClick={clearWornOutfit}
              className="rounded-xl border border-current/15 px-3 py-2 text-[11px] font-medium opacity-75 hover:opacity-100"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={addWornOutfitToCart}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                isDark
                  ? "bg-amber-300 text-zinc-950 hover:bg-amber-200"
                  : "bg-zinc-900 text-white hover:bg-zinc-800"
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Add Look to Bag · ${wornTotalUsd}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setActiveView("marketplace")}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold ${
              isDark
                ? "bg-white text-zinc-950"
                : "bg-zinc-900 text-white"
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            Explore Fashion Shops
          </button>
        )}
      </div>
    </aside>
  );
}
