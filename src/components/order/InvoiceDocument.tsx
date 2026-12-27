"use client";

import Link from "next/link";
import { ArrowLeft, Gift, Printer } from "lucide-react";
import { RIBBONS } from "@/data/products";
import { cleanBusinessProfile, type BusinessProfileDisplay } from "@/lib/invoice";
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
  const ribbonObj = invoice.giftRibbon
    ? RIBBONS.find((r) => r.id === invoice.giftRibbon)
    : undefined;
  const hasGiftSection = Boolean(ribbonObj || invoice.giftNote?.trim());

  return (
    <div className="min-h-screen bg-bg print:bg-white py-6 px-3 sm:px-6 print:p-0">
      {/* Screen-only toolbar */}
      <div className="no-print max-w-[794px] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={backHref}
          className="h-10 px-4 rounded-full bg-surface border border-line text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-soft"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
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
      <article className="print-sheet max-w-[794px] mx-auto bg-white text-[#1b2238] border border-black/10 rounded-2xl shadow-[var(--shadow-sm)] p-5 sm:p-10 print:border-0 print:rounded-none print:shadow-none print:p-0 print:max-w-none">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 pb-6 border-b border-[#d8dfee]">
          <div className="flex items-start gap-3">
            <img
              src="/brand/twinkle-mark.png"
              alt="Twinkle"
              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-black/10"
            />
            <div className="space-y-0.5 text-sm leading-snug">
              <p className="font-display font-semibold text-xl text-[#1b2238]">
                {biz.name || "Twinkle"}
              </p>
              {biz.address && (
                <p className="text-xs text-[#4a5572] whitespace-pre-line">{biz.address}</p>
              )}
              {biz.phone && (
                <p className="text-xs text-[#4a5572] tabular-nums">Phone: {biz.phone}</p>
              )}
              {biz.dbid && (
                <p className="text-xs text-[#4a5572] tabular-nums">DBID: {biz.dbid}</p>
              )}
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#485b95]">
              Invoice
            </p>
            <p className="text-xl font-bold tabular-nums text-[#1b2238]">
              {invoice.invoiceNo || `TW-${invoice.orderNo}`}
            </p>
            <p className="text-xs text-[#4a5572] tabular-nums">
              Order Ref: <strong className="text-[#1b2238]">TW-{invoice.orderNo}</strong>
            </p>
            <p className="text-xs text-[#4a5572]">{invoice.date}</p>
          </div>
        </header>

        {/* Customer & Status */}
        <section className="grid sm:grid-cols-2 gap-6 py-6 border-b border-[#d8dfee] text-sm">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#58627e]">
              Bill To
            </p>
            <p className="font-semibold text-[#1b2238]">{invoice.customerName}</p>
            {invoice.customerPhone && (
              <p className="text-xs text-[#4a5572] tabular-nums">{invoice.customerPhone}</p>
            )}
            {invoice.customerAddress && (
              <p className="text-xs text-[#4a5572] whitespace-pre-line leading-relaxed">
                {invoice.customerAddress}
              </p>
            )}
            <p className="text-xs text-[#4a5572]">
              Delivery zone: {invoice.area === "in" ? "Inside Dhaka" : "Outside Dhaka"}
            </p>
            {maskedNotice && (
              <p className="text-[11px] text-[#58627e] italic pt-0.5">
                Phone and address masked for privacy.
              </p>
            )}
          </div>

          <div className="sm:text-right space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#58627e]">
              Payment &amp; Status
            </p>
            <p className="text-xs text-[#4a5572]">
              Order Status:{" "}
              <span className="print-badge inline-block px-2 py-0.5 rounded-full bg-[#e8edf8] text-[#485b95] font-bold uppercase text-[10.5px]">
                {invoice.status}
              </span>
            </p>
            <p className="text-xs text-[#4a5572]">
              Method: <strong className="text-[#1b2238]">{invoice.paymentMethod}</strong>
            </p>
            <p className="text-xs text-[#4a5572]">
              Payment:{" "}
              <span className="font-semibold capitalize text-[#1b2238]">
                {invoice.paymentStatus}
              </span>
            </p>
          </div>
        </section>

        {/* Line Items */}
        <section className="py-6 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-[#1b2238]/15 text-[11px] uppercase tracking-wider text-[#58627e]">
                <th className="text-left py-2.5 pr-3 font-bold">Item</th>
                <th className="text-left py-2.5 px-2 font-bold whitespace-nowrap">Size</th>
                <th className="text-right py-2.5 px-2 font-bold whitespace-nowrap">Qty</th>
                <th className="text-right py-2.5 px-2 font-bold whitespace-nowrap">Unit</th>
                <th className="text-right py-2.5 pl-2 font-bold whitespace-nowrap">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6ebf5]">
              {invoice.items.map((it, idx) => (
                <tr key={idx} className="break-inside-avoid">
                  <td className="py-3 pr-3">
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
                  <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap">
                    {it.qty}
                  </td>
                  <td className="py-3 px-2 text-right whitespace-nowrap">
                    <Price amount={it.price} />
                  </td>
                  <td className="py-3 pl-2 text-right font-semibold whitespace-nowrap">
                    <Price amount={it.price * it.qty} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Totals & Gift Box */}
        <section className="break-inside-avoid grid sm:grid-cols-[1fr_260px] gap-6 pt-4 border-t border-[#d8dfee] items-start">
          <div>
            {hasGiftSection && (
              <div className="print-badge rounded-xl bg-[#f1f4fa] border border-[#d8dfee] p-3.5 text-xs space-y-1">
                <p className="font-bold uppercase tracking-wider text-[#485b95] text-[10.5px]">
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
                {invoice.giftNote && (
                  <p className="text-sm text-[#1b2238] pt-0.5 whitespace-pre-line">
                    “{invoice.giftNote}”
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4 text-[#4a5572]">
              <span>Subtotal</span>
              <Price amount={invoice.subtotal} className="font-medium text-[#1b2238]" />
            </div>
            <div className="flex justify-between gap-4 text-[#4a5572]">
              <span>Delivery ({invoice.area === "in" ? "Dhaka" : "Outside Dhaka"})</span>
              {invoice.deliveryFee === 0 ? (
                <span className="font-semibold text-[#266d50]">Free</span>
              ) : (
                <Price amount={invoice.deliveryFee} className="font-medium text-[#1b2238]" />
              )}
            </div>
            <div className="flex justify-between gap-4 pt-3 border-t-2 border-[#1b2238]/15 text-base font-bold text-[#1b2238]">
              <span>Total</span>
              <Price amount={invoice.total} />
            </div>
          </div>
        </section>

        <footer className="mt-10 pt-5 border-t border-[#e6ebf5] text-center text-[11px] text-[#58627e]">
          Thank you for shopping with {biz.name || "Twinkle"} — Where Love Begins.
        </footer>
      </article>
    </div>
  );
}
