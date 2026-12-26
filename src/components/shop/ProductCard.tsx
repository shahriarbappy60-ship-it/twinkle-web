"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import type { Product } from "@/data/products";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export function ProductCard({
  product,
  eager = false,
}: {
  product: Product;
  eager?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const wish = useTwinkleStore((s) => s.wish);
  const toggleWish = useTwinkleStore((s) => s.toggleWish);
  const addToCart = useTwinkleStore((s) => s.addToCart);

  useEffect(() => setMounted(true), []);
  const saved = mounted && wish.includes(product.id);

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/4.2] w-full rounded-3xl overflow-hidden bg-soft border border-line transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[var(--shadow-md)]">
        <Link
          href={`/product/${product.slug}`}
          className="block w-full h-full"
          aria-label={product.name}
        >
          <img
            src={product.image}
            alt={product.name}
            loading={eager ? "eager" : "lazy"}
            className="w-full h-full object-cover art-img transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          />
        </Link>

        <button
          type="button"
          onClick={() => toggleWish(product.id)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          className="absolute top-2 right-2 w-11 h-11 rounded-full grid place-items-center cursor-pointer"
        >
          <span
            className={cn(
              "w-8 h-8 rounded-full grid place-items-center backdrop-blur-md transition-all duration-200 border",
              saved
                ? "bg-blush-soft text-blush-ink border-transparent"
                : "bg-white/85 dark:bg-[#0e1220]/75 text-ink border-black/5 dark:border-white/10"
            )}
          >
            <Heart
              className={cn("w-4 h-4", saved && "fill-current")}
              strokeWidth={1.8}
            />
          </span>
        </button>
      </div>

      <div className="pt-3 px-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/product/${product.slug}`}
            className="block text-[14.5px] font-semibold leading-snug text-ink line-clamp-1 group-hover:text-brand-cta transition-colors"
          >
            {product.name}
          </Link>
          <Price amount={product.price} className="mt-1 text-[14.5px] font-bold text-ink" />
        </div>

        <button
          type="button"
          onClick={() => addToCart(product.id)}
          aria-label={`Add ${product.name} to bag`}
          className="w-10 h-10 -mr-0.5 rounded-full shrink-0 bg-surface border border-line-strong text-ink hover:bg-brand-cta hover:text-brand-cta-ink hover:border-transparent grid place-items-center transition-all duration-200 active:scale-90 cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
        </button>
      </div>
    </article>
  );
}
