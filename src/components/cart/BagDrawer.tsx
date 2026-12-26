"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { getValidCartEntries, useTwinkleStore } from "@/store/useTwinkleStore";
import { useCatalogStore } from "@/store/useCatalogStore";
import { Price } from "@/components/ui/price";

export function BagDrawer() {
  const [mounted, setMounted] = useState(false);
  const drawerOpen = useTwinkleStore((s) => s.drawerOpen);
  const setDrawerOpen = useTwinkleStore((s) => s.setDrawerOpen);
  const cart = useTwinkleStore((s) => s.cart);
  const giftNoteCart = useTwinkleStore((s) => s.giftNoteCart);
  const incrementKey = useTwinkleStore((s) => s.incrementKey);
  const decrementKey = useTwinkleStore((s) => s.decrementKey);
  const removeKey = useTwinkleStore((s) => s.removeKey);
  const freeDeliveryMin = useCatalogStore((s) => s.settings.free_delivery_min);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen, setDrawerOpen]);

  const items = mounted ? getValidCartEntries(cart) : [];
  const count = items.reduce((s, it) => s + it.qty, 0);
  const sub = items.reduce((s, it) => s + it.product.price * it.qty, 0);
  const remaining = Math.max(0, freeDeliveryMin - sub);
  const pct = freeDeliveryMin > 0 ? Math.min(100, Math.round((sub / freeDeliveryMin) * 100)) : 100;

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 bg-[#0e1220]/45 backdrop-blur-[3px]"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.32 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-[420px] bg-surface border-l border-line shadow-[var(--shadow-lg)] flex flex-col"
          >
            <div className="px-5 h-16 border-b border-line flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg">
                Bag{" "}
                {count > 0 && (
                  <span className="text-mute font-normal text-base tabular-nums">
                    ({count})
                  </span>
                )}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close bag"
                className="w-10 h-10 rounded-full hover:bg-soft grid place-items-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.8} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-16">
                  <span className="w-14 h-14 rounded-2xl bg-brand-soft text-brand-cta grid place-items-center">
                    <ShoppingBag className="w-6 h-6" strokeWidth={1.75} />
                  </span>
                  <p className="font-display font-semibold text-lg">Your bag is empty</p>
                  <Link
                    href="/shop"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-2 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center hover:bg-brand-cta-hover transition-colors"
                  >
                    Browse shop
                  </Link>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-2xl bg-brand-soft mb-4">
                    <p className="text-xs font-semibold text-ink">
                      {remaining === 0 ? (
                        "Free delivery unlocked"
                      ) : (
                        <>
                          Add <Price amount={remaining} /> for free delivery
                        </>
                      )}
                    </p>
                    <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/12 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-cta transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {giftNoteCart && (
                    <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-soft font-note text-lg text-ink border border-line">
                      “{giftNoteCart}”
                    </div>
                  )}

                  <ul className="divide-y divide-line">
                    {items.map((it) => (
                      <li key={it.key} className="py-3.5 flex gap-3.5">
                        <Link
                          href={`/product/${it.product.slug}`}
                          onClick={() => setDrawerOpen(false)}
                          className="w-[70px] h-[70px] rounded-2xl overflow-hidden bg-soft shrink-0"
                        >
                          <img
                            src={it.product.image}
                            alt={it.product.name}
                            className="w-full h-full object-cover art-img"
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/product/${it.product.slug}`}
                            onClick={() => setDrawerOpen(false)}
                            className="font-semibold text-sm leading-snug line-clamp-1 hover:text-brand-cta"
                          >
                            {it.product.name}
                          </Link>
                          {it.size && (
                            <p className="text-xs text-mute mt-0.5">{it.size}</p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="inline-flex items-center rounded-full bg-soft border border-line p-0.5">
                              <button
                                type="button"
                                onClick={() => decrementKey(it.key)}
                                aria-label={`Remove one ${it.product.name}`}
                                className="w-8 h-8 rounded-full grid place-items-center hover:bg-surface cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="min-w-6 text-center text-xs font-bold tabular-nums">
                                {it.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => incrementKey(it.key)}
                                aria-label={`Add one ${it.product.name}`}
                                className="w-8 h-8 rounded-full grid place-items-center hover:bg-surface cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <Price amount={it.product.price * it.qty} className="text-sm font-bold" />
                              <button
                                type="button"
                                onClick={() => removeKey(it.key)}
                                aria-label={`Delete ${it.product.name}`}
                                className="w-8 h-8 rounded-full grid place-items-center text-mute hover:text-err hover:bg-[var(--err-bg)] cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-5 border-t border-line bg-surface pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-mute">Subtotal</span>
                  <Price amount={sub} className="text-lg font-bold" />
                </div>
                <Link
                  href="/checkout"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full h-12 rounded-full bg-brand-cta text-brand-cta-ink font-semibold text-sm flex items-center justify-center hover:bg-brand-cta-hover transition-colors"
                >
                  Checkout
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
