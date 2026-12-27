"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Download, Gift } from "lucide-react";
import { RIBBONS } from "@/data/products";
import { formatDhakaDate } from "@/lib/format";
import { computeInvoicePaymentSummary } from "@/lib/invoice";
import { trackSchema, trackTokenSchema } from "@/lib/validation";
import { useTwinkleStore, type OrderRecord } from "@/store/useTwinkleStore";
import { FootprintMark } from "@/components/ui/brand-marks";
import { Price } from "@/components/ui/price";

type TrackedOrder = OrderRecord & {
  status?: string;
  returnStatus?: string;
  paymentStatus?: string;
  invoicePath?: string;
  events?: { status: string; note: string; at: string }[];
};

const STEPS = [
  { key: "pending", label: "Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "packed", label: "Packed" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

function stepIndexForStatus(status?: string): number {
  switch (status) {
    case "confirmed":
      return 1;
    case "packed":
      return 2;
    case "shipped":
      return 3;
    case "delivered":
      return 4;
    case "cancelled":
      return -1;
    default:
      return 0;
  }
}

export function TrackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get("token")?.trim() ?? "";

  const [mounted, setMounted] = useState(false);
  const localOrders = useTwinkleStore((s) => s.orders);
  const [orderNo, setOrderNo] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [found, setFound] = useState<TrackedOrder | null>(null);

  useEffect(() => setMounted(true), []);

  const loadByToken = useCallback(async (rawToken: string) => {
    const parsedToken = trackTokenSchema.safeParse(rawToken);
    if (!parsedToken.success) {
      setError("Invalid tracking link token");
      setFound(null);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?token=${encodeURIComponent(parsedToken.data)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as { order?: TrackedOrder };
        if (data.order) {
          setFound(data.order);
          return;
        }
      }
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      setError(errData.error || "No order matches this tracking link");
      setFound(null);
    } catch {
      setError("Could not reach server. Please try again.");
      setFound(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tokenParam) {
      void loadByToken(tokenParam);
    }
  }, [tokenParam, loadByToken]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = trackSchema.safeParse({ orderNo, phone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check both fields");
      setFound(null);
      return;
    }

    if (tokenParam) {
      router.replace("/track", { scroll: false });
    }
    setError("");
    setLoading(true);
    try {
      const params = new URLSearchParams({
        no: parsed.data.orderNo,
        phone: parsed.data.phone,
      });
      const res = await fetch(`/api/orders/track?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { order?: TrackedOrder };
        if (data.order) {
          setFound(data.order);
          return;
        }
      }
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      setError(errData.error || "No order matches those details");
      setFound(null);
    } catch {
      setError("Could not reach server. Please try again.");
      setFound(null);
    } finally {
      setLoading(false);
    }
  };

  const recentTokenOrders = mounted
    ? localOrders.filter((o) => Boolean(o.accessToken)).slice(0, 5)
    : [];

  const activeIdx = stepIndexForStatus(found?.status);
  const ribbonObj = found?.giftRibbon
    ? RIBBONS.find((r) => r.id === found.giftRibbon)
    : undefined;
  const badgeText =
    found?.status === "cancelled"
      ? "Cancelled"
      : STEPS[Math.max(0, activeIdx)]?.label ?? "Placed";

  const maskedPhone = found?.phone ?? "";
  const maskedAddr = found?.addr ?? "";
  const invoiceHref =
    tokenParam && trackTokenSchema.safeParse(tokenParam).success
      ? `/order/${encodeURIComponent(tokenParam)}/invoice`
      : found?.invoicePath || "";
  const paySummary = found
    ? computeInvoicePaymentSummary({
        paymentMethod: found.pay,
        paymentStatus: found.paymentStatus,
        orderStatus: found.status,
        total: found.total,
      })
    : null;

  return (
    <div className="max-w-[560px] mx-auto px-4 md:px-6 pt-8 pb-16">
      <h1 className="font-display font-semibold text-3xl md:text-4xl">
        Track order
      </h1>
      <p className="text-sm text-mute mt-1.5 mb-6">
        Works with or without the TW- prefix.
      </p>

      {recentTokenOrders.length > 0 && (
        <div className="mb-6 rounded-3xl bg-surface border border-line p-4 shadow-[var(--shadow-xs)]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-mute mb-2.5">
            Recent orders on this device
          </p>
          <div className="flex flex-wrap gap-2">
            {recentTokenOrders.map((o) => (
              <button
                key={o.accessToken}
                type="button"
                onClick={() =>
                  router.replace(`/track?token=${encodeURIComponent(o.accessToken!)}`, {
                    scroll: false,
                  })
                }
                className="h-9 px-3.5 rounded-full bg-brand-soft text-brand-cta text-xs font-bold hover:opacity-90 cursor-pointer tabular-nums"
              >
                TW-{o.no} &middot; {o.date}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={onSubmit}
        noValidate
        className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)] space-y-4"
      >
        <input
          value={orderNo}
          onChange={(e) => setOrderNo(e.target.value)}
          placeholder="Order number (e.g. TW-123456)"
          aria-label="Order number"
          className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Mobile number"
          inputMode="tel"
          aria-label="Mobile number"
          className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
        />
        {error && <p className="text-xs font-semibold text-err">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors cursor-pointer disabled:opacity-60"
        >
          {loading ? "Checking..." : "Track"}
        </button>
      </form>

      {found && (
        <div className="mt-6 rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-display font-semibold text-lg tabular-nums">
                TW-{found.no}
              </p>
              {found.invoiceNo && (
                <p className="text-[11px] font-mono text-mute tabular-nums">{found.invoiceNo}</p>
              )}
              <p className="text-xs text-mute">{found.date}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={
                  found.status === "cancelled"
                    ? "px-3 py-1 rounded-full bg-err/10 text-err text-xs font-bold"
                    : found.status === "delivered"
                      ? "px-3 py-1 rounded-full bg-ok/10 text-ok text-xs font-bold"
                      : "px-3 py-1 rounded-full bg-brand-soft text-brand-cta text-xs font-bold"
                }
              >
                {badgeText}
              </span>
              {found.returnStatus && found.returnStatus !== "none" && (
                <span className="px-2.5 py-1 rounded-full bg-soft border border-line text-[11px] font-bold uppercase tracking-wide text-mute">
                  Return: {found.returnStatus.replace(/_/g, " ")}
                </span>
              )}
            </div>
          </div>

          {(maskedPhone || maskedAddr) && (
            <div className="mt-3 rounded-2xl bg-soft/70 px-3.5 py-2.5 text-xs text-mute space-y-0.5">
              {found.name && <p className="font-semibold text-ink">{found.name}</p>}
              {maskedPhone && <p className="tabular-nums">{maskedPhone}</p>}
              {maskedAddr && <p>{maskedAddr}</p>}
            </div>
          )}

          {found.status !== "cancelled" && (
            <div className="mt-6 grid grid-cols-5 gap-1.5 sm:gap-2 text-center">
              {STEPS.map((step, i) => {
                const done = i <= activeIdx;
                return (
                  <div key={step.key} className="flex flex-col items-center gap-2">
                    <span
                      className={
                        done
                          ? "w-8 h-8 rounded-full bg-brand-cta text-brand-cta-ink grid place-items-center"
                          : "w-8 h-8 rounded-full bg-soft text-mute grid place-items-center text-xs font-bold"
                      }
                    >
                      {done ? <FootprintMark className="w-4 h-4" /> : i + 1}
                    </span>
                    <span className={done ? "text-[10.5px] sm:text-[11px] font-bold leading-tight" : "text-[10.5px] sm:text-[11px] text-mute leading-tight"}>
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {found.items && found.items.length > 0 && (
            <ul className="mt-5 pt-4 border-t border-line space-y-1.5 text-xs">
              {found.items.map((it, idx) => (
                <li key={idx} className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex flex-wrap items-center gap-1.5">
                    <span className="break-words">
                      {it.qty}&times; {it.name}
                      {it.size ? ` (${it.size})` : ""}
                    </span>
                    {it.isGift && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold shrink-0">
                        <Gift className="w-2.5 h-2.5" /> Gift
                      </span>
                    )}
                  </span>
                  <Price amount={it.price * it.qty} className="font-semibold shrink-0" />
                </li>
              ))}
            </ul>
          )}

          {(ribbonObj || found.giftNote) && (
            <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-brand-soft/70 text-xs space-y-1">
              {ribbonObj && (
                <p className="font-semibold text-ink inline-flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: ribbonObj.hex }}
                  />
                  Gift Box · {ribbonObj.label} ribbon
                </p>
              )}
              {found.giftNote && (
                <p className="font-note text-base text-ink">“{found.giftNote}”</p>
              )}
            </div>
          )}

          {found.events && found.events.length > 0 && (
            <ul className="mt-5 pt-4 border-t border-line space-y-1.5 text-xs text-mute">
              {found.events.map((ev, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>{ev.note || ev.status}</span>
                  <span className="shrink-0 tabular-nums">
                    {formatDhakaDate(ev.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <span className="text-ink font-medium">{found.pay}</span>
              {paySummary && (
                <span
                  className={`ml-2 inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                    paySummary.tone === "paid"
                      ? "bg-ok/15 text-ok"
                        : paySummary.tone === "due"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : "bg-soft text-mute"
                  }`}
                >
                  {paySummary.stampLabel}
                </span>
              )}
            </div>
            <Price amount={found.total} className="font-bold" />
          </div>

          {invoiceHref && (
            <div className="mt-4 pt-3 border-t border-line/70 flex justify-end">
              <Link
                href={invoiceHref}
                className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-cta-hover transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Invoice (PDF)
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
