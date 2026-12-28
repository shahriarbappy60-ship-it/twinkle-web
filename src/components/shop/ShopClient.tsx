"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES, type CategoryName } from "@/data/products";
import {
  CARE_SUBFILTERS,
  matchesCategorySubfilter,
  NUTRITION_SUBFILTERS,
} from "@/lib/catalog-utils";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { AGES } from "@/lib/format";
import { ProductGrid } from "./ProductGrid";
import { cn } from "@/lib/cn";

export function ShopClient() {
  const router = useRouter();
  const params = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const filterTriggerRef = useRef<HTMLButtonElement>(null);
  const filterDrawerRef = useRef<HTMLElement>(null);
  const wish = useTwinkleStore((s) => s.wish);
  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);
  const error = useCatalogStore((s) => s.error);
  const refresh = useCatalogStore((s) => s.refresh);
  const wishCount = loaded
    ? wish.filter((id) => products.some((p) => p.id === id)).length
    : wish.length;

  const cat = (params.get("c") || "") as CategoryName | "";
  const sub = params.get("sub") || "all";
  const rawAge = params.get("a") ?? "";
  const parsedAge = rawAge !== "" ? Number(rawAge) : NaN;
  const age =
    Number.isInteger(parsedAge) && parsedAge >= 0 && parsedAge < AGES.length
      ? String(parsedAge)
      : "";
  const sort = params.get("s") || "";
  const q = params.get("q") || "";
  const [searchDraft, setSearchDraft] = useState(q);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setSearchDraft(q);
  }, [q]);

  const effectiveQ = filterOpen ? searchDraft : q;

  const updateParams = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (!v) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace(`/shop${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [params, router]
  );

  useEffect(() => {
    if (!filterOpen || searchDraft === q) return;
    const timer = setTimeout(() => {
      updateParams({ q: searchDraft });
    }, 220);
    return () => clearTimeout(timer);
  }, [filterOpen, searchDraft, q, updateParams]);

  useEffect(() => {
    if (!filterOpen) return;
    const triggerEl = filterTriggerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFilterOpen(false);
      } else if (e.key === "Tab" && filterDrawerRef.current) {
        const focusable = Array.from(
          filterDrawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    const timer = setTimeout(() => {
      const closeBtn = filterDrawerRef.current?.querySelector<HTMLElement>("button:not([disabled])");
      closeBtn?.focus();
    }, 40);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      triggerEl?.focus();
    };
  }, [filterOpen]);

  const filtered = useMemo(() => {
    const clean = effectiveQ.trim().toLowerCase();
    let list = products.filter((p) => {
      if (cat && p.category !== cat) return false;
      if (cat && sub && sub !== "all" && !matchesCategorySubfilter(p, cat, sub)) return false;
      if (age !== "") {
        const a = Number(age);
        if (!(p.minAge <= a && p.maxAge >= a)) return false;
      }
      if (clean) {
        const hay = `${p.name} ${p.category} ${p.material} ${p.description}`.toLowerCase();
        if (!hay.includes(clean)) return false;
      }
      return true;
    });
    if (sort === "low") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "high") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, cat, sub, age, sort, effectiveQ]);

  const activeFilterCount = (age !== "" ? 1 : 0) + (sort ? 1 : 0) + (q ? 1 : 0);

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-10">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display font-semibold text-3xl md:text-4xl">Shop</h1>
          <p className="text-sm text-mute mt-1 tabular-nums">
            {loaded ? `${filtered.length} essentials` : error ? "Live catalog unavailable" : "Loading essentials..."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/saved"
            aria-label={`Saved items${mounted && wishCount > 0 ? ` (${wishCount})` : ""}`}
            className="h-11 px-3 rounded-full bg-surface border border-line-strong text-sm font-semibold inline-flex items-center gap-1.5 hover:border-brand-cta transition-colors"
          >
            <Heart className="w-4 h-4 text-blush-ink" />
            <span className="hidden sm:inline">Saved</span>
            {mounted && wishCount > 0 && (
              <span className="min-w-5 h-5 px-1 rounded-full bg-blush-soft text-blush-ink text-[11px] font-bold grid place-items-center tabular-nums">
                {wishCount}
              </span>
            )}
          </Link>

          <button
            ref={filterTriggerRef}
            type="button"
            onClick={() => setFilterOpen(true)}
            className="h-11 px-4 rounded-full bg-surface border border-line-strong text-sm font-semibold inline-flex items-center gap-2 hover:border-brand-cta transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filter
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-brand-cta text-brand-cta-ink text-[11px] font-bold grid place-items-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Single ultra-clean aisle strip */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar edge-fade pb-6 -mx-4 px-4 md:mx-0 md:px-0">
        <button
          type="button"
          onClick={() => updateParams({ c: "", sub: "" })}
          aria-pressed={!cat}
          className={cn(
            "h-10 px-4 rounded-full text-sm font-semibold shrink-0 transition-colors cursor-pointer border",
            !cat
              ? "bg-brand-cta text-brand-cta-ink border-transparent"
              : "bg-surface border-line text-ink-soft hover:border-line-strong"
          )}
        >
          All
        </button>
        {CATEGORIES.map((c) => {
          const active = cat === c.name;
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => updateParams({ c: active ? "" : c.name, sub: "" })}
              aria-pressed={active}
              className={cn(
                "h-10 px-4 rounded-full text-sm font-semibold shrink-0 transition-colors cursor-pointer border",
                active
                  ? "bg-brand-cta text-brand-cta-ink border-transparent"
                  : "bg-surface border-line text-ink-soft hover:border-line-strong"
              )}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {/* Compact sub-filters inside Care & Nutrition */}
      {(cat === "Care" || cat === "Nutrition") && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-5 -mt-2">
          {(cat === "Care" ? CARE_SUBFILTERS : NUTRITION_SUBFILTERS).map((item) => {
            const active = sub === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => updateParams({ sub: item.id === "all" ? "" : item.id })}
                aria-pressed={active}
                className={cn(
                  "h-8 px-3.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer border",
                  active
                    ? "bg-brand-soft text-brand-cta border-brand-cta/40"
                    : "bg-soft border-line text-mute hover:text-ink"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Active filter pills */}
      {(age !== "" || q || sort) && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {age !== "" && (
            <button
              type="button"
              onClick={() => updateParams({ a: "" })}
              className="h-8 px-3 rounded-full bg-brand-soft text-brand-cta text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {AGES[Number(age)]} <X className="w-3.5 h-3.5" />
            </button>
          )}
          {q && (
            <button
              type="button"
              onClick={() => updateParams({ q: "" })}
              className="h-8 px-3 rounded-full bg-brand-soft text-brand-cta text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              “{q}” <X className="w-3.5 h-3.5" />
            </button>
          )}
          {sort && (
            <button
              type="button"
              onClick={() => updateParams({ s: "" })}
              className="h-8 px-3 rounded-full bg-brand-soft text-brand-cta text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {sort === "low" ? "Price: low" : "Price: high"} <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => router.replace("/shop", { scroll: false })}
            className="text-xs font-semibold text-mute hover:text-ink underline ml-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {!loaded && error ? (
        <div className="rounded-3xl bg-surface border border-line p-12 text-center">
          <p className="font-display font-semibold text-xl">
            Could not load live prices and stock
          </p>
          <p className="text-sm text-mute mt-1.5">
            We do not display cached prices or stock when live store data is unavailable.
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : !loaded ? (
        <div className="rounded-3xl bg-surface border border-line p-12 text-center text-sm text-mute">
          Loading live store catalog...
        </div>
      ) : filtered.length > 0 ? (
        <ProductGrid products={filtered} />
      ) : (
        <div className="rounded-3xl bg-surface border border-line p-12 text-center">
          <p className="font-display font-semibold text-xl">
            {cat && !q && age === ""
              ? `${cat} coming soon`
              : "No matches"}
          </p>
          <p className="text-sm text-mute mt-1.5 max-w-[42ch] mx-auto">
            {cat === "Nutrition" && !q && age === ""
              ? "Verified food & nutrition items will appear here once approvals and stock are ready."
              : cat && !q && age === ""
                ? "New essentials are being added right now."
                : "Try adjusting your filters or search term."}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchDraft("");
              router.replace("/shop", { scroll: false });
            }}
            className="mt-4 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
          >
            Show all
          </button>
        </div>
      )}

      {/* Compact Filter Drawer */}
      <AnimatePresence>
        {filterOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFilterOpen(false)}
              className="fixed inset-0 z-50 bg-[#0e1220]/45 backdrop-blur-[3px]"
            />
            <motion.aside
              ref={filterDrawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Filter products"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-[360px] h-[100dvh] overflow-y-auto bg-surface border-l border-line shadow-[var(--shadow-lg)] p-5 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] flex flex-col gap-5 sm:gap-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-xl">Filter</h2>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="Close filter"
                  className="w-10 h-10 rounded-full hover:bg-soft grid place-items-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label htmlFor="filter-search" className="text-xs font-bold uppercase tracking-wider text-mute">
                  Search
                </label>
                <input
                  id="filter-search"
                  type="search"
                  value={searchDraft}
                  onChange={(e) => {
                    setSearchDraft(e.target.value);
                  }}
                  placeholder="cotton, towel, bunny..."
                  className="mt-2 w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-mute mb-2.5">
                  Age
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updateParams({ a: "" })}
                    className={cn(
                      "h-10 rounded-xl text-sm font-semibold border cursor-pointer",
                      age === ""
                        ? "bg-brand-cta text-brand-cta-ink border-transparent"
                        : "bg-soft border-line text-ink-soft"
                    )}
                  >
                    Any age
                  </button>
                  {AGES.map((lbl, i) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => updateParams({ a: age === String(i) ? "" : String(i) })}
                      className={cn(
                        "h-10 rounded-xl text-sm font-semibold border cursor-pointer",
                        age === String(i)
                          ? "bg-brand-cta text-brand-cta-ink border-transparent"
                          : "bg-soft border-line text-ink-soft"
                      )}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-mute mb-2.5">
                  Sort
                </p>
                <div className="space-y-2">
                  {[
                    ["", "Recommended"],
                    ["low", "Price: low to high"],
                    ["high", "Price: high to low"],
                  ].map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => updateParams({ s: v })}
                      className={cn(
                        "w-full h-11 px-4 rounded-xl text-sm font-semibold text-left border cursor-pointer",
                        sort === v
                          ? "bg-brand-soft border-brand-cta text-brand-cta"
                          : "bg-soft border-line text-ink-soft"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft("");
                    router.replace("/shop", { scroll: false });
                  }}
                  className="flex-1 h-12 rounded-full bg-soft text-sm font-semibold cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="flex-1 h-12 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
                >
                  Done ({filtered.length})
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
