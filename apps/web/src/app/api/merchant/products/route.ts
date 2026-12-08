import { NextResponse } from "next/server";
import type {
  ClothingSize,
  FabricType,
  GarmentCategory,
  GarmentSilhouetteId,
  GarmentSlot,
  MarketplaceProduct,
} from "@atelier3d/shared";
import { MEN_SIZE_CHART, WOMEN_SIZE_CHART } from "@/lib/marketplace-catalog";
import {
  readMerchantStore,
  withMerchantStoreLock,
  writeMerchantStore,
} from "@/lib/merchant-store-server";

const CATEGORY_TO_SLOT: Record<GarmentCategory, GarmentSlot> = {
  dresses: "full",
  tops: "top",
  bottoms: "bottom",
  outerwear: "outerwear",
};

const ALL_SIZES: ClothingSize[] = ["XS", "S", "M", "L", "XL", "XXL"];

export async function GET() {
  const store = await readMerchantStore();
  return NextResponse.json({ products: store.products });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<MarketplaceProduct> & {
      colorName?: string;
      primaryHex?: string;
    };

    const name = body.name?.trim();
    const shopId = body.shopId?.trim();
    const imageUrl = body.imageUrl?.trim();
    const priceUsd = Number(body.priceUsd);

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Clothing item name must be at least 2 characters." },
        { status: 400 }
      );
    }
    if (!shopId) {
      return NextResponse.json(
        { error: "Select or create a shop first." },
        { status: 400 }
      );
    }
    if (!imageUrl || !imageUrl.startsWith("/images/products/")) {
      return NextResponse.json(
        { error: "Upload a valid garment photograph first." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(priceUsd) || priceUsd <= 0 || priceUsd > 50000) {
      return NextResponse.json(
        { error: "Enter a valid clothing price in USD (> 0)." },
        { status: 400 }
      );
    }

    const category: GarmentCategory =
      body.category === "dresses" ||
      body.category === "tops" ||
      body.category === "bottoms" ||
      body.category === "outerwear"
        ? body.category
        : "tops";

    const slot = body.slot ?? CATEGORY_TO_SLOT[category];
    const gender =
      body.gender === "female" || body.gender === "male" ? body.gender : "unisex";

    const fabricType: FabricType = body.fabricType ?? "cotton-poplin";
    const silhouette: GarmentSilhouetteId =
      body.silhouette ??
      (category === "dresses"
        ? "silk-midi-dress"
        : category === "outerwear"
          ? "tailored-blazer"
          : category === "bottoms"
            ? "tailored-trousers"
            : "crew-tshirt");

    const primaryHex =
      typeof body.primaryHex === "string" && /^#[0-9a-fA-F]{6}$/.test(body.primaryHex)
        ? body.primaryHex
        : "#27272a";
    const colorName = body.colorName?.trim() || "Signature Edition";

    const availableSizes =
      Array.isArray(body.availableSizes) && body.availableSizes.length > 0
        ? body.availableSizes
        : ALL_SIZES;

    const productId = `item-${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 28)}-${Date.now().toString(36)}`;

    const product: MarketplaceProduct = {
      id: productId,
      shopId,
      name: name.slice(0, 72),
      subtitle:
        body.subtitle?.trim().slice(0, 110) ||
        "Boutique garment ready for 3D virtual try-on",
      description:
        body.description?.trim().slice(0, 320) ||
        `${name} uploaded directly by the shop owner. Ready for instant 3D virtual fitting room preview.`,
      category,
      slot,
      gender,
      priceUsd: Math.round(priceUsd * 100) / 100,
      fabricType,
      fabricLabel: body.fabricLabel?.trim() || "Boutique Apparel Fabric",
      silhouette,
      imageUrl,
      customGarmentGlbUrl: body.customGarmentGlbUrl ?? null,
      colorways:
        Array.isArray(body.colorways) && body.colorways.length > 0
          ? body.colorways
          : [
              {
                id: "primary",
                name: colorName,
                primaryHex,
                pattern: fabricType === "kente-jacquard" ? "kente" : "solid",
              },
            ],
      availableSizes,
      sizeChart: gender === "female" ? WOMEN_SIZE_CHART : MEN_SIZE_CHART,
      featured: true,
      tags:
        Array.isArray(body.tags) && body.tags.length > 0
          ? body.tags
          : [category, "Boutique"],
      isOwnerProduct: true,
      createdAt: new Date().toISOString(),
    };

    const result = await withMerchantStoreLock(async () => {
      const store = await readMerchantStore();
      const nextProducts = [product, ...store.products];
      await writeMerchantStore({ ...store, products: nextProducts });
      return { product, products: nextProducts };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/merchant/products error:", err);
    return NextResponse.json(
      { error: "Failed to publish clothing item." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      priceUsd?: number;
      name?: string;
      customGarmentGlbUrl?: string | null;
    };
    if (!body.id) {
      return NextResponse.json({ error: "Missing product id." }, { status: 400 });
    }

    const result = await withMerchantStoreLock(async () => {
      const store = await readMerchantStore();
      let updated: MarketplaceProduct | null = null;
      const nextProducts = store.products.map((p) => {
        if (p.id !== body.id) return p;
        updated = {
          ...p,
          ...(typeof body.priceUsd === "number" &&
          Number.isFinite(body.priceUsd) &&
          body.priceUsd > 0
            ? { priceUsd: Math.round(body.priceUsd * 100) / 100 }
            : {}),
          ...(typeof body.name === "string" && body.name.trim().length >= 2
            ? { name: body.name.trim().slice(0, 72) }
            : {}),
          ...(body.customGarmentGlbUrl !== undefined
            ? { customGarmentGlbUrl: body.customGarmentGlbUrl }
            : {}),
        };
        return updated;
      });

      if (!updated) return null;
      await writeMerchantStore({ ...store, products: nextProducts });
      return { product: updated, products: nextProducts };
    });

    if (!result) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("PATCH /api/merchant/products error:", err);
    return NextResponse.json(
      { error: "Failed to update clothing item." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing product id." }, { status: 400 });
    }

    const nextProducts = await withMerchantStoreLock(async () => {
      const store = await readMerchantStore();
      const filtered = store.products.filter((p) => p.id !== id);
      await writeMerchantStore({ ...store, products: filtered });
      return filtered;
    });
    return NextResponse.json({ products: nextProducts });
  } catch (err) {
    console.error("DELETE /api/merchant/products error:", err);
    return NextResponse.json(
      { error: "Failed to delete clothing item." },
      { status: 500 }
    );
  }
}
