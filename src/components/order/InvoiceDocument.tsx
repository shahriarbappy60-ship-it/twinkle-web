"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Gift, ShieldCheck } from "lucide-react";
import { RIBBONS } from "@/data/products";
import {
  cleanBusinessProfile,
  computeInvoicePaymentSummary,
  type BusinessProfileDisplay,
} from "@/lib/invoice";
import { PaymentLogo } from "@/components/ui/payment-badges";
import { Price } from "@/components/ui/price";

export interface InvoiceLineItem {
  name: string;
  size: string;
  qty: number;
  price: number;
  isGift?: boolean;
}

export interface InvoiceData {
  invoiceNo?: string;
  orderNo: string;
  date: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  area: "in" | "out";
  items: InvoiceLineItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  giftRibbon?: string;
  giftNote?: string;
}

const STAMP_STYLES = {
  paid: "bg-[#e7f4ee] text-[#1c5e43] border-[#a8d8c2]",
  due: "bg-[#fff4e5] text-[#9a4d06] border-[#f2cf9b]",
  partial: "bg-[#fef7e0] text-[#8a5308] border-[#ecd18d]",
  muted: "bg-[#f1f4fa] text-[#4a5572] border-[#d3dceb]",
} as const;

const DUE_BOX_STYLES = {
  paid: "bg-[#e7f4ee] border-[#a8d8c2] text-[#1c5e43]",
  due: "bg-[#fff4e5] border-[#f2cf9b] text-[#9a4d06]",
  partial: "bg-[#fef7e0] border-[#ecd18d] text-[#8a5308]",
  muted: "bg-[#f1f4fa] border-[#d3dceb] text-[#4a5572]",
} as const;

export function InvoiceDocument({
  invoice,
  business,
  backHref,
  backLabel = "Back",
  maskedNotice = false,
}: {
  invoice: InvoiceData;
  business?: Partial<BusinessProfileDisplay> | null;
  backHref: string;
  backLabel?: string;
  maskedNotice?: boolean;
}) {
  const biz = cleanBusinessProfile(business);
  const displayInvoiceNo = invoice.invoiceNo || `TW-${invoice.orderNo}`;
  const ribbonObj = invoice.giftRibbon
    ? RIBBONS.find((r) => r.id === invoice.giftRibbon)
    : undefined;
  const hasGiftSection = Boolean(ribbonObj || invoice.giftNote?.trim());
  const paySummary = computeInvoicePaymentSummary({
    paymentMethod: invoice.paymentMethod,
    paymentStatus: invoice.paymentStatus,
    orderStatus: invoice.status,
    total: invoice.total,
  });
  const totalQty = invoice.items.reduce((sum, it) => sum + it.qty, 0);
  const dueLabel =
    paySummary.dueAmount === null
      ? "Balance Due"
      : paySummary.dueAmount > 0 && paySummary.stampLabel === "DUE · COD"
        ? "Due on Delivery"
        : "Balance Due";

  // Set document title so browser "Save as PDF" suggests TW-INV-XXXXXX.pdf
  useEffect(() => {
    const prevTitle = document.title;
    document.title = displayInvoiceNo;
    return () => {
      document.title = prevTitle;
    };
  }, [displayInvoiceNo]);

  return (
    <div className="min-h-screen bg-bg print:bg-white pb-28 sm:pb-10 pt-3 sm:py-6 px-3 sm:px-6 print:p-0">
      {/* Screen-only toolbar (clean compact header on mobile; full toolbar on desktop) */}
      <div className="no-print sticky top-2 z-20 max-w-[794px] mx-auto mb-3 sm:mb-4 flex items-center justify-between gap-2 bg-[var(--bg-glass)] sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none px-2 py-2 sm:p-0 rounded-full border border-line sm:border-0 shadow-[var(--shadow-xs)] sm:shadow-none">
        <Link
          href={backHref}
          className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-surface border border-line text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-soft transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-[140px] sm:max-w-none">{backLabel}</span>
        </Link>

        {/* Mobile compact invoice reference */}
        <span className="sm:hidden text-[11px] font-bold font-mono text-mute pr-2 tabular-nums truncate">
          {displayInvoiceNo}
        </span>

        {/* Desktop toolbar download button */}
        <div className="hidden sm:flex items-center gap-3">
          <span className="text-xs text-mute">
            Choose <strong className="text-ink">Save as PDF</strong> in print dialog
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-cta-hover transition-colors shadow-[var(--shadow-xs)] cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4 shrink-0" />
            Download PDF
          </button>
        </div>
      </div>

      {/* Subtle mobile PDF tip */}
      <p className="no-print sm:hidden max-w-[794px] mx-auto text-center text-[11px] text-mute mb-3 px-2">
        Tap <strong className="text-ink">Download PDF</strong> and select{" "}
        <strong className="text-ink">Save as PDF</strong> to keep a clean A4 copy.
      </p>

      {/* A4 Sheet (also crisp mobile card view) */}
      <article className="print-sheet max-w-[794px] mx-auto bg-white text-[#1b2238] border border-[#dce3f0] rounded-2xl overflow-hidden print:overflow-visible shadow-[var(--shadow-sm)] print:border-0 print:rounded-none print:shadow-none print:max-w-none">
        {/* Top brand accent stripe */}
        <div
          className="print-badge h-2 w-full"
          style={{
            background: "linear-gradient(90deg, #485B95 0%, #677DB9 62%, #8FA4DC 100%)",
          }}
        />

        <div className="p-4 sm:p-10 print:p-0">
          {/* Header */}
          <header className="pb-5 sm:pb-6 border-b border-[#dde3f0] space-y-4 sm:space-y-0 sm:flex sm:items-start sm:justify-between sm:gap-6 print:flex print:items-start print:justify-between print:gap-6 print:space-y-0">
            <div className="flex items-start gap-3">
              <img
                src="/brand/twinkle-mark.png"
                alt="Twinkle"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 border border-[#dce3f0] bg-[#657dbb]"
              />
              <div className="min-w-0 space-y-0.5 leading-snug">
                <p className="font-display font-semibold text-xl sm:text-2xl leading-none tracking-[-0.015em] text-[#1b2238]">
                  {biz.name || "Twinkle"}
                </p>
                <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.09em] text-[#677db9] pt-0.5">
                  Where Love Begins
                </p>
                {biz.address && (
                  <p className="text-[11.5px] sm:text-xs text-[#4a5572] whitespace-pre-line pt-1 max-w-[260px]">
                    {biz.address}
                  </p>
                )}
                {biz.phone && (
                  <p className="text-[11.5px] sm:text-xs text-[#4a5572] tabular-nums">
                    Phone: {biz.phone}
                  </p>
                )}
                {biz.email && (
                  <p className="text-[11.5px] sm:text-xs text-[#4a5572]">{biz.email}</p>
                )}
                {biz.dbid && (
                  <p className="text-[11.5px] sm:text-xs text-[#4a5572] tabular-nums">
                    DBID: {biz.dbid}
                  </p>
                )}
              </div>
            </div>

            {/* Mobile invoice identity row / Desktop + Print right column */}
            <div className="rounded-xl bg-[#f7f9fc] border border-[#e3e9f4] p-3.5 sm:p-0 sm:bg-transparent sm:border-0 sm:rounded-none print:p-0 print:bg-transparent print:border-0 print:rounded-none sm:text-right print:text-right space-y-1.5 sm:space-y-2">
              <div className="flex items-center justify-between sm:justify-end print:justify-end gap-2.5">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] text-[#485b95]">
                  Invoice
                </p>
                <span
                  className={`print-badge inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[10.5px] font-bold uppercase tracking-[0.07em] ${STAMP_STYLES[paySummary.tone]}`}
                >
                  {paySummary.stampLabel}
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums text-[#1b2238]">
                {displayInvoiceNo}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 sm:block print:block text-[11.5px] sm:text-xs text-[#4a5572] sm:space-y-0.5 tabular-nums">
                <p>
                  Order: <strong className="text-[#1b2238]">TW-{invoice.orderNo}</strong>
                </p>
                <p>Date: {invoice.date}</p>
              </div>
            </div>
          </header>

          {/* Mobile-only instant payment summary banner */}
          <div
            className={`sm:hidden print:hidden mt-4 rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 ${DUE_BOX_STYLES[paySummary.tone]}`}
          >
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] opacity-85">
                {dueLabel}
              </p>
              <p className="text-xs font-medium leading-tight mt-0.5 truncate">
                {paySummary.statusLabel}
              </p>
            </div>
            {paySummary.dueAmount === null ? (
              <span className="text-xs font-bold shrink-0">Confirm</span>
            ) : (
              <Price amount={paySummary.dueAmount} className="text-2xl font-bold tabular-nums shrink-0" />
            )}
          </div>

          {/* Bill To & Order/Payment Info Cards */}
          <section className="grid sm:grid-cols-2 print:grid-cols-2 gap-3 sm:gap-4 py-4 sm:py-6">
            <div className="print-badge rounded-xl bg-[#f7f9fc] border border-[#e3e9f4] p-3.5 sm:p-4 space-y-1 text-sm">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#58627e]">
                Billed To
              </p>
              <p className="font-semibold text-[14.5px] sm:text-[15px] text-[#1b2238] pt-0.5">
                {invoice.customerName}
              </p>
              {invoice.customerPhone && (
                <p className="text-xs text-[#4a5572] tabular-nums">{invoice.customerPhone}</p>
              )}
              {invoice.customerAddress && (
                <p className="text-xs text-[#4a5572] whitespace-pre-line leading-relaxed break-words">
                  {invoice.customerAddress}
                </p>
              )}
              <p className="text-xs text-[#4a5572] pt-0.5">
                Zone:{" "}
                <strong className="text-[#1b2238]">
                  {invoice.area === "in" ? "Inside Dhaka" : "Outside Dhaka"}
                </strong>
              </p>
              {maskedNotice && (
                <p className="text-[10.5px] text-[#58627e] italic pt-1 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#485b95] shrink-0" />
                  Phone &amp; address masked for privacy.
                </p>
              )}
            </div>

            <div className="print-badge rounded-xl bg-[#f7f9fc] border border-[#e3e9f4] p-3.5 sm:p-4 space-y-2 text-sm">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#58627e]">
                Order &amp; Payment
              </p>
              <div className="space-y-2 sm:space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#4a5572] shrink-0">Order Status</span>
                  <span className="print-badge inline-block px-2 py-0.5 rounded-full bg-[#e8edf8] text-[#485b95] font-bold uppercase text-[10px] tracking-wide">
                    {invoice.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#4a5572] shrink-0">Method</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1b2238] text-right">
                    <PaymentLogo
                      method={invoice.paymentMethod}
                      className="h-5 px-1 border-[#dce3f0] shrink-0"
                    />
                    <span className="truncate max-w-[140px] sm:max-w-none">
                      {invoice.paymentMethod}
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#4a5572] shrink-0">Payment</span>
                  <span className="font-semibold text-[#1b2238] text-right">
                    {paySummary.statusLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#4a5572] shrink-0">Items</span>
                  <span className="font-semibold tabular-nums text-[#1b2238]">
                    {totalQty} {totalQty === 1 ? "unit" : "units"}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Line Items: Zero-scroll receipt list on mobile */}
          <section className="sm:hidden print:hidden">
            <div className="flex items-center justify-between pb-2 border-b border-[#d8dfee] text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#58627e]">
              <span>Items ({totalQty})</span>
              <span>Amount</span>
            </div>
            <ul className="divide-y divide-[#e9eef7]">
              {invoice.items.map((it, idx) => (
                <li key={idx} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-[#1b2238] leading-snug break-words">
                      {it.name}
                      {it.isGift && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#e8edf8] text-[#485b95] text-[10px] font-bold align-middle">
                          <Gift className="w-2.5 h-2.5" /> Gift
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#58627e] tabular-nums">
                      {it.size ? `Size: ${it.size} · ` : ""}
                      Qty {it.qty} &times; <Price amount={it.price} />
                    </p>
                  </div>
                  <Price
                    amount={it.price * it.qty}
                    className="text-[13.5px] font-bold text-[#1b2238] tabular-nums shrink-0 pt-0.5"
                  />
                </li>
              ))}
            </ul>
          </section>

          {/* Line Items: Executive 6-column table on Desktop & A4 Print */}
          <section className="hidden sm:block print:block">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="print-badge bg-[#f1f4fa] border-y border-[#d8dfee] text-[10.5px] uppercase tracking-[0.08em] text-[#4a5572]">
                  <th className="text-left py-2.5 pl-3 pr-2 font-bold w-8">#</th>
                  <th className="text-left py-2.5 px-2 font-bold">Item Description</th>
                  <th className="text-left py-2.5 px-2 font-bold whitespace-nowrap">Size</th>
                  <th className="text-right py-2.5 px-2 font-bold whitespace-nowrap">Qty</th>
                  <th className="text-right py-2.5 px-2 font-bold whitespace-nowrap">Unit Price</th>
                  <th className="text-right py-2.5 pl-2 pr-3 font-bold whitespace-nowrap">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9eef7]">
                {invoice.items.map((it, idx) => (
                  <tr
                    key={idx}
                    className={`break-inside-avoid ${idx % 2 === 1 ? "bg-[#fafbfe]" : "bg-white"}`}
                  >
                    <td className="py-3 pl-3 pr-2 text-xs text-[#58627e] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-2">
                      <span className="font-medium text-[#1b2238]">{it.name}</span>
                      {it.isGift && (
                        <span className="print-badge ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#e8edf8] text-[#485b95] text-[10px] font-bold">
                          <Gift className="w-2.5 h-2.5" /> Gift
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#4a5572] whitespace-nowrap">
                      {it.size || "—"}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap text-[#1b2238]">
                      {it.qty}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap text-[#4a5572]">
                      <Price amount={it.price} />
                    </td>
                    <td className="py-3 pl-2 pr-3 text-right font-semibold whitespace-nowrap text-[#1b2238]">
                      <Price amount={it.price * it.qty} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Totals, Payment Balance & Notes (Totals first on mobile, side-by-side on desktop/print) */}
          <section className="break-inside-avoid flex flex-col-reverse sm:grid sm:grid-cols-[1fr_290px] print:grid print:grid-cols-[1fr_290px] gap-4 sm:gap-6 pt-5 sm:pt-6 mt-2 border-t border-[#dde3f0] items-stretch sm:items-start print:items-start">
            <div className="space-y-3">
              {hasGiftSection && (
                <div className="print-badge rounded-xl bg-[#f1f4fa] border border-[#d8dfee] p-3.5 text-xs space-y-1">
                  <p className="font-bold uppercase tracking-wider text-[#485b95] text-[10px]">
                    Gift Box Details
                  </p>
                  {ribbonObj && (
                    <p className="font-semibold text-[#1b2238] inline-flex items-center gap-2">
                      <span
                        className="print-badge w-3 h-3 rounded-full border border-black/20 inline-block"
                        style={{ backgroundColor: ribbonObj.hex }}
                      />
                      {ribbonObj.label} ribbon
                    </p>
                  )}
                  {invoice.giftNote?.trim() && (
                    <p className="text-sm text-[#1b2238] pt-0.5 whitespace-pre-line">
                      “{invoice.giftNote.trim()}”
                    </p>
                  )}
                </div>
              )}

              <div className="print-badge rounded-xl bg-[#f7f9fc] border border-[#e3e9f4] p-3.5 text-xs space-y-1">
                <p className="font-bold uppercase tracking-wider text-[#58627e] text-[10px]">
                  Payment Note
                </p>
                <p className="text-[#36415e] leading-relaxed">{paySummary.note}</p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4 px-1 text-[#4a5572]">
                <span>Subtotal</span>
                <Price amount={invoice.subtotal} className="font-medium text-[#1b2238]" />
              </div>
              <div className="flex justify-between gap-4 px-1 text-[#4a5572]">
                <span>Delivery ({invoice.area === "in" ? "Dhaka" : "Outside Dhaka"})</span>
                {invoice.deliveryFee === 0 ? (
                  <span className="font-semibold text-[#1c5e43]">Free</span>
                ) : (
                  <Price amount={invoice.deliveryFee} className="font-medium text-[#1b2238]" />
                )}
              </div>

              <div className="flex justify-between gap-4 px-1 pt-2.5 mt-1 border-t border-[#d8dfee] text-[15px] font-bold text-[#1b2238]">
                <span>Order Total</span>
                <Price amount={invoice.total} />
              </div>

              <div className="flex justify-between gap-4 px-1 text-xs text-[#4a5572]">
                <span>Amount Paid</span>
                {paySummary.paidAmount === null ? (
                  <span className="font-semibold text-[#8a5308]">Advance recorded</span>
                ) : (
                  <Price amount={paySummary.paidAmount} className="font-semibold text-[#1b2238]" />
                )}
              </div>

              <div
                className={`print-badge mt-2.5 rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${DUE_BOX_STYLES[paySummary.tone]}`}
              >
                <span className="text-xs font-bold uppercase tracking-[0.06em]">
                  {dueLabel}
                </span>
                {paySummary.dueAmount === null ? (
                  <span className="text-xs font-bold">Confirm balance</span>
                ) : (
                  <Price amount={paySummary.dueAmount} className="text-lg font-bold tabular-nums" />
                )}
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-8 sm:mt-10 pt-5 border-t border-[#e3e9f4] text-center space-y-1.5 sm:space-y-1 text-[10.5px] text-[#58627e] leading-relaxed">
            <p className="font-medium text-[#36415e]">
              Thank you for shopping with {biz.name || "Twinkle"} — Where Love Begins.
            </p>
            <p>
              Unused items may be returned within 7 days of delivery. Opened hygiene, food, or milk
              items cannot be returned unless damaged, expired, or wrong at delivery.
            </p>
            <p className="text-[#6f7a96]">
              Computer-generated invoice — no signature required.
              {biz.phone ? ` · Support: ${biz.phone}` : ""}
            </p>
          </footer>
        </div>
      </article>

      {/* Fixed bottom thumb-friendly Download bar on mobile */}
      <div className="no-print sm:hidden fixed inset-x-0 bottom-0 z-30 bg-[var(--bg-glass)] backdrop-blur-xl border-t border-line px-4 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] flex items-center justify-between gap-3">
        <div className="min-w-0 leading-tight">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-mute truncate">
            {dueLabel}
          </p>
          {paySummary.dueAmount === null ? (
            <p className="text-sm font-bold text-ink">Confirm balance</p>
          ) : (
            <Price amount={paySummary.dueAmount} className="text-lg font-bold text-ink tabular-nums" />
          )}
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="h-11 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-cta-hover transition-colors shadow-[var(--shadow-xs)] cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          Download PDF
        </button>
      </div>
    </div>
  );
}
