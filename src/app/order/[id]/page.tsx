"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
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
          <div className="mt-6 rounded-2xl bg-soft p-4 flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2.5 text-mute min-w-0">
              <PaymentLogo method={order.pay as PaymentMethod} className="h-7 px-1.5" />
              <span className="truncate">{order.pay}</span>
            </span>
            <Price amount={order.total} className="font-bold text-base shrink-0" />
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
