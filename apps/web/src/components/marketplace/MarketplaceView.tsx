"use client";

import {
  ArrowLeft,
  Camera,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Star,
  Store,
} from "lucide-react";
import type { GarmentCategory } from "@atelier3d/shared";
import {
  FASHION_SHOPS,
  MARKETPLACE_PRODUCTS,
  getShopById,
} from "@/lib/marketplace-catalog";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";
import { ProductCard } from "./ProductCard";

const CATEGORY_TABS: { id: GarmentCategory | "all"; label: string }[] = [
  { id: "all", label: "All Garments" },
  { id: "dresses", label: "Dresses & Gowns" },
  { id: "tops", label: "Tops & Shirts" },
  { id: "outerwear", label: "Outerwear & Blazers" },
  { id: "bottoms", label: "Trousers & Skirts" },
];

export function MarketplaceView() {
  const selectedShopId = useMarketplaceStore((s) => s.selectedShopId);
  const searchQuery = useMarketplaceStore((s) => s.searchQuery);
  const selectedCategory = useMarketplaceStore((s) => s.selectedCategory);
  const genderFilter = useMarketplaceStore((s) => s.genderFilter);
  const wornOutfit = useMarketplaceStore((s) => s.wornOutfit);
  const customShops = useMarketplaceStore((s) => s.customShops);
  const customProducts = useMarketplaceStore((s) => s.customProducts);

  const setSelectedShopId = useMarketplaceStore((s) => s.setSelectedShopId);
  const setSearchQuery = useMarketplaceStore((s) => s.setSearchQuery);
  const setSelectedCategory = useMarketplaceStore((s) => s.setSelectedCategory);
  const setGenderFilter = useMarketplaceStore((s) => s.setGenderFilter);
  const setActiveView = useMarketplaceStore((s) => s.setActiveView);

  const activeProfileMode = useViewerStore((s) => s.activeProfileMode);
  const savedProfile = useViewerStore((s) => s.savedProfile);
  const gender = useViewerStore((s) => s.gender);
  const measurements = useViewerStore((s) => s.measurements);
  const setShowCreatorModal = useViewerStore((s) => s.setShowCreatorModal);

  const allShops = [...customShops, ...FASHION_SHOPS];
  const allProducts = [...customProducts, ...MARKETPLACE_PRODUCTS];

  const activeShop = selectedShopId
    ? (allShops.find((s) => s.id === selectedShopId) ?? getShopById(selectedShopId) ?? null)
    : null;
  const wornCount = Object.keys(wornOutfit).length;

  const filteredProducts = allProducts.filter((p) => {
    if (selectedShopId && p.shopId !== selectedShopId) return false;
    if (selectedCategory !== "all" && p.category !== selectedCategory)
      return false;
    if (
      genderFilter !== "all" &&
      p.gender !== genderFilter &&
      p.gender !== "unisex"
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const shop = allShops.find((s) => s.id === p.shopId) ?? getShopById(p.shopId);
      const haystack = `${p.name} ${p.subtitle} ${p.fabricLabel} ${p.tags.join(" ")} ${shop?.name ?? ""} ${shop?.city ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const activeAvatarLabel =
    activeProfileMode === "personalized"
      ? savedProfile?.name ?? "My Personalized 3D Model"
      : gender === "female"
        ? "Elena (Female Base)"
        : "Marcus (Male Base)";

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f4f0e9] pb-16 pt-24 text-zinc-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-7">
        {/* Editorial Hero Banner linking Marketplace directly to the customer's 3D Model */}
        {!activeShop ? (
          <section className="relative overflow-hidden rounded-3xl border border-zinc-900/10 bg-zinc-900 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-10">
            <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />
            <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  Global 3D Virtual Fashion Marketplace
                </span>
                <h1 className="font-editorial mt-3 text-3xl font-semibold leading-tight sm:text-5xl">
                  Try On Designer Collections Directly On Your 3D Model
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-300">
                  Explore ateliers from Accra, Paris, Tokyo, and Milan. Click{" "}
                  <strong>Try On 3D Model</strong> on any garment to launch
                  the 360° Fitting Room dressed on your active 3D human with
                  live sizing and colorway switching.
                </p>
              </div>

              {/* Active 3D Model Pill + Quick Actions */}
              <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:min-w-[290px]">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-300">
                  Active 3D Fitting Model
                </div>
                <div className="text-sm font-semibold">
                  {activeAvatarLabel} · {measurements.heightCm} cm
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView("fitting-room")}
                    className="flex-1 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                  >
                    Open Fitting Room{wornCount > 0 ? ` (${wornCount})` : ""}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreatorModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/10"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Scan Photo
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* Individual Shop Storefront Header */
          <section className="rounded-3xl border border-zinc-900/10 bg-white p-6 shadow-sm sm:p-8">
            <button
              type="button"
              onClick={() => setSelectedShopId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-zinc-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Fashion Houses
            </button>
            <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  <MapPin className="h-3.5 w-3.5" />
                  {activeShop.city}, {activeShop.country} · ★ {activeShop.rating}
                </div>
                <h1 className="font-editorial mt-1 text-3xl font-semibold sm:text-4xl">
                  {activeShop.name}
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-zinc-600">
                  {activeShop.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("fitting-room")}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                View My 3D Fitting Room
              </button>
            </div>
          </section>
        )}

        {/* Featured Global Shops Directory */}
        {!activeShop && (
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 text-zinc-600" />
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-600">
                  Fashion Houses &amp; Boutiques ({allShops.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("shop-owner")}
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5 text-amber-300" />
                Set Up Your Shop / Upload Clothes
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {allShops.map((shop) => {
                const count = allProducts.filter(
                  (p) => p.shopId === shop.id
                ).length;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => setSelectedShopId(shop.id)}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-900/10 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-zinc-900/25 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: shop.accentHex }}
                        />
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {shop.rating}
                        </span>
                      </div>
                      <h3 className="font-editorial mt-3 text-xl font-semibold text-zinc-900 group-hover:underline">
                        {shop.name}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-zinc-500">
                        <MapPin className="h-3 w-3" />
                        {shop.city}, {shop.country}
                      </p>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-600">
                        {shop.tagline}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-zinc-900/10 pt-3 text-[11px] font-semibold text-zinc-700">
                      <span>{count} 3D Garments</span>
                      <span className="text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-zinc-900">
                        Visit Shop →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Search, Category & Gender Filter Bar */}
        <section className="mt-8 flex flex-col gap-3 rounded-2xl border border-zinc-900/10 bg-white/80 p-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search garments, fabrics, or cities (e.g. Kente, Silk, Accra)…"
              className="w-full rounded-full border border-zinc-900/15 bg-white py-2 pl-10 pr-4 text-xs focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCategory === tab.id
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-900/5 text-zinc-700 hover:bg-zinc-900/10"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex rounded-full bg-zinc-900/5 p-1 text-[11px]">
            {(
              [
                { id: "all", label: "All" },
                { id: "female", label: "Women" },
                { id: "male", label: "Men" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderFilter(g.id)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  genderFilter === g.id
                    ? "bg-white text-zinc-900 shadow-sm"
                    : "text-zinc-600"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </section>

        {/* Product Grid */}
        <section className="mt-6">
          <div className="mb-4 flex items-center justify-between text-xs text-zinc-500">
            <span>
              Showing <strong className="text-zinc-900">{filteredProducts.length}</strong>{" "}
              3D try-on ready garments
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-3xl border border-zinc-900/10 bg-white p-12 text-center">
              <p className="text-sm font-medium text-zinc-700">
                No garments match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("all");
                  setGenderFilter("all");
                  setSelectedShopId(null);
                }}
                className="mt-3 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
