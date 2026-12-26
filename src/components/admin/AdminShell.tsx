"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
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
  const [status, setStatus] = useState<"checking" | "ok" | "unconfigured">("checking");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/me", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 503) {
          setStatus("unconfigured");
          return;
        }
        if (!res.ok) {
          router.replace("/admin/login");
          return;
        }
        setStatus("ok");
      })
      .catch(() => {
        if (!cancelled) router.replace("/admin/login");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  if (status === "checking") {
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-24 text-center text-sm text-mute">
        Checking admin session...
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
            as an encrypted secret in your Cloudflare Worker settings (Variables &amp; Secrets), then refresh this page.
          </p>
          <p className="text-xs text-mute">
            Optional: also add <code className="px-1 py-0.5 rounded bg-soft text-ink font-mono">SESSION_SECRET</code>{" "}
            for stronger cookie signing.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold mt-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1260px] mx-auto px-4 md:px-6 py-6 md:py-8">
      <div className="flex flex-col md:flex-row gap-6 md:gap-8">
        {/* Sidebar / Mobile nav */}
        <aside className="md:w-[220px] shrink-0">
          <div className="md:sticky md:top-24 rounded-3xl bg-surface border border-line p-3 shadow-[var(--shadow-xs)]">
            <div className="px-3 pt-2 pb-3 mb-2 border-b border-line flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/brand/twinkle-mark.png"
                  alt="Twinkle"
                  className="w-7 h-7 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display font-semibold text-sm leading-tight truncate">
                    Twinkle CMS
                  </p>
                  <p className="text-[10.5px] text-mute">Admin</p>
                </div>
              </div>
            </div>

            <nav aria-label="Admin navigation" className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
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
                    className={cn(
                      "flex items-center gap-2.5 px-3 h-10 rounded-2xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0",
                      active
                        ? "bg-brand-soft text-brand-cta"
                        : "text-mute hover:bg-soft hover:text-ink"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden md:flex flex-col gap-1 mt-3 pt-3 border-t border-line">
              <Link
                href="/"
                className="flex items-center gap-2.5 px-3 h-9 rounded-xl text-xs font-semibold text-mute hover:bg-soft hover:text-ink transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> View storefront
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2.5 px-3 h-9 rounded-xl text-xs font-semibold text-mute hover:bg-err/10 hover:text-err transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display font-semibold text-2xl md:text-3xl tracking-tight">
                {title}
              </h1>
              {subtitle && <p className="text-sm text-mute mt-0.5">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              {action}
              <button
                type="button"
                onClick={handleLogout}
                className="md:hidden h-9 px-3 rounded-full bg-soft text-xs font-semibold text-mute inline-flex items-center gap-1.5 cursor-pointer"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
