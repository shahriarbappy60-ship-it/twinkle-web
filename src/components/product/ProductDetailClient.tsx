"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog-utils";
import {
  getProductCareText,
  getTotalStock,
  getVariantStock,
} from "@/lib/catalog-utils";
import type { StoreSettings } from "@/lib/db";
import { ageRangeLabel } from "@/lib/format";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export function ProductDetailClient({
  product,
  initialSettings,
}: {
  product: CatalogProduct;
  initialSettings?: StoreSettings;
}) {
  const [mounted, setMounted] = useState(false);
  const catalogProducts = useCatalogStore((s) => s.products);
  const catalogLoaded = useCatalogStore((s) => s.loaded);
  const storeSettings = useCatalogStore((s) => s.settings);

  const liveProduct: CatalogProduct = catalogLoaded
    ? catalogProducts.find((p) => p.id === product.id) ?? product
    : product;

  const settings = catalogLoaded || !initialSettings ? storeSettings : initialSettings;

  // Never preselect a wrong size or substitute silently when multiple sizes exist.
  const [size, setSize] = useState<string>(() =>
    liveProduct.sizes.length === 1 ? liveProduct.sizes[0] : ""
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const [openAcc, setOpenAcc] = useState<"details" | "delivery" | null>("details");

  const wish = useTwinkleStore((s) => s.wish);
  const toggleWish = useTwinkleStore((s) => s.toggleWish);
  const addToCart = useTwinkleStore((s) => s.addToCart);
  const showToast = useTwinkleStore((s) => s.showToast);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    setActiveIndex(0);
    setDragOffset(0);
    setIsDragging(false);
  }, [liveProduct.id, liveProduct.image]);

  useEffect(() => {
    if (liveProduct.sizes.length === 0) {
      if (size !== "") setSize("");
    } else if (liveProduct.sizes.length === 1) {
      if (size !== liveProduct.sizes[0]) setSize(liveProduct.sizes[0]);
    } else if (size && !liveProduct.sizes.includes(size)) {
      setSize("");
    }
  }, [liveProduct.sizes, size]);

  const saved = mounted && wish.includes(liveProduct.id);
  const totalStock = getTotalStock(liveProduct);
  const requiresSizeChoice = liveProduct.sizes.length > 1 && !size;
  const selectedStock = requiresSizeChoice
    ? totalStock
    : getVariantStock(liveProduct, liveProduct.sizes.length === 1 ? liveProduct.sizes[0] : size);
  const selectedSoldOut = !requiresSizeChoice && selectedStock <= 0;
  const actionDisabled = totalStock <= 0 || selectedSoldOut;
  const isBottleOrTeat = /bottle|nipple|teat|feeder/i.test(
    `${liveProduct.name} ${liveProduct.slug}`
  );

  const handleAddAction = () => {
    if (actionDisabled) return;
    if (requiresSizeChoice) {
      document.getElementById("size-picker")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      showToast({ message: "Pick a size" });
      return;
    }
    addToCart(
      liveProduct.id,
      liveProduct.sizes.length === 1 ? liveProduct.sizes[0] : size,
      true,
      liveProduct
    );
  };

  const images = [
    liveProduct.image,
    ...(liveProduct.gallery ?? []).filter((img) => img && img !== liveProduct.image),
  ];
  const hasMultipleImages = images.length > 1;
  const safeIndex = Math.min(activeIndex, Math.max(0, images.length - 1));

  const goToSlide = (next: number) => {
    if (!hasMultipleImages) return;
    const len = images.length;
    setActiveIndex(((next % len) + len) % len);
  };

  const handleSliderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasMultipleImages) return;
    if ((e.target as HTMLElement).closest("button")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragStartXRef.current = e.clientX;
    dragPointerIdRef.current = e.pointerId;
    setDragOffset(0);
  };

  const handleSliderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || dragPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - dragStartXRef.current;
    if (!isDragging && Math.abs(dx) > 6) {
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
    }
    if (Math.abs(dx) > 6) {
      setDragOffset(dx);
    }
  };

  const finishSliderDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || dragPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - dragStartXRef.current;
    const width = sliderRef.current?.clientWidth || 320;
    const threshold = Math.max(36, width * 0.14);
    if (dx <= -threshold) {
      goToSlide(safeIndex + 1);
    } else if (dx >= threshold) {
      goToSlide(safeIndex - 1);
    }
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    dragStartXRef.current = null;
    dragPointerIdRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!hasMultipleImages) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goToSlide(safeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToSlide(safeIndex - 1);
    }
  };

  return (
    <>
      <div className="grid md:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-14 items-start">
        <div className="space-y-3">
          <div
            ref={sliderRef}
            tabIndex={hasMultipleImages ? 0 : undefined}
            role={hasMultipleImages ? "region" : undefined}
            aria-roledescription={hasMultipleImages ? "carousel" : undefined}
            aria-label={hasMultipleImages ? `${liveProduct.name} photos` : undefined}
            onKeyDown={handleSliderKeyDown}
            onPointerDown={handleSliderPointerDown}
            onPointerMove={handleSliderPointerMove}
            onPointerUp={finishSliderDrag}
            onPointerCancel={finishSliderDrag}
            className={cn(
              "aspect-square rounded-[2rem] overflow-hidden bg-soft border border-line shadow-[var(--shadow-xs)] relative select-none touch-pan-y focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cta/50",
              hasMultipleImages && (isDragging ? "cursor-grabbing" : "cursor-grab")
            )}
          >
            <div
              className={cn(
                "flex w-full h-full",
                !isDragging && "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              )}
              style={{
                transform: `translate3d(calc(${-safeIndex * 100}% + ${dragOffset}px), 0, 0)`,
              }}
            >
              {images.map((src, idx) => (
                <img
                  key={`${src}-${idx}`}
                  src={src}
                  alt={idx === 0 ? liveProduct.name : `${liveProduct.name} — view ${idx + 1}`}
                  draggable={false}
                  onDragStart={(e) => e.preventDefault()}
                  onError={(e) => {
                    const fallback = `${window.location.origin}/brand/twinkle-mark.png`;
                    if (e.currentTarget.src !== fallback) {
                      e.currentTarget.src = "/brand/twinkle-mark.png";
                    }
                  }}
                  className={cn(
                    "w-full h-full shrink-0 object-cover art-img",
                    totalStock <= 0 && "opacity-70"
                  )}
                />
              ))}
            </div>

            {totalStock <= 0 && (
              <span className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-[#0e1220]/85 text-white text-xs font-bold uppercase tracking-wide pointer-events-none">
                Sold out
              </span>
            )}

            {hasMultipleImages && (
              <>
                <button
                  type="button"
                  onClick={() => goToSlide(safeIndex - 1)}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/88 dark:bg-[#0e1220]/75 backdrop-blur-md border border-line text-ink grid place-items-center shadow-[var(--shadow-sm)] hover:bg-surface active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => goToSlide(safeIndex + 1)}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/88 dark:bg-[#0e1220]/75 backdrop-blur-md border border-line text-ink grid place-items-center shadow-[var(--shadow-sm)] hover:bg-surface active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
          {hasMultipleImages && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {images.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    aria-label={`View image ${idx + 1} of ${images.length}`}
                    aria-pressed={safeIndex === idx}
                    className={cn(
                      "w-16 h-16 rounded-2xl overflow-hidden bg-soft border shrink-0 cursor-pointer transition-all",
                      safeIndex === idx
                        ? "border-brand-cta ring-2 ring-brand-cta/30"
                        : "border-line opacity-80 hover:opacity-100"
                    )}
                  >
                    <img
                      src={src}
                      alt=""
                      draggable={false}
                      onError={(e) => {
                        const fallback = `${window.location.origin}/brand/twinkle-mark.png`;
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = "/brand/twinkle-mark.png";
                        }
                      }}
                      className="w-full h-full object-cover art-img"
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {images.map((src, idx) => (
                    <button
                      key={`dot-${src}-${idx}`}
                      type="button"
                      onClick={() => goToSlide(idx)}
                      aria-label={`Show image ${idx + 1} of ${images.length}`}
                      aria-pressed={safeIndex === idx}
                      className={cn(
                        "h-1.5 rounded-full transition-all cursor-pointer",
                        safeIndex === idx
                          ? "w-5 bg-brand-cta"
                          : "w-1.5 bg-line hover:bg-mute"
                      )}
                    />
                  ))}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-soft border border-line text-mute text-[11px] font-semibold tabular-nums">
                  {safeIndex + 1} / {images.length}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="md:sticky md:top-24 flex flex-col gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
              {liveProduct.category} &middot; {ageRangeLabel(liveProduct.minAge, liveProduct.maxAge)}
              {liveProduct.netWeight ? ` · ${liveProduct.netWeight}` : ""}
            </p>
            <h1 className="mt-2 font-display font-semibold text-3xl md:text-4xl leading-tight">
              {liveProduct.name}
            </h1>
            <div className="mt-3 flex items-baseline gap-2.5">
              <Price amount={liveProduct.price} className="text-2xl font-bold text-ink" />
              {!liveProduct.isBms &&
                liveProduct.compareAtPrice &&
                liveProduct.compareAtPrice > liveProduct.price && (
                  <Price
                    amount={liveProduct.compareAtPrice}
                    className="text-base text-mute line-through"
                  />
                )}
            </div>
            {(liveProduct.expiryDate || liveProduct.isBms) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-mute">
                {liveProduct.expiryDate && (
                  <span className="px-2.5 py-1 rounded-full bg-soft border border-line font-medium tabular-nums">
                    Best before: {liveProduct.expiryDate}
                  </span>
                )}
                {liveProduct.isBms && (
                  <span className="px-2.5 py-1 rounded-full bg-soft border border-line font-medium">
                    BMS Act 2013 regulated — no promotional discounts.
                  </span>
                )}
              </div>
            )}
          </div>

          {liveProduct.isBms && (
            <div className="rounded-2xl bg-soft border border-line p-3.5 text-xs text-ink-soft leading-relaxed">
              <p className="font-semibold text-ink mb-1">Important Infant Feeding Notice</p>
              <p>
                Breast milk is best for your baby.{" "}
                {isBottleOrTeat
                  ? "Feeding bottles and teats should only be used on the advice of a qualified health professional, as cup or spoon feeding is safer for infant hygiene and breastfeeding."
                  : "Infant milk formula should only be used when necessary and on the advice of a qualified health professional."}
              </p>
            </div>
          )}

          <p className="text-[15.5px] leading-relaxed text-ink-soft max-w-[46ch]">
            {liveProduct.description}
          </p>

          {liveProduct.sizes.length > 0 && (
            <div id="size-picker">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-mute">
                  Size
                </p>
                {requiresSizeChoice ? (
                  <span className="text-xs font-semibold text-mute">
                    {totalStock <= 0 ? "All sizes sold out" : "Pick a size"}
                  </span>
                ) : (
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
                  const szEmpty = szStock <= 0;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={szEmpty}
                      onClick={() => {
                        if (!szEmpty) setSize(sz);
                      }}
                      aria-pressed={size === sz}
                      className={cn(
                        "h-11 px-4 rounded-xl text-sm font-semibold border transition-colors inline-flex items-center gap-1.5",
                        szEmpty
                          ? "bg-soft/60 border-line text-mute/60 opacity-65 cursor-not-allowed"
                          : size === sz
                            ? "bg-brand-cta text-brand-cta-ink border-transparent cursor-pointer"
                            : "bg-surface border-line-strong text-ink hover:border-brand-cta cursor-pointer"
                      )}
                    >
                      <span className={cn(szEmpty && "line-through")}>{sz}</span>
                      {szEmpty && (
                        <span className="text-[10.5px] uppercase tracking-wide font-bold text-err">
                          Sold out
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {liveProduct.sizes.length === 0 && selectedStock <= 5 && (
            <p className="text-xs font-bold text-err">
              {selectedStock <= 0 ? "Sold out" : `Only ${selectedStock} left in stock`}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={actionDisabled}
              onClick={handleAddAction}
              className="flex-1 h-12 rounded-full bg-brand-cta text-brand-cta-ink font-semibold text-sm hover:bg-brand-cta-hover transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {totalStock <= 0 || selectedSoldOut
                ? "Sold out"
                : requiresSizeChoice
                  ? "Select a size"
                  : "Add to bag"}
            </button>
            <button
              type="button"
              onClick={() => toggleWish(liveProduct.id, liveProduct)}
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
                aria-expanded={openAcc === "details"}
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
                  {getProductCareText(liveProduct.category, liveProduct.material)}
                </p>
              )}
            </div>
            <div>
              <button
                type="button"
                aria-expanded={openAcc === "delivery"}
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
                  Free from ৳{settings.free_delivery_min.toLocaleString("en-IN")} (otherwise ৳
                  {settings.delivery_fee_in} Dhaka · ৳{settings.delivery_fee_out} outside). 7-day
                  unused returns.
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
          {size ? (
            <p className="text-[11px] text-mute">{size}</p>
          ) : liveProduct.sizes.length > 1 ? (
            <p className="text-[11px] text-mute">Pick a size</p>
          ) : null}
        </div>
        <button
          type="button"
          disabled={actionDisabled}
          onClick={handleAddAction}
          className="h-11 px-7 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {totalStock <= 0 || selectedSoldOut
            ? "Sold out"
            : requiresSizeChoice
              ? "Select size"
              : "Add to bag"}
        </button>
      </div>
    </>
  );
}
