"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  Package,
  Plus,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Price } from "@/components/ui/price";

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

export default function AdminOverviewPage() {
  const [data, setData] = useState<StatsPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/stats", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed");
        return res.json() as Promise<StatsPayload>;
      })
      .then(setData)
      .catch(() => setError("Could not load overview metrics."));
  }, []);

  const cards = [
    {
      label: "Pending Orders",
      value: data ? String(data.stats.pendingOrders) : "—",
      hint: data ? `${data.stats.totalOrders} total` : "",
      href: "/admin/orders?status=pending",
      icon: ShoppingBag,
      tone: "text-brand-cta bg-brand-soft",
    },
    {
      label: "Revenue",
      value: data ? `৳${data.stats.totalRevenue.toLocaleString("en-IN")}` : "—",
      hint: data
        ? `Paid: ৳${(data.stats.collectedRevenue ?? 0).toLocaleString("en-IN")}`
        : "Excl. cancelled/refunded",
      href: "/admin/revenue",
      icon: TrendingUp,
      tone: "text-ok bg-ok/10",
    },
    {
      label: "Active Products",
      value: data ? String(data.stats.activeProducts) : "—",
      hint: data ? `${data.stats.totalProducts} total in D1` : "",
      href: "/admin/products?status=active",
      icon: Package,
      tone: "text-brand-cta bg-brand-soft",
    },
    {
      label: "Low Stock (≤5)",
      value: data ? String(data.stats.lowStockCount) : "—",
      hint: data ? `${data.stats.outOfStockCount} out of stock` : "",
      href: "/admin/products?status=low",
      icon: AlertTriangle,
      tone: "text-err bg-err/10",
    },
  ];

  return (
    <AdminShell
      title="Overview"
      subtitle="Tap any card to open its view or report"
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="group min-w-0 rounded-2xl sm:rounded-3xl bg-surface border border-line hover:border-brand-cta/50 p-4 sm:p-5 shadow-[var(--shadow-xs)] transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-brand-cta"
            >
              <div className="flex items-start justify-between gap-2 mb-2.5 sm:mb-3">
                <span className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl grid place-items-center shrink-0 ${c.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-mute/60 group-hover:text-brand-cta transition-colors shrink-0" />
              </div>
              <p className="text-[11.5px] sm:text-xs font-semibold text-mute truncate">{c.label}</p>
              <p className="font-display font-semibold text-xl sm:text-2xl mt-1 tabular-nums truncate">
                {c.value}
              </p>
              {c.hint && <p className="text-[10.5px] sm:text-[11px] text-mute mt-0.5 truncate">{c.hint}</p>}
            </Link>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 sm:gap-6">
        <section className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)]">
          <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
            <h2 className="font-display font-semibold text-base sm:text-lg">Recent orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-brand-cta hover:underline whitespace-nowrap">
              View all →
            </Link>
          </div>
          {!data || data.recentOrders.length === 0 ? (
            <p className="text-sm text-mute py-8 text-center">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders?open=${o.id}`}
                    className="py-3 -mx-2 px-2 rounded-2xl flex items-center justify-between gap-3 hover:bg-soft/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {o.invoice_no ? `${o.invoice_no} · ` : `TW-${o.order_no} · `}
                        {o.customer_name}
                      </p>
                      <p className="text-xs text-mute tabular-nums truncate">{o.phone}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <Price amount={o.total} className="text-sm font-bold block" />
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-soft text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wide text-mute">
                          {o.status}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-mute/60 shrink-0" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)]">
          <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
            <h2 className="font-display font-semibold text-base sm:text-lg">Stock watch</h2>
            <Link href="/admin/products?status=low" className="text-xs font-semibold text-brand-cta hover:underline whitespace-nowrap">
              Manage →
            </Link>
          </div>
          {!data || data.lowStock.length === 0 ? (
            <p className="text-sm text-mute py-8 text-center">All products are well stocked.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.lowStock.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/admin/products?edit=${p.id}`}
                    className="py-2.5 -mx-2 px-2 rounded-2xl flex items-center gap-3 hover:bg-soft/60 transition-colors"
                  >
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="w-10 h-10 rounded-xl object-cover bg-soft shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-mute truncate">{p.category}</p>
                    </div>
                    <span
                      className={
                        p.stock === 0
                          ? "shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-err/10 text-err text-xs font-bold tabular-nums"
                          : p.stock <= 5
                            ? "shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-err/10 text-err text-xs font-bold tabular-nums"
                            : "shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-soft text-ink text-xs font-bold tabular-nums"
                      }
                    >
                      {p.stock} left
                    </span>
                    <ChevronRight className="w-4 h-4 text-mute/60 shrink-0" />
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
