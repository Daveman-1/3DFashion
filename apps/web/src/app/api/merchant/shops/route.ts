import { NextResponse } from "next/server";
import type { FashionShop } from "@atelier3d/shared";
import {
  readMerchantStore,
  withMerchantStoreLock,
  writeMerchantStore,
} from "@/lib/merchant-store-server";

export async function GET() {
  const store = await readMerchantStore();
  return NextResponse.json({ shops: store.shops });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<FashionShop>;
    const name = body.name?.trim();
    const city = body.city?.trim() || "Studio City";
    const country = body.country?.trim() || "Global";
    const tagline = body.tagline?.trim() || "Curated 3D Ready Apparel";
    const description =
      body.description?.trim() ||
      `${name} — Independent fashion boutique offering real-time 3D virtual try-on.`;
    const specialty = body.specialty?.trim() || "Ready-to-Wear & Tailoring";
    const accentHex =
      typeof body.accentHex === "string" && /^#[0-9a-fA-F]{6}$/.test(body.accentHex)
        ? body.accentHex
        : "#b45309";

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Shop name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const result = await withMerchantStoreLock(async () => {
      const store = await readMerchantStore();
      const existingIdx = body.id
        ? store.shops.findIndex((s) => s.id === body.id)
        : -1;

      const shopId =
        existingIdx >= 0
          ? store.shops[existingIdx].id
          : `shop-${name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/(^-|-$)/g, "")
              .slice(0, 28)}-${Date.now().toString(36)}`;

      const shop: FashionShop = {
        id: shopId,
        name: name.slice(0, 60),
        city: city.slice(0, 40),
        country: country.slice(0, 40),
        tagline: tagline.slice(0, 90),
        description: description.slice(0, 260),
        accentHex,
        rating: existingIdx >= 0 ? store.shops[existingIdx].rating : 5.0,
        specialty: specialty.slice(0, 60),
        isOwnerShop: true,
        createdAt:
          existingIdx >= 0
            ? store.shops[existingIdx].createdAt
            : new Date().toISOString(),
      };

      const nextShops =
        existingIdx >= 0
          ? store.shops.map((s, i) => (i === existingIdx ? shop : s))
          : [shop, ...store.shops];

      await writeMerchantStore({ ...store, shops: nextShops });
      return { shop, shops: nextShops };
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/merchant/shops error:", err);
    return NextResponse.json(
      { error: "Failed to save shop." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing shop id." }, { status: 400 });
    }
    const result = await withMerchantStoreLock(async () => {
      const store = await readMerchantStore();
      const nextShops = store.shops.filter((s) => s.id !== id);
      const nextProducts = store.products.filter((p) => p.shopId !== id);
      await writeMerchantStore({ shops: nextShops, products: nextProducts });
      return { shops: nextShops, products: nextProducts };
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("DELETE /api/merchant/shops error:", err);
    return NextResponse.json(
      { error: "Failed to delete shop." },
      { status: 500 }
    );
  }
}
