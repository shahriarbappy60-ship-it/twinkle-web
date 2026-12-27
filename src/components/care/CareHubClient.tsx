"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Stethoscope } from "lucide-react";
import {
  CARE_AGE_FILTERS,
  CARE_TOPICS,
  QUICK_CHECKS,
  type AgeFilterId,
} from "@/data/care";
import type { CatalogProduct } from "@/lib/catalog-utils";
import { getAgeStage } from "@/lib/age";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { CareIcon } from "./CareIcon";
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

  return (
    <div className="max-w-[1120px] mx-auto px-4 md:px-6 pt-8 pb-16">
      {/* Header */}
      <div className="max-w-[580px]">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
          <DaisyMark className="w-4 h-4" />
          Twinkle Care
        </p>
        <h1 className="mt-2 font-display font-semibold text-3xl md:text-[2.6rem] leading-[1.08]">
          Calm guides, step by step.
        </h1>
        <p className="mt-2.5 text-[15px] text-mute leading-relaxed">
          Simple everyday routines for newborn to five years—paired with only what helps.
        </p>
      </div>

      {/* Age filter strip (auto-synced with Grow With Me) */}
      <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar edge-fade -mx-4 px-4 sm:mx-0 sm:px-0">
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
                  "h-10 px-4 rounded-full text-sm font-semibold shrink-0 border transition-colors cursor-pointer",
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cta hover:underline shrink-0"
          >
            <FootprintMark className="w-3.5 h-3.5" />
            Synced from Grow ({activeLabel})
          </Link>
        )}
      </div>

      {/* 6 Topic Cards */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
        {CARE_TOPICS.map((topic) => {
          const href = age === "all" ? `/care/${topic.slug}` : `/care/${topic.slug}?a=${age}`;
          const prodCount = loaded
            ? productCountForAge(products, topic.productIds, age, topic.productSlugs)
            : null;
          const ageSnippet =
            age !== "all" ? topic.ageNotes[age] : undefined;

          return (
            <Link
              key={topic.slug}
              href={href}
              className="group rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 hover:border-line-strong transition-all flex flex-col"
            >
              <div className="flex items-center justify-between mb-5">
                <span className="w-11 h-11 rounded-2xl bg-brand-soft text-brand-cta grid place-items-center">
                  <CareIcon name={topic.icon} className="w-5 h-5" />
                </span>
                <span className="text-[11.5px] font-semibold text-mute">
                  {topic.steps.length} steps &middot; {topic.readTime}
                </span>
              </div>

              <h2 className="font-display font-semibold text-xl text-ink group-hover:text-brand-cta transition-colors">
                {topic.title}
              </h2>
              <p className="mt-1.5 text-sm text-mute leading-relaxed line-clamp-2">
                {ageSnippet || topic.subtitle}
              </p>

              <div className="mt-auto pt-5 flex items-center justify-between text-xs font-semibold text-ink-soft">
                <span>{prodCount !== null ? `${prodCount} essentials` : "Guide"}</span>
                <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Compact Quick Checks */}
      <section className="mt-12 rounded-3xl bg-surface border border-line overflow-hidden shadow-[var(--shadow-xs)]">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h2 className="font-display font-semibold text-base">Quick safety checks</h2>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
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
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-soft/60 transition-colors cursor-pointer"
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
                  <p className="px-6 pb-4 text-sm text-ink-soft leading-relaxed max-w-[66ch]">
                    {item.detail}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tool Shortcuts */}
      <div className="mt-8 grid sm:grid-cols-2 gap-4">
        <Link
          href="/grow"
          className="group rounded-2xl bg-brand-soft border border-line p-5 flex items-center justify-between gap-4 hover:border-line-strong transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0">
              <FootprintMark className="w-5 h-5" />
            </span>
            <div>
              <p className="font-semibold text-sm">Grow With Me</p>
              <p className="text-xs text-mute">Match tips &amp; products to your baby’s date</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all shrink-0" />
        </Link>

        <Link
          href="/checklist"
          className="group rounded-2xl bg-brand-soft border border-line p-5 flex items-center justify-between gap-4 hover:border-line-strong transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-surface text-brand-cta grid place-items-center shrink-0">
              <DaisyMark className="w-5 h-5" />
            </span>
            <div>
              <p className="font-semibold text-sm">Hospital Checklist</p>
              <p className="text-xs text-mute">Pack the newborn essentials in one tap</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-mute group-hover:text-brand-cta group-hover:translate-x-1 transition-all shrink-0" />
        </Link>
      </div>

      {/* Calm medical disclaimer */}
      <p className="mt-8 text-xs text-mute flex items-center gap-2 max-w-[65ch]">
        <Stethoscope className="w-4 h-4 shrink-0 text-brand-cta" />
        General care guidance informed by AAP and WHO recommendations—not medical advice. Always consult your pediatrician when unsure.
      </p>
    </div>
  );
}
