"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { formatDhakaDate } from "@/lib/format";
import { cleanBusinessProfile, type BusinessProfileDisplay } from "@/lib/invoice";
import type { RevenueReportPayload } from "@/lib/revenue";
import { Price } from "@/components/ui/price";

interface RevenuePrintResponse extends RevenueReportPayload {
  business?: Partial<BusinessProfileDisplay> | null;
}

export default function AdminRevenuePrintPage() {
  const [report, setReport] = useState<RevenuePrintResponse | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [backHref, setBackHref] = useState("/admin/revenue");

  const loadPrint = useCallback(() => {
    const qs = typeof window !== "undefined" ? window.location.search.replace(/^\?/, "") : "";
    if (qs) setBackHref(`/admin/revenue?${qs}`);
    setState("loading");
    fetch(`/api/admin/revenue${qs ? `?${qs}` : ""}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.replace("/admin/login");
          return;
        }
        if (!res.ok) {
          setState("error");
          return;
        }
        const json = (await res.json()) as RevenuePrintResponse;
        setReport(json);
        setState("ready");
      })
      .catch(() => {
        setState("error");
      });
  }, []);

  useEffect(() => {
    void loadPrint();
  }, [loadPrint]);

  useEffect(() => {
    if (!report) return;
    const prev = document.title;
    const suffix =
      report.bounds.fromDate && report.bounds.toDate
        ? `${report.bounds.fromDate}-to-${report.bounds.toDate}`
        : report.bounds.range;
    document.title = `Twinkle-Revenue-${suffix}`;
    return () => {
      document.title = prev;
    };
  }, [report]);

  if (state === "loading") {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-20 text-center text-sm text-mute">
        Preparing revenue report...
      </div>
    );
  }

  if (state === "error" || !report) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-sm text-mute">Could not load this revenue report.</p>
        <Link
          href="/admin/revenue"
          className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center"
        >
          Back to revenue
        </Link>
      </div>
    );
  }

  const biz = cleanBusinessProfile(report.business);
  const s = report.summary;
  const generatedLabel = new Date(report.generatedAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });

  return (
    <div className="min-h-screen bg-bg print:bg-white py-6 px-3 sm:px-6 print:p-0">
      {/* Screen-only toolbar */}
      <div className="no-print max-w-[794px] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={backHref}
          className="h-10 px-4 rounded-full bg-surface border border-line text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-soft"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to revenue
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-cta-hover transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Download / Print PDF
        </button>
      </div>

      {/* A4 Sheet */}
      <article className="print-sheet max-w-[794px] mx-auto bg-white text-[#1b2238] border border-black/10 rounded-2xl shadow-[var(--shadow-sm)] p-5 sm:p-10 print:border-0 print:rounded-none print:shadow-none print:p-0 print:max-w-none space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#d8dfee]">
          <div className="flex items-start gap-3">
            <img
              src="/brand/twinkle-mark.png"
              alt="Twinkle"
              className="w-11 h-11 rounded-xl object-cover shrink-0 border border-black/10"
            />
            <div className="space-y-0.5 text-xs text-[#4a5572]">
              <p className="font-display font-semibold text-lg text-[#1b2238]">
                {biz.name || "Twinkle"}
              </p>
              {biz.address && <p className="whitespace-pre-line">{biz.address}</p>}
              {biz.phone && <p className="tabular-nums">Phone: {biz.phone}</p>}
              {biz.dbid && <p className="tabular-nums">DBID: {biz.dbid}</p>}
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#485b95]">
              Revenue Report
            </p>
            <p className="text-base font-bold text-[#1b2238]">{report.bounds.label}</p>
            <p className="text-[11px] text-[#58627e]">Generated: {generatedLabel} (BDT)</p>
          </div>
        </header>

        {/* Summary Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 break-inside-avoid">
          <div className="print-badge rounded-xl border border-[#d8dfee] bg-[#f8f9fc] p-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#58627e]">
              Total Sales
            </p>
            <p className="text-lg font-bold tabular-nums text-[#1b2238] mt-1">
              <Price amount={s.totalSales} />
            </p>
            <p className="text-[10.5px] text-[#58627e]">{s.countedOrders} counted orders</p>
          </div>
          <div className="print-badge rounded-xl border border-[#c8e4d5] bg-[#f0f9f4] p-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#266d50]">
              Collected (Paid)
            </p>
            <p className="text-lg font-bold tabular-nums text-[#1b2238] mt-1">
              <Price amount={s.collectedAmount} />
            </p>
            <p className="text-[10.5px] text-[#58627e]">Paid orders</p>
          </div>
          <div className="print-badge rounded-xl border border-[#eadcc0] bg-[#fcf9f2] p-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8a6518]">
              Due (Unpaid)
            </p>
            <p className="text-lg font-bold tabular-nums text-[#1b2238] mt-1">
              <Price amount={s.dueAmount} />
            </p>
            <p className="text-[10.5px] text-[#58627e]">Pending / COD</p>
          </div>
          <div className="print-badge rounded-xl border border-[#cfd6ea] bg-[#eef2fb] p-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#485b95]">
              {s.profitIncomplete ? "Est. Profit (incomplete)" : "Est. Profit"}
            </p>
            <p className="text-lg font-bold tabular-nums text-[#1b2238] mt-1">
              <Price amount={s.estimatedProfit} />
              {s.profitIncomplete && <span>*</span>}
            </p>
            <p className="text-[10.5px] text-[#58627e]">
              {s.profitIncomplete ? `${s.missingCostLines} line(s) missing cost` : "Subtotal − cost"}
            </p>
          </div>
        </section>

        {/* Payment Breakdown */}
        <section className="break-inside-avoid">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#58627e] mb-2">
            Payment Method Summary
          </h2>
          <table className="w-full text-xs border-collapse border border-[#d8dfee]">
            <thead>
              <tr className="bg-[#f1f4fa] text-[#4a5572]">
                <th className="text-left px-3 py-2 font-bold border-b border-[#d8dfee]">Method</th>
                <th className="text-right px-3 py-2 font-bold border-b border-[#d8dfee]">Orders</th>
                <th className="text-right px-3 py-2 font-bold border-b border-[#d8dfee]">Paid</th>
                <th className="text-right px-3 py-2 font-bold border-b border-[#d8dfee]">Due</th>
                <th className="text-right px-3 py-2 font-bold border-b border-[#d8dfee]">Total Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6ebf5]">
              {report.byPayment.map((row) => (
                <tr key={row.bucket}>
                  <td className="px-3 py-2 font-semibold">{row.bucket}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.orders}</td>
                  <td className="px-3 py-2 text-right tabular-nums"><Price amount={row.collected} /></td>
                  <td className="px-3 py-2 text-right tabular-nums"><Price amount={row.due} /></td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums"><Price amount={row.totalSales} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-[#58627e]">
            Product subtotal: <strong>৳{s.subtotalSales.toLocaleString("en-IN")}</strong> &middot;
            Delivery fees: <strong>৳{s.deliveryTotal.toLocaleString("en-IN")}</strong> &middot;
            Product cost: <strong>৳{s.productCost.toLocaleString("en-IN")}</strong> &middot;
            Excluded (cancelled/returned/refunded/failed): <strong>{s.excludedOrders}</strong> (৳{s.excludedTotal.toLocaleString("en-IN")})
          </p>
        </section>

        {/* Full Order Ledger */}
        <section className="overflow-x-auto">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#58627e] mb-2">
            Orders Detail ({report.orders.length})
          </h2>
          {report.orders.length === 0 ? (
            <p className="text-xs text-[#58627e] py-4">No orders in this period.</p>
          ) : (
            <table className="w-full text-[11.5px] border-collapse">
              <thead>
                <tr className="border-b-2 border-[#1b2238]/20 text-[10px] uppercase tracking-wider text-[#58627e]">
                  <th className="text-left py-2 pr-2 font-bold">Date</th>
                  <th className="text-left py-2 px-2 font-bold">Ref</th>
                  <th className="text-left py-2 px-2 font-bold">Customer</th>
                  <th className="text-left py-2 px-2 font-bold">Method</th>
                  <th className="text-left py-2 px-2 font-bold">Status</th>
                  <th className="text-right py-2 px-2 font-bold">Cost</th>
                  <th className="text-right py-2 px-2 font-bold">Profit</th>
                  <th className="text-right py-2 pl-2 font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6ebf5]">
                {report.orders.map((o) => (
                  <tr key={o.id} className="break-inside-avoid">
                    <td className="py-2 pr-2 whitespace-nowrap text-[#4a5572]">
                      {formatDhakaDate(o.createdAt)}
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap font-semibold tabular-nums">
                      {o.invoiceNo || `TW-${o.orderNo}`}
                    </td>
                    <td className="py-2 px-2">{o.customerName}</td>
                    <td className="py-2 px-2 whitespace-nowrap">{o.paymentBucket}</td>
                    <td className="py-2 px-2 whitespace-nowrap capitalize">
                      {o.excluded ? `${o.exclusionReason ?? o.status} (excl.)` : `${o.status} · ${o.paymentStatus}`}
                    </td>
                    <td className="py-2 px-2 text-right whitespace-nowrap tabular-nums text-[#4a5572]">
                      {o.excluded ? "—" : `৳${o.productCost.toLocaleString("en-IN")}`}
                    </td>
                    <td className="py-2 px-2 text-right whitespace-nowrap tabular-nums">
                      {o.excluded ? "—" : `৳${o.estProfit.toLocaleString("en-IN")}${o.profitIncomplete ? "*" : ""}`}
                    </td>
                    <td className="py-2 pl-2 text-right whitespace-nowrap font-bold tabular-nums">
                      <span className={o.excluded ? "line-through text-[#8a94ab]" : ""}>
                        ৳{o.total.toLocaleString("en-IN")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#1b2238]/20 font-bold text-xs">
                  <td colSpan={5} className="py-2.5 pr-2">
                    Grand Total (counted orders only: {s.countedOrders})
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    ৳{s.productCost.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    ৳{s.estimatedProfit.toLocaleString("en-IN")}
                    {s.profitIncomplete && <span>*</span>}
                  </td>
                  <td className="py-2.5 pl-2 text-right tabular-nums">
                    ৳{s.totalSales.toLocaleString("en-IN")}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </section>

        {s.missingCostLines > 0 && (
          <p className="text-[11px] text-[#58627e] italic border-t border-[#e6ebf5] pt-3">
            *Profit is incomplete: {s.missingCostLines} sold item line{s.missingCostLines === 1 ? " has" : "s have"} unit cost set to 0 at checkout; estimated profit is overstated until product unit costs are entered.
          </p>
        )}

        <footer className="pt-4 border-t border-[#e6ebf5] text-center text-[10.5px] text-[#58627e]">
          {biz.name || "Twinkle"} — Internal Revenue Report
        </footer>
      </article>
    </div>
  );
}
