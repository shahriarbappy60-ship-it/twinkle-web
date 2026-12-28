"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronRight, Stethoscope } from "lucide-react";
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

export function CareHubClient() {
  const [mounted, setMounted] = useState(false);
  const [age, setAge] = useState<AgeFilterId>("all");
  const [syncedFromDob, setSyncedFromDob] = useState(false);
  const [openCheck, setOpenCheck] = useState<string | null>(null);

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
  const spotlightSlug = SPOTLIGHT_BY_AGE[age];
  const spotlightTopic = CARE_TOPICS.find((t) => t.slug === spotlightSlug) ?? CARE_TOPICS[0];
  const gridTopics = CARE_TOPICS.filter((t) => t.slug !== spotlightTopic.slug);

  const renderProgress = (topic: CareTopic) => {
    if (!mounted) return null;
    const done = careTicks[topic.slug]?.length ?? 0;
    if (done === 0) return null;
    const total = topic.steps.length;
    const complete = done >= total;
    return { done, total, complete, pct: Math.min(100, Math.round((done / total) * 100)) };
  };

  return (
    <div className="max-w-[1140px] mx-auto px-4 md:px-6 pt-4 sm:pt-7 pb-16">
      {/* Minimal Soft Hero Card */}
      <section className="relative overflow-hidden rounded-[1.5rem] sm:rounded-[2rem] border border-line/80 shadow-[var(--shadow-xs)] px-5 py-5 sm:px-8 sm:py-7 bg-[radial-gradient(circle_at_90%_15%,rgba(232,237,248,0.85)_0%,transparent_52%),linear-gradient(148deg,#e7ecf8_0%,#f4f6fc_55%,#ffffff_100%)] dark:bg-[radial-gradient(circle_at_88%_18%,rgba(143,164,220,0.14)_0%,transparent_48%),linear-gradient(148deg,#192340_0%,#131a30_55%,#181d33_100%)]">
        <div className="max-w-[540px]">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-cta">
            <DaisyMark className="w-3.5 h-3.5" />
            Twinkle Care
          </p>

          <h1 className="mt-1.5 font-display font-semibold text-[1.75rem] sm:text-[2.3rem] leading-[1.08] tracking-[-0.02em] text-ink">
            Baby Care Guides
          </h1>
          <p className="mt-1.5 text-[13.5px] sm:text-[15px] text-ink-soft/90 leading-relaxed">
            Calm everyday routines for newborn to five years.
          </p>
        </div>

        {/* Clean Translucent Age Pills */}
        <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar edge-fade -mx-1 px-1">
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
                    "h-8 sm:h-9 px-3 sm:px-3.5 rounded-full text-xs sm:text-[13px] font-semibold shrink-0 transition-all cursor-pointer whitespace-nowrap",
                    active
                      ? "bg-brand-cta text-brand-cta-ink shadow-[var(--shadow-xs)]"
                      : "bg-white/75 dark:bg-white/8 text-ink-soft hover:bg-surface"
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

      {/* Quiet Featured Guide Card */}
      {(() => {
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
            className="group mt-4 sm:mt-5 block rounded-2xl sm:rounded-3xl bg-surface border border-line hover:border-brand-cta/45 p-4 sm:p-6 shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-md)] transition-all"
          >
            <div className="flex items-center justify-between gap-3.5 sm:gap-5">
              <div className="flex items-center sm:items-start gap-3.5 sm:gap-4 min-w-0">
                <span
                  className={cn(
                    "w-11 h-11 sm:w-12 sm:h-12 rounded-2xl grid place-items-center shrink-0",
                    CARE_TOPIC_TINT[spotlightTopic.slug]
                  )}
                >
                  <CareIcon name={spotlightTopic.icon} className="w-5 h-5 sm:w-6 sm:h-6" />
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5 sm:mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-brand-cta">
                      {age === "all" ? "Start here" : `For ${activeLabel}`}
                    </span>
                    <span className="text-[11px] text-mute">
                      &middot; {spotlightTopic.steps.length} steps &middot; {spotlightTopic.readTime}
                    </span>
                    {prog && (
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums",
                          prog.complete ? "bg-ok/12 text-ok" : "bg-soft text-ink-soft"
                        )}
                      >
                        {prog.complete ? "Done" : `${prog.done}/${prog.total}`}
                      </span>
                    )}
                  </div>

                  <h2 className="font-display font-semibold text-[17px] sm:text-[1.35rem] text-ink group-hover:text-brand-cta transition-colors leading-snug">
                    {spotlightTopic.title}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] sm:text-sm text-mute leading-snug sm:leading-relaxed max-w-[58ch] line-clamp-1 sm:line-clamp-2">
                    {ageSnippet || spotlightTopic.subtitle}
                  </p>
                </div>
              </div>

              {/* Mobile clean chevron / Desktop quiet link */}
              <ChevronRight className="sm:hidden w-4 h-4 text-mute shrink-0 group-hover:text-brand-cta transition-colors" />
              <div className="hidden sm:flex items-center gap-3 shrink-0">
                {prodCount !== null && (
                  <span className="text-xs text-mute whitespace-nowrap">
                    {prodCount} {prodCount === 1 ? "item" : "items"}
                  </span>
                )}
                <span className="h-9 px-4 rounded-full bg-brand-soft text-brand-cta group-hover:bg-brand-cta group-hover:text-brand-cta-ink text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap">
                  Read guide
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>

            {prog && (
              <div className="mt-3.5 h-1 rounded-full bg-soft overflow-hidden">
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

      {/* Clean 6-Topic Card Grid */}
      <div className="mt-3 sm:mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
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
              className="group rounded-2xl sm:rounded-3xl bg-surface border border-line p-3.5 sm:p-5 md:p-6 shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-md)] sm:hover:-translate-y-0.5 hover:border-line-strong transition-all flex sm:flex-col items-center sm:items-stretch gap-3.5 sm:gap-0"
            >
              {/* Icon + Meta */}
              <div className="flex items-center justify-between shrink-0 sm:mb-4">
                <span
                  className={cn(
                    "w-10 h-10 sm:w-11 sm:h-11 rounded-2xl grid place-items-center shrink-0",
                    CARE_TOPIC_TINT[topic.slug]
                  )}
                >
                  <CareIcon name={topic.icon} className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
                </span>
                <div className="hidden sm:flex items-center gap-1.5">
                  {prog && (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums",
                        prog.complete ? "bg-ok/12 text-ok" : "bg-brand-soft text-brand-cta"
                      )}
                    >
                      {prog.complete ? "Done" : `${prog.done}/${prog.total}`}
                    </span>
                  )}
                  <span className="text-[11.5px] text-mute">
                    {topic.readTime}
                  </span>
                </div>
              </div>

              {/* Copy */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-semibold text-[15.5px] sm:text-[1.18rem] text-ink group-hover:text-brand-cta transition-colors truncate">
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
                <p className="mt-0.5 sm:mt-1 text-[12.5px] sm:text-sm text-mute leading-snug sm:leading-relaxed line-clamp-1 sm:line-clamp-2">
                  {ageSnippet || topic.subtitle}
                </p>
              </div>

              {/* Mobile Trailing Chevron */}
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
                  <span>{prodCount !== null ? `${prodCount} essentials` : `${topic.steps.length} steps`}</span>
                  <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Safety Checks (collapsed by default) */}
      <section className="mt-7 sm:mt-10 rounded-2xl sm:rounded-3xl bg-surface border border-line overflow-hidden shadow-[var(--shadow-xs)]">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-line flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-[15px] sm:text-base">
            Quick safety checks
          </h2>
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-mute">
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
                  className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-soft/50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="text-xs text-mute mt-0.5 truncate">{item.summary}</p>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-mute shrink-0 transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                {isOpen && (
                  <p className="px-4 sm:px-6 pb-4 text-sm text-ink-soft leading-relaxed max-w-[66ch]">
                    {item.detail}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Tool Shortcuts */}
      <div className="mt-5 sm:mt-7 grid sm:grid-cols-2 gap-2.5 sm:gap-4">
        <Link
          href="/grow"
          className="group rounded-2xl bg-brand-soft/65 border border-line p-3.5 sm:p-5 flex items-center justify-between gap-3.5 hover:border-brand-cta/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0">
              <FootprintMark className="w-4 h-4 sm:w-5 sm:h-5" />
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
          className="group rounded-2xl bg-brand-soft/65 border border-line p-3.5 sm:p-5 flex items-center justify-between gap-3.5 hover:border-brand-cta/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0">
              <DaisyMark className="w-4 h-4 sm:w-5 sm:h-5" />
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
      <p className="mt-6 text-xs text-mute flex items-start sm:items-center gap-2 max-w-[66ch] leading-relaxed">
        <Stethoscope className="w-4 h-4 shrink-0 text-brand-cta mt-0.5 sm:mt-0" />
        <span>
          General care guidance informed by AAP and WHO recommendations—not medical advice. Always consult your pediatrician when unsure.
        </span>
      </p>
    </div>
  );
}
