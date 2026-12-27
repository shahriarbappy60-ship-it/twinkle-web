"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import type { BusinessProfile, PublicOrderDTO } from "@/lib/db";
import { trackTokenSchema } from "@/lib/validation";
import { InvoiceDocument } from "./InvoiceDocument";

export function CustomerInvoiceClient({ token }: { token: string }) {
  const valid = trackTokenSchema.safeParse(token);
  const cleanToken = valid.success ? valid.data : "";

  const [order, setOrder] = useState<PublicOrderDTO | null>(null);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "not_found" | "error">(
    cleanToken ? "loading" : "not_found"
  );
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    if (!cleanToken) return;
    let cancelled = false;
    setState("loading");
    fetch(`/api/orders/track?token=${encodeURIComponent(cleanToken)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404 || res.status === 400) {
          setState("not_found");
          return;
        }
        if (!res.ok) {
          setState("error");
          return;
        }
        const data = (await res.json()) as {
          order?: PublicOrderDTO;
          business?: BusinessProfile;
        };
        if (!data.order) {
          setState("not_found");
          return;
        }
        setOrder(data.order);
        setBusiness(data.business ?? null);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [cleanToken, retrySeq]);

  if (state === "loading") {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-20 text-center text-sm text-mute">
        Loading invoice...
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center">
        <div className="rounded-3xl bg-surface border border-line p-8 shadow-[var(--shadow-sm)] space-y-4">
          <h1 className="font-display font-semibold text-2xl">Could not load invoice</h1>
          <p className="text-sm text-mute">Please check your connection and try again.</p>
          <button
            type="button"
            onClick={() => setRetrySeq((n) => n + 1)}
            className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (state === "not_found" || !order) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center">
        <div className="rounded-3xl bg-surface border border-line p-8 shadow-[var(--shadow-sm)]">
          <h1 className="font-display font-semibold text-2xl">Invoice unavailable</h1>
          <p className="text-sm text-mute mt-2">
            Check your private order link and try again.
          </p>
          <Link
            href="/track"
            className="mt-5 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
          >
            Track order
          </Link>
        </div>
      </div>
    );
  }

  return (
    <InvoiceDocument
      invoice={{
        invoiceNo: order.invoiceNo,
        orderNo: order.no,
        date: order.date,
        status: order.status,
        paymentMethod: order.pay,
        paymentStatus: order.paymentStatus,
        customerName: order.name,
        customerPhone: order.phone,
        customerAddress: order.addr ?? "",
        area: order.area,
        items: order.items.map((it) => ({
          name: it.name,
          size: it.size,
          qty: it.qty,
          price: it.price,
          isGift: it.isGift,
        })),
        subtotal: order.sub,
        deliveryFee: order.delivery,
        total: order.total,
        giftRibbon: order.giftRibbon,
        giftNote: order.giftNote,
      }}
      business={business}
      backHref={`/order/${encodeURIComponent(cleanToken)}`}
      backLabel="Back to order"
      maskedNotice
    />
  );
}
