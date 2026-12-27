"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, Heart } from "lucide-react";
import type { Product } from "@/data/products";
import { ageRangeLabel } from "@/lib/format";
import { getVariantStock, useCatalogStore, type CatalogProduct } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export function ProductDetailClient({ product }: { product: Product | CatalogProduct }) {
  const [mounted, setMounted] = useState(false);
  const catalogProducts = useCatalogStore((s) => s.products);
  const catalogLoaded = useCatalogStore((s) => s.loaded);

  const liveProduct: CatalogProduct =
    catalogLoaded
      ? catalogProducts.find((p) => p.id === product.id) ?? product
      : product;

  const firstAvailableSize =
    liveProduct.variants?.find((v) => v.stock > 0 && v.size)?.size ??
    liveProduct.sizes[0] ??
    "";

  const [size, setSize] = useState(firstAvailableSize);
  const [openAcc, setOpenAcc] = useState<"details" | "delivery" | null>("details");

  const wish = useTwinkleStore((s) => s.wish);
  const toggleWish = useTwinkleStore((s) => s.toggleWish);
  const addToCart = useTwinkleStore((s) => s.addToCart);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (liveProduct.sizes.length > 0 && !liveProduct.sizes.includes(size)) {
      const next =
        liveProduct.variants?.find((v) => v.stock > 0 && v.size)?.size ??
        liveProduct.sizes[0] ??
        "";
      setSize(next);
    }
  }, [liveProduct, size]);

  const saved = mounted && wish.includes(liveProduct.id);
  const selectedStock = getVariantStock(liveProduct, size);
  const outOfStock = Number.isFinite(selectedStock) && selectedStock <= 0;

  return (
    <>
      <div className="grid md:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-14 items-start">
        <div className="aspect-square rounded-[2rem] overflow-hidden bg-soft border border-line shadow-[var(--shadow-xs)]">
          <img
            src={liveProduct.image}
            alt={liveProduct.name}
            className="w-full h-full object-cover art-img"
          />
        </div>

        <div className="md:sticky md:top-24 flex flex-col gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
              {liveProduct.category} &middot; {ageRangeLabel(liveProduct.minAge, liveProduct.maxAge)}
            </p>
            <h1 className="mt-2 font-display font-semibold text-3xl md:text-4xl leading-tight">
              {liveProduct.name}
            </h1>
            <Price amount={liveProduct.price} className="mt-3 text-2xl font-bold text-ink" />
          </div>

          <p className="text-[15.5px] leading-relaxed text-ink-soft max-w-[46ch]">
            {liveProduct.description}
          </p>

          {liveProduct.sizes.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-mute">
                  Size
                </p>
                {Number.isFinite(selectedStock) && (
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      selectedStock <= 0 ? "text-err" : selectedStock <= 5 ? "text-err" : "text-mute"
                    )}
                  >
                    {selectedStock <= 0 ? "Sold out" : `${selectedStock} in stock`}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {liveProduct.sizes.map((sz) => {
                  const szStock = getVariantStock(liveProduct, sz);
                  const szEmpty = Number.isFinite(szStock) && szStock <= 0;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      aria-pressed={size === sz}
                      className={cn(
                        "h-11 px-4 rounded-xl text-sm font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
                        size === sz
                          ? "bg-brand-cta text-brand-cta-ink border-transparent"
                          : "bg-surface border-line-strong text-ink hover:border-brand-cta",
                        szEmpty && size !== sz && "opacity-55 line-through"
                      )}
                    >
                      <span>{sz}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {liveProduct.sizes.length === 0 && Number.isFinite(selectedStock) && selectedStock <= 5 && (
            <p className="text-xs font-bold text-err">
              {selectedStock <= 0 ? "Currently out of stock" : `Only ${selectedStock} left in stock`}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(liveProduct.id, size, true)}
              className="flex-1 h-12 rounded-full bg-brand-cta text-brand-cta-ink font-semibold text-sm hover:bg-brand-cta-hover transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {outOfStock ? "Out of stock" : "Add to bag"}
            </button>
            <button
              type="button"
              onClick={() => toggleWish(liveProduct.id)}
              aria-pressed={saved}
              aria-label={saved ? "Remove from saved" : "Save"}
              className={cn(
                "w-12 h-12 rounded-full border grid place-items-center transition-colors cursor-pointer shrink-0",
                saved
                  ? "bg-blush-soft text-blush-ink border-transparent"
                  : "bg-surface border-line-strong text-ink hover:border-brand-cta"
              )}
            >
              <Heart className={cn("w-5 h-5", saved && "fill-current")} strokeWidth={1.8} />
            </button>
          </div>

          <div className="mt-2 border-y border-line divide-y divide-line">
            <div>
              <button
                type="button"
                onClick={() => setOpenAcc(openAcc === "details" ? null : "details")}
                className="w-full py-4 flex items-center justify-between text-sm font-semibold cursor-pointer"
              >
                <span>Details &amp; care</span>
                <ChevronDown
                  className={cn("w-4 h-4 text-mute transition-transform", openAcc === "details" && "rotate-180")}
                />
              </button>
              {openAcc === "details" && (
                <p className="pb-4 text-sm text-mute leading-relaxed">
                  {liveProduct.material}. Gentle wash before first use. Dry in shade.
                </p>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() => setOpenAcc(openAcc === "delivery" ? null : "delivery")}
                className="w-full py-4 flex items-center justify-between text-sm font-semibold cursor-pointer"
              >
                <span>Delivery &amp; returns</span>
                <ChevronDown
                  className={cn("w-4 h-4 text-mute transition-transform", openAcc === "delivery" && "rotate-180")}
                />
              </button>
              {openAcc === "delivery" && (
                <p className="pb-4 text-sm text-mute leading-relaxed">
                  Free from ৳3,000 (otherwise ৳60 Dhaka · ৳120 outside). 7-day unused returns.
                </p>
              )}
            </div>
          </div>

          <Link href="/shop" className="text-xs font-semibold text-mute hover:text-ink">
            &larr; Back to shop
          </Link>
        </div>
      </div>

      {/* Mobile Sticky Add Bar above bottom tabs */}
      <div className="md:hidden fixed left-0 right-0 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-30 bg-[var(--bg-glass)] backdrop-blur-xl border-t border-line px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <Price amount={liveProduct.price} className="text-base font-bold" />
          {size && <p className="text-[11px] text-mute">{size}</p>}
        </div>
        <button
          type="button"
          disabled={outOfStock}
          onClick={() => addToCart(liveProduct.id, size, true)}
          className="h-11 px-7 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {outOfStock ? "Out of stock" : "Add to bag"}
        </button>
      </div>
    </>
  );
}
