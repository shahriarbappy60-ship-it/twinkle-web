"use client";

import { useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { RIBBONS } from "@/data/products";
import {
  getTotalStock,
  getVariantStock,
  isDiaperProduct,
  isGiftBoxEligible,
  type CatalogProduct,
} from "@/lib/catalog-utils";
import { AGE_SUBS, AGES } from "@/lib/format";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export default function GiftBoxPage() {
  const [mounted, setMounted] = useState(false);
  const gift = useTwinkleStore((s) => s.gift);
  const setGiftAge = useTwinkleStore((s) => s.setGiftAge);
  const resetGiftStep = useTwinkleStore((s) => s.resetGiftStep);
  const toggleGiftItem = useTwinkleStore((s) => s.toggleGiftItem);
  const setGiftItemSize = useTwinkleStore((s) => s.setGiftItemSize);
  const setGiftRibbon = useTwinkleStore((s) => s.setGiftRibbon);
  const setGiftNote = useTwinkleStore((s) => s.setGiftNote);
  const commitGiftBox = useTwinkleStore((s) => s.commitGiftBox);

  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);
  const error = useCatalogStore((s) => s.error);
  const refresh = useCatalogStore((s) => s.refresh);

  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-12 text-mute text-sm">
        Loading gift box...
      </div>
    );
  }

  if (gift.step === 0 || gift.age === null) {
    return (
      <div className="max-w-[760px] mx-auto px-4 md:px-6 pt-10 pb-12">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
          Gift Box
        </p>
        <h1 className="mt-2 font-display font-semibold text-3xl md:text-4xl">
          Who is this for?
        </h1>
        <p className="mt-2 text-sm text-mute mb-8">
          Pick an age, then choose up to four essentials.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {AGES.map((lbl, i) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setGiftAge(i)}
              className="rounded-3xl bg-surface border border-line p-6 text-center hover:border-brand-cta hover:shadow-[var(--shadow-sm)] transition-all cursor-pointer"
            >
              <span className="block font-display font-semibold text-xl">{lbl}</span>
              <span className="block text-xs text-mute mt-1">{AGE_SUBS[i]}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!loaded && error) {
    return (
      <div className="max-w-[540px] mx-auto px-4 pt-14 text-center">
        <div className="rounded-3xl bg-surface border border-line p-10 shadow-[var(--shadow-xs)]">
          <p className="font-display font-semibold text-xl">
            Could not load live gift box items
          </p>
          <p className="text-sm text-mute mt-1.5">
            Live prices and stock are required before building a gift box.
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-12 text-mute text-sm">
        Loading live gift box essentials...
      </div>
    );
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const eligible = products.filter(
    (p) => p.minAge <= gift.age! && p.maxAge >= gift.age! && isGiftBoxEligible(p)
  );
  const chosen = gift.ids
    .map((id) => productMap.get(id))
    .filter((p): p is CatalogProduct => Boolean(p));
  const total = chosen.reduce((s, p) => s + p.price, 0);
  const ribbon = RIBBONS.find((r) => r.id === gift.ribbon) ?? RIBBONS[0];

  const itemsMissingSelection = chosen.filter((p) => {
    if (p.sizes.length === 0) return getVariantStock(p, "") <= 0;
    const picked = gift.selectedSizes[p.id];
    return !picked || !p.sizes.includes(picked) || getVariantStock(p, picked) <= 0;
  });
  const canCommit = chosen.length > 0 && itemsMissingSelection.length === 0;

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-36 md:pb-12">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
            Gift Box &middot; {AGES[gift.age]}
          </p>
          <h1 className="mt-1 font-display font-semibold text-3xl md:text-4xl">
            Fill your box
          </h1>
        </div>
        <button
          type="button"
          onClick={resetGiftStep}
          className="h-10 px-4 rounded-full bg-soft text-xs font-bold text-ink hover:bg-brand-soft transition-colors cursor-pointer"
        >
          Change age
        </button>
      </div>

      <div className="grid lg:grid-cols-[1.35fr_0.85fr] gap-8 items-start">
        {eligible.length === 0 ? (
          <div className="rounded-3xl bg-surface border border-line p-10 text-center space-y-3">
            <p className="font-display font-semibold text-xl">
              No eligible gift items for this age right now
            </p>
            <p className="text-sm text-mute">
              Try picking another age group to build your gift box.
            </p>
            <button
              type="button"
              onClick={resetGiftStep}
              className="mt-2 h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
            >
              Change age
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {eligible.map((p) => {
            const on = gift.ids.includes(p.id);
            const soldOut = getTotalStock(p) <= 0;
            return (
              <button
                key={p.id}
                type="button"
                disabled={soldOut && !on}
                onClick={() => toggleGiftItem(p.id)}
                aria-pressed={on}
                className={cn(
                  "text-left rounded-3xl p-2.5 border transition-all flex flex-col gap-2",
                  soldOut && !on
                    ? "bg-soft/60 border-line opacity-60 cursor-not-allowed"
                    : on
                      ? "bg-brand-soft border-transparent ring-2 ring-brand-cta cursor-pointer"
                      : "bg-surface border-line hover:border-line-strong cursor-pointer"
                )}
              >
                <div className="relative aspect-square rounded-2xl overflow-hidden bg-soft">
                  <img
                    src={p.image}
                    alt={p.name}
                    loading="lazy"
                    className={cn("w-full h-full object-cover art-img", soldOut && "opacity-60")}
                  />
                  {soldOut && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#0e1220]/85 text-white text-[10px] font-bold uppercase tracking-wide">
                      Sold out
                    </span>
                  )}
                  {on && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-brand-cta text-brand-cta-ink grid place-items-center">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <span className="text-[13.5px] font-semibold line-clamp-1 px-0.5">
                  {p.name}
                </span>
                <Price amount={p.price} className="text-sm font-bold px-0.5 pb-0.5" />
              </button>
            );
          })}
        </div>
        )}

        <aside id="gift-box-summary" className="lg:sticky lg:top-24 rounded-3xl bg-surface border border-line p-5 shadow-[var(--shadow-sm)] flex flex-col gap-5">
          <div
            className="h-2.5 rounded-full transition-colors duration-300"
            style={{ backgroundColor: ribbon.hex }}
          />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-lg">Your box</h2>
              <p className="text-xs text-mute">{chosen.length} of 4</p>
            </div>
            <Price amount={total} className="text-lg font-bold" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[0, 1, 2, 3].map((idx) => {
              const p = chosen[idx];
              return p ? (
                <div
                  key={p.id}
                  className="relative aspect-square rounded-2xl overflow-hidden bg-soft border border-line"
                >
                  <img
                    src={p.image}
                    alt={p.name}
                    className="w-full h-full object-cover art-img"
                  />
                  <button
                    type="button"
                    onClick={() => toggleGiftItem(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0e1220]/70 text-white grid place-items-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  key={idx}
                  className="aspect-square rounded-2xl border border-dashed border-line-strong bg-soft/60 grid place-items-center text-mute"
                >
                  <Plus className="w-4 h-4 opacity-60" />
                </div>
              );
            })}
          </div>

          {chosen.some((p) => p.sizes.length > 0) && (
            <div className="space-y-3 border-t border-line pt-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-mute">
                Item sizes
              </p>
              {chosen
                .filter((p) => p.sizes.length > 0)
                .map((p) => {
                  const chosenSize = gift.selectedSizes[p.id] ?? "";
                  return (
                    <div key={p.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold truncate">{p.name}</span>
                        {!chosenSize && (
                          <span className="text-[11px] font-semibold text-err shrink-0">
                            {isDiaperProduct(p) ? "Pick weight size" : "Pick size"}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {p.sizes.map((sz) => {
                          const empty = getVariantStock(p, sz) <= 0;
                          const active = chosenSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              disabled={empty}
                              onClick={() => setGiftItemSize(p.id, sz)}
                              className={cn(
                                "h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors",
                                empty
                                  ? "bg-soft/60 border-line text-mute/60 line-through cursor-not-allowed"
                                  : active
                                    ? "bg-brand-cta text-brand-cta-ink border-transparent cursor-pointer"
                                    : "bg-soft border-line text-ink hover:border-brand-cta cursor-pointer"
                              )}
                            >
                              {sz}
                              {empty ? " · Sold out" : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-mute mb-2">
              Ribbon: <span className="text-ink">{ribbon.label}</span>
            </p>
            <div className="flex gap-2.5">
              {RIBBONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setGiftRibbon(r.id)}
                  aria-label={`${r.label} ribbon`}
                  aria-pressed={gift.ribbon === r.id}
                  className={cn(
                    "w-8 h-8 rounded-full cursor-pointer transition-transform border-2",
                    gift.ribbon === r.id
                      ? "border-ink scale-110"
                      : "border-transparent"
                  )}
                  style={{ backgroundColor: r.hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <input
              type="text"
              maxLength={120}
              value={gift.note}
              onChange={(e) => setGiftNote(e.target.value)}
              placeholder="Write a short note..."
              aria-label="Gift note"
              className="w-full h-11 px-4 rounded-xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
            {gift.note && (
              <div className="mt-2 px-3.5 py-2.5 rounded-xl bg-brand-soft font-note text-xl text-ink">
                “{gift.note}”
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!canCommit}
            onClick={() => commitGiftBox()}
            className="w-full h-12 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {itemsMissingSelection.length > 0 ? "Select required sizes" : "Add box to bag"}
          </button>
        </aside>
      </div>

      {/* Mobile sticky summary pill */}
      <div className="lg:hidden fixed left-3 right-3 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] z-30 rounded-full bg-surface border border-line-strong shadow-[var(--shadow-lg)] pl-5 pr-2 py-2 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold">{chosen.length}/4 items</p>
          <Price amount={total} className="text-sm font-bold text-mute" />
        </div>
        <button
          type="button"
          disabled={chosen.length === 0}
          onClick={() => {
            if (itemsMissingSelection.length > 0) {
              document.getElementById("gift-box-summary")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
              return;
            }
            commitGiftBox();
          }}
          className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          {itemsMissingSelection.length > 0 ? "Pick size" : "Add box"}
        </button>
      </div>
    </div>
  );
}
