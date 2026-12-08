"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  DollarSign,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Store,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  AvatarGender,
  ClothingSize,
  FabricType,
  FashionShop,
  GarmentCategory,
  GarmentSilhouetteId,
  MarketplaceProduct,
} from "@atelier3d/shared";
import { useMarketplaceStore } from "@/store/marketplace-store";

const ACCENT_PRESETS = [
  "#b45309",
  "#0f766e",
  "#1e293b",
  "#7c2d12",
  "#4c1d95",
  "#be123c",
];

const CATEGORY_SILHOUETTES: Record<
  GarmentCategory,
  { id: GarmentSilhouetteId; label: string }[]
> = {
  dresses: [
    { id: "silk-midi-dress", label: "Midi / Slip Dress" },
    { id: "one-shoulder-slit-gown", label: "Evening / Slit Gown" },
  ],
  tops: [
    { id: "crew-tshirt", label: "T-Shirt / Camp Shirt" },
    { id: "structured-shirt", label: "Button-Down / Long-Sleeve Shirt" },
    { id: "fitted-blouse", label: "Sleeveless / Fitted Blouse" },
  ],
  outerwear: [
    { id: "tailored-blazer", label: "Tailored Blazer / Suit Jacket" },
    { id: "cropped-jacket", label: "Cropped / Bomber / Moto Jacket" },
    { id: "structured-trench", label: "Long Coat / Trench" },
  ],
  bottoms: [
    { id: "selvedge-jeans", label: "Jeans / Straight Denim" },
    { id: "tailored-trousers", label: "Trousers / Dress Pants" },
    { id: "tailored-shorts", label: "Shorts" },
    { id: "pleated-midi-skirt", label: "Midi / Pleated Skirt" },
  ],
};

const FABRIC_OPTIONS: { id: FabricType; label: string }[] = [
  { id: "cotton-poplin", label: "Cotton / Jersey / Poplin" },
  { id: "kente-jacquard", label: "Kente / Ankara / Jacquard" },
  { id: "silk-satin", label: "Silk / Satin" },
  { id: "wool-twill", label: "Wool / Suiting Twill" },
  { id: "selvedge-denim", label: "Denim" },
  { id: "belgian-linen", label: "Linen" },
  { id: "nappa-leather", label: "Leather" },
];

const ALL_SIZES: ClothingSize[] = ["XS", "S", "M", "L", "XL", "XXL"];

export function ShopOwnerStudio() {
  const customShops = useMarketplaceStore((s) => s.customShops);
  const customProducts = useMarketplaceStore((s) => s.customProducts);
  const setCustomShops = useMarketplaceStore((s) => s.setCustomShops);
  const setCustomProducts = useMarketplaceStore((s) => s.setCustomProducts);
  const setSelectedShopId = useMarketplaceStore((s) => s.setSelectedShopId);
  const tryOnProduct = useMarketplaceStore((s) => s.tryOnProduct);

  // Shop setup state
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [shopCity, setShopCity] = useState("Accra");
  const [shopCountry, setShopCountry] = useState("Ghana");
  const [shopSpecialty, setShopSpecialty] = useState("Contemporary Ready-to-Wear");
  const [shopTagline, setShopTagline] = useState("Independent Designer Studio");
  const [shopDescription, setShopDescription] = useState("");
  const [shopAccent, setShopAccent] = useState(ACCENT_PRESETS[0]);
  const [savingShop, setSavingShop] = useState(false);
  const [shopFeedback, setShopFeedback] = useState<string | null>(null);

  // Upload cloth state
  const clothInputRef = useRef<HTMLInputElement | null>(null);
  const [targetShopId, setTargetShopId] = useState<string>("");
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [clothName, setClothName] = useState("");
  const [clothPrice, setClothPrice] = useState("85");
  const [clothSubtitle, setClothSubtitle] = useState("");
  const [clothCategory, setClothCategory] = useState<GarmentCategory>("tops");
  const [clothSilhouette, setClothSilhouette] =
    useState<GarmentSilhouetteId>("crew-tshirt");
  const [clothGender, setClothGender] = useState<AvatarGender | "unisex">(
    "unisex"
  );
  const [clothFabric, setClothFabric] = useState<FabricType>("cotton-poplin");
  const [clothColorName, setClothColorName] = useState("Signature Tone");
  const [clothColorHex, setClothColorHex] = useState("#27272a");
  const [clothSizes, setClothSizes] = useState<ClothingSize[]>(ALL_SIZES);
  const [publishingCloth, setPublishingCloth] = useState(false);
  const [clothError, setClothError] = useState<string | null>(null);
  const [clothSuccess, setClothSuccess] = useState<string | null>(null);

  // Inline inventory price edits
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);

  // Auto-select first created owner shop for cloth uploads
  useEffect(() => {
    if (customShops.length > 0 && !customShops.some((s) => s.id === targetShopId)) {
      setTargetShopId(customShops[0].id);
    }
  }, [customShops, targetShopId]);

  // Keep silhouette valid when category switches
  useEffect(() => {
    const allowed = CATEGORY_SILHOUETTES[clothCategory];
    if (!allowed.some((s) => s.id === clothSilhouette)) {
      setClothSilhouette(allowed[0].id);
    }
  }, [clothCategory, clothSilhouette]);

  const startNewShop = () => {
    setEditingShopId(null);
    setShopName("");
    setShopCity("Accra");
    setShopCountry("Ghana");
    setShopSpecialty("Contemporary Ready-to-Wear");
    setShopTagline("Independent Designer Studio");
    setShopDescription("");
    setShopAccent(ACCENT_PRESETS[0]);
    setShopFeedback(null);
  };

  const loadShopForEdit = (shop: FashionShop) => {
    setEditingShopId(shop.id);
    setShopName(shop.name);
    setShopCity(shop.city);
    setShopCountry(shop.country);
    setShopSpecialty(shop.specialty);
    setShopTagline(shop.tagline);
    setShopDescription(shop.description);
    setShopAccent(shop.accentHex);
    setTargetShopId(shop.id);
    setShopFeedback(null);
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      setShopFeedback("Please enter a shop name.");
      return;
    }
    setSavingShop(true);
    setShopFeedback(null);

    try {
      const res = await fetch("/api/merchant/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingShopId ?? undefined,
          name: shopName,
          city: shopCity,
          country: shopCountry,
          specialty: shopSpecialty,
          tagline: shopTagline,
          description: shopDescription,
          accentHex: shopAccent,
        }),
      });
      const json = (await res.json()) as {
        shop?: FashionShop;
        shops?: FashionShop[];
        error?: string;
      };
      if (!res.ok || !json.shop || !json.shops) {
        throw new Error(json.error || "Could not save shop.");
      }
      setCustomShops(json.shops);
      setTargetShopId(json.shop.id);
      setEditingShopId(json.shop.id);
      setShopFeedback(
        `Shop "${json.shop.name}" is live! Upload your clothes on the right.`
      );
    } catch (err) {
      setShopFeedback(
        err instanceof Error ? err.message : "Failed to save shop."
      );
    } finally {
      setSavingShop(false);
    }
  };

  const handleDeleteShop = async (id: string) => {
    const res = await fetch(`/api/merchant/shops?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const json = (await res.json()) as {
        shops: FashionShop[];
        products: MarketplaceProduct[];
      };
      setCustomShops(json.shops);
      setCustomProducts(json.products);
      if (editingShopId === id) startNewShop();
    }
  };

  const handleUploadClothPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setClothError("Please choose a JPG, PNG, or WebP garment photo.");
      return;
    }
    setUploadingImage(true);
    setClothError(null);

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/merchant/upload-cloth", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !json.imageUrl) {
        throw new Error(json.error || "Failed to upload garment image.");
      }
      setUploadedImageUrl(json.imageUrl);
    } catch (err) {
      setClothError(
        err instanceof Error ? err.message : "Photo upload failed."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const toggleSize = (sz: ClothingSize) => {
    setClothSizes((prev) =>
      prev.includes(sz)
        ? prev.length > 1
          ? prev.filter((x) => x !== sz)
          : prev
        : [...prev, sz]
    );
  };

  const handlePublishCloth = async (e: React.FormEvent) => {
    e.preventDefault();
    setClothError(null);
    setClothSuccess(null);

    if (!targetShopId) {
      setClothError("Set up and save your shop first on the left panel.");
      return;
    }
    if (!uploadedImageUrl) {
      setClothError("Upload a photo of your clothing item first.");
      return;
    }
    if (!clothName.trim()) {
      setClothError("Enter the clothing item name.");
      return;
    }
    const priceNum = Number(clothPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setClothError("Enter a valid price greater than $0.");
      return;
    }

    setPublishingCloth(true);
    try {
      const fabricObj = FABRIC_OPTIONS.find((f) => f.id === clothFabric);
      const res = await fetch("/api/merchant/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: targetShopId,
          name: clothName,
          subtitle: clothSubtitle,
          priceUsd: priceNum,
          category: clothCategory,
          silhouette: clothSilhouette,
          gender: clothGender,
          fabricType: clothFabric,
          fabricLabel: fabricObj?.label ?? "Boutique Textile",
          imageUrl: uploadedImageUrl,
          colorName: clothColorName,
          primaryHex: clothColorHex,
          availableSizes: clothSizes,
        }),
      });
      const json = (await res.json()) as {
        product?: MarketplaceProduct;
        products?: MarketplaceProduct[];
        error?: string;
      };
      if (!res.ok || !json.product || !json.products) {
        throw new Error(json.error || "Could not publish clothing item.");
      }

      setCustomProducts(json.products);
      setClothSuccess(
        `"${json.product.name}" ($${json.product.priceUsd}) published to your shop and ready for 3D try-on!`
      );
      setClothName("");
      setClothSubtitle("");
      setUploadedImageUrl(null);
    } catch (err) {
      setClothError(
        err instanceof Error ? err.message : "Failed to publish cloth."
      );
    } finally {
      setPublishingCloth(false);
    }
  };

  const handleUpdatePrice = async (productId: string) => {
    const val = Number(priceDrafts[productId]);
    if (!Number.isFinite(val) || val <= 0) return;
    setUpdatingItemId(productId);
    try {
      const res = await fetch("/api/merchant/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: productId, priceUsd: val }),
      });
      if (res.ok) {
        const json = (await res.json()) as { products: MarketplaceProduct[] };
        setCustomProducts(json.products);
        setPriceDrafts((prev) => {
          const copy = { ...prev };
          delete copy[productId];
          return copy;
        });
      }
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const res = await fetch(
      `/api/merchant/products?id=${encodeURIComponent(productId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      const json = (await res.json()) as { products: MarketplaceProduct[] };
      setCustomProducts(json.products);
    }
  };

  const activeShop = customShops.find((s) => s.id === targetShopId) ?? null;

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f4f0e9] pb-16 pt-24 text-zinc-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-7">
        {/* Header */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-zinc-900/10 bg-zinc-900 px-6 py-7 text-white shadow-xl sm:flex-row sm:items-end sm:px-9">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
              <Store className="h-3 w-3" />
              Shop Owner Studio
            </span>
            <h1 className="font-editorial mt-2.5 text-3xl font-semibold sm:text-4xl">
              Set Up Your Shop &amp; Upload Clothes
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
              Launch your fashion storefront in seconds, upload product photos
              with prices and sizes, and let shoppers try your clothes directly
              on their 3D avatar.
            </p>
          </div>
          {activeShop && (
            <button
              type="button"
              onClick={() => setSelectedShopId(activeShop.id)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              <Store className="h-3.5 w-3.5" />
              View {activeShop.name} Storefront
            </button>
          )}
        </section>

        {/* Main 2-Column Builder */}
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Create / Manage Shops */}
          <div className="space-y-5 lg:col-span-5">
            {customShops.length > 0 && (
              <div className="rounded-3xl border border-zinc-900/10 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    Your Shops ({customShops.length})
                  </h2>
                  <button
                    type="button"
                    onClick={startNewShop}
                    className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800"
                  >
                    <Plus className="h-3 w-3" /> New Shop
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {customShops.map((shop) => {
                    const count = customProducts.filter(
                      (p) => p.shopId === shop.id
                    ).length;
                    const selected = targetShopId === shop.id;
                    return (
                      <div
                        key={shop.id}
                        className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                          selected
                            ? "border-zinc-900 bg-zinc-900/[0.04]"
                            : "border-zinc-900/10 hover:border-zinc-900/25"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => loadShopForEdit(shop)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: shop.accentHex }}
                            />
                            <span className="truncate text-sm font-semibold">
                              {shop.name}
                            </span>
                          </div>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-500">
                            <MapPin className="h-3 w-3" />
                            {shop.city}, {shop.country} · {count} cloth
                            {count === 1 ? "" : "es"}
                          </p>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedShopId(shop.id)}
                            className="rounded-full border border-zinc-900/15 px-2.5 py-1 text-[10px] font-semibold hover:bg-zinc-900 hover:text-white"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteShop(shop.id)}
                            aria-label={`Delete ${shop.name}`}
                            className="rounded-full p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Shop Setup Form */}
            <form
              onSubmit={(e) => void handleSaveShop(e)}
              className="space-y-4 rounded-3xl border border-zinc-900/10 bg-white p-6 shadow-sm"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">
                  Step 1 · Shop Setup
                </p>
                <h2 className="font-editorial mt-0.5 text-2xl font-semibold">
                  {editingShopId ? "Edit Shop Details" : "Create Your Shop"}
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Shop Name *
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Golden Loom Boutique"
                  className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3.5 py-2.5 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
                    City
                  </label>
                  <input
                    type="text"
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    placeholder="Accra"
                    className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
                    Country
                  </label>
                  <input
                    type="text"
                    value={shopCountry}
                    onChange={(e) => setShopCountry(e.target.value)}
                    placeholder="Ghana"
                    className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Tagline
                </label>
                <input
                  type="text"
                  value={shopTagline}
                  onChange={(e) => setShopTagline(e.target.value)}
                  placeholder="Contemporary Tailoring & Everyday Style"
                  className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3.5 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  About Your Shop
                </label>
                <textarea
                  rows={2}
                  value={shopDescription}
                  onChange={(e) => setShopDescription(e.target.value)}
                  placeholder="Tell customers about your fabrics, fit philosophy, and collections…"
                  className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3.5 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Shop Brand Accent Color
                </label>
                <div className="mt-2 flex items-center gap-2">
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setShopAccent(hex)}
                      className={`h-6 w-6 rounded-full border transition ${
                        shopAccent === hex
                          ? "scale-110 border-zinc-900 ring-2 ring-zinc-900/20"
                          : "border-black/15"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {shopFeedback && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-700/20 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{shopFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingShop}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {savingShop ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Store className="h-4 w-4 text-amber-300" />
                )}
                {editingShopId ? "Update Shop" : "Create Shop"}
              </button>
            </form>
          </div>

          {/* Right Column: Upload Clothes + Live Inventory */}
          <div className="space-y-6 lg:col-span-7">
            <form
              onSubmit={(e) => void handlePublishCloth(e)}
              className="space-y-4 rounded-3xl border border-zinc-900/10 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">
                    Step 2 · Add Clothing &amp; Price
                  </p>
                  <h2 className="font-editorial mt-0.5 text-2xl font-semibold">
                    Upload Cloth to Your Storefront
                  </h2>
                </div>
                {customShops.length > 0 && (
                  <select
                    value={targetShopId}
                    onChange={(e) => setTargetShopId(e.target.value)}
                    aria-label="Target shop"
                    className="rounded-full border border-zinc-900/15 bg-zinc-50 px-3.5 py-1.5 text-xs font-semibold focus:border-zinc-900 focus:outline-none"
                  >
                    {customShops.map((s) => (
                      <option key={s.id} value={s.id}>
                        Shop: {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                {/* Photo Dropzone */}
                <div className="md:col-span-5">
                  <input
                    ref={clothInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      void handleUploadClothPhoto(e.target.files?.[0])
                    }
                  />
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      void handleUploadClothPhoto(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => clothInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        clothInputRef.current?.click();
                      }
                    }}
                    className="relative flex aspect-square cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-zinc-900/20 bg-[#f6f3ee] p-4 text-center transition hover:border-zinc-900/45"
                  >
                    {uploadingImage ? (
                      <div className="flex flex-col items-center gap-2 text-xs font-medium text-zinc-600">
                        <Loader2 className="h-6 w-6 animate-spin" />
                        Uploading cloth photo…
                      </div>
                    ) : uploadedImageUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={uploadedImageUrl}
                          alt="Uploaded cloth preview"
                          className="h-full w-full rounded-xl object-cover"
                        />
                        <span className="absolute bottom-3 rounded-full bg-zinc-950/80 px-3 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
                          Click to change photo
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-white">
                          <Upload className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-semibold text-zinc-800">
                          Upload Cloth Photo
                        </p>
                        <p className="text-[11px] leading-relaxed text-zinc-500">
                          Drop a clear front photo of a dress, shirt, jacket,
                          skirt, or trousers.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details + Pricing */}
                <div className="space-y-3 md:col-span-7">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-zinc-700">
                        Cloth Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={clothName}
                        onChange={(e) => setClothName(e.target.value)}
                        placeholder="e.g. Royal Silk Wrap Dress"
                        className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Price (USD) *
                      </label>
                      <div className="relative mt-1">
                        <DollarSign className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          required
                          value={clothPrice}
                          onChange={(e) => setClothPrice(e.target.value)}
                          className="w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 py-2 pl-7 pr-3 text-xs font-bold focus:border-zinc-900 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700">
                      Short Description / Subtitle
                    </label>
                    <input
                      type="text"
                      value={clothSubtitle}
                      onChange={(e) => setClothSubtitle(e.target.value)}
                      placeholder="e.g. Breathable organic weave with relaxed drape"
                      className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Category
                      </label>
                      <select
                        value={clothCategory}
                        onChange={(e) =>
                          setClothCategory(e.target.value as GarmentCategory)
                        }
                        className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                      >
                        <option value="dresses">Dresses &amp; Gowns</option>
                        <option value="tops">Tops &amp; Shirts</option>
                        <option value="outerwear">Outerwear &amp; Blazers</option>
                        <option value="bottoms">Trousers, Jeans &amp; Skirts</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Fit Style
                      </label>
                      <select
                        value={clothSilhouette}
                        onChange={(e) =>
                          setClothSilhouette(e.target.value as GarmentSilhouetteId)
                        }
                        className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                      >
                        {CATEGORY_SILHOUETTES[clothCategory].map((sil) => (
                          <option key={sil.id} value={sil.id}>
                            {sil.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Target Fit
                      </label>
                      <select
                        value={clothGender}
                        onChange={(e) =>
                          setClothGender(
                            e.target.value as AvatarGender | "unisex"
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                      >
                        <option value="unisex">Unisex</option>
                        <option value="female">Women</option>
                        <option value="male">Men</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Fabric
                      </label>
                      <select
                        value={clothFabric}
                        onChange={(e) =>
                          setClothFabric(e.target.value as FabricType)
                        }
                        className="mt-1 w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-3 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                      >
                        {FABRIC_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Color Name
                      </label>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          type="color"
                          value={clothColorHex}
                          onChange={(e) => setClothColorHex(e.target.value)}
                          className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border border-zinc-900/15 bg-white p-0.5"
                        />
                        <input
                          type="text"
                          value={clothColorName}
                          onChange={(e) => setClothColorName(e.target.value)}
                          className="w-full rounded-xl border border-zinc-900/15 bg-zinc-50/60 px-2.5 py-2 text-xs focus:border-zinc-900 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700">
                        Available Sizes
                      </label>
                      <div className="mt-1 grid grid-cols-6 gap-1">
                        {ALL_SIZES.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => toggleSize(sz)}
                            className={`rounded-lg py-1.5 text-[10px] font-bold transition ${
                              clothSizes.includes(sz)
                                ? "bg-zinc-900 text-white"
                                : "bg-zinc-100 text-zinc-500"
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {clothError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {clothError}
                </div>
              )}

              {clothSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-700/20 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{clothSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={publishingCloth || customShops.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {publishingCloth ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Tag className="h-4 w-4 text-amber-300" />
                )}
                {customShops.length === 0
                  ? "Create Your Shop First to Publish Clothes"
                  : "Publish Cloth & Price to Store"}
              </button>
            </form>

            {/* Uploaded Clothes Inventory */}
            <div className="rounded-3xl border border-zinc-900/10 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Uploaded Clothes ({customProducts.length})
                </h2>
              </div>

              {customProducts.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500">
                  No clothes uploaded yet. Upload your first garment above to
                  publish it with a live price and 3D fitting room support.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {customProducts.map((item) => {
                    const itemShop = customShops.find(
                      (s) => s.id === item.shopId
                    );
                    const draftPrice =
                      priceDrafts[item.id] ?? String(item.priceUsd);
                    const priceDirty =
                      priceDrafts[item.id] !== undefined &&
                      Number(priceDrafts[item.id]) !== item.priceUsd;

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-900/10 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-16 w-14 shrink-0 rounded-xl border border-black/10 bg-[#f1ede6] object-cover"
                          />
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                              {itemShop?.name ?? "My Shop"} · {item.category}
                            </p>
                            <h3 className="truncate text-sm font-semibold">
                              {item.name}
                            </h3>
                            <p className="text-[11px] text-zinc-500">
                              Sizes: {item.availableSizes.join(", ")}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center rounded-full border border-zinc-900/15 bg-zinc-50 px-2.5 py-1">
                            <span className="text-xs font-bold text-zinc-500">
                              $
                            </span>
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              value={draftPrice}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              aria-label={`Price for ${item.name}`}
                              className="w-16 bg-transparent px-1 text-xs font-bold focus:outline-none"
                            />
                            {priceDirty && (
                              <button
                                type="button"
                                disabled={updatingItemId === item.id}
                                onClick={() => void handleUpdatePrice(item.id)}
                                className="ml-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white"
                              >
                                Save
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              tryOnProduct(item.id, {
                                colorwayId: item.colorways[0].id,
                                size: item.availableSizes.includes("M")
                                  ? "M"
                                  : item.availableSizes[0],
                                switchToFittingRoom: true,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                          >
                            <Sparkles className="h-3 w-3 text-amber-300" />
                            Try On 3D
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(item.id)}
                            aria-label={`Delete ${item.name}`}
                            className="rounded-full p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
