"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, Heart, HeartHandshake, Home, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/shop", label: "Shop", icon: LayoutGrid },
  { href: "/care", label: "Care", icon: HeartHandshake },
  { href: "/gift-box", label: "Gift", icon: Gift },
  { href: "/saved", label: "Saved", icon: Heart },
] as const;

export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-[var(--bg-glass)] backdrop-blur-xl pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="grid grid-cols-5 h-16">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href ||
            (href === "/shop" && pathname.startsWith("/product/")) ||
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
      </div>
    </nav>
  );
}
