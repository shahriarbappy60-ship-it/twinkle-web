"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import {
  CARE_AGE_FILTERS,
  CARE_TOPICS,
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
import { CARE_TOPIC_TINT, CareIcon } from "./CareIcon";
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
  const allDone = doneSteps.length >= topic.steps.length;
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

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 md:px-6 pt-5 pb-16">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-3.5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <span>/</span>
        <Link href="/care" className="hover:text-ink">
          Care Guides
        </Link>
        <span>/</span>
        <span className="text-ink font-semibold truncate">{topic.title}</span>
      </nav>

      {/* 1-Tap Horizontal Topic Switcher */}
      <div
        role="navigation"
        aria-label="Switch care guide"
        className="mb-5 flex gap-1.5 overflow-x-auto no-scrollbar edge-fade -mx-4 px-4 md:mx-0 md:px-0 pb-1"
      >
        {CARE_TOPICS.map((item) => {
          const isCurrent = item.slug === topic.slug;
          const href = age === "all" ? `/care/${item.slug}` : `/care/${item.slug}?a=${age}`;
          return (
            <Link
              key={item.slug}
              href={href}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "h-9 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap border transition-colors",
                isCurrent
                  ? "bg-brand-cta text-brand-cta-ink border-transparent shadow-[var(--shadow-xs)]"
                  : "bg-surface border-line text-ink-soft hover:border-line-strong hover:text-ink"
              )}
            >
              <CareIcon name={item.icon} className="w-3.5 h-3.5 shrink-0" />
              {item.shortTitle}
            </Link>
          );
        })}
      </div>

      {/* Focused Guide Hero Card */}
      <header className="rounded-3xl bg-surface border border-line p-5 sm:p-6 md:p-7 shadow-[var(--shadow-xs)]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
            <span
              className={cn(
                "w-12 h-12 sm:w-14 sm:h-14 rounded-2xl grid place-items-center shrink-0",
                CARE_TOPIC_TINT[topic.slug]
              )}
            >
              <CareIcon name={topic.icon} className="w-6 h-6 sm:w-7 sm:h-7" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-cta">
                  {topic.steps.length} steps &middot; {topic.readTime}
                </span>
                {mounted && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums",
                      allDone ? "bg-ok/12 text-ok" : "bg-soft text-mute"
                    )}
                  >
                    {allDone && <CheckCircle2 className="w-3 h-3" />}
                    {allDone ? "All done" : `${doneSteps.length}/${topic.steps.length} done`}
                  </span>
                )}
              </div>
              <h1 className="font-display font-semibold text-2xl sm:text-3xl md:text-4xl leading-tight">
                {topic.title}
              </h1>
              <p className="mt-1.5 text-sm sm:text-[15.5px] text-mute leading-relaxed max-w-[60ch]">
                {topic.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 sm:gap-2">
          {topic.quickFacts.map((fact) => (
            <span
              key={fact}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-soft text-brand-cta text-xs font-bold"
            >
              <Check className="w-3 h-3 shrink-0" strokeWidth={2.5} />
              {fact}
            </span>
          ))}
        </div>

        {/* Age Switcher */}
        <div className="mt-5 pt-4 border-t border-line flex items-center gap-2 overflow-x-auto no-scrollbar edge-fade -mx-1 px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-mute shrink-0 mr-1">
            Age
          </span>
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
                "h-8 sm:h-9 px-3.5 rounded-full text-xs font-semibold shrink-0 border transition-colors cursor-pointer whitespace-nowrap",
                age === f.id
                  ? "bg-ink text-bg border-transparent"
                  : "bg-soft border-line text-ink-soft hover:border-line-strong"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      {/* Mobile Quick-Jump Strip */}
      <div className="lg:hidden mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => scrollToSection("care-steps")}
          className="h-9 rounded-full bg-surface border border-line text-xs font-semibold text-ink hover:border-brand-cta cursor-pointer"
        >
          Steps ({topic.steps.length})
        </button>
        <button
          type="button"
          onClick={() => scrollToSection("care-safety")}
          className="h-9 rounded-full bg-surface border border-line text-xs font-semibold text-ink hover:border-brand-cta cursor-pointer"
        >
          Do &amp; Avoid
        </button>
        <button
          type="button"
          onClick={() => scrollToSection("care-products")}
          className="h-9 rounded-full bg-brand-soft text-xs font-semibold text-brand-cta cursor-pointer"
        >
          Items{liveAvailable ? ` (${matchedProducts.length})` : ""}
        </button>
      </div>

      {/* Main Content */}
      <div className="mt-6 lg:mt-8 grid lg:grid-cols-[1.22fr_0.78fr] gap-6 lg:gap-8 items-start">
        <div className="space-y-5 sm:space-y-6">
          {activeNote && (
            <div className="rounded-2xl bg-brand-soft/80 border border-line px-4 sm:px-5 py-3.5 text-sm text-ink leading-relaxed">
              <strong className="mr-1.5 text-brand-cta">
                {CARE_AGE_FILTERS.find((f) => f.id === age)?.label}:
              </strong>
              {activeNote}
            </div>
          )}

          {/* Step-by-Step Interactive Checklist */}
          <section
            id="care-steps"
            className="scroll-mt-20 rounded-3xl bg-surface border border-line overflow-hidden shadow-[var(--shadow-xs)]"
          >
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-base">Step by step</h2>
                <p className="text-xs text-mute tabular-nums mt-0.5">
                  {allDone
                    ? "All steps checked"
                    : `${doneSteps.length} of ${topic.steps.length} done · Tap a step to check`}
                </p>
              </div>
              {doneSteps.length > 0 && (
                <button
                  type="button"
                  onClick={() => resetCareSteps(topic.slug)}
                  className="h-8 px-3 rounded-full bg-soft inline-flex items-center gap-1 text-xs font-semibold text-mute hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>

            <div className="h-1.5 bg-soft">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  allDone ? "bg-ok" : "bg-brand-cta"
                )}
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
                      className="w-full text-left px-4 sm:px-5 py-4 flex items-start gap-3.5 sm:gap-4 hover:bg-soft/50 transition-colors cursor-pointer"
                    >
                      <span
                        className={cn(
                          "w-7 h-7 rounded-full shrink-0 mt-0.5 grid place-items-center text-xs font-bold transition-all border",
                          checked
                            ? "bg-ok border-ok text-white"
                            : "bg-soft border-line-strong text-ink-soft"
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
                          <span className="mt-2 inline-block px-2.5 py-1 rounded-lg bg-brand-soft text-[12px] font-medium text-ink leading-snug">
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

          {/* Do / Avoid Cards */}
          <div id="care-safety" className="scroll-mt-20 grid sm:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-ok/[0.05] dark:bg-ok/[0.08] border border-ok/20 p-5">
              <h3 className="inline-flex items-center gap-2 font-display font-semibold text-base text-ok mb-3">
                <ShieldCheck className="w-4 h-4" /> Good habits
              </h3>
              <ul className="space-y-2.5 text-sm text-ink-soft leading-relaxed">
                {topic.doList.map((d) => (
                  <li key={d} className="flex gap-2">
                    <Check className="w-4 h-4 text-ok shrink-0 mt-0.5" strokeWidth={2.2} />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl bg-err/[0.04] dark:bg-err/[0.08] border border-err/20 p-5">
              <h3 className="inline-flex items-center gap-2 font-display font-semibold text-base text-err mb-3">
                <AlertTriangle className="w-4 h-4" /> Avoid
              </h3>
              <ul className="space-y-2.5 text-sm text-ink-soft leading-relaxed">
                {topic.avoidList.map((a) => (
                  <li key={a} className="flex gap-2">
                    <span className="text-err font-bold shrink-0 leading-snug">&times;</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Pediatrician Callout */}
          <div className="rounded-2xl bg-soft border border-line px-4 sm:px-5 py-4 flex items-start gap-3 text-sm">
            <span className="w-9 h-9 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0">
              <Stethoscope className="w-4 h-4" />
            </span>
            <div>
              <p className="font-semibold text-ink">When to call your pediatrician</p>
              <p className="text-mute mt-0.5 leading-relaxed">{topic.callDoctor}</p>
            </div>
          </div>
        </div>

        {/* Matched Essentials Sidebar */}
        <aside
          id="care-products"
          className="scroll-mt-20 lg:sticky lg:top-24 rounded-3xl bg-surface border border-line p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display font-semibold text-lg">What helps</h2>
              <p className="text-xs text-mute">
                {age === "all"
                  ? `${matchedProducts.length} matched essentials`
                  : `For ${CARE_AGE_FILTERS.find((f) => f.id === age)?.label}`}
              </p>
            </div>
            <Link
              href="/shop?c=Care"
              className="text-xs font-semibold text-brand-cta hover:underline whitespace-nowrap"
            >
              Shop Care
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
                        className="w-14 h-14 rounded-2xl overflow-hidden bg-soft shrink-0 ring-1 ring-black/5 dark:ring-white/10"
                      >
                        <img
                          src={p.image}
                          alt={p.name}
                          className={cn(
                            "w-full h-full object-cover art-img dark:brightness-95",
                            soldOut && "opacity-60"
                          )}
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
                Skipped {bulkReport.skipped.length}{" "}
                {bulkReport.skipped.length === 1 ? "item" : "items"}:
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

      {/* Prev / Next Guide Cards */}
      <nav
        aria-label="More care guides"
        className="mt-10 pt-6 border-t border-line grid sm:grid-cols-2 gap-3"
      >
        {prevTopic ? (
          <Link
            href={age === "all" ? `/care/${prevTopic.slug}` : `/care/${prevTopic.slug}?a=${age}`}
            className="group rounded-2xl bg-surface border border-line hover:border-brand-cta/50 p-4 flex items-center gap-3.5 transition-colors"
          >
            <span
              className={cn(
                "w-10 h-10 rounded-xl grid place-items-center shrink-0",
                CARE_TOPIC_TINT[prevTopic.slug]
              )}
            >
              <CareIcon name={prevTopic.icon} className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-mute flex items-center gap-1">
                <ArrowLeft className="w-3 h-3" /> Previous
              </p>
              <p className="text-sm font-semibold text-ink group-hover:text-brand-cta transition-colors truncate">
                {prevTopic.title}
              </p>
            </div>
          </Link>
        ) : (
          <Link
            href="/care"
            className="group rounded-2xl bg-surface border border-line hover:border-brand-cta/50 p-4 flex items-center gap-3.5 transition-colors"
          >
            <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-mute">Back to hub</p>
              <p className="text-sm font-semibold text-ink group-hover:text-brand-cta transition-colors">
                All Care Guides
              </p>
            </div>
          </Link>
        )}

        {nextTopic ? (
          <Link
            href={age === "all" ? `/care/${nextTopic.slug}` : `/care/${nextTopic.slug}?a=${age}`}
            className="group rounded-2xl bg-surface border border-line hover:border-brand-cta/50 p-4 flex items-center justify-end gap-3.5 text-right transition-colors"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-mute inline-flex items-center justify-end gap-1">
                Next <ArrowRight className="w-3 h-3" />
              </p>
              <p className="text-sm font-semibold text-ink group-hover:text-brand-cta transition-colors truncate">
                {nextTopic.title}
              </p>
            </div>
            <span
              className={cn(
                "w-10 h-10 rounded-xl grid place-items-center shrink-0",
                CARE_TOPIC_TINT[nextTopic.slug]
              )}
            >
              <CareIcon name={nextTopic.icon} className="w-5 h-5" />
            </span>
          </Link>
        ) : (
          <Link
            href="/care"
            className="group rounded-2xl bg-surface border border-line hover:border-brand-cta/50 p-4 flex items-center justify-end gap-3.5 text-right transition-colors"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-mute">Browse all</p>
              <p className="text-sm font-semibold text-ink group-hover:text-brand-cta transition-colors">
                All Care Guides
              </p>
            </div>
            <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        )}
      </nav>
    </div>
  );
}
