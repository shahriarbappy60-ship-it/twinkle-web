"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  Package,
  Plus,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

interface StatsPayload {
  stats: {
    totalProducts: number;
    activeProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    totalOrders: number;
    pendingOrders: number;
    totalRevenue: number;
    collectedRevenue?: number;
  };
  lowStock: { id: number; name: string; category: string; stock: number; price: number; image_url: string }[];
  recentOrders: {
    id: number;
    order_no: string;
    invoice_no?: string | null;
    customer_name: string;
    phone: string;
    status: string;
    total: number;
    created_at: string;
  }[];
}

const ORDER_BADGE_TONE: Record<string, string> = {
  pending: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  confirmed: "bg-brand-soft text-brand-cta",
  packed: "bg-brand-soft text-brand-cta",
  shipped: "bg-sky-500/14 text-sky-700 dark:text-sky-300",
  delivered: "bg-ok/12 text-ok",
  cancelled: "bg-err/12 text-err",
};

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Dhaka",
  });
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<StatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [todayLabel, setTodayLabel] = useState("");

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      })
    );
    let cancelled = false;
    fetch("/api/admin/stats", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return null;
        if (res.status === 401) {
          window.location.replace("/admin/login");
          return null;
        }
        if (!res.ok) throw new Error("Failed");
        return res.json() as Promise<StatsPayload>;
      })
      .then((json) => {
        if (!cancelled && json) setData(json);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load overview metrics.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalRev = data?.stats.totalRevenue ?? 0;
  const paidRev = data?.stats.collectedRevenue ?? 0;
  const paidPct = totalRev > 0 ? Math.min(100, Math.round((paidRev / totalRev) * 100)) : 0;
  const hiddenProducts = data ? Math.max(0, data.stats.totalProducts - data.stats.activeProducts) : 0;
  const recentOrders = data?.recentOrders.slice(0, 6) ?? [];
  const lowStock = data?.lowStock.slice(0, 6) ?? [];

  return (
    <AdminShell
      title="Overview"
      subtitle={todayLabel || undefined}
      action={
        <Link
          href="/admin/products?new=1"
          className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-cta-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" /> Add product
        </Link>
      }
    >
      {error && (
        <div className="rounded-2xl bg-err/10 border border-err/30 px-4 py-3 text-xs font-semibold text-err">
          {error}
        </div>
      )}

      {/* Compact High-Signal KPI Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <Link
          href="/admin/orders?status=pending"
          className="min-w-0 rounded-2xl bg-surface border border-line hover:border-brand-cta/50 p-4 sm:p-5 shadow-[var(--shadow-xs)] transition-all active:scale-[0.99] flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-mute truncate">Pending</span>
            <span className="w-8 h-8 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display font-semibold text-2xl sm:text-[1.75rem] leading-none tabular-nums">
              {data ? data.stats.pendingOrders : "—"}
            </p>
            <p className="mt-2 text-[11px] font-semibold flex items-center gap-1.5 text-mute">
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full shrink-0",
                  data && data.stats.pendingOrders > 0 ? "bg-amber-500" : "bg-ok"
                )}
              />
              <span className="truncate">
                {data
                  ? data.stats.pendingOrders > 0
                    ? `${data.stats.totalOrders} total`
                    : "All caught up"
                  : "—"}
              </span>
            </p>
          </div>
        </Link>

        <Link
          href="/admin/revenue?range=all"
          className="min-w-0 rounded-2xl bg-surface border border-line hover:border-ok/50 p-4 sm:p-5 shadow-[var(--shadow-xs)] transition-all active:scale-[0.99] flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-mute truncate">All-time revenue</span>
            <span className="w-8 h-8 rounded-xl bg-ok/12 text-ok grid place-items-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display font-semibold text-2xl sm:text-[1.75rem] leading-none tabular-nums truncate">
              {data ? `৳${totalRev.toLocaleString("en-IN")}` : "—"}
            </p>
            <div className="mt-2.5 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-soft overflow-hidden">
                <div
                  className="h-full rounded-full bg-ok transition-all duration-500"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
              <p className="text-[11px] font-medium text-mute tabular-nums truncate">
                {data ? `৳${paidRev.toLocaleString("en-IN")} paid · ${paidPct}%` : "—"}
              </p>
            </div>
          </div>
        </Link>

        <Link
          href="/admin/products?status=active"
          className="min-w-0 rounded-2xl bg-surface border border-line hover:border-brand-cta/50 p-4 sm:p-5 shadow-[var(--shadow-xs)] transition-all active:scale-[0.99] flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-mute truncate">Products</span>
            <span className="w-8 h-8 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display font-semibold text-2xl sm:text-[1.75rem] leading-none tabular-nums">
              {data ? data.stats.activeProducts : "—"}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-mute truncate">
              {data
                ? hiddenProducts > 0
                  ? `${hiddenProducts} hidden`
                  : "All live"
                : "—"}
            </p>
          </div>
        </Link>

        <Link
          href="/admin/products?status=low"
          className="min-w-0 rounded-2xl bg-surface border border-line hover:border-err/50 p-4 sm:p-5 shadow-[var(--shadow-xs)] transition-all active:scale-[0.99] flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-mute truncate">Low stock</span>
            <span className="w-8 h-8 rounded-xl bg-err/12 text-err grid place-items-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="font-display font-semibold text-2xl sm:text-[1.75rem] leading-none tabular-nums">
              {data ? data.stats.lowStockCount : "—"}
            </p>
            <p className="mt-2 text-[11px] font-semibold flex items-center gap-1.5 text-mute">
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full shrink-0",
                  data && data.stats.outOfStockCount > 0 ? "bg-err" : "bg-ok"
                )}
              />
              <span className="truncate">
                {data
                  ? data.stats.outOfStockCount > 0
                    ? `${data.stats.outOfStockCount} out`
                    : "In stock"
                  : "—"}
              </span>
            </p>
          </div>
        </Link>
      </div>

      {/* Equal-Height Bottom Panels */}
      <div className="grid lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        <section className="rounded-2xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)] flex flex-col h-full">
          <div className="flex items-center justify-between gap-2 pb-3 mb-1 border-b border-line">
            <h2 className="font-display font-semibold text-base sm:text-lg">Recent orders</h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-brand-cta hover:underline whitespace-nowrap"
            >
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="flex-1 grid place-items-center py-10 text-sm text-mute">
              Loading orders...
            </div>
          ) : error ? (
            <div className="flex-1 grid place-items-center py-10 text-sm text-err">
              Could not load recent orders.
            </div>
          ) : !data || recentOrders.length === 0 ? (
            <div className="flex-1 grid place-items-center py-10 text-sm text-mute">
              No orders yet.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {recentOrders.map((o) => {
                const badgeClass =
                  ORDER_BADGE_TONE[o.status] ?? "bg-soft text-mute";
                return (
                  <li key={o.id}>
                    <Link
                      href={`/admin/orders?open=${o.id}`}
                      className="w-full py-3 -mx-2 px-2 rounded-xl flex items-center justify-between gap-3 hover:bg-soft/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {o.customer_name}
                        </p>
                        <p className="text-[11px] font-mono text-mute tabular-nums truncate mt-0.5">
                          {o.invoice_no || `TW-${o.order_no}`}
                          {o.created_at ? ` · ${formatShortDate(o.created_at)}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <Price amount={o.total} className="text-sm font-bold block leading-tight" />
                          <span
                            className={cn(
                              "inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide",
                              badgeClass
                            )}
                          >
                            {o.status}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-mute/50 shrink-0" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)] flex flex-col h-full">
          <div className="flex items-center justify-between gap-2 pb-3 mb-1 border-b border-line">
            <h2 className="font-display font-semibold text-base sm:text-lg">Stock watch</h2>
            <Link
              href="/admin/products?status=low"
              className="text-xs font-semibold text-brand-cta hover:underline whitespace-nowrap"
            >
              Manage →
            </Link>
          </div>

          {loading ? (
            <div className="flex-1 grid place-items-center py-10 text-sm text-mute">
              Loading inventory...
            </div>
          ) : error ? (
            <div className="flex-1 grid place-items-center py-10 text-sm text-err">
              Could not load stock alerts.
            </div>
          ) : !data || lowStock.length === 0 ? (
            <div className="flex-1 grid place-items-center py-10 text-sm text-mute">
              All products stocked.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {lowStock.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/admin/products?edit=${p.id}`}
                    className="w-full py-2.5 -mx-2 px-2 rounded-xl flex items-center gap-3 hover:bg-soft/60 transition-colors"
                  >
                    <img
                      src={p.image_url}
                      alt={p.name}
                      onError={(e) => {
                        e.currentTarget.src = "/brand/twinkle-mark.png";
                      }}
                      className="w-10 h-10 rounded-xl object-cover bg-soft ring-1 ring-black/5 dark:ring-white/10 dark:brightness-95 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-[11px] text-mute truncate">{p.category}</p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums",
                        p.stock === 0
                          ? "bg-err/12 text-err"
                          : p.stock <= 5
                            ? "bg-amber-500/14 text-amber-700 dark:text-amber-300"
                            : "bg-soft text-mute"
                      )}
                    >
                      {p.stock === 0 ? "Out" : `${p.stock} left`}
                    </span>
                    <ChevronRight className="w-4 h-4 text-mute/50 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
