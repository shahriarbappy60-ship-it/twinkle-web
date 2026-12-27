"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Gift, Printer, Square } from "lucide-react";
import { RIBBONS } from "@/data/products";
import { formatDhakaDate } from "@/lib/format";
import {
  cleanBusinessProfile,
  computeCodToCollect,
  type BusinessProfileDisplay,
} from "@/lib/invoice";
import type { AdminOrderDTO } from "@/lib/db";
import { Price } from "@/components/ui/price";

export function PackingSlipDocument({
  order,
  business,
  backHref = "/admin/orders",
}: {
  order: AdminOrderDTO;
  business?: Partial<BusinessProfileDisplay> | null;
  backHref?: string;
}) {
  const biz = cleanBusinessProfile(business);
  const displayRef = order.invoiceNo || `TW-${order.orderNo}`;
  const ribbonObj = order.giftRibbon
    ? RIBBONS.find((r) => r.id === order.giftRibbon)
    : undefined;
  const hasGiftItems = order.items.some((it) => it.isGift);
  const hasGiftBox = Boolean(hasGiftItems || ribbonObj || order.giftNote?.trim());
  const cod = computeCodToCollect({
    paymentMethod: order.pay,
    paymentStatus: order.paymentStatus,
    orderStatus: order.status,
    total: order.total,
  });
  const totalQty = order.items.reduce((s, it) => s + it.qty, 0);
  const orderDate = formatDhakaDate(order.createdAt);

  useEffect(() => {
    const prev = document.title;
    document.title = `SLIP-${displayRef}`;
    return () => {
      document.title = prev;
    };
  }, [displayRef]);

  return (
    <div className="min-h-screen bg-bg print:bg-white py-6 px-3 sm:px-6 print:p-0">
      {/* Screen-only toolbar */}
      <div className="no-print max-w-[794px] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={backHref}
          className="h-10 px-4 rounded-full bg-surface border border-line text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-soft"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to orders
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-cta-hover transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print packing slip
        </button>
      </div>

      {/* A4 Packing Slip */}
      <article className="print-sheet max-w-[794px] mx-auto bg-white text-[#1b2238] border border-black/10 rounded-2xl shadow-[var(--shadow-sm)] p-5 sm:p-10 print:border-0 print:rounded-none print:shadow-none print:p-0 print:max-w-none print:overflow-visible">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#1b2238]">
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
              {biz.email && <p>{biz.email}</p>}
              {biz.dbid && <p className="tabular-nums">DBID: {biz.dbid}</p>}
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#485b95]">
              Packing Slip
            </p>
            <p className="text-lg font-bold tabular-nums">{displayRef}</p>
            <p className="text-xs text-[#4a5572] tabular-nums">
              Order Ref: <strong className="text-[#1b2238]">TW-{order.orderNo}</strong> &middot; {orderDate}
            </p>
          </div>
        </header>

        {order.status === "cancelled" && (
          <div className="print-badge mt-4 rounded-xl border-2 border-[#c53030] bg-[#fdecec] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#c53030]">
            Cancelled order — do not pack or dispatch
          </div>
        )}

        {/* Recipient + COD Box */}
        <section className="grid sm:grid-cols-[1.25fr_0.9fr] gap-5 py-6 border-b border-[#d8dfee] items-stretch">
          <div className="rounded-xl border border-[#cfd6ea] p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#58627e]">
                Ship To
              </p>
              <span className="print-badge px-2 py-0.5 rounded-full bg-[#e8edf8] text-[#485b95] text-[10.5px] font-bold uppercase">
                {order.area === "in" ? "Inside Dhaka" : "Outside Dhaka"}
              </span>
            </div>
            <p className="text-base font-bold text-[#1b2238]">{order.name}</p>
            <p className="text-sm font-semibold tabular-nums text-[#1b2238]">{order.phone}</p>
            <p className="text-sm text-[#36415e] whitespace-pre-line leading-relaxed">
              {order.addr}
            </p>
          </div>

          <div
            className={
              cod.amount > 0
                ? "print-badge rounded-xl border-2 border-[#1b2238] bg-[#f8f9fc] p-4 flex flex-col justify-center"
                : "print-badge rounded-xl border border-[#cfd6ea] bg-[#f1f4fa] p-4 flex flex-col justify-center"
            }
          >
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#58627e]">
              {cod.isCod ? "COD Amount to Collect" : "Amount to Collect"}
            </p>
            <p className="text-3xl font-bold tabular-nums text-[#1b2238] mt-1">
              <Price amount={cod.amount} />
            </p>
            <p className="text-xs font-semibold text-[#36415e] mt-1">{cod.label}</p>
            {cod.note && <p className="text-[11px] text-[#58627e] mt-1">{cod.note}</p>}
          </div>
        </section>

        {/* Gift Box Alert */}
        {hasGiftBox && (
          <section className="break-inside-avoid mt-5 print-badge rounded-xl border-2 border-dashed border-[#485b95] bg-[#f1f4fa] p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#485b95] inline-flex items-center gap-1.5">
                <Gift className="w-4 h-4" />
                Gift Box Packaging Required
              </p>
              {ribbonObj && (
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#1b2238]">
                  <span
                    className="print-badge w-3.5 h-3.5 rounded-full border border-black/25 inline-block"
                    style={{ backgroundColor: ribbonObj.hex }}
                  />
                  Ribbon: {ribbonObj.label}
                </span>
              )}
            </div>
            {order.giftNote?.trim() && (
              <div className="pt-1 text-sm text-[#1b2238]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#58627e] block">
                  Gift Note
                </span>
                <p className="mt-0.5 whitespace-pre-line font-medium">“{order.giftNote.trim()}”</p>
              </div>
            )}
          </section>
        )}

        {/* Pack Checklist */}
        <section className="py-6 overflow-x-auto print:overflow-visible">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#58627e]">
              Items to Pack
            </p>
            <p className="text-xs font-semibold tabular-nums text-[#36415e]">
              Total units: {totalQty}
            </p>
          </div>

          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-[#1b2238]/20 text-[11px] uppercase tracking-wider text-[#58627e]">
                <th className="text-left py-2.5 pr-2 w-8 font-bold">Done</th>
                <th className="text-left py-2.5 pr-3 font-bold">Item</th>
                <th className="text-left py-2.5 px-2 font-bold whitespace-nowrap">Size</th>
                <th className="text-right py-2.5 pl-2 font-bold whitespace-nowrap">Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6ebf5]">
              {order.items.map((it, idx) => (
                <tr key={idx} className="break-inside-avoid">
                  <td className="py-3 pr-2 align-middle">
                    <Square className="w-4 h-4 text-[#485b95]" strokeWidth={1.8} />
                  </td>
                  <td className="py-3 pr-3 align-middle">
                    <span className="font-semibold text-[#1b2238]">{it.name}</span>
                    {it.isGift && (
                      <span className="print-badge ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#e8edf8] text-[#485b95] text-[10px] font-bold">
                        <Gift className="w-2.5 h-2.5" /> Gift Box
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-2 align-middle text-xs font-semibold text-[#36415e] whitespace-nowrap">
                    {it.size || "—"}
                  </td>
                  <td className="py-3 pl-2 align-middle text-right text-base font-bold tabular-nums whitespace-nowrap">
                    {it.qty}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Sign-off lines */}
        <footer className="break-inside-avoid mt-6 pt-5 border-t border-[#d8dfee] grid grid-cols-2 gap-8 text-xs text-[#58627e]">
          <div className="pt-8 border-b border-[#b9c3dc]">Packed by / Date</div>
          <div className="pt-8 border-b border-[#b9c3dc]">Handed to courier / Signature</div>
        </footer>
      </article>
    </div>
  );
}
