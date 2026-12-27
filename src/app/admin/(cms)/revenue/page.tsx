"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PaymentLogo } from "@/components/ui/payment-badges";
import { Price } from "@/components/ui/price";
import {
  formatRevenueCsv,
  type PaymentMethodBucket,
  type RevenueRangeKey,
  type RevenueReportPayload,
} from "@/lib/revenue";
import type { BusinessProfile } from "@/lib/db";
import { cn } from "@/lib/cn";

interface RevenueApiResponse extends RevenueReportPayload {
  business?: BusinessProfile;
}

const RANGE_OPTIONS: { key: RevenueRangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "month", label: "This month" },
  { key: "last_month", label: "Last month" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom" },
];

function bucketToPaymentLabel(bucket: PaymentMethodBucket): string | null {
  if (bucket === "COD") return "Cash on delivery";
  if (bucket === "bKash") return "bKash";
  if (bucket === "Nagad") return "Nagad";
  if (bucket === "Card") return "Card";
  return null;
}

function getTodayBdtYmd(): string {
  const bdt = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const y = bdt.getUTCFullYear();
  const m = String(bdt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bdt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function AdminRevenuePage() {
  const [range, setRange] = useState<RevenueRangeKey>("month");
  const [fromDate, setFromDate] = useState<string>(() => {
    const today = getTodayBdtYmd();
    return `${today.slice(0, 8)}01`;
  });
  const [toDate, setToDate] = useState<string>(() => getTodayBdtYmd());
  const [urlHydrated, setUrlHydrated] = useState(false);
  const [data, setData] = useState<RevenueApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const r = (params.get("range") ?? "").trim().toLowerCase();
    if (r === "today" || r === "7d" || r === "month" || r === "last_month" || r === "all" || r === "custom") {
      setRange(r);
    }
    const f = params.get("from") ?? "";
    const t = params.get("to") ?? "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(f)) setFromDate(f);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) setToDate(t);
    setUrlHydrated(true);
  }, []);

  const validCustomRange =
    range !== "custom" ||
    (/^\d{4}-\d{2}-\d{2}$/.test(fromDate) && /^\d{4}-\d{2}-\d{2}$/.test(toDate));

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    params.set("range", range);
    if (range === "custom" && fromDate && toDate) {
      params.set("from", fromDate);
      params.set("to", toDate);
    }
    return params.toString();
  }, [range, fromDate, toDate]);

  useEffect(() => {
    if (!urlHydrated) return;
    window.history.replaceState(null, "", `/admin/revenue?${queryString}`);
  }, [urlHydrated, queryString]);

  const loadRevenue = useCallback(async (signal?: AbortSignal) => {
    if (!urlHydrated) return;
    if (!validCustomRange) {
      setError("Select both start and end dates for custom range.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/revenue?${queryString}`, {
        cache: "no-store",
        signal,
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      if (!res.ok) throw new Error("Failed");
      const json = (await res.json()) as RevenueApiResponse;
      setData(json);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError("Could not load revenue summary. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [urlHydrated, validCustomRange, queryString]);

  useEffect(() => {
    const controller = new AbortController();
    void loadRevenue(controller.signal);
    return () => controller.abort();
  }, [loadRevenue]);

  const handleExportCsv = () => {
    if (!data) return;
    const csv = formatRevenueCsv(data);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (data.bounds.fromDate && data.bounds.toDate)
      ? `${data.bounds.fromDate}-to-${data.bounds.toDate}`
      : data.bounds.range;
    a.href = url;
    a.download = `twinkle-revenue-${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const s = data?.summary;
  const printHref = `/admin/revenue/print?${queryString}`;

  const kpiCards = [
    {
      label: "Total Sales",
      value: s ? `৳${s.totalSales.toLocaleString("en-IN")}` : "—",
      hint: s ? `${s.countedOrders} order${s.countedOrders === 1 ? "" : "s"}` : "",
      icon: TrendingUp,
      tone: "text-brand-cta bg-brand-soft",
    },
    {
      label: "Collected",
      value: s ? `৳${s.collectedAmount.toLocaleString("en-IN")}` : "—",
      hint: "",
      icon: CheckCircle2,
      tone: "text-ok bg-ok/10",
    },
    {
      label: "Due",
      value: s ? `৳${s.dueAmount.toLocaleString("en-IN")}` : "—",
      hint: "",
      icon: Clock,
      tone: "text-amber-600 dark:text-amber-400 bg-amber-500/12",
    },
    {
      label: s?.profitIncomplete ? "Est. Profit (incomplete)" : "Est. Profit",
      value: s ? `৳${s.estimatedProfit.toLocaleString("en-IN")}${s.profitIncomplete ? "*" : ""}` : "—",
      hint: s
        ? s.profitIncomplete
          ? `${s.missingCostLines} missing cost`
          : `Cost ৳${s.productCost.toLocaleString("en-IN")}`
        : "",
      icon: s?.profitIncomplete ? AlertCircle : Wallet,
      tone: s?.profitIncomplete
        ? "text-amber-600 dark:text-amber-400 bg-amber-500/12"
        : "text-brand-cta bg-brand-soft",
    },
  ];

  return (
    <AdminShell
      title="Revenue"
      subtitle={data?.bounds.label}
      action={
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!data || data.orders.length === 0}
            onClick={handleExportCsv}
            className="hidden sm:inline-flex h-10 px-3.5 rounded-full bg-surface border border-line text-xs font-semibold items-center gap-1.5 hover:bg-soft transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <Link
            href={printHref}
            className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-cta-hover transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5 shrink-0" />
            <span>PDF Report</span>
          </Link>
        </div>
      }
    >
      {/* Date Range Picker */}
      <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-3.5 sm:p-4 shadow-[var(--shadow-xs)] space-y-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRange(opt.key)}
              className={cn(
                "h-9 sm:h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors",
                range === opt.key
                  ? "bg-brand-cta text-brand-cta-ink"
                  : "bg-soft text-mute hover:text-ink"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {range === "custom" && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor="rev-from" className="block text-[10.5px] font-bold uppercase tracking-wider text-mute mb-1">
                From
              </label>
              <input
                id="rev-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
            <div>
              <label htmlFor="rev-to" className="block text-[10.5px] font-bold uppercase tracking-wider text-mute mb-1">
                To
              </label>
              <input
                id="rev-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
          </div>
        )}

        {/* Mobile CSV export button */}
        <div className="sm:hidden flex justify-end pt-1 border-t border-line">
          <button
            type="button"
            disabled={!data || data.orders.length === 0}
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-full bg-soft text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-err/10 border border-err/30 px-4 py-3 text-xs font-semibold text-err">
          {error}
        </div>
      )}

      {/* 4 Main Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="min-w-0 rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)]"
            >
              <span className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl grid place-items-center mb-2.5 sm:mb-3 ${c.tone}`}>
                <Icon className="w-4 h-4" />
              </span>
              <p className="text-[11.5px] sm:text-xs font-semibold text-mute truncate">{c.label}</p>
              <p className="font-display font-semibold text-xl sm:text-2xl mt-1 tabular-nums truncate">
                {c.value}
              </p>
              {c.hint && <p className="text-[10.5px] sm:text-[11px] text-mute mt-0.5 truncate">{c.hint}</p>}
            </div>
          );
        })}
      </div>

      {/* Missing unit cost notice */}
      {s && s.missingCostLines > 0 && (
        <div className="rounded-2xl bg-brand-soft border border-line px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
          <p className="flex items-center gap-2 text-ink min-w-0">
            <AlertCircle className="w-4 h-4 text-brand-cta shrink-0" />
            <span className="truncate">
              <strong>{s.missingCostLines}</strong> missing unit cost
            </span>
          </p>
          <Link href="/admin/products" className="font-bold text-brand-cta hover:underline whitespace-nowrap shrink-0">
            Update →
          </Link>
        </div>
      )}

      {/* Breakdown Strip + Payment Methods */}
      <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-4 sm:gap-6">
        <section className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)] space-y-3">
          <h2 className="font-display font-semibold text-base sm:text-lg">By payment method</h2>
          {loading && !data ? (
            <p className="text-xs text-mute py-6 text-center">Loading...</p>
          ) : (
            <ul className="divide-y divide-line">
              {(data?.byPayment ?? []).map((row) => {
                const pm = bucketToPaymentLabel(row.bucket);
                return (
                  <li key={row.bucket} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {pm ? (
                        <PaymentLogo method={pm} className="h-7 px-1.5" />
                      ) : (
                        <span className="h-7 px-2.5 rounded-md bg-soft text-[11px] font-bold grid place-items-center">
                          {row.bucket}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{row.bucket}</p>
                        <p className="text-[11px] text-mute tabular-nums">
                          {row.orders} order{row.orders === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <Price amount={row.totalSales} className="text-sm font-bold block" />
                      <p className="text-[10.5px] text-mute tabular-nums">
                        Paid <Price amount={row.collected} /> · Due <Price amount={row.due} />
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)] space-y-3">
          <h2 className="font-display font-semibold text-base sm:text-lg">Summary</h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-mute">Subtotal</span>
              <Price amount={s?.subtotalSales ?? 0} className="font-semibold" />
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-mute">Delivery</span>
              <Price amount={s?.deliveryTotal ?? 0} className="font-semibold" />
            </div>
            <div className="flex justify-between gap-3 pt-2 border-t border-line font-bold">
              <span>Total</span>
              <Price amount={s?.totalSales ?? 0} />
            </div>
            <div className="flex justify-between gap-3 text-xs pt-1">
              <span className="text-mute">Product cost</span>
              <Price amount={s?.productCost ?? 0} className="font-semibold" />
            </div>
            <div className="flex justify-between gap-3 pt-2 border-t border-line">
              <span className="font-bold">
                {s?.profitIncomplete
                  ? "Est. profit (Subtotal − cost, incomplete)"
                  : "Est. profit (Subtotal − cost)"}
              </span>
              <Price amount={s?.estimatedProfit ?? 0} className={cn("font-bold", s?.profitIncomplete ? "text-amber-600 dark:text-amber-400" : "text-brand-cta")} />
            </div>
            <div className="pt-2 border-t border-line grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-soft p-2">
                <p className="text-base font-bold tabular-nums">{s?.deliveredOrders ?? 0}</p>
                <p className="text-[10.5px] text-mute">Delivered</p>
              </div>
              <div className="rounded-xl bg-soft p-2">
                <p className="text-base font-bold tabular-nums">{s?.activeOrders ?? 0}</p>
                <p className="text-[10.5px] text-mute">In progress</p>
              </div>
              <div className="rounded-xl bg-soft p-2">
                <p className="text-base font-bold tabular-nums text-err">{s?.excludedOrders ?? 0}</p>
                <p className="text-[10.5px] text-mute">Excluded</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Order-by-Order Revenue Ledger */}
      <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line shadow-[var(--shadow-xs)] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-base sm:text-lg">
            Orders in this period
          </h2>
          <span className="text-xs text-mute tabular-nums">
            {data ? `${data.orders.length} total` : ""}
          </span>
        </div>

        {loading && !data ? (
          <p className="py-12 text-center text-sm text-mute">Loading revenue report...</p>
        ) : !data || data.orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-mute">No orders found in this date range.</p>
        ) : (
          <>
            {/* Mobile Cards */}
            <ul className="md:hidden divide-y divide-line">
              {data.orders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders?open=${o.id}`}
                    className="block p-3.5 space-y-1.5 hover:bg-soft/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold tabular-nums truncate">
                          {o.invoiceNo || `TW-${o.orderNo}`}
                        </p>
                        <p className="text-[11px] text-mute">
                          {new Date(o.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            timeZone: "Asia/Dhaka",
                          })}{" "}
                          · {o.paymentBucket}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <Price
                          amount={o.total}
                          className={cn(
                            "text-sm font-bold block",
                            o.excluded && "line-through text-mute"
                          )}
                        />
                        <span
                          className={cn(
                            "inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                            o.excluded
                              ? "bg-err/10 text-err"
                              : o.paymentStatus === "paid"
                                ? "bg-ok/10 text-ok"
                                : "bg-soft text-mute"
                          )}
                        >
                          {o.excluded ? o.exclusionReason ?? o.status : o.paymentStatus}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-ink-soft truncate">
                      {o.customerName} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-soft/70 text-[11px] uppercase tracking-wider text-mute border-b border-line">
                  <tr>
                    <th className="text-left px-4 py-3 font-bold">Date</th>
                    <th className="text-left px-3 py-3 font-bold">Ref</th>
                    <th className="text-left px-3 py-3 font-bold">Customer</th>
                    <th className="text-left px-3 py-3 font-bold">Method</th>
                    <th className="text-left px-3 py-3 font-bold">Payment</th>
                    <th className="text-right px-3 py-3 font-bold">Cost</th>
                    <th className="text-right px-3 py-3 font-bold">Profit</th>
                    <th className="text-right px-4 py-3 font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-soft/40 transition-colors">
                      <td className="px-4 py-3 text-xs text-mute whitespace-nowrap">
                        {new Date(o.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Dhaka",
                        })}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <Link
                          href={`/admin/orders?open=${o.id}`}
                          className="font-semibold text-brand-cta hover:underline tabular-nums"
                        >
                          {o.invoiceNo || `TW-${o.orderNo}`}
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium truncate max-w-[180px]">{o.customerName}</p>
                        <p className="text-[11px] text-mute tabular-nums">{o.phone}</p>
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap">{o.paymentBucket}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase",
                            o.excluded
                              ? "bg-err/10 text-err"
                              : o.paymentStatus === "paid"
                                ? "bg-ok/10 text-ok"
                                : "bg-soft text-mute"
                          )}
                        >
                          {o.excluded ? o.exclusionReason ?? o.status : o.paymentStatus}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right text-xs text-mute whitespace-nowrap tabular-nums">
                        {o.excluded ? "—" : `৳${o.productCost.toLocaleString("en-IN")}`}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-semibold whitespace-nowrap tabular-nums">
                        {o.excluded
                          ? "—"
                          : `৳${o.estProfit.toLocaleString("en-IN")}${o.profitIncomplete ? "*" : ""}`}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Price
                          amount={o.total}
                          className={cn("font-bold", o.excluded && "line-through text-mute")}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
