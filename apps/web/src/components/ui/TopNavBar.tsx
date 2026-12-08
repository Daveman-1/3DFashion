"use client";

import {
  Camera,
  PlusCircle,
  Shirt,
  ShoppingBag,
  Sliders,
  SlidersHorizontal,
  Store,
} from "lucide-react";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";

export function TopNavBar() {
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const showSpecsDrawer = useViewerStore((s) => s.showSpecsDrawer);
  const showBodyCustomizer = useViewerStore((s) => s.showBodyCustomizer);
  const toggleSpecsDrawer = useViewerStore((s) => s.toggleSpecsDrawer);
  const setShowBodyCustomizer = useViewerStore((s) => s.setShowBodyCustomizer);
  const setShowCreatorModal = useViewerStore((s) => s.setShowCreatorModal);

  const activeView = useMarketplaceStore((s) => s.activeView);
  const setActiveView = useMarketplaceStore((s) => s.setActiveView);
  const showFittingRack = useMarketplaceStore((s) => s.showFittingRack);
  const setShowFittingRack = useMarketplaceStore((s) => s.setShowFittingRack);
  const setShowCartDrawer = useMarketplaceStore((s) => s.setShowCartDrawer);
  const wornOutfit = useMarketplaceStore((s) => s.wornOutfit);
  const cart = useMarketplaceStore((s) => s.cart);

  const isDark =
    activeView === "fitting-room" && lightingPreset === "editorial-contrast";
  const cartCount = cart.reduce((n, item) => n + item.quantity, 0);
  const wornCount = Object.keys(wornOutfit).length;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 py-3.5 sm:px-7 sm:py-4">
      {/* Brand identity */}
      <button
        type="button"
        onClick={() => setActiveView("marketplace")}
        className={`pointer-events-auto flex items-center gap-3 rounded-full border px-4 py-2 backdrop-blur-xl transition-colors ${
          isDark
            ? "border-white/10 bg-zinc-900/75 text-zinc-100"
            : "border-zinc-900/10 bg-white/85 text-zinc-900 shadow-sm"
        }`}
      >
        <div
          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tracking-tight ${
            isDark ? "bg-white text-zinc-950" : "bg-zinc-900 text-white"
          }`}
        >
          A3
        </div>
        <span className="font-editorial text-lg font-semibold tracking-wide">
          ATELIER 3D
        </span>
      </button>

      {/* Primary Workspace Switcher: Marketplace <-> 3D Fitting Room <-> Body Studio */}
      <nav
        aria-label="Primary navigation"
        className={`pointer-events-auto flex items-center gap-1 rounded-full border p-1 backdrop-blur-xl ${
          isDark
            ? "border-white/10 bg-zinc-900/75 text-zinc-300"
            : "border-zinc-900/10 bg-white/85 text-zinc-600 shadow-sm"
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveView("marketplace")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            activeView === "marketplace"
              ? isDark
                ? "bg-white text-zinc-950"
                : "bg-zinc-900 text-white"
              : "hover:text-current"
          }`}
        >
          <Store className="h-3.5 w-3.5" />
          <span>Marketplace</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView("fitting-room");
            setShowBodyCustomizer(false);
            setShowFittingRack(true);
          }}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            activeView === "fitting-room" && !showBodyCustomizer
              ? isDark
                ? "bg-white text-zinc-950"
                : "bg-zinc-900 text-white"
              : "hover:text-current"
          }`}
        >
          <Shirt className="h-3.5 w-3.5" />
          <span>Fitting Room</span>
          {wornCount > 0 && (
            <span className="rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-bold text-zinc-950">
              {wornCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView("fitting-room");
            setShowBodyCustomizer(true);
          }}
          className={`hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition md:flex ${
            activeView === "fitting-room" && showBodyCustomizer
              ? isDark
                ? "bg-white text-zinc-950"
                : "bg-zinc-900 text-white"
              : "hover:text-current"
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          <span>Body Studio</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView("shop-owner")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            activeView === "shop-owner"
              ? isDark
                ? "bg-white text-zinc-950"
                : "bg-zinc-900 text-white"
              : "hover:text-current"
          }`}
        >
          <PlusCircle className="h-3.5 w-3.5" />
          <span>Sell / Shop</span>
        </button>
      </nav>

      {/* Right Actions: Create 3D Avatar + Bag + Fitting Room Inspector */}
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowCreatorModal(true)}
          className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold shadow-sm transition sm:px-4 ${
            isDark
              ? "bg-amber-300 text-zinc-950 hover:bg-amber-200"
              : "bg-zinc-900 text-white hover:bg-zinc-800"
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">My 3D Avatar</span>
        </button>

        {activeView === "fitting-room" && !showFittingRack && !showBodyCustomizer && (
          <button
            type="button"
            onClick={() => setShowFittingRack(true)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium backdrop-blur-xl transition ${
              isDark
                ? "border-white/15 bg-zinc-900/75 text-zinc-100"
                : "border-zinc-900/10 bg-white/85 text-zinc-800 shadow-sm"
            }`}
          >
            <Shirt className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Rack</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowCartDrawer(true)}
          aria-label="Open shopping bag"
          className={`relative flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold backdrop-blur-xl transition ${
            isDark
              ? "border-white/15 bg-zinc-900/75 text-zinc-100 hover:bg-zinc-800"
              : "border-zinc-900/10 bg-white/85 text-zinc-900 shadow-sm hover:bg-white"
          }`}
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Bag</span>
          {cartCount > 0 && (
            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </button>

        {activeView === "fitting-room" && (
          <button
            type="button"
            onClick={toggleSpecsDrawer}
            aria-pressed={showSpecsDrawer}
            title="3D Asset Telemetry"
            className={`hidden items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium backdrop-blur-xl transition xl:flex ${
              showSpecsDrawer
                ? isDark
                  ? "border-white bg-white text-zinc-950"
                  : "border-zinc-900 bg-zinc-900 text-white"
                : isDark
                  ? "border-white/15 bg-zinc-900/75 text-zinc-100"
                  : "border-zinc-900/10 bg-white/85 text-zinc-800 shadow-sm"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </header>
  );
}
