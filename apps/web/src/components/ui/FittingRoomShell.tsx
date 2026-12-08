"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { Loader2, Move } from "lucide-react";
import { AutoPhotorealTryOnOverlay } from "@/components/marketplace/AutoPhotorealTryOnOverlay";
import { CartDrawer } from "@/components/marketplace/CartDrawer";
import { FittingRoomRack } from "@/components/marketplace/FittingRoomRack";
import { MarketplaceView } from "@/components/marketplace/MarketplaceView";
import { ProductDetailModal } from "@/components/marketplace/ProductDetailModal";
import { ShopOwnerStudio } from "@/components/marketplace/ShopOwnerStudio";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { useViewerStore } from "@/store/viewer-store";
import { AvatarControlDock } from "./AvatarControlDock";
import { AvatarCreatorModal } from "./AvatarCreatorModal";
import { BodyCustomizerDrawer } from "./BodyCustomizerDrawer";
import { CameraLightingBar } from "./CameraLightingBar";
import { ModelSpecsDrawer } from "./ModelSpecsDrawer";
import { TopNavBar } from "./TopNavBar";

const StudioCanvas = dynamic(
  () => import("@/components/viewer/StudioCanvas").then((m) => m.StudioCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#eae6df]">
        <div className="flex items-center gap-2.5 rounded-full border border-zinc-900/10 bg-white/80 px-5 py-2.5 text-xs font-medium text-zinc-700 shadow-sm backdrop-blur-md">
          <Loader2 className="h-4 w-4 animate-spin" />
          Initializing 3D Fitting Studio…
        </div>
      </div>
    ),
  }
);

export function FittingRoomShell() {
  const isModelLoading = useViewerStore((s) => s.isModelLoading);
  const modelError = useViewerStore((s) => s.modelError);
  const lightingPreset = useViewerStore((s) => s.lightingPreset);
  const hydrateSavedProfile = useViewerStore((s) => s.hydrateSavedProfile);

  const activeView = useMarketplaceStore((s) => s.activeView);
  const hydrateMarketplace = useMarketplaceStore((s) => s.hydrateMarketplace);

  useEffect(() => {
    void hydrateSavedProfile();
    hydrateMarketplace();
  }, [hydrateSavedProfile, hydrateMarketplace]);

  const isDark = lightingPreset === "editorial-contrast";

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      {/* Persistent Top Navigation */}
      <TopNavBar />

      {activeView === "marketplace" ? (
        /* Global Virtual Fashion Marketplace View */
        <MarketplaceView />
      ) : activeView === "shop-owner" ? (
        /* Shop Owner Boutique Setup & Cloth Upload Studio */
        <ShopOwnerStudio />
      ) : (
        /* Full-Bleed Interactive 3D Virtual Fitting Room */
        <>
          <StudioCanvas />
          <AvatarControlDock />
          <FittingRoomRack />
          <BodyCustomizerDrawer />
          <ModelSpecsDrawer />
          <AutoPhotorealTryOnOverlay />
          <CameraLightingBar />

          {isModelLoading && (
            <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center">
              <div
                className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium backdrop-blur-xl ${
                  isDark
                    ? "border-white/15 bg-zinc-900/80 text-zinc-100"
                    : "border-zinc-900/10 bg-white/85 text-zinc-800 shadow-sm"
                }`}
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading realistic 3D model…</span>
              </div>
            </div>
          )}

          {modelError && (
            <div className="pointer-events-auto fixed inset-x-0 top-20 z-30 flex justify-center px-4">
              <div className="max-w-md rounded-xl border border-red-500/30 bg-red-950/90 px-4 py-2.5 text-xs text-red-100 shadow-lg backdrop-blur-md">
                <strong>Model Load Error:</strong> {modelError}
              </div>
            </div>
          )}

          <div
            className={`pointer-events-none fixed bottom-6 right-7 z-10 hidden items-center gap-1.5 text-[11px] xl:flex ${
              isDark ? "text-zinc-400" : "text-zinc-500"
            }`}
          >
            <Move className="h-3 w-3" />
            <span>Drag to orbit 360° · Scroll to zoom</span>
          </div>
        </>
      )}

      {/* Global Modals & Drawers */}
      <ProductDetailModal />
      <AvatarCreatorModal />
      <CartDrawer />
    </main>
  );
}
