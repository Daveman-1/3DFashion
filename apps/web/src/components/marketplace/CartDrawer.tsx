"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { getProductById, getShopById } from "@/lib/marketplace-catalog";
import { useMarketplaceStore } from "@/store/marketplace-store";

export function CartDrawer() {
  const showCartDrawer = useMarketplaceStore((s) => s.showCartDrawer);
  const setShowCartDrawer = useMarketplaceStore((s) => s.setShowCartDrawer);
  const cart = useMarketplaceStore((s) => s.cart);
  const updateCartQuantity = useMarketplaceStore((s) => s.updateCartQuantity);
  const removeFromCart = useMarketplaceStore((s) => s.removeFromCart);
  const clearCart = useMarketplaceStore((s) => s.clearCart);
  const tryOnProduct = useMarketplaceStore((s) => s.tryOnProduct);

  const [orderPlacedId, setOrderPlacedId] = useState<string | null>(null);

  if (!showCartDrawer) return null;

  const detailedItems = cart
    .map((item) => {
      const product = getProductById(item.productId);
      if (!product) return null;
      const shop = getShopById(item.shopId);
      const colorway =
        product.colorways.find((c) => c.id === item.colorwayId) ??
        product.colorways[0];
      return { item, product, shop, colorway };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const subtotal = detailedItems.reduce(
    (sum, d) => sum + d.product.priceUsd * d.item.quantity,
    0
  );

  const handleCheckout = () => {
    const orderCode = `AT3D-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderPlacedId(orderCode);
    clearCart();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-sm"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-[#f7f4ef] text-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-900/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            <h2 className="font-editorial text-xl font-semibold">
              Shopping Bag ({cart.reduce((n, i) => n + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setOrderPlacedId(null);
              setShowCartDrawer(false);
            }}
            aria-label="Close shopping bag"
            className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-900/10 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cart Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {orderPlacedId ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="font-editorial mt-4 text-2xl font-semibold">
                Order Confirmed
              </h3>
              <p className="mt-1 text-xs font-mono text-zinc-500">
                Reference: {orderPlacedId}
              </p>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-zinc-600">
                Your order has been routed to the participating fashion houses
                for fulfillment.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOrderPlacedId(null);
                  setShowCartDrawer(false);
                }}
                className="mt-5 rounded-full bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white"
              >
                Continue Shopping
              </button>
            </div>
          ) : detailedItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500">
              <ShoppingBag className="h-10 w-10 opacity-30" />
              <p className="mt-3 text-sm font-medium text-zinc-700">
                Your bag is empty
              </p>
              <p className="mt-1 max-w-xs text-xs">
                Browse global fashion houses and try clothes directly on your 3D
                model before adding to your bag.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {detailedItems.map(({ item, product, shop, colorway }) => (
                <div
                  key={item.id}
                  className="flex gap-3 rounded-2xl border border-zinc-900/10 bg-white p-3.5"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-16 w-14 shrink-0 rounded-xl border border-black/10 bg-[#f1ede6] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          {shop?.name}
                        </p>
                        <h3 className="text-xs font-semibold text-zinc-900">
                          {product.name}
                        </h3>
                      </div>
                      <span className="text-xs font-bold">
                        ${product.priceUsd * item.quantity}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {colorway.name} · Size {item.size}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 rounded-full border border-zinc-900/15 px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, -1)}
                          className="p-0.5 text-zinc-600 hover:text-zinc-950"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[16px] text-center text-xs font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, 1)}
                          className="p-0.5 text-zinc-600 hover:text-zinc-950"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCartDrawer(false);
                            tryOnProduct(product.id, {
                              colorwayId: item.colorwayId,
                              size: item.size,
                              switchToFittingRoom: true,
                            });
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-700 underline"
                        >
                          <Sparkles className="h-3 w-3 text-amber-500" />
                          Try On 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          aria-label="Remove item"
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Checkout */}
        {detailedItems.length > 0 && !orderPlacedId && (
          <div className="space-y-3 border-t border-zinc-900/10 bg-white px-5 py-4">
            <div className="flex justify-between text-xs text-zinc-600">
              <span>Global Express Delivery</span>
              <span className="font-medium text-emerald-700">Complimentary</span>
            </div>
            <div className="flex justify-between text-base font-bold">
              <span>Subtotal</span>
              <span>${subtotal}</span>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full rounded-full bg-zinc-900 py-3 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-zinc-800"
            >
              Checkout · ${subtotal}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
