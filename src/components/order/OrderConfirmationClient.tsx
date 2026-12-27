"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Download, Gift } from "lucide-react";
import { RIBBONS } from "@/data/products";
import { computeInvoicePaymentSummary } from "@/lib/invoice";
import type { PublicOrderDTO } from "@/lib/db";
import { maskAddress, maskBDPhone } from "@/lib/privacy";
import { trackTokenSchema } from "@/lib/validation";
import { useTwinkleStore, type OrderRecord } from "@/store/useTwinkleStore";
import { DaisyMark } from "@/components/ui/brand-marks";
import { PaymentLogo } from "@/components/ui/payment-badges";
import { Price } from "@/components/ui/price";

type DisplayOrder = PublicOrderDTO | OrderRecord;

export function OrderConfirmationClient({ token }: { token: string }) {
  const [mounted, setMounted] = useState(false);
  const [liveOrder, setLiveOrder] = useState<PublicOrderDTO | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "invalid" | "not_found" | "error">(
    "loading"
  );
  const [retrySeq, setRetrySeq] = useState(0);
  const [copied, setCopied] = useState(false);

  const orders = useTwinkleStore((s) => s.orders);
  const showToast = useTwinkleStore((s) => s.showToast);

  useEffect(() => {
    setMounted(true);
  }, []);

  const validToken = trackTokenSchema.safeParse(token);
  const cleanToken = validToken.success ? validToken.data : "";

  const loadConfirmation = useCallback(() => {
    setRetrySeq((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!cleanToken) {
      setState("invalid");
      return;
    }
    let cancelled = false;
    setState("loading");
    fetch(`/api/orders/track?token=${encodeURIComponent(cleanToken)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as { order?: PublicOrderDTO };
          if (data.order) {
            setLiveOrder(data.order);
            setState("ready");
            return;
          }
        }
        if (res.status === 404 || res.status === 400) {
          setState("not_found");
          return;
        }
        setState("error");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [cleanToken, retrySeq]);

  const localFallback =
    mounted && cleanToken ? orders.find((o) => o.accessToken === cleanToken) : undefined;
  const order: DisplayOrder | undefined = liveOrder ?? localFallback;

  if (!cleanToken || state === "invalid") {
    return (
      <div className="max-w-[520px] mx-auto px-4 pt-14 pb-16 text-center">
        <div className="rounded-[2rem] bg-surface border border-line p-9 shadow-[var(--shadow-sm)]">
          <h1 className="font-display font-semibold text-2xl">Invalid order link</h1>
          <p className="mt-2 text-sm text-mute">
            Order confirmation links require a valid security token.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/track"
              className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
            >
              Track manually
            </Link>
            <Link
              href="/shop"
              className="h-11 px-6 rounded-full bg-soft text-sm font-semibold inline-flex items-center"
            >
              Back to shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (state === "not_found" && !localFallback) {
    return (
      <div className="max-w-[520px] mx-auto px-4 pt-14 pb-16 text-center">
        <div className="rounded-[2rem] bg-surface border border-line p-9 shadow-[var(--shadow-sm)]">
          <h1 className="font-display font-semibold text-2xl">Order not found</h1>
          <p className="mt-2 text-sm text-mute">
            We could not find an order matching this link.
          </p>
          <Link
            href="/track"
            className="mt-6 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
          >
            Track order
          </Link>
        </div>
      </div>
    );
  }

  if (state === "error" && !order) {
    return (
      <div className="max-w-[520px] mx-auto px-4 pt-14 pb-16 text-center">
        <div className="rounded-[2rem] bg-surface border border-line p-9 shadow-[var(--shadow-sm)] space-y-4">
          <h1 className="font-display font-semibold text-2xl">Could not load order</h1>
          <p className="text-sm text-mute">
            Connection interrupted while loading your confirmation. Please retry or check Track Order.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={loadConfirmation}
              className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
            <Link
              href="/track"
              className="h-11 px-6 rounded-full bg-soft text-sm font-semibold inline-flex items-center"
            >
              Track manually
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (state === "loading" && !order) {
    return (
      <div className="max-w-[540px] mx-auto px-4 pt-14 pb-16 text-center">
        <div className="rounded-[2rem] bg-surface border border-line p-8 sm:p-9 shadow-[var(--shadow-sm)] space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-soft animate-pulse" />
          <div className="h-7 w-48 mx-auto rounded-full bg-soft animate-pulse" />
          <p className="text-sm text-mute">Loading order confirmation...</p>
        </div>
      </div>
    );
  }

  const ribbonObj = order?.giftRibbon
    ? RIBBONS.find((r) => r.id === order.giftRibbon)
    : undefined;
  // liveOrder from API already arrives masked; mask only unmasked localFallback
  const maskedPhone = liveOrder ? liveOrder.phone : order?.phone ? maskBDPhone(order.phone) : "";
  const maskedAddr = liveOrder ? (liveOrder.addr ?? "") : order?.addr ? maskAddress(order.addr) : "";
  const paySummary = order
    ? computeInvoicePaymentSummary({
        paymentMethod: order.pay,
        paymentStatus: "paymentStatus" in order ? order.paymentStatus : "unpaid",
        orderStatus: "status" in order ? order.status : "pending",
        total: order.total,
      })
    : null;

  const copyTrackingLink = async () => {
    if (typeof window === "undefined") return;
    const link = `${window.location.origin}/track?token=${encodeURIComponent(cleanToken)}`;
    try {
      await navigator.clipboard?.writeText(link);
      setCopied(true);
      showToast({ message: "Private tracking link copied" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ message: "Could not copy link automatically" });
    }
  };

  return (
    <div className="max-w-[540px] mx-auto px-4 pt-14 pb-16 text-center">
      <div className="rounded-[2rem] bg-surface border border-line p-8 sm:p-9 shadow-[var(--shadow-sm)]">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-brand-soft text-brand-cta grid place-items-center mb-4">
          <DaisyMark className="w-7 h-7" />
        </span>
        <h1 className="font-display font-semibold text-3xl">Order confirmed</h1>
        {order ? (
          <div className="mt-2 text-sm text-mute space-y-0.5">
            <p>
              Reference <strong className="text-ink tabular-nums">TW-{order.no}</strong>
            </p>
            {order.invoiceNo && (
              <p className="text-xs tabular-nums">
                Invoice <strong className="text-ink">{order.invoiceNo}</strong>
              </p>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-mute">Loading confirmation details...</p>
        )}

        {order && (
          <div className="mt-6 space-y-3 text-left">
            <div className="rounded-2xl bg-soft p-4 flex items-center justify-between gap-3 text-sm">
              <div className="inline-flex items-center gap-2.5 text-mute min-w-0">
                <PaymentLogo method={order.pay} className="h-7 px-1.5" />
                <div className="min-w-0 leading-tight">
                  <span className="block truncate text-ink font-medium">{order.pay}</span>
                  {paySummary && (
                    <span className="block text-[11px] text-mute">{paySummary.statusLabel}</span>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <Price amount={order.total} className="font-bold text-base block" />
                {paySummary && (
                  <span
                    className={`inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                      paySummary.tone === "paid"
                        ? "bg-ok/15 text-ok"
                        : paySummary.tone === "due"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-surface text-mute"
                    }`}
                  >
                    {paySummary.stampLabel}
                  </span>
                )}
              </div>
            </div>

            {(maskedPhone || maskedAddr) && (
              <div className="rounded-2xl bg-soft/70 px-4 py-3 text-xs text-mute space-y-1">
                {order.name && <p className="font-semibold text-ink">{order.name}</p>}
                {maskedPhone && <p className="tabular-nums">{maskedPhone}</p>}
                {maskedAddr && <p>{maskedAddr}</p>}
              </div>
            )}

            {(ribbonObj || order.giftNote) && (
              <div className="rounded-2xl bg-brand-soft/70 p-3.5 text-xs space-y-1">
                {ribbonObj && (
                  <p className="font-semibold text-ink inline-flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: ribbonObj.hex }}
                    />
                    Gift Box · {ribbonObj.label} ribbon
                  </p>
                )}
                {order.giftNote && (
                  <p className="font-note text-lg text-ink">“{order.giftNote}”</p>
                )}
              </div>
            )}

            <div className="rounded-2xl bg-soft/70 p-3.5 text-xs space-y-1.5">
              {order.items.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span className="truncate flex items-center gap-1.5">
                    <span>
                      {it.qty}&times; {it.name}
                      {it.size ? ` (${it.size})` : ""}
                    </span>
                    {it.isGift && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold">
                        <Gift className="w-2.5 h-2.5" /> Gift
                      </span>
                    )}
                  </span>
                  <Price amount={it.price * it.qty} className="font-semibold shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <Link
            href={`/track?token=${encodeURIComponent(cleanToken)}`}
            className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
          >
            Track order
          </Link>
          <Link
            href={`/order/${encodeURIComponent(cleanToken)}/invoice`}
            className="h-11 px-5 rounded-full bg-surface border border-line-strong text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-brand-soft hover:border-brand-cta/40 transition-colors"
          >
            <Download className="w-4 h-4 text-brand-cta" />
            Download Invoice
          </Link>
          <button
            type="button"
            onClick={copyTrackingLink}
            className="h-11 px-4 rounded-full bg-soft text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-brand-soft"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? "Copied" : "Copy link"}
          </button>
          <Link
            href="/"
            className="h-11 px-5 rounded-full bg-soft text-sm font-semibold inline-flex items-center"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
