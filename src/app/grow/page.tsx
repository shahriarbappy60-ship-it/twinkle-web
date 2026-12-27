"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { CARE_TOPICS } from "@/data/care";
import { CareIcon } from "@/components/care/CareIcon";
import { STAGE_NOTES } from "@/data/content";
import { AGES } from "@/lib/format";
import { getAgeStage } from "@/lib/age";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { FootprintMark } from "@/components/ui/brand-marks";
import { cn } from "@/lib/cn";

function toCareAgeFilter(ageIdx: number): string {
  if (ageIdx <= 0) return "0";
  if (ageIdx === 1) return "1";
  if (ageIdx === 2) return "2";
  if (ageIdx <= 4) return "3";
  return "5";
}

export default function GrowPage() {
  const [mounted, setMounted] = useState(false);
  const dob = useTwinkleStore((s) => s.dob);
  const setDob = useTwinkleStore((s) => s.setDob);
  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);
  const error = useCatalogStore((s) => s.error);
  const refresh = useCatalogStore((s) => s.refresh);

  useEffect(() => setMounted(true), []);
  const stage = mounted && dob ? getAgeStage(dob) : null;
  const activeIdx =
    typeof stage === "number" ? (stage < 0 ? 0 : stage <= 5 ? stage : null) : null;

  const matched =
    activeIdx !== null && loaded
      ? products.filter((p) => p.minAge <= activeIdx && p.maxAge >= activeIdx)
      : [];

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-12">
      <div className="max-w-[700px] mx-auto">
        <h1 className="font-display font-semibold text-3xl md:text-4xl">
          Grow With Me
        </h1>
        <p className="text-sm text-mute mt-1.5 mb-6">
          Add a birth date or due date to match essentials.
        </p>

        <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)]">
          <input
            type="date"
            value={mounted ? dob : ""}
            min="2019-01-01"
            max="2030-12-31"
            onChange={(e) => setDob(e.target.value)}
            aria-label="Birth date or due date"
            className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
          />
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-mute">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Saved on this device only
            </span>
            {mounted && dob && (
              <button
                type="button"
                onClick={() => setDob("")}
                className="font-semibold text-ink underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {activeIdx !== null && (
            <>
              <div className="mt-6 grid grid-cols-3 sm:grid-cols-6 gap-3 sm:gap-1.5">
                {AGES.map((lbl, i) => (
                  <div
                    key={lbl}
                    className={cn(
                      "flex flex-col items-center gap-2 text-center",
                      i === activeIdx ? "text-ink font-bold" : "text-mute"
                    )}
                  >
                    <span
                      className={cn(
                        "w-8 h-8 rounded-full grid place-items-center transition-all",
                        i === activeIdx
                          ? "bg-brand-cta text-brand-cta-ink scale-110"
                          : i < activeIdx
                          ? "bg-brand-soft text-brand-cta"
                          : "bg-soft"
                      )}
                    >
                      {i === activeIdx ? (
                        <FootprintMark className="w-4 h-4" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      )}
                    </span>
                    <span className="text-[10.5px] leading-tight">{lbl}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 px-4 py-3 rounded-2xl bg-brand-soft text-sm text-ink">
                <strong className="mr-1">
                  {stage === -1 ? "Preparing for newborn:" : `${AGES[activeIdx]}:`}
                </strong>
                {STAGE_NOTES[activeIdx]}
              </p>
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-mute">
                    Care guides for this stage
                  </p>
                  <Link href="/care" className="text-xs font-semibold text-brand-cta inline-flex items-center gap-1 hover:underline">
                    All guides <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CARE_TOPICS.map((topic) => (
                    <Link
                      key={topic.slug}
                      href={`/care/${topic.slug}?a=${toCareAgeFilter(activeIdx)}`}
                      className="h-9 px-3 rounded-full bg-soft border border-line hover:border-brand-cta text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <CareIcon name={topic.icon} className="w-3.5 h-3.5 text-brand-cta" />
                      {topic.shortTitle}
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}

          {stage === "invalid" && (
            <p className="mt-3 text-sm font-semibold text-err">Enter a valid date.</p>
          )}
          {stage === 6 && (
            <p className="mt-4 px-4 py-3 rounded-2xl bg-soft text-sm text-mute">
              Twinkle covers ages newborn to under six years (0–5 years).
            </p>
          )}
        </div>
      </div>

      {activeIdx !== null && (
        <section className="mt-14">
          <h2 className="font-display font-semibold text-2xl mb-6">
            For {AGES[activeIdx]}
          </h2>
          {!loaded && error ? (
            <div className="rounded-3xl bg-surface border border-line p-8 text-center">
              <p className="text-sm font-semibold text-ink">
                Could not load live age-matched essentials.
              </p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="mt-3 h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : !loaded ? (
            <p className="text-sm text-mute">Loading live products...</p>
          ) : matched.length > 0 ? (
            <ProductGrid products={matched} />
          ) : (
            <p className="text-sm text-mute">No essentials listed for this stage yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
