"use client";

import { useState } from "react";
import { Box, Heart, ShoppingBag, Sparkles } from "lucide-react";
import type { MarketplaceProduct } from "@atelier3d/shared";
import { getShopById } from "@/lib/marketplace-catalog";
import { useMarketplaceStore } from "@/store/marketplace-store";

interface ProductCardProps {
  product: MarketplaceProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const [selectedColorId, setSelectedColorId] = useState(
    product.colorways[0].id
  );

  const tryOnProduct = useMarketplaceStore((s) => s.tryOnProduct);
  const setQuickViewProductId = useMarketplaceStore(
    (s) => s.setQuickViewProductId
  );
  const addToCart = useMarketplaceStore((s) => s.addToCart);
  const favoriteProductIds = useMarketplaceStore((s) => s.favoriteProductIds);
  const toggleFavoriteProduct = useMarketplaceStore(
    (s) => s.toggleFavoriteProduct
  );

  const shop = getShopById(product.shopId);
  const colorway =
    product.colorways.find((c) => c.id === selectedColorId) ??
    product.colorways[0];
  const isFavorite = favoriteProductIds.includes(product.id);

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-zinc-900/10 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-zinc-900/[0.06]">
      {/* Studio Garment Photograph */}
      <div
        onClick={() => setQuickViewProductId(product.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setQuickViewProductId(product.id);
          }
        }}
        className="relative aspect-[4/4] w-full cursor-pointer overflow-hidden bg-[#f1ede6]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.04]"
        />

        {/* Subtle bottom scrim for legibility */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent" />

        {/* Top badges */}
        <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-900 shadow-sm backdrop-blur-md">
            <Box className="h-3 w-3" />
            3D Try-On
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavoriteProduct(product.id);
            }}
            aria-label={isFavorite ? "Remove from favorites" : "Save to favorites"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/92 text-zinc-800 shadow-sm backdrop-blur-md transition hover:scale-105"
          >
            <Heart
              className={`h-4 w-4 ${
                isFavorite ? "fill-rose-600 text-rose-600" : ""
              }`}
            />
          </button>
        </div>

        {/* Shop origin pill */}
        <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2 text-white">
          <span className="truncate rounded-full bg-black/50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md">
            {shop?.name} · {shop?.city}
          </span>
          <span className="shrink-0 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-zinc-900 backdrop-blur-md">
            3D View
          </span>
        </div>
      </div>

      {/* Product Info & Actions */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold leading-snug text-zinc-900">
              {product.name}
            </h3>
            <span className="shrink-0 text-sm font-bold text-zinc-900">
              ${product.priceUsd}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-500">
            {product.subtitle}
          </p>

          {/* Interactive Color Swatches */}
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {product.colorways.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.name}
                  onClick={() => setSelectedColorId(c.id)}
                  className={`h-5 w-5 rounded-full border transition ${
                    selectedColorId === c.id
                      ? "scale-110 border-zinc-900 ring-2 ring-zinc-900/20"
                      : "border-zinc-900/20 hover:scale-105"
                  }`}
                  style={{
                    background:
                      c.pattern === "kente"
                        ? `linear-gradient(135deg, ${c.primaryHex} 45%, ${c.secondaryHex ?? "#eab308"} 45%, ${c.accentHex ?? "#c23b22"} 100%)`
                        : c.primaryHex,
                  }}
                />
              ))}
            </div>
            <span className="text-[10px] font-medium text-zinc-500">
              {colorway.name}
            </span>
          </div>
        </div>

        {/* Primary CTA: Try On 3D Model + Quick Add to Bag */}
        <div className="mt-4 flex items-center gap-2 border-t border-zinc-900/10 pt-3.5">
          <button
            type="button"
            onClick={() =>
              tryOnProduct(product.id, {
                colorwayId: selectedColorId,
                size: "M",
                switchToFittingRoom: true,
              })
            }
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Try On 3D Model
          </button>

          <button
            type="button"
            onClick={() =>
              addToCart({
                productId: product.id,
                colorwayId: selectedColorId,
                size: "M",
              })
            }
            title="Add to shopping bag"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-900/15 bg-white text-zinc-800 transition hover:bg-zinc-900 hover:text-white"
          >
            <ShoppingBag className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
