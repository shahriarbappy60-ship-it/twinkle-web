"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Heart, Plus, X } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog-utils";
import {
  getDiscountPercent,
  getInStockSizesCount,
  getTotalStock,
  getVariantStock,
} from "@/lib/catalog-utils";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export function ProductCard({
  product,
  eager = false,
}: {
  product: CatalogProduct;
  eager?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [pickingSize, setPickingSize] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const wish = useTwinkleStore((s) => s.wish);
  const toggleWish = useTwinkleStore((s) => s.toggleWish);
  const addToCart = useTwinkleStore((s) => s.addToCart);
  const catalogLoaded = useCatalogStore((s) => s.loaded);
  const catalogProducts = useCatalogStore((s) => s.products);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!pickingSize) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickingSize(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setPickingSize(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [pickingSize]);

  const liveProduct = catalogLoaded
    ? catalogProducts.find((p) => p.id === product.id) ?? product
    : product;

  const images = [
    liveProduct.image,
    ...(liveProduct.gallery ?? []).filter((img) => img && img !== liveProduct.image),
  ];
  const hasMultipleImages = images.length > 1;
  const safeIdx = Math.min(slideIdx, Math.max(0, images.length - 1));

  const goToSlide = (next: number) => {
    if (!hasMultipleImages) return;
    const len = images.length;
    setSlideIdx(((next % len) + len) % len);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasMultipleImages) return;
    if ((e.target as HTMLElement).closest("button")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragStartXRef.current = e.clientX;
    dragPointerIdRef.current = e.pointerId;
    didDragRef.current = false;
    setDragOffset(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || dragPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - dragStartXRef.current;
    if (!didDragRef.current && Math.abs(dx) > 8) {
      didDragRef.current = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
    }
    if (didDragRef.current) {
      setDragOffset(dx);
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || dragPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - dragStartXRef.current;
    const width = e.currentTarget.clientWidth || 200;
    const threshold = Math.max(28, width * 0.16);
    if (didDragRef.current) {
      if (dx <= -threshold) {
        goToSlide(safeIdx + 1);
      } else if (dx >= threshold) {
        goToSlide(safeIdx - 1);
      }
      try {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
    }
    dragStartXRef.current = null;
    dragPointerIdRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const saved = mounted && wish.includes(liveProduct.id);
  const href = `/product/${encodeURIComponent(liveProduct.slug)}`;
  const totalStock = getTotalStock(liveProduct);
  const outOfStock = totalStock <= 0;
  const multiSize = liveProduct.sizes.length > 1;
  const inStockSizes = multiSize ? getInStockSizesCount(liveProduct) : 0;
  const discountPct = !outOfStock
    ? getDiscountPercent(liveProduct.price, liveProduct.compareAtPrice, liveProduct.isBms)
    : null;

  const handleQuickAdd = () => {
    if (outOfStock) return;
    if (multiSize) {
      setPickingSize((prev) => !prev);
      return;
    }
    const singleSize = liveProduct.sizes.length === 1 ? liveProduct.sizes[0] : "";
    addToCart(liveProduct.id, singleSize, false, liveProduct);
  };

  return (
    <article ref={cardRef} className="group relative flex flex-col">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        className={cn(
          "relative aspect-[4/4.2] w-full rounded-3xl overflow-hidden bg-soft border border-line transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[var(--shadow-md)] select-none",
          hasMultipleImages && "touch-pan-y"
        )}
      >
        <Link
          href={href}
          onClick={(e) => {
            if (didDragRef.current) {
              e.preventDefault();
              didDragRef.current = false;
            }
          }}
          className="block w-full h-full"
          aria-label={liveProduct.name}
        >
          {hasMultipleImages ? (
            <div
              className={cn(
                "flex w-full h-full",
                !isDragging && "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              )}
              style={{
                transform: `translate3d(calc(${-safeIdx * 100}% + ${dragOffset}px), 0, 0)`,
              }}
            >
              {images.map((src, idx) => (
                <img
                  key={`${src}-${idx}`}
                  src={src}
                  alt={idx === 0 ? liveProduct.name : `${liveProduct.name} — view ${idx + 1}`}
                  loading={eager && idx === 0 ? "eager" : "lazy"}
                  draggable={false}
                  onDragStart={(e) => e.preventDefault()}
                  onError={(e) => {
                    const fallback = `${window.location.origin}/brand/twinkle-mark.png`;
                    if (e.currentTarget.src !== fallback) {
                      e.currentTarget.src = "/brand/twinkle-mark.png";
                    }
                  }}
                  className={cn(
                    "w-full h-full shrink-0 object-cover art-img transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]",
                    outOfStock && "opacity-60"
                  )}
                />
              ))}
            </div>
          ) : (
            <img
              src={liveProduct.image}
              alt={liveProduct.name}
              loading={eager ? "eager" : "lazy"}
              onError={(e) => {
                const fallback = `${window.location.origin}/brand/twinkle-mark.png`;
                if (e.currentTarget.src !== fallback) {
                  e.currentTarget.src = "/brand/twinkle-mark.png";
                }
              }}
              className={cn(
                "w-full h-full object-cover art-img transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]",
                outOfStock && "opacity-60"
              )}
            />
          )}
        </Link>

        {hasMultipleImages && !pickingSize && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goToSlide(safeIdx - 1);
              }}
              aria-label={`Previous image of ${liveProduct.name}`}
              className="hidden sm:grid place-items-center absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-surface/88 dark:bg-[#0e1220]/75 border border-line text-ink shadow-[var(--shadow-xs)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-surface transition-all cursor-pointer z-10"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goToSlide(safeIdx + 1);
              }}
              aria-label={`Next image of ${liveProduct.name}`}
              className="hidden sm:grid place-items-center absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-surface/88 dark:bg-[#0e1220]/75 border border-line text-ink shadow-[var(--shadow-xs)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-surface transition-all cursor-pointer z-10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-full bg-[#0e1220]/45 backdrop-blur-sm z-10">
              {images.map((src, idx) => (
                <button
                  key={`card-dot-${src}-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    goToSlide(idx);
                  }}
                  aria-label={`Image ${idx + 1} of ${images.length}`}
                  aria-pressed={safeIdx === idx}
                  className={cn(
                    "h-1.5 rounded-full transition-all cursor-pointer",
                    safeIdx === idx ? "w-3.5 bg-white" : "w-1.5 bg-white/55 hover:bg-white/85"
                  )}
                />
              ))}
            </div>
          </>
        )}

        {outOfStock ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#0e1220]/85 text-white text-[10.5px] font-bold uppercase tracking-wide">
            Sold out
          </span>
        ) : discountPct ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-blush-soft text-blush-ink text-[10.5px] font-bold uppercase tracking-wide">
            -{discountPct}%
          </span>
        ) : multiSize && inStockSizes < liveProduct.sizes.length ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface/90 border border-line text-ink text-[10.5px] font-semibold">
            {inStockSizes}/{liveProduct.sizes.length} sizes
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => toggleWish(liveProduct.id, liveProduct)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${liveProduct.name} from saved` : `Save ${liveProduct.name}`}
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

        {pickingSize && multiSize && (
          <div className="absolute inset-x-2 bottom-2 max-h-[calc(100%-16px)] overflow-y-auto rounded-2xl bg-surface/95 backdrop-blur-md border border-line-strong p-2.5 shadow-[var(--shadow-md)] z-10">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-mute">
                Pick a size
              </span>
              <button
                type="button"
                onClick={() => setPickingSize(false)}
                aria-label="Close size picker"
                className="w-6 h-6 rounded-full hover:bg-soft grid place-items-center text-mute cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {liveProduct.sizes.map((sz) => {
                const szStock = getVariantStock(liveProduct, sz);
                const empty = szStock <= 0;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={empty}
                    aria-label={empty ? `${sz} sold out` : `Select size ${sz}`}
                    onClick={() => {
                      const ok = addToCart(liveProduct.id, sz, false, liveProduct);
                      if (ok) setPickingSize(false);
                    }}
                    className={cn(
                      "h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors",
                      empty
                        ? "bg-soft/60 border-line text-mute/60 line-through cursor-not-allowed"
                        : "bg-surface border-line-strong text-ink hover:bg-brand-cta hover:text-brand-cta-ink hover:border-transparent cursor-pointer"
                    )}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="pt-3 px-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={href}
            className="block text-[14.5px] font-semibold leading-snug text-ink line-clamp-1 group-hover:text-brand-cta transition-colors"
          >
            {liveProduct.name}
          </Link>
          <div className="mt-1 flex items-baseline gap-2 flex-wrap">
            <Price amount={liveProduct.price} className="text-[14.5px] font-bold text-ink" />
            {!liveProduct.isBms &&
              liveProduct.compareAtPrice &&
              liveProduct.compareAtPrice > liveProduct.price && (
                <Price
                  amount={liveProduct.compareAtPrice}
                  className="text-xs text-mute line-through"
                />
              )}
            {liveProduct.netWeight && (
              <span className="text-[11px] font-medium text-mute">{liveProduct.netWeight}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={outOfStock}
          aria-expanded={multiSize ? pickingSize : undefined}
          aria-label={
            outOfStock
              ? `${liveProduct.name} is sold out`
              : multiSize
                ? `Pick size for ${liveProduct.name}`
                : `Add ${liveProduct.name} to bag`
          }
          className="w-11 h-11 -mr-1 rounded-full shrink-0 bg-surface border border-line-strong text-ink hover:bg-brand-cta hover:text-brand-cta-ink hover:border-transparent grid place-items-center transition-all duration-200 active:scale-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
        </button>
      </div>
    </article>
  );
}
