"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Gift } from "lucide-react";
import { RIBBONS } from "@/data/products";
import { useTwinkleStore } from "@/store/useTwinkleStore";
import { DaisyMark } from "@/components/ui/brand-marks";
import { PaymentLogo, type PaymentMethod } from "@/components/ui/payment-badges";
import { Price } from "@/components/ui/price";

export default function OrderDonePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [mounted, setMounted] = useState(false);
  const orders = useTwinkleStore((s) => s.orders);

  useEffect(() => setMounted(true), []);
  const order = mounted ? orders.find((o) => o.no === id) : undefined;
  const ribbonObj = order?.giftRibbon
    ? RIBBONS.find((r) => r.id === order.giftRibbon)
    : undefined;

  return (
    <div className="max-w-[520px] mx-auto px-4 pt-14 pb-16 text-center">
      <div className="rounded-[2rem] bg-surface border border-line p-9 shadow-[var(--shadow-sm)]">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-brand-soft text-brand-cta grid place-items-center mb-4">
          <DaisyMark className="w-7 h-7" />
        </span>
        <h1 className="font-display font-semibold text-3xl">Order saved</h1>
        <p className="mt-2 text-sm text-mute">
          Reference <strong className="text-ink tabular-nums">TW-{id}</strong>
        </p>

        {order && (
          <div className="mt-6 space-y-3 text-left">
            <div className="rounded-2xl bg-soft p-4 flex items-center justify-between gap-3 text-sm">
              <span className="inline-flex items-center gap-2.5 text-mute min-w-0">
                <PaymentLogo method={order.pay as PaymentMethod} className="h-7 px-1.5" />
                <span className="truncate">{order.pay}</span>
              </span>
              <Price amount={order.total} className="font-bold text-base shrink-0" />
            </div>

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

            {order.items.some((it) => it.isGift) && (
              <div className="rounded-2xl bg-soft/70 p-3.5 text-xs space-y-1">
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
            )}
          </div>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/track"
            className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
          >
            Track order
          </Link>
          <Link
            href="/"
            className="h-11 px-6 rounded-full bg-soft text-sm font-semibold inline-flex items-center"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
