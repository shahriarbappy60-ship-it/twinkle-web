"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, HeartHandshake, Home, LayoutGrid, ShoppingBag } from "lucide-react";
import { useCatalogStore } from "@/store/useCatalogStore";
import { getValidCartEntries, useTwinkleStore } from "@/store/useTwinkleStore";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/shop", label: "Shop", icon: LayoutGrid },
  { href: "/care", label: "Care", icon: HeartHandshake },
  { href: "/gift-box", label: "Gift", icon: Gift },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const cart = useTwinkleStore((s) => s.cart);
  const products = useCatalogStore((s) => s.products);
  const drawerOpen = useTwinkleStore((s) => s.drawerOpen);
  const setDrawerOpen = useTwinkleStore((s) => s.setDrawerOpen);

  useEffect(() => setMounted(true), []);

  const count = mounted
    ? getValidCartEntries(cart, products).reduce((sum, it) => sum + it.qty, 0)
    : 0;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-[var(--bg-glass)] backdrop-blur-xl pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="grid grid-cols-5 h-16">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href ||
            (href === "/shop" && (pathname.startsWith("/product/") || pathname === "/saved")) ||
            (href === "/care" && pathname.startsWith("/care/"));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-[11px] font-semibold min-h-[44px] transition-colors",
                active ? "text-brand-cta" : "text-mute"
              )}
            >
              <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.2 : 1.75} />
              <span>{label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={`Open bag (${count} ${count === 1 ? "item" : "items"})`}
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold min-h-[44px] transition-colors cursor-pointer",
            drawerOpen ? "text-brand-cta" : "text-mute"
          )}
        >
          <span className="relative inline-flex">
            <ShoppingBag className="w-[20px] h-[20px]" strokeWidth={drawerOpen ? 2.2 : 1.75} />
            {count > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-cta text-brand-cta-ink text-[10px] font-bold grid place-items-center tabular-nums leading-none">
                {count}
              </span>
            )}
          </span>
          <span>Bag</span>
        </button>
      </div>
    </nav>
  );
}
