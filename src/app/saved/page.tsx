"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { getProductById } from "@/data/products";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { ProductGrid } from "@/components/shop/ProductGrid";

export default function SavedPage() {
  const [mounted, setMounted] = useState(false);
  const wish = useTwinkleStore((s) => s.wish);

  useEffect(() => setMounted(true), []);
  const items = mounted
    ? wish.map(getProductById).filter((p): p is NonNullable<typeof p> => Boolean(p))
    : [];

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-10">
      <h1 className="font-display font-semibold text-3xl md:text-4xl mb-2">Saved</h1>
      <p className="text-sm text-mute mb-8">{items.length} items</p>

      {items.length > 0 ? (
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
