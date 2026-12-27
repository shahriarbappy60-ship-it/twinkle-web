"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import { motion } from "framer-motion";
import { Menu, Moon, Search, ShoppingBag, Sun, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useCatalogStore } from "@/store/useCatalogStore";
import { getValidCartEntries, useTwinkleStore } from "@/store/useTwinkleStore";
import { cn } from "@/lib/cn";

const MOBILE_EXTRA_LINKS = [
  { href: "/grow", label: "Grow With Me" },
  { href: "/checklist", label: "Hospital Checklist" },
  { href: "/saved", label: "Saved items" },
  { href: "/track", label: "Track order" },
  { href: "/support", label: "Delivery & FAQ" },
] as const;

const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/care", label: "Care" },
  { href: "/gift-box", label: "Gift Box" },
  { href: "/grow", label: "Grow" },
  { href: "/checklist", label: "Checklist" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuDrawerRef = useRef<HTMLDivElement>(null);

  const cart = useTwinkleStore((s) => s.cart);
  const products = useCatalogStore((s) => s.products);
  const setDrawerOpen = useTwinkleStore((s) => s.setDrawerOpen);
  const setSearchOpen = useTwinkleStore((s) => s.setSearchOpen);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const triggerEl = menuTriggerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      } else if (e.key === "Tab" && menuDrawerRef.current) {
        const focusable = Array.from(
          menuDrawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
      const firstLink = menuDrawerRef.current?.querySelector<HTMLElement>("button, a[href]");
      firstLink?.focus();
    }, 20);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      triggerEl?.focus();
    };
  }, [mobileMenuOpen]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const count = mounted
    ? getValidCartEntries(cart, products).reduce((sum, it) => sum + it.qty, 0)
    : 0;
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-shadow duration-300 backdrop-blur-xl",
        "bg-[var(--bg-glass)] border-line pt-[env(safe-area-inset-top,0px)]",
        scrolled && "shadow-[var(--shadow-xs)]"
      )}
    >
      <div className="max-w-[1200px] mx-auto px-3 md:px-4 lg:px-6 h-16 flex items-center justify-between gap-2 lg:gap-3">
        <BrandLogo />

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-0.5 lg:gap-1 p-1 rounded-full bg-soft border border-line shrink-0"
        >
          {NAV_LINKS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href === "/shop" && pathname.startsWith("/product/")) ||
              (item.href === "/care" && pathname.startsWith("/care/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative px-2.5 lg:px-4 py-2 rounded-full text-[13px] lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0",
                  active ? "text-ink" : "text-mute hover:text-ink"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="desk-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-surface shadow-[var(--shadow-xs)]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-surface border border-line inline-flex items-center justify-center text-ink hover:border-line-strong transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-[18px] h-[18px] lg:w-[19px] lg:h-[19px]" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={
              mounted
                ? isDark
                  ? "Switch to light mode"
                  : "Switch to dark mode"
                : "Toggle color theme"
            }
            className="w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-surface border border-line inline-flex items-center justify-center text-ink hover:border-line-strong transition-colors cursor-pointer shrink-0"
          >
            {mounted ? (
              isDark ? (
                <Sun className="w-[18px] h-[18px] lg:w-[19px] lg:h-[19px]" strokeWidth={1.75} />
              ) : (
                <Moon className="w-[18px] h-[18px] lg:w-[19px] lg:h-[19px]" strokeWidth={1.75} />
              )
            ) : (
              <Moon className="w-[18px] h-[18px] lg:w-[19px] lg:h-[19px] opacity-60" strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open bag (${count} ${count === 1 ? "item" : "items"})`}
            className="hidden md:inline-flex h-10 lg:h-11 pl-3 pr-2 lg:pl-3.5 lg:pr-2.5 rounded-full bg-surface border border-line items-center gap-1.5 lg:gap-2 text-sm font-semibold text-ink hover:border-line-strong transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ShoppingBag className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
            <span className="hidden lg:inline">Bag</span>
            <span
              className={cn(
                "min-w-6 h-6 px-1.5 rounded-full text-xs font-bold grid place-items-center tabular-nums transition-colors",
                count > 0
                  ? "bg-brand-cta text-brand-cta-ink"
                  : "bg-soft text-mute"
              )}
            >
              {count}
            </span>
          </button>

          <button
            ref={menuTriggerRef}
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="md:hidden w-10 h-10 rounded-full bg-surface border border-line inline-flex items-center justify-center text-ink hover:border-line-strong transition-colors cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-[18px] h-[18px]" strokeWidth={1.75} /> : <Menu className="w-[18px] h-[18px]" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 top-16 z-30 bg-[#0e1220]/40 backdrop-blur-[2px]"
          />
          <nav
            ref={menuDrawerRef}
            aria-label="Mobile menu"
            className="relative z-40 bg-surface border-t border-line px-4 py-4 shadow-[var(--shadow-lg)] space-y-1"
          >
            {[...NAV_LINKS, ...MOBILE_EXTRA_LINKS].map((item) => {
              const active =
                pathname === item.href ||
                (item.href === "/shop" && pathname.startsWith("/product/")) ||
                (item.href === "/care" && pathname.startsWith("/care/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "min-h-11 px-4 rounded-2xl flex items-center text-sm font-semibold transition-colors",
                    active
                      ? "bg-brand-soft text-brand-cta"
                      : "text-ink hover:bg-soft"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
