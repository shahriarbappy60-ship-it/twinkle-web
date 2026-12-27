"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import {
  CARE_AGE_FILTERS,
  type AgeFilterId,
  type CareTopic,
} from "@/data/care";
import {
  getTotalStock,
  getVariantStock,
  resolveBulkAddPlan,
  type BulkAddSkippedItem,
  type CatalogProduct,
} from "@/lib/catalog-utils";
import type { LiveCatalogResult } from "@/lib/db";
import { getAgeStage } from "@/lib/age";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { CareIcon } from "./CareIcon";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

function stageToFilter(stage: number | "invalid" | null): AgeFilterId {
  if (typeof stage !== "number") return "all";
  if (stage <= 0) return "0";
  if (stage === 1) return "1";
  if (stage === 2) return "2";
  if (stage <= 4) return "3";
  if (stage === 5) return "5";
  return "all";
}

function resolveCareExactStage(age: AgeFilterId, dob: string): number | null {
  if (age === "0") return 0;
  if (age === "1") return 1;
  if (age === "2") return 2;
  if (age === "5") return 5;
  if (age === "3") {
    const dobStage = dob ? getAgeStage(dob) : null;
    if (typeof dobStage === "number" && (dobStage === 3 || dobStage === 4)) {
      return dobStage;
    }
    return null; // 1-3 y spans both 1-2 y and 2-3 y; avoid guessing a size
  }
  return null;
}

function resolveCareProducts(
  catalogProducts: CatalogProduct[],
  ids: number[],
  slugs?: string[]
): CatalogProduct[] {
  if (slugs && slugs.length > 0) {
    const slugMap = new Map(catalogProducts.map((p) => [p.slug, p]));
    return slugs
      .map((slug) => slugMap.get(slug))
      .filter((p): p is CatalogProduct => Boolean(p && !p.isBms));
  }
  const map = new Map(catalogProducts.map((p) => [p.id, p]));
  return ids
    .map((id) => map.get(id))
    .filter((p): p is CatalogProduct => Boolean(p && !p.isBms));
}

function filterProductsByAge(
  catalogProducts: CatalogProduct[],
  ids: number[],
  age: AgeFilterId,
  fallbackAll = true,
  slugs?: string[]
): CatalogProduct[] {
  const all = resolveCareProducts(catalogProducts, ids, slugs);
  if (age === "all") return all;
  const ageNum = Number(age);
  const filtered = all.filter((p) =>
    age === "3"
      ? p.minAge <= 4 && p.maxAge >= 3
      : p.minAge <= ageNum && p.maxAge >= ageNum
  );
  return filtered.length > 0 ? filtered : fallbackAll ? all : [];
}

export function CareDetailClient({
  topic,
  prevTopic,
  nextTopic,
  initialCatalog,
}: {
  topic: CareTopic;
  prevTopic: CareTopic | null;
  nextTopic: CareTopic | null;
  initialCatalog: LiveCatalogResult;
}) {
  const searchParams = useSearchParams();
  const dob = useTwinkleStore((s) => s.dob);
  const addToCart = useTwinkleStore((s) => s.addToCart);
  const addResolvedBulkItems = useTwinkleStore((s) => s.addResolvedBulkItems);
  const showToast = useTwinkleStore((s) => s.showToast);
  const careTicks = useTwinkleStore((s) => s.careTicks);
  const toggleCareStep = useTwinkleStore((s) => s.toggleCareStep);
  const resetCareSteps = useTwinkleStore((s) => s.resetCareSteps);

  const catalogProducts = useCatalogStore((s) => s.products);
  const catalogLoaded = useCatalogStore((s) => s.loaded);
  const catalogError = useCatalogStore((s) => s.error);
  const refreshCatalog = useCatalogStore((s) => s.refresh);

  const [mounted, setMounted] = useState(false);
  const [age, setAge] = useState<AgeFilterId>("all");
  const [pickedSizes, setPickedSizes] = useState<Record<number, string>>({});
  const [openPickerId, setOpenPickerId] = useState<number | null>(null);
  const [bulkReport, setBulkReport] = useState<{
    added: number;
    skipped: BulkAddSkippedItem[];
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const qAge = searchParams.get("a") as AgeFilterId | null;
    if (qAge && CARE_AGE_FILTERS.some((f) => f.id === qAge)) {
      setAge(qAge);
    } else if (dob) {
      setAge(stageToFilter(getAgeStage(dob)));
    }
  }, [searchParams, dob]);

  const liveAvailable = catalogLoaded || initialCatalog.ok;
  const activeProducts = catalogLoaded
    ? catalogProducts
    : initialCatalog.ok
      ? initialCatalog.products
      : [];

  const doneSteps = mounted ? careTicks[topic.slug] || [] : [];
  const toggleStep = (idx: number) => toggleCareStep(topic.slug, idx);

  const matchedProducts = liveAvailable
    ? filterProductsByAge(activeProducts, topic.productIds, age, true, topic.productSlugs)
    : [];
  const activeStarterIds =
    liveAvailable && age !== "all"
      ? filterProductsByAge(activeProducts, topic.starterIds, age, false).map((p) => p.id)
      : liveAvailable
        ? filterProductsByAge(activeProducts, topic.starterIds, "all", false).map((p) => p.id)
        : topic.starterIds;
  const pct = Math.round((doneSteps.length / topic.steps.length) * 100);
  const activeNote = age !== "all" ? topic.ageNotes[age] : undefined;

  const addBasics = () => {
    if (!liveAvailable) {
      showToast({ message: "Live prices and stock unavailable" });
      return;
    }
    const plan = resolveBulkAddPlan(activeProducts, activeStarterIds, {
      ageStage: resolveCareExactStage(age, dob),
      explicitSizes: pickedSizes,
    });
    const added = addResolvedBulkItems(
      plan.ready,
      plan.ready.length > 0
        ? plan.skipped.length > 0
          ? `Added ${plan.ready.length} ${plan.ready.length === 1 ? "basic" : "basics"} (${plan.skipped.length} skipped)`
          : `Added ${plan.ready.length} ${plan.ready.length === 1 ? "basic" : "basics"}`
        : "No basics added — check size or stock"
    );
    setBulkReport({ added, skipped: plan.skipped });
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 md:px-6 pt-6 pb-16">
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <span>/</span>
        <Link href="/care" className="hover:text-ink">
          Care
        </Link>
        <span>/</span>
        <span className="text-ink font-semibold">{topic.title}</span>
      </nav>

      <header className="max-w-[680px]">
        <div className="inline-flex items-center gap-2.5 mb-3">
          <span className="w-10 h-10 rounded-2xl bg-brand-soft text-brand-cta grid place-items-center">
            <CareIcon name={topic.icon} className="w-5 h-5" />
          </span>
          <span className="text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
            {topic.steps.length} steps &middot; {topic.readTime}
          </span>
        </div>
        <h1 className="font-display font-semibold text-3xl md:text-4xl leading-tight">
          {topic.title}
        </h1>
        <p className="mt-2 text-[15.5px] text-mute leading-relaxed">
          {topic.subtitle}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {topic.quickFacts.map((fact) => (
            <span
              key={fact}
              className="px-3 py-1.5 rounded-full bg-brand-soft text-brand-cta text-xs font-bold"
            >
              {fact}
            </span>
          ))}
        </div>

        <div className="mt-6 flex gap-1.5 overflow-x-auto no-scrollbar edge-fade -mx-4 px-4 sm:mx-0 sm:px-0">
          {CARE_AGE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setAge(f.id);
                setBulkReport(null);
              }}
              aria-pressed={age === f.id}
              className={cn(
                "h-9 px-3.5 rounded-full text-xs font-semibold shrink-0 border transition-colors cursor-pointer",
                age === f.id
                  ? "bg-ink text-bg border-transparent"
                  : "bg-surface border-line text-ink-soft hover:border-line-strong"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-8 grid lg:grid-cols-[1.22fr_0.78fr] gap-8 items-start">
        <div className="space-y-6">
          {activeNote && (
            <div className="rounded-2xl bg-brand-soft border border-line px-5 py-3.5 text-sm text-ink leading-relaxed">
              <strong className="mr-1.5">
                {CARE_AGE_FILTERS.find((f) => f.id === age)?.label}:
              </strong>
              {activeNote}
            </div>
          )}

          <section className="rounded-3xl bg-surface border border-line overflow-hidden shadow-[var(--shadow-xs)]">
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-base">Step by step</h2>
                <p className="text-xs text-mute tabular-nums mt-0.5">
                  {doneSteps.length} of {topic.steps.length} done
                </p>
              </div>
              {doneSteps.length > 0 && (
                <button
                  type="button"
                  onClick={() => resetCareSteps(topic.slug)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-mute hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              )}
            </div>

            <div className="h-1 bg-soft">
              <div
                className="h-full bg-brand-cta transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            <ol className="divide-y divide-line">
              {topic.steps.map((step, idx) => {
                const checked = doneSteps.includes(idx);
                return (
                  <li key={step.title}>
                    <button
                      type="button"
                      onClick={() => toggleStep(idx)}
                      aria-pressed={checked}
                      className="w-full text-left px-5 py-4 flex items-start gap-4 hover:bg-soft/50 transition-colors cursor-pointer"
                    >
                      <span
                        className={cn(
                          "w-7 h-7 rounded-full shrink-0 mt-0.5 grid place-items-center text-xs font-bold transition-colors",
                          checked
                            ? "bg-brand-cta text-brand-cta-ink"
                            : "bg-soft text-ink-soft"
                        )}
                      >
                        {checked ? <Check className="w-4 h-4" strokeWidth={2.5} /> : idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p
                          className={cn(
                            "text-[15px] font-semibold leading-snug",
                            checked && "line-through opacity-60"
                          )}
                        >
                          {step.title}
                        </p>
                        <p className="mt-1 text-sm text-mute leading-relaxed">
                          {step.detail}
                        </p>
                        {step.tip && (
                          <span className="mt-2 inline-block px-2.5 py-1 rounded-lg bg-brand-soft text-[12px] font-medium text-ink">
                            Tip: {step.tip}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-surface border border-line p-5 shadow-[var(--shadow-xs)]">
              <h3 className="inline-flex items-center gap-2 font-display font-semibold text-base text-ok mb-3">
                <ShieldCheck className="w-4 h-4" /> Good habits
              </h3>
              <ul className="space-y-2 text-sm text-ink-soft leading-relaxed">
                {topic.doList.map((d) => (
                  <li key={d} className="flex gap-2">
                    <span className="text-ok font-bold shrink-0">·</span>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl bg-surface border border-line p-5 shadow-[var(--shadow-xs)]">
              <h3 className="inline-flex items-center gap-2 font-display font-semibold text-base text-err mb-3">
                <AlertTriangle className="w-4 h-4" /> Avoid
              </h3>
              <ul className="space-y-2 text-sm text-ink-soft leading-relaxed">
                {topic.avoidList.map((a) => (
                  <li key={a} className="flex gap-2">
                    <span className="text-err font-bold shrink-0">·</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl bg-soft border border-line px-5 py-4 flex items-start gap-3 text-sm">
            <Stethoscope className="w-5 h-5 text-brand-cta shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-ink">When to call your pediatrician</p>
              <p className="text-mute mt-0.5 leading-relaxed">{topic.callDoctor}</p>
            </div>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 rounded-3xl bg-surface border border-line p-5 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-lg">What helps</h2>
              <p className="text-xs text-mute">
                {age === "all"
                  ? "Matched to this routine"
                  : `For ${CARE_AGE_FILTERS.find((f) => f.id === age)?.label}`}
              </p>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold text-brand-cta hover:underline"
            >
              Shop all
            </Link>
          </div>

          {!liveAvailable ? (
            <div className="rounded-2xl bg-soft p-4 text-center">
              <p className="text-xs font-semibold text-ink">
                {catalogError ? "Could not load live prices and stock." : "Live catalog unavailable."}
              </p>
              <button
                type="button"
                onClick={() => void refreshCatalog()}
                className="mt-3 h-9 px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : matchedProducts.length === 0 ? (
            <p className="text-xs text-mute py-4 text-center">
              No active items matched right now.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {matchedProducts.map((p) => {
                const totalStock = getTotalStock(p);
                const soldOut = totalStock <= 0;
                const multiSize = p.sizes.length > 1;
                const pickerOpen = openPickerId === p.id;
                const isBasic = topic.starterIds.includes(p.id);
                return (
                  <li key={p.id} className="py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/product/${encodeURIComponent(p.slug)}`}
                        className="w-14 h-14 rounded-2xl overflow-hidden bg-soft shrink-0 border border-line"
                      >
                        <img
                          src={p.image}
                          alt={p.name}
                          className={cn("w-full h-full object-cover art-img", soldOut && "opacity-60")}
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/product/${encodeURIComponent(p.slug)}`}
                          className="text-sm font-semibold line-clamp-1 hover:text-brand-cta transition-colors"
                        >
                          {p.name}
                        </Link>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <Price amount={p.price} className="text-xs font-bold text-mute" />
                          {isBasic && (
                            <span className="px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold uppercase tracking-wide">
                              Basic
                            </span>
                          )}
                          {soldOut && (
                            <span className="text-[10.5px] font-bold uppercase text-err">
                              Sold out
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={() => {
                          if (soldOut) return;
                          if (multiSize) {
                            setOpenPickerId(pickerOpen ? null : p.id);
                            return;
                          }
                          addToCart(p.id, p.sizes[0] ?? "", false, p);
                        }}
                        aria-label={
                          soldOut
                            ? `${p.name} is sold out`
                            : multiSize
                              ? `Choose size for ${p.name}`
                              : `Add ${p.name} to bag`
                        }
                        className="w-10 h-10 rounded-full shrink-0 bg-soft hover:bg-brand-cta hover:text-brand-cta-ink grid place-items-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" strokeWidth={2.2} />
                      </button>
                    </div>
                    {pickerOpen && multiSize && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 pl-[68px]">
                        {p.sizes.map((sz) => {
                          const szStock = getVariantStock(p, sz);
                          const empty = szStock <= 0;
                          const selected = pickedSizes[p.id] === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              disabled={empty}
                              onClick={() => {
                                setPickedSizes((prev) => ({ ...prev, [p.id]: sz }));
                                addToCart(p.id, sz, false, p);
                                setOpenPickerId(null);
                              }}
                              className={cn(
                                "h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors",
                                empty
                                  ? "bg-soft/60 border-line text-mute/60 line-through cursor-not-allowed"
                                  : selected
                                    ? "bg-brand-cta text-brand-cta-ink border-transparent cursor-pointer"
                                    : "bg-surface border-line-strong text-ink hover:border-brand-cta cursor-pointer"
                              )}
                            >
                              {sz}
                              {empty ? " · Sold out" : ""}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            disabled={!liveAvailable || activeStarterIds.length === 0}
            onClick={addBasics}
            className="mt-4 w-full h-11 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Add basics to bag ({activeStarterIds.length})
          </button>

          {bulkReport && bulkReport.skipped.length > 0 && (
            <div className="mt-3 rounded-2xl bg-soft border border-line p-3 text-xs space-y-1.5">
              <p className="font-bold text-ink">
                Skipped {bulkReport.skipped.length} {bulkReport.skipped.length === 1 ? "item" : "items"}:
              </p>
              <ul className="space-y-1 text-mute">
                {bulkReport.skipped.map((sk) => (
                  <li key={sk.productId} className="flex items-center justify-between gap-2">
                    {sk.slug ? (
                      <Link
                        href={`/product/${encodeURIComponent(sk.slug)}`}
                        className="font-semibold text-ink hover:text-brand-cta truncate"
                      >
                        {sk.name}
                      </Link>
                    ) : (
                      <span className="truncate">{sk.name}</span>
                    )}
                    <span className="text-[11px] font-semibold text-err shrink-0">
                      {sk.reason}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-3 text-[11px] text-mute text-center">
            General guidance, not medical advice.
          </p>
        </aside>
      </div>

      <nav
        aria-label="More care guides"
        className="mt-12 pt-6 border-t border-line flex items-center justify-between gap-4"
      >
        {prevTopic ? (
          <Link
            href={`/care/${prevTopic.slug}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-brand-cta transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {prevTopic.title}
          </Link>
        ) : (
          <Link
            href="/care"
            className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-brand-cta transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All guides
          </Link>
        )}

        {nextTopic && (
          <Link
            href={`/care/${nextTopic.slug}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-brand-cta transition-colors"
          >
            {nextTopic.title}
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </nav>
    </div>
  );
}
