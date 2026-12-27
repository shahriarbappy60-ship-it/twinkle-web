"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog-utils";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { ProductGrid } from "@/components/shop/ProductGrid";

export default function SavedPage() {
  const [mounted, setMounted] = useState(false);
  const wish = useTwinkleStore((s) => s.wish);
  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);
  const error = useCatalogStore((s) => s.error);
  const refresh = useCatalogStore((s) => s.refresh);

  useEffect(() => setMounted(true), []);

  const items: CatalogProduct[] =
    mounted && loaded
      ? wish
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is CatalogProduct => Boolean(p))
      : [];

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-10">
      <h1 className="font-display font-semibold text-3xl md:text-4xl mb-2">Saved</h1>
      <p className="text-sm text-mute mb-8">
        {!mounted || (!loaded && !error)
          ? "Loading saved items..."
          : error && !loaded
            ? "Live catalog unavailable"
            : `${items.length} ${items.length === 1 ? "item" : "items"}`}
      </p>

      {mounted && !loaded && error ? (
        <div className="rounded-3xl bg-surface border border-line p-12 text-center">
          <p className="font-display font-semibold text-xl">
            Could not load live saved items
          </p>
          <p className="text-sm text-mute mt-1.5">
            Live prices and stock are required before displaying saved products.
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : !mounted || !loaded ? (
        <div className="rounded-3xl bg-surface border border-line p-12 text-center text-sm text-mute">
          Loading saved essentials...
        </div>
      ) : items.length > 0 ? (
        <ProductGrid products={items} />
      ) : (
        <div className="rounded-3xl bg-surface border border-line p-14 text-center flex flex-col items-center gap-3">
          <span className="w-14 h-14 rounded-2xl bg-blush-soft text-blush-ink grid place-items-center">
            <Heart className="w-6 h-6" strokeWidth={1.75} />
          </span>
          <p className="font-display font-semibold text-xl">Nothing saved yet</p>
          <Link
            href="/shop"
            className="mt-2 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
          >
            Explore shop
          </Link>
        </div>
      )}
    </div>
  );
}
