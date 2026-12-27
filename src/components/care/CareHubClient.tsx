"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Search,
  ShoppingBag,
  Stethoscope,
  X,
} from "lucide-react";
import {
  CARE_AGE_FILTERS,
  CARE_TOPICS,
  QUICK_CHECKS,
  type AgeFilterId,
  type CareSlug,
  type CareTopic,
} from "@/data/care";
import type { CatalogProduct } from "@/lib/catalog-utils";
import { getAgeStage } from "@/lib/age";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { CARE_TOPIC_TINT, CareIcon } from "./CareIcon";
import { DaisyMark, FootprintMark } from "@/components/ui/brand-marks";
import { cn } from "@/lib/cn";

const SPOTLIGHT_BY_AGE: Record<AgeFilterId, CareSlug> = {
  all: "sleep",
  "0": "sleep",
  "1": "play",
  "2": "feeding",
  "3": "dressing",
  "5": "outings",
};

function stageToFilter(stage: number | "invalid" | null): AgeFilterId {
  if (typeof stage !== "number") return "all";
  if (stage <= 0) return "0";
  if (stage === 1) return "1";
  if (stage === 2) return "2";
  if (stage <= 4) return "3";
  if (stage === 5) return "5";
  return "all";
}

function productCountForAge(
  products: CatalogProduct[],
  ids: number[],
  ageFilter: AgeFilterId,
  slugs?: string[]
): number {
  const prods =
    slugs && slugs.length > 0
      ? slugs
          .map((slug) => products.find((p) => p.slug === slug))
          .filter((p): p is CatalogProduct => Boolean(p && !p.isBms))
      : ids
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is CatalogProduct => Boolean(p && !p.isBms));
  if (ageFilter === "all") return prods.length;
  const ageNum = Number(ageFilter);
  const matching = prods.filter((p) =>
    ageFilter === "3"
      ? p.minAge <= 4 && p.maxAge >= 3
      : p.minAge <= ageNum && p.maxAge >= ageNum
  );
  return matching.length || prods.length;
}

function topicMatchesQuery(topic: CareTopic, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    topic.title,
    topic.shortTitle,
    topic.subtitle,
    ...topic.quickFacts,
    ...Object.values(topic.ageNotes),
    ...topic.steps.flatMap((s) => [s.title, s.detail, s.tip ?? ""]),
    ...topic.doList,
    ...topic.avoidList,
    topic.callDoctor,
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

export function CareHubClient() {
  const [mounted, setMounted] = useState(false);
  const [age, setAge] = useState<AgeFilterId>("all");
  const [query, setQuery] = useState("");
  const [syncedFromDob, setSyncedFromDob] = useState(false);
  const [openCheck, setOpenCheck] = useState<string | null>(QUICK_CHECKS[0]?.label ?? null);

  const dob = useTwinkleStore((s) => s.dob);
  const careTicks = useTwinkleStore((s) => s.careTicks);
  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !dob) return;
    const mapped = stageToFilter(getAgeStage(dob));
    if (mapped !== "all") {
      setAge(mapped);
      setSyncedFromDob(true);
    }
  }, [mounted, dob]);

  const activeLabel = CARE_AGE_FILTERS.find((f) => f.id === age)?.label ?? "All ages";
  const cleanQuery = query.trim();

  const matchingTopics = useMemo(
    () => CARE_TOPICS.filter((t) => topicMatchesQuery(t, cleanQuery)),
    [cleanQuery]
  );

  const spotlightSlug = SPOTLIGHT_BY_AGE[age];
  const spotlightTopic = !cleanQuery
    ? matchingTopics.find((t) => t.slug === spotlightSlug) ?? matchingTopics[0] ?? null
    : null;
  const gridTopics = spotlightTopic
    ? matchingTopics.filter((t) => t.slug !== spotlightTopic.slug)
    : matchingTopics;

  const startedCount = mounted
    ? CARE_TOPICS.filter((t) => (careTicks[t.slug]?.length ?? 0) > 0).length
    : 0;

  const renderProgress = (topic: CareTopic) => {
    if (!mounted) return null;
    const done = careTicks[topic.slug]?.length ?? 0;
    if (done === 0) return null;
    const total = topic.steps.length;
    const complete = done >= total;
    return { done, total, complete, pct: Math.min(100, Math.round((done / total) * 100)) };
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-16">
      {/* Calm Guide Hero Banner */}
      <section className="relative overflow-hidden rounded-[1.75rem] md:rounded-[2rem] border border-line shadow-[var(--shadow-sm)] p-5 sm:p-8 md:p-10 bg-[radial-gradient(circle_at_90%_15%,rgba(232,237,248,0.95)_0%,transparent_50%),linear-gradient(148deg,#e4eaf7_0%,#f3f6fc_55%,#ffffff_100%)] dark:bg-[radial-gradient(circle_at_88%_18%,rgba(143,164,220,0.16)_0%,transparent_48%),linear-gradient(148deg,#192340_0%,#131a30_55%,#181d33_100%)]">
        <DaisyMark className="w-6 h-6 text-brand/45 absolute top-6 right-7 pointer-events-none hidden sm:block" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 lg:gap-8">
          <div className="max-w-[560px]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 dark:bg-white/10 border border-line text-[11px] font-bold uppercase tracking-[0.08em] text-brand-cta">
              <BookOpen className="w-3.5 h-3.5" />
              Free Parent Guide &middot; Step by Step
            </div>

            <h1 className="mt-3 font-display font-semibold text-[1.9rem] sm:text-[2.35rem] md:text-[2.7rem] leading-[1.08] tracking-[-0.02em] text-ink">
              Baby Care Guides
            </h1>
            <p className="mt-2 text-[14.5px] sm:text-[15.5px] text-ink-soft leading-relaxed">
              Practical, calm routines for newborn to five years—paired with only what helps.
            </p>
          </div>

          <div className="w-full lg:w-[340px] shrink-0 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search sleep, bath, honey, fever..."
                aria-label="Search care guides"
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-surface border border-line-strong text-base sm:text-sm outline-none focus:border-brand-cta shadow-[var(--shadow-xs)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear guide search"
                  className="w-7 h-7 rounded-full hover:bg-soft grid place-items-center absolute right-2 top-1/2 -translate-y-1/2 text-mute cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between text-[11.5px] px-1">
              <span className="text-mute font-medium tabular-nums">
                {CARE_TOPICS.length} guides
                {startedCount > 0 ? ` · ${startedCount} started` : ""}
              </span>
              <Link
                href="/shop?c=Care"
                className="inline-flex items-center gap-1 font-semibold text-brand-cta hover:underline"
              >
                <ShoppingBag className="w-3 h-3" />
                Shop Care aisle
              </Link>
            </div>
          </div>
        </div>

        {/* Age Filter Strip inside Hero */}
        <div className="relative z-10 mt-5 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar edge-fade -mx-1 px-1">
            {CARE_AGE_FILTERS.map((f) => {
              const active = age === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setAge(f.id);
                    setSyncedFromDob(false);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "h-9 px-3.5 rounded-full text-xs sm:text-[13px] font-semibold shrink-0 border transition-colors cursor-pointer whitespace-nowrap",
                    active
                      ? "bg-brand-cta text-brand-cta-ink border-transparent shadow-[var(--shadow-xs)]"
                      : "bg-surface/85 border-line text-ink-soft hover:border-line-strong hover:bg-surface"
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {syncedFromDob && (
            <Link
              href="/grow"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cta hover:underline shrink-0 whitespace-nowrap"
            >
              <FootprintMark className="w-3.5 h-3.5" />
              From Grow ({activeLabel})
            </Link>
          )}
        </div>
      </section>

      {/* No Search Matches */}
      {matchingTopics.length === 0 ? (
        <div className="mt-8 rounded-3xl bg-surface border border-line p-10 text-center">
          <p className="font-display font-semibold text-xl">
            No guide matches “{cleanQuery}”
          </p>
          <p className="text-sm text-mute mt-1.5">
            Try searching sleep, bath, diapers, dressing, feeding, tummy time, or outings.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-4 h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
          >
            Show all guides
          </button>
        </div>
      ) : (
        <>
          {/* Featured Spotlight Guide (Eliminates orphan 7th card on desktop!) */}
          {spotlightTopic && (() => {
            const href =
              age === "all"
                ? `/care/${spotlightTopic.slug}`
                : `/care/${spotlightTopic.slug}?a=${age}`;
            const prodCount = loaded
              ? productCountForAge(
                  products,
                  spotlightTopic.productIds,
                  age,
                  spotlightTopic.productSlugs
                )
              : null;
            const prog = renderProgress(spotlightTopic);
            const ageSnippet = age !== "all" ? spotlightTopic.ageNotes[age] : undefined;

            return (
              <Link
                href={href}
                className="group mt-6 block rounded-3xl bg-surface border border-line hover:border-brand-cta/50 p-5 sm:p-6 md:p-7 shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-md)] transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="flex items-start gap-4 min-w-0">
                    <span
                      className={cn(
                        "w-12 h-12 sm:w-14 sm:h-14 rounded-2xl grid place-items-center shrink-0",
                        CARE_TOPIC_TINT[spotlightTopic.slug]
                      )}
                    >
                      <CareIcon name={spotlightTopic.icon} className="w-6 h-6 sm:w-7 sm:h-7" />
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10.5px] font-bold uppercase tracking-wider">
                          {age === "all" ? "Start here" : `Best for ${activeLabel}`}
                        </span>
                        <span className="text-[11.5px] font-semibold text-mute">
                          {spotlightTopic.steps.length} steps &middot; {spotlightTopic.readTime}
                        </span>
                        {prog && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold",
                              prog.complete
                                ? "bg-ok/12 text-ok"
                                : "bg-soft text-ink-soft"
                            )}
                          >
                            {prog.complete && <CheckCircle2 className="w-3 h-3" />}
                            {prog.complete ? "Done" : `${prog.done}/${prog.total}`}
                          </span>
                        )}
                      </div>

                      <h2 className="font-display font-semibold text-xl sm:text-2xl text-ink group-hover:text-brand-cta transition-colors">
                        {spotlightTopic.title}
                      </h2>
                      <p className="mt-1 text-sm text-mute leading-relaxed max-w-[60ch]">
                        {ageSnippet || spotlightTopic.subtitle}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {spotlightTopic.quickFacts.map((fact) => (
                          <span
                            key={fact}
                            className="px-2.5 py-1 rounded-full bg-soft text-[11px] font-semibold text-ink-soft"
                          >
                            {fact}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:flex-col md:items-end gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-line shrink-0">
                    <span className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 group-hover:bg-brand-cta-hover transition-colors whitespace-nowrap">
                      Read guide
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                    {prodCount !== null && (
                      <span className="text-[11.5px] font-medium text-mute">
                        {prodCount} matched {prodCount === 1 ? "item" : "items"}
                      </span>
                    )}
                  </div>
                </div>

                {prog && (
                  <div className="mt-4 h-1.5 rounded-full bg-soft overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        prog.complete ? "bg-ok" : "bg-brand-cta"
                      )}
                      style={{ width: `${prog.pct}%` }}
                    />
                  </div>
                )}
              </Link>
            );
          })()}

          {/* Balanced 6-Topic Grid (3x2 Desktop, 2x3 Tablet, Compact Rows Mobile) */}
          <div className="mt-4 sm:mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5">
            {gridTopics.map((topic) => {
              const href = age === "all" ? `/care/${topic.slug}` : `/care/${topic.slug}?a=${age}`;
              const prodCount = loaded
                ? productCountForAge(products, topic.productIds, age, topic.productSlugs)
                : null;
              const ageSnippet = age !== "all" ? topic.ageNotes[age] : undefined;
              const prog = renderProgress(topic);

              return (
                <Link
                  key={topic.slug}
                  href={href}
                  className="group rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-5 md:p-6 shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-md)] sm:hover:-translate-y-0.5 hover:border-line-strong transition-all flex sm:flex-col items-center sm:items-stretch gap-3.5 sm:gap-0"
                >
                  {/* Icon + Meta */}
                  <div className="flex items-center justify-between shrink-0 sm:mb-4">
                    <span
                      className={cn(
                        "w-11 h-11 rounded-2xl grid place-items-center shrink-0",
                        CARE_TOPIC_TINT[topic.slug]
                      )}
                    >
                      <CareIcon name={topic.icon} className="w-5 h-5" />
                    </span>
                    <div className="hidden sm:flex items-center gap-1.5">
                      {prog && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold",
                            prog.complete ? "bg-ok/12 text-ok" : "bg-brand-soft text-brand-cta"
                          )}
                        >
                          {prog.complete ? "Done" : `${prog.done}/${prog.total}`}
                        </span>
                      )}
                      <span className="text-[11.5px] font-semibold text-mute">
                        {topic.steps.length} steps &middot; {topic.readTime}
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-semibold text-[16.5px] sm:text-xl text-ink group-hover:text-brand-cta transition-colors truncate">
                        {topic.title}
                      </h2>
                      {prog && (
                        <span
                          className={cn(
                            "sm:hidden px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0",
                            prog.complete ? "bg-ok/12 text-ok" : "bg-brand-soft text-brand-cta"
                          )}
                        >
                          {prog.complete ? "Done" : `${prog.done}/${prog.total}`}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 sm:mt-1.5 text-[12.5px] sm:text-sm text-mute leading-snug sm:leading-relaxed line-clamp-1 sm:line-clamp-2">
                      {ageSnippet || topic.subtitle}
                    </p>
                    <p className="sm:hidden mt-1 text-[11px] font-semibold text-mute/90">
                      {topic.steps.length} steps &middot; {topic.readTime}
                      {prodCount !== null ? ` · ${prodCount} items` : ""}
                    </p>
                  </div>

                  {/* Mobile Chevron */}
                  <ChevronRight className="sm:hidden w-4 h-4 text-mute shrink-0 group-hover:text-brand-cta transition-colors" />

                  {/* Desktop Footer */}
                  <div className="hidden sm:block mt-auto pt-4">
                    {prog && (
                      <div className="mb-3 h-1 rounded-full bg-soft overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            prog.complete ? "bg-ok" : "bg-brand-cta"
                          )}
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs font-semibold text-ink-soft">
                      <span>{prodCount !== null ? `${prodCount} essentials` : "Open guide"}</span>
                      <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}

      {/* Compact Quick Safety Checks */}
      <section className="mt-10 md:mt-12 rounded-3xl bg-surface border border-line overflow-hidden shadow-[var(--shadow-xs)]">
        <div className="px-5 sm:px-6 py-4 border-b border-line flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-base">Quick safety checks</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-soft text-[10.5px] font-bold uppercase tracking-wider text-mute">
            AAP &middot; WHO
          </span>
        </div>
        <div className="divide-y divide-line">
          {QUICK_CHECKS.map((item) => {
            const isOpen = openCheck === item.label;
            return (
              <div key={item.label}>
                <button
                  type="button"
                  onClick={() => setOpenCheck(isOpen ? null : item.label)}
                  aria-expanded={isOpen}
                  className="w-full px-5 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-4 text-left hover:bg-soft/60 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="text-xs text-mute mt-0.5">{item.summary}</p>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-mute shrink-0 transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 sm:px-6 pb-4 text-sm text-ink-soft leading-relaxed max-w-[66ch]">
                    {item.detail}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tool Shortcuts */}
      <div className="mt-6 md:mt-8 grid sm:grid-cols-2 gap-3.5 sm:gap-4">
        <Link
          href="/grow"
          className="group rounded-2xl bg-brand-soft/80 border border-line p-4 sm:p-5 flex items-center justify-between gap-4 hover:border-brand-cta/40 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0 shadow-[var(--shadow-xs)]">
              <FootprintMark className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">Grow With Me</p>
              <p className="text-xs text-mute truncate">Sync guides to your baby’s age</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all shrink-0" />
        </Link>

        <Link
          href="/checklist"
          className="group rounded-2xl bg-brand-soft/80 border border-line p-4 sm:p-5 flex items-center justify-between gap-4 hover:border-brand-cta/40 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0 shadow-[var(--shadow-xs)]">
              <DaisyMark className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">Hospital Checklist</p>
              <p className="text-xs text-mute truncate">Pack newborn essentials in one tap</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all shrink-0" />
        </Link>
      </div>

      {/* Calm medical disclaimer */}
      <p className="mt-7 text-xs text-mute flex items-start sm:items-center gap-2 max-w-[68ch] leading-relaxed">
        <Stethoscope className="w-4 h-4 shrink-0 text-brand-cta mt-0.5 sm:mt-0" />
        <span>
          General care guidance informed by AAP and WHO recommendations—not medical advice. Always consult your pediatrician when unsure.
        </span>
      </p>
    </div>
  );
}
