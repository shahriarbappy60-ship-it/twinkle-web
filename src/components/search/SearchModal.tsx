"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Search, X } from "lucide-react";
import { getTotalStock } from "@/lib/catalog-utils";
import { useCatalogStore } from "@/store/useCatalogStore";
import { CARE_TOPICS } from "@/data/care";
import { CareIcon } from "@/components/care/CareIcon";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { Price } from "@/components/ui/price";

export function SearchModal() {
  const open = useTwinkleStore((s) => s.searchOpen);
  const setOpen = useTwinkleStore((s) => s.setSearchOpen);
  const wish = useTwinkleStore((s) => s.wish);
  const products = useCatalogStore((s) => s.products);
  const loaded = useCatalogStore((s) => s.loaded);
  const wishCount = loaded
    ? wish.filter((id) => products.some((p) => p.id === id)).length
    : wish.length;
  const loading = useCatalogStore((s) => s.loading);
  const error = useCatalogStore((s) => s.error);
  const refresh = useCatalogStore((s) => s.refresh);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      } else if (e.key === "Tab" && open && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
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
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      setQuery("");
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = prevOverflow;
        previousFocusRef.current?.focus();
      };
    }
  }, [open]);

  const clean = query.trim().toLowerCase();
  const matches = loaded
    ? clean
      ? products
          .filter((p) =>
            `${p.name} ${p.category} ${p.material} ${p.description}`
              .toLowerCase()
              .includes(clean)
          )
          .slice(0, 8)
      : products.filter((p) => p.featured).slice(0, 4)
    : [];

  const careMatches = clean
    ? CARE_TOPICS.filter((t) =>
        `${t.title} ${t.subtitle} ${t.quickFacts.join(" ")} ${t.steps
          .map((s) => s.title + " " + s.detail)
          .join(" ")}`
          .toLowerCase()
          .includes(clean)
      ).slice(0, 3)
    : [];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 bg-[#0e1220]/45 backdrop-blur-[3px]"
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Search Twinkle"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-4 sm:top-24 left-1/2 -translate-x-1/2 z-50 w-[min(calc(100vw-32px),560px)] max-h-[calc(100dvh-2rem)] sm:max-h-[72vh] rounded-3xl bg-surface border border-line-strong shadow-[var(--shadow-lg)] overflow-hidden flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
              <Search className="w-[18px] h-[18px] text-mute shrink-0" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Twinkle..."
                className="flex-1 bg-transparent text-base sm:text-[15px] outline-none placeholder:text-mute"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="w-9 h-9 rounded-full hover:bg-soft grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-2">
              {!clean && (
                <Link
                  href="/saved"
                  onClick={() => setOpen(false)}
                  className="mb-1.5 flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-soft/70 hover:bg-brand-soft transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink">
                    <Heart className="w-4 h-4 text-blush-ink" />
                    Saved items
                  </span>
                  {wishCount > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-blush-soft text-blush-ink text-[11px] font-bold grid place-items-center tabular-nums">
                      {wishCount}
                    </span>
                  )}
                </Link>
              )}

              {careMatches.length > 0 && (
                <div className="mb-2">
                  <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-mute">
                    Care guides
                  </p>
                  {careMatches.map((t) => (
                    <Link
                      key={t.slug}
                      href={`/care/${t.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 p-2 rounded-2xl hover:bg-soft transition-colors"
                    >
                      <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
                        <CareIcon name={t.icon} className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{t.title}</p>
                        <p className="text-xs text-mute truncate">{t.subtitle}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-mute shrink-0">
                        {t.steps.length} steps
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {!loaded && error ? (
                <div className="text-center py-8 px-4">
                  <p className="text-sm font-semibold text-ink">
                    Live products could not be loaded.
                  </p>
                  <button
                    type="button"
                    onClick={() => void refresh()}
                    className="mt-3 h-9 px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : !loaded && loading ? (
                <p className="text-sm text-mute text-center py-8">Loading live products...</p>
              ) : matches.length === 0 && careMatches.length === 0 ? (
                <p className="text-sm text-mute text-center py-10">
                  {clean ? `No results for “${query}”` : "No featured items right now."}
                </p>
              ) : (
                matches.map((p) => {
                  const soldOut = getTotalStock(p) <= 0;
                  return (
                    <Link
                      key={p.id}
                      href={`/product/${encodeURIComponent(p.slug)}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 p-2 rounded-2xl hover:bg-soft transition-colors"
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        className="w-12 h-12 rounded-xl object-cover bg-soft shrink-0 art-img"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{p.name}</p>
                        <p className="text-xs text-mute">
                          {p.category}
                          {soldOut ? " · Sold out" : ""}
                        </p>
                      </div>
                      <Price amount={p.price} className="text-sm font-bold" />
                    </Link>
                  );
                })
              )}
              {clean && matches.length > 0 && (
                <Link
                  href={`/shop?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => setOpen(false)}
                  className="mt-1 mx-1 mb-1 h-10 rounded-xl bg-brand-soft text-brand-cta text-xs font-bold flex items-center justify-center"
                >
                  View all in Shop
                </Link>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
