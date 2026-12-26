"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { HOSPITAL_GROUPS } from "@/data/content";
import { getProductById } from "@/data/products";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { FREE_DELIVERY_MIN } from "@/lib/format";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

export default function ChecklistPage() {
  const [mounted, setMounted] = useState(false);
  const ticks = useTwinkleStore((s) => s.hospitalTicks);
  const toggleTick = useTwinkleStore((s) => s.toggleHospitalTick);
  const addHospitalSelected = useTwinkleStore((s) => s.addHospitalSelected);

  useEffect(() => setMounted(true), []);

  const allIds: number[] = HOSPITAL_GROUPS.flatMap((g) => [...g.ids]);
  const selectedIds = mounted ? ticks.filter((id) => allIds.includes(id)) : [];
  const pct = Math.round((selectedIds.length / allIds.length) * 100);
  const sub = selectedIds
    .map(getProductById)
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .reduce((s, p) => s + p.price, 0);

  return (
    <div className="max-w-[740px] mx-auto px-4 md:px-6 pt-8 pb-24 md:pb-12">
      <h1 className="font-display font-semibold text-3xl md:text-4xl">
        Hospital Checklist
      </h1>
      <p className="text-sm text-mute mt-1.5 mb-6">
        Untick anything you already have packed.
      </p>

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
                const p = getProductById(id);
                if (!p) return null;
                const on = selectedIds.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTick(id)}
                    aria-pressed={on}
                    className={cn(
                      "w-full flex items-center gap-3.5 p-2.5 pr-4 rounded-2xl border transition-colors text-left cursor-pointer",
                      on
                        ? "bg-surface border-line-strong"
                        : "bg-soft/60 border-transparent opacity-70"
                    )}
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
                      className="w-12 h-12 rounded-xl object-cover bg-soft shrink-0 art-img"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-mute truncate">{p.material}</p>
                    </div>
                    <Price amount={p.price} className="text-sm font-bold shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="sticky bottom-[calc(74px+env(safe-area-inset-bottom,0px))] md:bottom-5 mt-8 rounded-3xl bg-surface border border-line-strong shadow-[var(--shadow-lg)] p-4 flex items-center justify-between gap-4">
        <div>
          <Price amount={sub} className="text-lg font-bold" />
          <p className="text-xs text-mute">
            {sub >= FREE_DELIVERY_MIN ? "Free delivery" : "Below free threshold"}
          </p>
        </div>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => addHospitalSelected(selectedIds)}
          className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold disabled:opacity-40 cursor-pointer"
        >
          Add {selectedIds.length} items
        </button>
      </div>
    </div>
  );
}
