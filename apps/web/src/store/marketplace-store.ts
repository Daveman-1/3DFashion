"use client";

import { create } from "zustand";
import type {
  AvatarGender,
  CartItem,
  ClothingSize,
  FashionShop,
  GarmentCategory,
  GarmentSlot,
  MarketplaceProduct,
  SavedOutfit,
  WornOutfitMap,
} from "@atelier3d/shared";
import { getProductById, syncCustomCatalog } from "@/lib/marketplace-catalog";
import { useViewerStore } from "./viewer-store";

export type AppViewMode = "marketplace" | "fitting-room" | "shop-owner";

const SAVED_OUTFITS_KEY = "atelier3d_saved_outfits_v1";
const CART_KEY = "atelier3d_cart_v1";
const DIGITIZED_GARMENTS_KEY = "atelier3d_digitized_garments_v1";
const PHOTOREAL_TRYON_KEY = "atelier3d_photoreal_tryon_v1";

export function buildOutfitSignature(
  outfit: WornOutfitMap,
  avatarKey?: string | null
): string {
  const slots: GarmentSlot[] = ["full", "top", "bottom", "outerwear"];
  const garmentSig = slots
    .map((slot) => {
      const s = outfit[slot];
      return s ? `${slot}:${s.productId}:${s.colorwayId}` : null;
    })
    .filter(Boolean)
    .join("|");
  if (!garmentSig) return "";
  return avatarKey ? `${avatarKey}::${garmentSig}` : garmentSig;
}

interface MarketplaceState {
  activeView: AppViewMode;
  selectedShopId: string | null;
  searchQuery: string;
  selectedCategory: GarmentCategory | "all";
  genderFilter: "all" | AvatarGender | "unisex";
  quickViewProductId: string | null;
  showFittingRack: boolean;
  showCartDrawer: boolean;

  wornOutfit: WornOutfitMap;
  compareSlotA: WornOutfitMap | null;
  compareSlotB: WornOutfitMap | null;
  activeCompareSlot: "A" | "B" | null;
  savedOutfits: SavedOutfit[];
  favoriteProductIds: string[];
  cart: CartItem[];
  /** Maps productId -> Meshy-generated high-detail 3D .glb URL */
  digitizedGarmentGlbs: Record<string, string>;
  /** Maps outfit signature -> zero-clipping Gemini+Meshy dressed 3D avatar .glb URL */
  photorealTryOnGlbs: Record<string, string>;
  /** Maps outfit signature -> Gemini 2D studio try-on preview data URL */
  photorealPreviewImages: Record<string, string>;

  /** Merchant-created shops & uploaded garments */
  customShops: FashionShop[];
  customProducts: MarketplaceProduct[];
  setCustomShops: (shops: FashionShop[]) => void;
  setCustomProducts: (products: MarketplaceProduct[]) => void;

  setActiveView: (view: AppViewMode) => void;
  setSelectedShopId: (shopId: string | null) => void;
  setSearchQuery: (q: string) => void;
  setSelectedCategory: (cat: GarmentCategory | "all") => void;
  setGenderFilter: (g: "all" | AvatarGender | "unisex") => void;
  setQuickViewProductId: (id: string | null) => void;
  setShowFittingRack: (open: boolean) => void;
  setShowCartDrawer: (open: boolean) => void;

  tryOnProduct: (
    productId: string,
    options?: { colorwayId?: string; size?: ClothingSize; switchToFittingRoom?: boolean }
  ) => void;
  updateWornColorway: (slot: GarmentSlot, colorwayId: string) => void;
  updateWornSize: (slot: GarmentSlot, size: ClothingSize) => void;
  removeWornSlot: (slot: GarmentSlot) => void;
  clearWornOutfit: () => void;

  saveCompareSlot: (slot: "A" | "B") => void;
  activateCompareSlot: (slot: "A" | "B") => void;

  saveCurrentOutfit: (name?: string) => void;
  loadSavedOutfit: (outfitId: string) => void;
  deleteSavedOutfit: (outfitId: string) => void;
  toggleFavoriteProduct: (productId: string) => void;

  addToCart: (item: {
    productId: string;
    colorwayId: string;
    size: ClothingSize;
  }) => void;
  addWornOutfitToCart: () => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  setDigitizedGarmentGlb: (productId: string, glbUrl: string) => void;
  setPhotorealTryOnResult: (
    outfitKey: string,
    payload: { glbUrl?: string; previewImage?: string }
  ) => void;
  hydrateMarketplace: () => void;
}

function persistLocal(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export const useMarketplaceStore = create<MarketplaceState>((set, get) => ({
  activeView: "marketplace",
  selectedShopId: null,
  searchQuery: "",
  selectedCategory: "all",
  genderFilter: "all",
  quickViewProductId: null,
  showFittingRack: true,
  showCartDrawer: false,

  wornOutfit: {},
  compareSlotA: null,
  compareSlotB: null,
  activeCompareSlot: null,
  savedOutfits: [],
  favoriteProductIds: [],
  cart: [],
  digitizedGarmentGlbs: {},
  photorealTryOnGlbs: {},
  photorealPreviewImages: {},
  customShops: [],
  customProducts: [],

  setCustomShops: (customShops) =>
    set((s) => {
      syncCustomCatalog(customShops, s.customProducts);
      return { customShops };
    }),

  setCustomProducts: (customProducts) =>
    set((s) => {
      syncCustomCatalog(s.customShops, customProducts);
      return { customProducts };
    }),

  setActiveView: (activeView) => {
    set({ activeView });
    if (activeView === "fitting-room") {
      useViewerStore.getState().selectCameraPreset("full-body");
    }
  },

  setSelectedShopId: (selectedShopId) =>
    set({ selectedShopId, activeView: "marketplace" }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setGenderFilter: (genderFilter) => set({ genderFilter }),
  setQuickViewProductId: (quickViewProductId) => set({ quickViewProductId }),
  setShowFittingRack: (showFittingRack) => set({ showFittingRack }),
  setShowCartDrawer: (showCartDrawer) => set({ showCartDrawer }),

  tryOnProduct: (productId, options) => {
    const product = getProductById(productId);
    if (!product) return;

    const colorwayId = options?.colorwayId ?? product.colorways[0].id;
    const size = options?.size ?? "M";

    // Auto-select matching base gender only if user is on a preset model (never override custom Meshy/Avaturn GLB!)
    const viewer = useViewerStore.getState();
    if (
      !viewer.customGlbUrl &&
      viewer.activeProfileMode === "preset" &&
      product.gender !== "unisex" &&
      viewer.gender !== product.gender
    ) {
      viewer.setGender(product.gender);
    }

    set((state) => {
      const next: WornOutfitMap = { ...state.wornOutfit };
      if (product.slot === "full") {
        delete next.top;
        delete next.bottom;
        next.full = { productId, colorwayId, size };
      } else if (product.slot === "top" || product.slot === "bottom") {
        delete next.full;
        next[product.slot] = { productId, colorwayId, size };
      } else {
        next.outerwear = { productId, colorwayId, size };
      }

      const switchToFitting = options?.switchToFittingRoom !== false;
      const nextSig = buildOutfitSignature(next, useViewerStore.getState().customGlbUrl);
      const cachedTryOn = state.photorealTryOnGlbs[nextSig] ?? null;
      useViewerStore.getState().setActiveTryOnGlbUrl(cachedTryOn);
      return {
        wornOutfit: next,
        activeCompareSlot: null,
        quickViewProductId: null,
        showFittingRack: true,
        activeView: switchToFitting ? "fitting-room" : state.activeView,
      };
    });

    if (options?.switchToFittingRoom !== false) {
      const viewerState = useViewerStore.getState();
      viewerState.setShowBodyCustomizer(false);
      viewerState.selectCameraPreset("full-body");
    }
  },

  updateWornColorway: (slot, colorwayId) =>
    set((s) => {
      const current = s.wornOutfit[slot];
      if (!current) return s;
      const next = {
        ...s.wornOutfit,
        [slot]: { ...current, colorwayId },
      };
      const cachedTryOn =
        s.photorealTryOnGlbs[
          buildOutfitSignature(next, useViewerStore.getState().customGlbUrl)
        ] ?? null;
      useViewerStore.getState().setActiveTryOnGlbUrl(cachedTryOn);
      return {
        wornOutfit: next,
        activeCompareSlot: null,
      };
    }),

  updateWornSize: (slot, size) =>
    set((s) => {
      const current = s.wornOutfit[slot];
      if (!current) return s;
      return {
        wornOutfit: {
          ...s.wornOutfit,
          [slot]: { ...current, size },
        },
        activeCompareSlot: null,
      };
    }),

  removeWornSlot: (slot) =>
    set((s) => {
      const next = { ...s.wornOutfit };
      delete next[slot];
      const cachedTryOn =
        s.photorealTryOnGlbs[
          buildOutfitSignature(next, useViewerStore.getState().customGlbUrl)
        ] ?? null;
      useViewerStore.getState().setActiveTryOnGlbUrl(cachedTryOn);
      return { wornOutfit: next, activeCompareSlot: null };
    }),

  clearWornOutfit: () => {
    useViewerStore.getState().setActiveTryOnGlbUrl(null);
    set({ wornOutfit: {}, activeCompareSlot: null });
  },

  saveCompareSlot: (slot) =>
    set((s) => {
      const copy: WornOutfitMap = JSON.parse(JSON.stringify(s.wornOutfit));
      return slot === "A"
        ? { compareSlotA: copy, activeCompareSlot: "A" }
        : { compareSlotB: copy, activeCompareSlot: "B" };
    }),

  activateCompareSlot: (slot) =>
    set((s) => {
      const target = slot === "A" ? s.compareSlotA : s.compareSlotB;
      if (!target) return s;
      return {
        wornOutfit: JSON.parse(JSON.stringify(target)),
        activeCompareSlot: slot,
      };
    }),

  saveCurrentOutfit: (name) =>
    set((s) => {
      if (Object.keys(s.wornOutfit).length === 0) return s;
      const outfit: SavedOutfit = {
        id: `outfit-${Date.now()}`,
        name: name?.trim() || `Saved Look #${s.savedOutfits.length + 1}`,
        items: JSON.parse(JSON.stringify(s.wornOutfit)),
        createdAt: new Date().toISOString(),
      };
      const next = [outfit, ...s.savedOutfits].slice(0, 12);
      persistLocal(SAVED_OUTFITS_KEY, next);
      return { savedOutfits: next };
    }),

  loadSavedOutfit: (outfitId) =>
    set((s) => {
      const match = s.savedOutfits.find((o) => o.id === outfitId);
      if (!match) return s;
      return {
        wornOutfit: JSON.parse(JSON.stringify(match.items)),
        activeView: "fitting-room",
        showFittingRack: true,
        activeCompareSlot: null,
      };
    }),

  deleteSavedOutfit: (outfitId) =>
    set((s) => {
      const next = s.savedOutfits.filter((o) => o.id !== outfitId);
      persistLocal(SAVED_OUTFITS_KEY, next);
      return { savedOutfits: next };
    }),

  toggleFavoriteProduct: (productId) =>
    set((s) => {
      const exists = s.favoriteProductIds.includes(productId);
      return {
        favoriteProductIds: exists
          ? s.favoriteProductIds.filter((id) => id !== productId)
          : [...s.favoriteProductIds, productId],
      };
    }),

  addToCart: ({ productId, colorwayId, size }) =>
    set((s) => {
      const product = getProductById(productId);
      if (!product) return s;
      const itemId = `${productId}:${colorwayId}:${size}`;
      const existing = s.cart.find((c) => c.id === itemId);
      const nextCart = existing
        ? s.cart.map((c) =>
            c.id === itemId ? { ...c, quantity: c.quantity + 1 } : c
          )
        : [
            ...s.cart,
            {
              id: itemId,
              productId,
              shopId: product.shopId,
              colorwayId,
              size,
              quantity: 1,
            },
          ];
      persistLocal(CART_KEY, nextCart);
      return { cart: nextCart, showCartDrawer: true };
    }),

  addWornOutfitToCart: () => {
    const worn = get().wornOutfit;
    const selections = Object.values(worn).filter(Boolean);
    for (const sel of selections) {
      if (sel) {
        get().addToCart({
          productId: sel.productId,
          colorwayId: sel.colorwayId,
          size: sel.size,
        });
      }
    }
  },

  updateCartQuantity: (itemId, delta) =>
    set((s) => {
      const next = s.cart
        .map((c) =>
          c.id === itemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0);
      persistLocal(CART_KEY, next);
      return { cart: next };
    }),

  removeFromCart: (itemId) =>
    set((s) => {
      const next = s.cart.filter((c) => c.id !== itemId);
      persistLocal(CART_KEY, next);
      return { cart: next };
    }),

  clearCart: () => {
    persistLocal(CART_KEY, []);
    set({ cart: [] });
  },

  setDigitizedGarmentGlb: (productId, glbUrl) =>
    set((s) => {
      const next = { ...s.digitizedGarmentGlbs, [productId]: glbUrl };
      persistLocal(DIGITIZED_GARMENTS_KEY, next);
      return { digitizedGarmentGlbs: next };
    }),

  setPhotorealTryOnResult: (outfitKey, { glbUrl, previewImage }) =>
    set((s) => {
      const nextGlbs = glbUrl
        ? { ...s.photorealTryOnGlbs, [outfitKey]: glbUrl }
        : s.photorealTryOnGlbs;
      const nextPreviews = previewImage
        ? { ...s.photorealPreviewImages, [outfitKey]: previewImage }
        : s.photorealPreviewImages;
      if (glbUrl) {
        persistLocal(PHOTOREAL_TRYON_KEY, nextGlbs);
        const currentSig = buildOutfitSignature(
          s.wornOutfit,
          useViewerStore.getState().customGlbUrl
        );
        if (currentSig === outfitKey) {
          useViewerStore.getState().setActiveTryOnGlbUrl(glbUrl);
        }
      }
      return {
        photorealTryOnGlbs: nextGlbs,
        photorealPreviewImages: nextPreviews,
      };
    }),

  hydrateMarketplace: () => {
    if (typeof window === "undefined") return;
    try {
      const outfitsRaw = window.localStorage.getItem(SAVED_OUTFITS_KEY);
      const cartRaw = window.localStorage.getItem(CART_KEY);
      const glbsRaw = window.localStorage.getItem(DIGITIZED_GARMENTS_KEY);
      const tryOnRaw = window.localStorage.getItem(PHOTOREAL_TRYON_KEY);
      set({
        savedOutfits: outfitsRaw ? (JSON.parse(outfitsRaw) as SavedOutfit[]) : [],
        cart: cartRaw ? (JSON.parse(cartRaw) as CartItem[]) : [],
        digitizedGarmentGlbs: glbsRaw
          ? (JSON.parse(glbsRaw) as Record<string, string>)
          : {},
        photorealTryOnGlbs: tryOnRaw
          ? (JSON.parse(tryOnRaw) as Record<string, string>)
          : {},
      });
    } catch {
      // Ignore parse errors
    }

    // Load merchant-created shops & uploaded clothes from disk store
    void Promise.all([
      fetch("/api/merchant/shops").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/merchant/products").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([shopsRes, productsRes]) => {
        const shops: FashionShop[] = shopsRes?.shops ?? [];
        const products: MarketplaceProduct[] = productsRes?.products ?? [];
        syncCustomCatalog(shops, products);
        set({ customShops: shops, customProducts: products });
      })
      .catch(() => null);
  },
}));
