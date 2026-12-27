"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { HOSPITAL_GROUPS } from "@/data/content";
import {
  computeChecklistSummary,
  getTotalStock,
  getVariantStock,
  isDiaperProduct,
  normalizeSizeLabel,
  resolveBulkAddPlan,
  type BulkAddSkippedItem,
} from "@/lib/catalog-utils";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export default function ChecklistPage() {
  const [mounted, setMounted] = useState(false);
  const [explicitSizes, setExplicitSizes] = useState<Record<number, string>>({});
  const [bulkSkipped, setBulkSkipped] = useState<BulkAddSkippedItem[]>([]);

  const ticks = useTwinkleStore((s) => s.hospitalTicks);
  const toggleTick = useTwinkleStore((s) => s.toggleHospitalTick);
  const addResolvedBulkItems = useTwinkleStore((s) => s.addResolvedBulkItems);
  const showToast = useTwinkleStore((s) => s.showToast);

  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);
  const error = useCatalogStore((s) => s.error);
  const refresh = useCatalogStore((s) => s.refresh);
  const freeDeliveryMin = useCatalogStore((s) => s.settings.free_delivery_min);

  useEffect(() => setMounted(true), []);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const allIds: number[] = HOSPITAL_GROUPS.flatMap((g) => [...g.ids]);
  const selectedIds = mounted ? ticks.filter((id) => allIds.includes(id)) : [];
  const pct = Math.round((selectedIds.length / allIds.length) * 100);
  const summary = loaded
    ? computeChecklistSummary(products, selectedIds)
    : { buyableIds: [], buyableCount: 0, soldOutCount: 0, unavailableCount: 0, subtotal: 0 };
  const sub = summary.subtotal;
  const skippedSelectedCount = summary.soldOutCount + summary.unavailableCount;

  const handleBulkAdd = () => {
    if (!loaded) {
      showToast({ message: "Live prices and stock unavailable" });
      return;
    }
    const plan = resolveBulkAddPlan(products, summary.buyableIds, {
      ageStage: 0, // Hospital bag is newborn stage (0-3 m)
      explicitSizes,
    });
    const added = addResolvedBulkItems(
      plan.ready,
      plan.ready.length > 0
        ? plan.skipped.length > 0
          ? `Added ${plan.ready.length} items (${plan.skipped.length} skipped)`
          : `Added ${plan.ready.length} items`
        : "No items added — check size or stock"
    );
    setBulkSkipped(added >= 0 ? plan.skipped : []);
  };

  return (
    <div className="max-w-[740px] mx-auto px-4 md:px-6 pt-8 pb-36 md:pb-12">
      <h1 className="font-display font-semibold text-3xl md:text-4xl">
        Hospital Checklist
      </h1>
      <p className="text-sm text-mute mt-1.5 mb-6">
        Untick anything you already have packed.
      </p>

      {mounted && !loaded && error ? (
        <div className="rounded-3xl bg-surface border border-line p-10 text-center">
          <p className="font-display font-semibold text-xl">
            Could not load live prices and stock
          </p>
          <p className="text-sm text-mute mt-1.5">
            Hospital bag items need live store availability before adding to bag.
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
        <div className="rounded-3xl bg-surface border border-line p-10 text-center text-sm text-mute">
          Loading live hospital bag essentials...
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-surface border border-line p-4 mb-8 shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>
                {selectedIds.length} of {allIds.length} selected
              </span>
              <span className="text-mute tabular-nums">{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-soft mt-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-cta transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="space-y-7">
            {HOSPITAL_GROUPS.map((g) => (
              <section key={g.label}>
                <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-mute mb-3">
                  {g.label}
                </h2>
                <div className="space-y-2">
                  {g.ids.map((id) => {
                    const p = productMap.get(id);
                    if (!p) {
                      return (
                        <div
                          key={id}
                          className="p-3 rounded-2xl bg-soft/60 border border-line text-xs text-mute flex justify-between"
                        >
                          <span>Item #{id}</span>
                          <span>Currently unavailable</span>
                        </div>
                      );
                    }
                    const on = selectedIds.includes(id);
                    const totalStock = getTotalStock(p);
                    const soldOut = totalStock <= 0;
                    const needsDiaperConfirm = isDiaperProduct(p) && p.sizes.length > 0;
                    const showSizes = p.sizes.length > 1 || needsDiaperConfirm;

                    return (
                      <div
                        key={id}
                        className={cn(
                          "rounded-2xl border transition-colors p-2.5 pr-4",
                          on
                            ? "bg-surface border-line-strong"
                            : "bg-soft/60 border-transparent opacity-70"
                        )}
                      >
                        <div className="flex items-center gap-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              toggleTick(id);
                              setBulkSkipped([]);
                            }}
                            aria-pressed={on}
                            aria-label={`Select ${p.name}`}
                            className="flex-1 flex items-center gap-3.5 text-left cursor-pointer min-w-0"
                          >
                            <span
                              className={cn(
                                "w-6 h-6 rounded-full grid place-items-center shrink-0 transition-colors ml-1",
                                on
                                  ? "bg-brand-cta text-brand-cta-ink"
                                  : "border-2 border-line-strong"
                              )}
                            >
                              {on && <Check className="w-3.5 h-3.5" strokeWidth={2.6} />}
                            </span>
                            <img
                              src={p.image}
                              alt={p.name}
                              className={cn(
                                "w-12 h-12 rounded-xl object-cover bg-soft shrink-0 art-img",
                                soldOut && "opacity-60"
                              )}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold truncate">{p.name}</p>
                              <p className="text-xs text-mute truncate">
                                {p.material}
                                {soldOut && (
                                  <span className="ml-1.5 font-bold uppercase text-err">
                                    · Sold out
                                  </span>
                                )}
                              </p>
                            </div>
                          </button>
                          <Price amount={p.price} className="text-sm font-bold shrink-0" />
                        </div>

                        {on && showSizes && !soldOut && (
                          <div className="mt-2.5 pt-2 border-t border-line/70 pl-10 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-mute mr-1">
                              {needsDiaperConfirm ? "Confirm weight size:" : "Size:"}
                            </span>
                            {p.sizes.map((sz) => {
                              const szStock = getVariantStock(p, sz);
                              const empty = szStock <= 0;
                              const activeSize = explicitSizes[id] === sz;
                              const autoMatched =
                                !explicitSizes[id] &&
                                !needsDiaperConfirm &&
                                !empty &&
                                ["0-3m", "nb", "newborn"].includes(normalizeSizeLabel(sz));
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  disabled={empty}
                                  onClick={() => {
                                    setExplicitSizes((prev) => {
                                      if (!activeSize) return { ...prev, [id]: sz };
                                      const next = { ...prev };
                                      delete next[id];
                                      return next;
                                    });
                                    setBulkSkipped([]);
                                  }}
                                  aria-label={
                                    autoMatched ? `${sz} (auto-matched newborn size)` : sz
                                  }
                                  className={cn(
                                    "h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors",
                                    empty
                                      ? "bg-soft/60 border-line text-mute/60 line-through cursor-not-allowed"
                                      : activeSize
                                        ? "bg-brand-cta text-brand-cta-ink border-transparent cursor-pointer"
                                        : autoMatched
                                          ? "bg-brand-soft/80 border-brand-cta/50 text-brand-cta hover:border-brand-cta cursor-pointer"
                                          : "bg-soft border-line text-ink hover:border-brand-cta cursor-pointer"
                                  )}
                                >
                                  {sz}
                                  {empty ? " · Sold out" : ""}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {bulkSkipped.length > 0 && (
            <div className="mt-6 rounded-2xl bg-surface border border-line p-4 text-xs space-y-1.5">
              <p className="font-bold text-ink">
                Skipped {bulkSkipped.length} {bulkSkipped.length === 1 ? "item" : "items"}:
              </p>
              <ul className="space-y-1 text-mute">
                {bulkSkipped.map((sk) => (
                  <li key={sk.productId} className="flex items-center justify-between gap-2">
                    {sk.slug ? (
                      <Link
                        href={`/product/${encodeURIComponent(sk.slug)}`}
                        className="font-semibold text-ink hover:text-brand-cta"
                      >
                        {sk.name}
                      </Link>
                    ) : (
                      <span>{sk.name}</span>
                    )}
                    <span className="font-semibold text-err">{sk.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="fixed left-3 right-3 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] md:static md:mt-8 z-30 rounded-3xl bg-surface border border-line-strong shadow-[var(--shadow-lg)] p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Price amount={sub} className="text-lg font-bold" />
              <p className="text-xs text-mute truncate">
                {sub >= freeDeliveryMin
                  ? "Free delivery unlocked"
                  : `Free delivery from ৳${freeDeliveryMin.toLocaleString("en-IN")}`}
                {skippedSelectedCount > 0
                  ? ` · ${skippedSelectedCount} unavailable excluded`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              disabled={summary.buyableCount === 0}
              onClick={handleBulkAdd}
              className="h-11 px-5 sm:px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold disabled:opacity-40 cursor-pointer shrink-0 whitespace-nowrap"
            >
              Add {summary.buyableCount} {summary.buyableCount === 1 ? "item" : "items"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
