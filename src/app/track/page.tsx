"use client";

import { useState } from "react";
import { useTwinkleStore, type OrderRecord } from "@/store/useTwinkleStore";
import { trackSchema } from "@/lib/validation";
import { FootprintMark } from "@/components/ui/brand-marks";
import { Price } from "@/components/ui/price";

export default function TrackPage() {
  const orders = useTwinkleStore((s) => s.orders);
  const [orderNo, setOrderNo] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [found, setFound] = useState<OrderRecord | null>(null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = trackSchema.safeParse({ orderNo, phone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check both fields");
      setFound(null);
      return;
    }
    const match = orders.find(
      (o) =>
        o.no.toUpperCase() === parsed.data.orderNo && o.phone === parsed.data.phone
    );
    if (!match) {
      setError("No order matches those details");
      setFound(null);
      return;
    }
    setError("");
    setFound(match);
  };

  return (
    <div className="max-w-[560px] mx-auto px-4 md:px-6 pt-8 pb-16">
      <h1 className="font-display font-semibold text-3xl md:text-4xl">
        Track order
      </h1>
      <p className="text-sm text-mute mt-1.5 mb-6">
        Works with or without the TW- prefix.
      </p>

      <form
        onSubmit={onSubmit}
        className="rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)] space-y-4"
      >
        <input
          value={orderNo}
          onChange={(e) => setOrderNo(e.target.value)}
          placeholder="Order number (e.g. TW-123456)"
          aria-label="Order number"
          className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Mobile number"
          inputMode="tel"
          aria-label="Mobile number"
          className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
        />
        {error && <p className="text-xs font-semibold text-err">{error}</p>}
        <button
          type="submit"
          className="w-full h-12 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors cursor-pointer"
        >
          Track
        </button>
      </form>

      {found && (
        <div className="mt-6 rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-display font-semibold text-lg tabular-nums">
                TW-{found.no}
              </p>
              <p className="text-xs text-mute">{found.date}</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-brand-soft text-brand-cta text-xs font-bold">
              Placed
            </span>
          </div>

          <div className="mt-6 grid grid-cols-4 gap-2 text-center">
            {["Placed", "Confirmed", "Packed", "Delivered"].map((step, i) => (
              <div key={step} className="flex flex-col items-center gap-2">
                <span
                  className={
                    i === 0
                      ? "w-8 h-8 rounded-full bg-brand-cta text-brand-cta-ink grid place-items-center"
                      : "w-8 h-8 rounded-full bg-soft text-mute grid place-items-center text-xs font-bold"
                  }
                >
                  {i === 0 ? <FootprintMark className="w-4 h-4" /> : i + 1}
                </span>
                <span className={i === 0 ? "text-[11px] font-bold" : "text-[11px] text-mute"}>
                  {step}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-line flex justify-between text-sm">
            <span className="text-mute">{found.pay}</span>
            <Price amount={found.total} className="font-bold" />
          </div>
        </div>
      )}
    </div>
  );
}
