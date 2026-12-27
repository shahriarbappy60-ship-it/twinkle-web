"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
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
    const verifySession = () => {
      fetch("/api/admin/me", { cache: "no-store" })
        .then(async (res) => {
          if (cancelled) return;
          if (res.status === 503) {
            setStatus("unconfigured");
            return;
          }
          if (!res.ok) {
            setStatus("checking");
            router.replace("/admin/login");
            return;
          }
          setStatus("ok");
        })
        .catch(() => {
          if (!cancelled) {
            setStatus("checking");
            router.replace("/admin/login");
          }
        });
    };

    verifySession();
    const onPageShow = () => verifySession();
    window.addEventListener("pageshow", onPageShow);
    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", onPageShow);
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
            and <code className="px-1.5 py-0.5 rounded bg-soft text-ink text-xs font-mono">SESSION_SECRET</code>{" "}
            (32+ characters) in your Worker secrets, then refresh this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1260px] mx-auto px-4 md:px-6 py-6 md:py-8">
      <div className="flex flex-col md:flex-row gap-6 md:gap-8">
        <aside className="md:w-[220px] shrink-0">
          <div className="md:sticky md:top-8 rounded-3xl bg-surface border border-line p-3 shadow-[var(--shadow-xs)]">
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
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </div>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
