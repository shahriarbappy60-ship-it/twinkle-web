"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Settings,
  ShoppingBag,
  Sun,
  TrendingUp,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/revenue", label: "Revenue", icon: TrendingUp },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [status, setStatus] = useState<"checking" | "ok" | "unconfigured" | "network_error">("checking");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const verifySession = (resetOnCheck = false) => {
      if (resetOnCheck) setStatus("checking");
      fetch("/api/admin/me", { cache: "no-store" })
        .then(async (res) => {
          if (cancelled) return;
          if (res.status === 503) {
            setStatus("unconfigured");
            return;
          }
          if (res.status === 401 || res.status === 403) {
            window.location.replace("/admin/login");
            return;
          }
          if (!res.ok) {
            setStatus("network_error");
            return;
          }
          setStatus("ok");
        })
        .catch(() => {
          if (!cancelled) {
            setStatus("network_error");
          }
        });
    };

    verifySession(false);
    const onPageShow = (e: PageTransitionEvent) => {
      verifySession(e.persisted);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // Proceed to login even if offline
    }
    window.location.replace("/admin/login");
  };

  const isDark = mounted && resolvedTheme === "dark";
  const toggleTheme = () => setTheme(isDark ? "light" : "dark");

  if (status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 text-sm text-mute">
        Loading...
      </div>
    );
  }

  if (status === "network_error") {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-16">
        <div className="rounded-3xl bg-surface border border-line p-7 shadow-[var(--shadow-sm)] space-y-3">
          <h1 className="font-display font-semibold text-2xl">Connection issue</h1>
          <p className="text-sm text-mute leading-relaxed">
            Could not verify your admin session. Check your internet connection and retry.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (status === "unconfigured") {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-16">
        <div className="rounded-3xl bg-surface border border-line p-7 shadow-[var(--shadow-sm)] space-y-3">
          <h1 className="font-display font-semibold text-2xl">Setup required</h1>
          <p className="text-sm text-mute leading-relaxed">
            Set <code className="px-1.5 py-0.5 rounded bg-soft text-ink text-xs font-mono">ADMIN_PASSWORD</code>{" "}
            and <code className="px-1.5 py-0.5 rounded bg-soft text-ink text-xs font-mono">SESSION_SECRET</code>{" "}
            (32+ characters) in your Worker secrets, then refresh this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-bg">
      {/* Mobile sticky top bar */}
      <header className="no-print md:hidden sticky top-0 z-30 h-14 px-4 bg-bg/92 backdrop-blur-md border-b border-line flex items-center justify-between gap-2">
        <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/brand/twinkle-mark.png"
            alt="Twinkle"
            className="w-8 h-8 rounded-xl object-cover shrink-0 shadow-[var(--shadow-xs)]"
          />
          <p className="font-display font-semibold text-base leading-tight truncate">
            Twinkle
          </p>
        </Link>
        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View store"
            className="w-9 h-9 rounded-full bg-surface border border-line grid place-items-center text-ink hover:border-line-strong transition-colors"
          >
            <ExternalLink className="w-4 h-4" strokeWidth={1.8} />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle color theme"}
            className="w-9 h-9 rounded-full bg-surface border border-line grid place-items-center text-ink hover:border-line-strong transition-colors cursor-pointer"
          >
            {isDark ? (
              <Sun className="w-4 h-4" strokeWidth={1.8} />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.8} />
            )}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="h-9 px-3 rounded-full bg-[var(--err-bg)] border border-err/20 text-xs font-semibold text-err hover:bg-err/20 hover:border-err/30 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            aria-label="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </header>

      {/* Desktop full-height docked sidebar */}
      <aside className="no-print hidden md:flex md:flex-col md:w-[232px] lg:w-[248px] shrink-0 md:sticky md:top-0 md:h-screen bg-surface border-r border-line">
        <div className="h-16 px-5 border-b border-line flex items-center gap-2.5 shrink-0">
          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand/twinkle-mark.png"
              alt="Twinkle"
              className="w-8 h-8 rounded-xl object-cover shrink-0 shadow-[var(--shadow-xs)]"
            />
            <span className="font-display font-semibold text-lg leading-none truncate">
              Twinkle
            </span>
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 px-3.5 h-10 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0",
                  active
                    ? "bg-brand-soft text-brand-cta"
                    : "text-mute hover:bg-soft hover:text-ink"
                )}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.1 : 1.75} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto p-3 border-t border-line flex flex-col gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle color theme"}
            className="flex items-center justify-between gap-2.5 px-3.5 h-10 rounded-xl text-sm font-semibold text-mute hover:bg-soft hover:text-ink transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-3">
              {isDark ? (
                <Sun className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} />
              ) : (
                <Moon className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} />
              )}
              <span>{mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"}</span>
            </span>
          </button>

          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3.5 h-10 rounded-xl text-sm font-semibold text-mute hover:bg-soft hover:text-ink transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} />
            View store
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 px-3.5 h-10 rounded-xl bg-[var(--err-bg)] border border-err/20 text-sm font-semibold text-err hover:bg-err/20 hover:border-err/30 transition-colors text-left cursor-pointer"
          >
            <LogOut className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main full-width workspace */}
      <main className="flex-1 min-w-0">
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-7 lg:px-10 pt-5 md:pt-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-10 space-y-5 md:space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display font-semibold text-2xl md:text-[1.75rem] tracking-tight leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-mute mt-0.5 leading-snug truncate">
                  {subtitle}
                </p>
              )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>

          {children}
        </div>
      </main>

      {/* Mobile fixed bottom navigation */}
      <nav
        aria-label="Admin mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-bg/92 backdrop-blur-md border-t border-line pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[62px]">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition-colors px-0.5",
                  active ? "text-brand-cta" : "text-mute hover:text-ink"
                )}
              >
                <span
                  className={cn(
                    "w-9 h-7 rounded-full grid place-items-center transition-colors",
                    active ? "bg-brand-soft" : "bg-transparent"
                  )}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span className="leading-none truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
