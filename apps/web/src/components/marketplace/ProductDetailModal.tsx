"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  Loader2,
  Ruler,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { evaluateGarmentFit, type ClothingSize } from "@atelier3d/shared";
import { getProductById, getShopById } from "@/lib/marketplace-catalog";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";

const GarmentPreviewCanvas = dynamic(
  () =>
    import("@/components/viewer/GarmentPreviewCanvas").then(
      (m) => m.GarmentPreviewCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#ede9e2]">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-600" />
      </div>
    ),
  }
);

export function ProductDetailModal() {
  const quickViewProductId = useMarketplaceStore((s) => s.quickViewProductId);
  const setQuickViewProductId = useMarketplaceStore(
    (s) => s.setQuickViewProductId
  );
  const tryOnProduct = useMarketplaceStore((s) => s.tryOnProduct);
  const addToCart = useMarketplaceStore((s) => s.addToCart);

  const measurements = useViewerStore((s) => s.measurements);
  const viewerGender = useViewerStore((s) => s.gender);

  const product = quickViewProductId ? getProductById(quickViewProductId) : null;
  const shop = product ? getShopById(product.shopId) : null;

  const [selectedColorId, setSelectedColorId] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<ClothingSize>("M");
  const [previewTab, setPreviewTab] = useState<"photo" | "3d">("photo");

  useEffect(() => {
    if (!product) return;
    setSelectedColorId(product.colorways[0].id);
    setPreviewTab("photo");
    const fit = evaluateGarmentFit(measurements, product.sizeChart, "M");
    setSelectedSize(fit.recommendedSize);
  }, [product, measurements]);

  if (!product) return null;

  const colorway =
    product.colorways.find((c) => c.id === selectedColorId) ??
    product.colorways[0];

  const fit = evaluateGarmentFit(measurements, product.sizeChart, selectedSize);
  const previewGender =
    product.gender === "unisex" ? viewerGender : product.gender;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="relative grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-zinc-900/15 bg-[#f7f4ef] text-zinc-900 shadow-2xl md:grid-cols-12">
        <button
          type="button"
          onClick={() => setQuickViewProductId(null)}
          aria-label="Close product preview"
          className="absolute right-4 top-4 z-20 rounded-full bg-white/85 p-2 text-zinc-700 backdrop-blur-md transition hover:bg-white hover:text-zinc-950"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left: Studio Product Photo & Live 360° 3D Garment Toggle */}
        <div className="relative h-[340px] bg-[#f1ede6] md:col-span-6 md:h-auto">
          {previewTab === "photo" ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <GarmentPreviewCanvas
              silhouette={product.silhouette}
              gender={previewGender}
              fabricType={product.fabricType}
              colorway={colorway}
            />
          )}

          <div className="absolute left-3 top-3 z-20 flex rounded-full bg-white/90 p-1 text-[11px] shadow-sm backdrop-blur-md">
            <button
              type="button"
              onClick={() => setPreviewTab("photo")}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                previewTab === "photo"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Studio Photo
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab("3d")}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                previewTab === "3d"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              3D Garment
            </button>
          </div>

          {previewTab === "3d" && (
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-700 backdrop-blur-md">
              Interactive 3D Garment · Drag to rotate
            </div>
          )}
        </div>

        {/* Right: Pricing, Fit Advisor, Size/Color & Try On CTA */}
        <div className="flex flex-col justify-between gap-4 overflow-y-auto p-6 md:col-span-6">
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                {shop?.name} · {shop?.city}, {shop?.country}
              </p>
              <div className="mt-1 flex items-start justify-between gap-3">
                <h2 className="font-editorial text-2xl font-semibold leading-tight">
                  {product.name}
                </h2>
                <span className="text-xl font-bold">${product.priceUsd}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {product.description}
              </p>
              <p className="mt-2 inline-block rounded-full bg-zinc-900/5 px-3 py-1 text-[11px] font-medium text-zinc-700">
                {product.fabricLabel}
              </p>
            </div>

            {/* Colorway Picker */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-zinc-500">
                  Colorway
                </span>
                <span className="font-medium text-zinc-800">
                  {colorway.name}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colorways.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedColorId(c.id)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selectedColorId === c.id
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-900/15 bg-white text-zinc-700 hover:border-zinc-900/40"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/40"
                      style={{ backgroundColor: c.primaryHex }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selector + Smart Fit Advisor */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-zinc-500">
                  <Ruler className="h-3.5 w-3.5" /> Size
                </span>
                <span className="text-[11px] font-medium text-emerald-700">
                  Recommended for your avatar: Size {fit.recommendedSize}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {product.availableSizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      selectedSize === sz
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-900/15 bg-white text-zinc-700 hover:border-zinc-900/40"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              {/* Fit Advisor Telemetry */}
              <div
                className={`mt-3 rounded-xl border p-3 text-xs ${
                  fit.status === "ideal"
                    ? "border-emerald-700/20 bg-emerald-50 text-emerald-900"
                    : fit.status === "snug"
                      ? "border-amber-600/25 bg-amber-50 text-amber-950"
                      : "border-sky-600/20 bg-sky-50 text-sky-950"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{fit.headline}</span>
                </div>
                <p className="mt-1 text-[11px] opacity-80">
                  Ease vs. your 3D model: Chest{" "}
                  {fit.chestDeltaCm >= 0 ? `+${fit.chestDeltaCm}` : fit.chestDeltaCm}
                  cm · Waist{" "}
                  {fit.waistDeltaCm >= 0 ? `+${fit.waistDeltaCm}` : fit.waistDeltaCm}
                  cm · Hips{" "}
                  {fit.hipsDeltaCm >= 0 ? `+${fit.hipsDeltaCm}` : fit.hipsDeltaCm}
                  cm
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2 border-t border-zinc-900/10 pt-4 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                tryOnProduct(product.id, {
                  colorwayId: selectedColorId,
                  size: selectedSize,
                  switchToFittingRoom: true,
                })
              }
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-zinc-900 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-zinc-800"
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              Try On My 3D Model
            </button>
            <button
              type="button"
              onClick={() => {
                addToCart({
                  productId: product.id,
                  colorwayId: selectedColorId,
                  size: selectedSize,
                });
                setQuickViewProductId(null);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-zinc-900/20 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-900 transition hover:bg-zinc-900/5"
            >
              <ShoppingBag className="h-4 w-4" />
              Add to Bag
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
