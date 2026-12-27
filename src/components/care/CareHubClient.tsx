"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronRight, Stethoscope } from "lucide-react";
import {
  CARE_AGE_FILTERS,
  CARE_TOPICS,
  QUICK_CHECKS,
  type AgeFilterId,
  type CareTopic,
} from "@/data/care";
import type { CatalogProduct } from "@/lib/catalog-utils";
import { getAgeStage } from "@/lib/age";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { CARE_TOPIC_TINT, CareIcon } from "./CareIcon";
import { DaisyMark, FootprintMark } from "@/components/ui/brand-marks";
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

  const renderProgress = (topic: CareTopic) => {
    if (!mounted) return null;
    const done = careTicks[topic.slug]?.length ?? 0;
    if (done === 0) return null;
    const total = topic.steps.length;
    return { done, total, complete: done >= total };
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 md:px-6 pt-5 sm:pt-8 pb-14 sm:pb-16">
      {/* Clean Header */}
      <div className="max-w-[560px]">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-cta">
          <DaisyMark className="w-3.5 h-3.5" />
          Twinkle Care
        </p>
        <h1 className="mt-1.5 font-display font-semibold text-[1.75rem] sm:text-4xl leading-[1.08] tracking-[-0.02em] text-ink">
          Calm guides, step by step.
        </h1>
        <p className="mt-1.5 text-sm sm:text-[15.5px] text-mute leading-relaxed">
          Simple everyday routines for newborn to five years—paired with only what helps.
        </p>
      </div>

      {/* Age Filter Pills */}
      <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar edge-fade -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5">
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
                  "h-9 px-3.5 rounded-full text-[13px] font-semibold shrink-0 border transition-colors cursor-pointer whitespace-nowrap",
                  active
                    ? "bg-brand-cta text-brand-cta-ink border-transparent"
                    : "bg-surface border-line text-ink-soft hover:border-line-strong"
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cta hover:underline shrink-0 self-start sm:self-auto"
          >
            <FootprintMark className="w-3.5 h-3.5" />
            Synced from Grow ({activeLabel})
          </Link>
        )}
      </div>

      {/* Unified Clean List on Mobile -> Balanced Grid on Tablet/Desktop */}
      <div className="mt-5 sm:mt-7 rounded-3xl bg-surface border border-line divide-y divide-line overflow-hidden shadow-[var(--shadow-xs)] sm:rounded-none sm:bg-transparent sm:border-0 sm:divide-y-0 sm:shadow-none sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 md:gap-5">
        {CARE_TOPICS.map((topic, idx) => {
          const href = age === "all" ? `/care/${topic.slug}` : `/care/${topic.slug}?a=${age}`;
          const prodCount = loaded
            ? productCountForAge(products, topic.productIds, age, topic.productSlugs)
            : null;
          const ageSnippet = age !== "all" ? topic.ageNotes[age] : undefined;
          const prog = renderProgress(topic);
          const isLead = idx === 0;

          return (
            <Link
              key={topic.slug}
              href={href}
              className={cn(
                "group px-4 py-3.5 flex items-center gap-3.5 hover:bg-soft/45 sm:hover:bg-surface transition-all sm:rounded-3xl sm:bg-surface sm:border sm:border-line sm:p-6 sm:shadow-[var(--shadow-xs)] sm:hover:shadow-[var(--shadow-md)] sm:hover:-translate-y-0.5 sm:hover:border-line-strong",
                isLead
                  ? "sm:col-span-2 lg:col-span-3 sm:justify-between sm:gap-6"
                  : "sm:flex-col sm:items-stretch sm:gap-0"
              )}
            >
              {/* Mobile icon / Desktop header */}
              <div
                className={cn(
                  "flex items-center shrink-0",
                  isLead ? "sm:gap-4" : "sm:justify-between sm:mb-4"
                )}
              >
                <span
                  className={cn(
                    "w-10 h-10 sm:w-11 sm:h-11 rounded-2xl grid place-items-center shrink-0",
                    CARE_TOPIC_TINT[topic.slug]
                  )}
                >
                  <CareIcon name={topic.icon} className="w-5 h-5" />
                </span>

                {!isLead && (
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
                    <span className="text-[11.5px] font-semibold text-mute">
                      {topic.steps.length} steps &middot; {topic.readTime}
                    </span>
                  </div>
                )}
              </div>

              {/* Copy */}
              <div className={cn("flex-1 min-w-0", isLead && "sm:pr-4")}>
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-semibold text-[16px] sm:text-xl text-ink group-hover:text-brand-cta transition-colors truncate">
                    {topic.title}
                  </h2>
                  {prog && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0",
                        !isLead && "sm:hidden",
                        prog.complete ? "bg-ok/12 text-ok" : "bg-brand-soft text-brand-cta"
                      )}
                    >
                      {prog.complete ? "Done" : `${prog.done}/${prog.total}`}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-mute leading-snug sm:leading-relaxed line-clamp-1 sm:line-clamp-2">
                  {ageSnippet || topic.subtitle}
                </p>
              </div>

              {/* Mobile trailing arrow */}
              <ChevronRight className="sm:hidden w-4 h-4 text-mute shrink-0 group-hover:text-brand-cta transition-colors" />

              {/* Desktop / Tablet footer */}
              {isLead ? (
                <div className="hidden sm:flex items-center gap-4 shrink-0 text-xs font-semibold text-ink-soft">
                  <span className="text-mute">
                    {topic.steps.length} steps &middot; {topic.readTime}
                    {prodCount !== null ? ` · ${prodCount} essentials` : ""}
                  </span>
                  <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all" />
                </div>
              ) : (
                <div className="hidden sm:flex mt-auto pt-5 items-center justify-between text-xs font-semibold text-ink-soft">
                  <span>{prodCount !== null ? `${prodCount} essentials` : "Guide"}</span>
                  <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all" />
                </div>
              )}
            </Link>
          );
        })}
      </div>

      {/* Compact Quick Safety Checks (collapsed by default) */}
      <section className="mt-7 sm:mt-10 rounded-3xl bg-surface border border-line overflow-hidden shadow-[var(--shadow-xs)]">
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
                  className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-soft/60 transition-colors cursor-pointer"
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

      {/* Tool Shortcuts */}
      <div className="mt-5 sm:mt-7 grid sm:grid-cols-2 gap-3 sm:gap-4">
        <Link
          href="/grow"
          className="group rounded-2xl bg-brand-soft/80 border border-line p-3.5 sm:p-5 flex items-center justify-between gap-3.5 hover:border-brand-cta/40 transition-colors"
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
          className="group rounded-2xl bg-brand-soft/80 border border-line p-3.5 sm:p-5 flex items-center justify-between gap-3.5 hover:border-brand-cta/40 transition-colors"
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
