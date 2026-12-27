"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import { AlertTriangle, Gift } from "lucide-react";
import { RIBBONS } from "@/data/products";
import { getVariantStock } from "@/lib/catalog-utils";
import { getValidCartEntries, useTwinkleStore, type OrderRecord } from "@/store/useTwinkleStore";
import { useCatalogStore } from "@/store/useCatalogStore";
import { checkoutSchema } from "@/lib/validation";
import { PaymentLogo, type PaymentMethod } from "@/components/ui/payment-badges";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const PAYMENT_OPTIONS: {
  value: PaymentMethod;
  label: string;
  hint: string;
}[] = [
  { value: "Cash on delivery", label: "Cash on delivery", hint: "Pay when your parcel arrives" },
];

export function CheckoutClient({ turnstileSiteKey }: { turnstileSiteKey: string }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [area, setArea] = useState<"in" | "out">("in");
  const [pay, setPay] = useState<PaymentMethod>("Cash on delivery");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [addr, setAddr] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileLoadError, setTurnstileLoadError] = useState(false);

  const turnstileContainer = useRef<HTMLDivElement>(null);
  const widgetId = useRef<TurnstileWidgetId | null>(null);

  const cart = useTwinkleStore((s) => s.cart);
  const giftRibbonCart = useTwinkleStore((s) => s.giftRibbonCart);
  const giftNoteCart = useTwinkleStore((s) => s.giftNoteCart);
  const recordOrder = useTwinkleStore((s) => s.recordOrder);
  const catalogProducts = useCatalogStore((s) => s.products);
  const catalogLoaded = useCatalogStore((s) => s.loaded);
  const catalogError = useCatalogStore((s) => s.error);
  const settings = useCatalogStore((s) => s.settings);
  const refreshCatalog = useCatalogStore((s) => s.refresh);

  const payloadSignature = useMemo(
    () =>
      Object.entries(cart)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, q]) => `${k}=${q}`)
        .join("&") +
      `|${giftRibbonCart}|${giftNoteCart}|${name.trim()}|${phone.trim()}|${addr.trim()}|${area}|${pay}`,
    [cart, giftRibbonCart, giftNoteCart, name, phone, addr, area, pay]
  );
  const [idempotencyKey, setIdempotencyKey] = useState("");
  useEffect(() => {
    setIdempotencyKey(crypto.randomUUID());
  }, [payloadSignature]);

  useEffect(() => setMounted(true), []);

  const renderTurnstile = useCallback(() => {
    if (
      !turnstileSiteKey ||
      !turnstileContainer.current ||
      widgetId.current !== null ||
      !window.turnstile
    ) {
      return;
    }
    setTurnstileLoadError(false);
    widgetId.current = window.turnstile.render(turnstileContainer.current, {
      sitekey: turnstileSiteKey,
      action: "checkout",
      theme: resolvedTheme === "dark" ? "dark" : "light",
      callback: (token: string) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
      "error-callback": () => setTurnstileToken(""),
    });
  }, [turnstileSiteKey, resolvedTheme]);

  const rawCartQty = Object.values(cart).reduce((s, q) => s + (q > 0 ? q : 0), 0);
  const items =
    mounted && catalogLoaded ? getValidCartEntries(cart, catalogProducts) : [];

  useEffect(() => {
    if (mounted && items.length > 0) {
      renderTurnstile();
    }
    return () => {
      if (widgetId.current !== null && window.turnstile?.remove) {
        window.turnstile.remove(widgetId.current);
        widgetId.current = null;
      }
    };
  }, [mounted, items.length, renderTurnstile]);

  if (!mounted) return null;

  if (rawCartQty > 0 && !catalogLoaded) {
    return (
      <div className="max-w-[540px] mx-auto px-4 pt-16 text-center">
        {catalogError ? (
          <div className="rounded-3xl bg-surface border border-line p-8">
            <h1 className="font-display font-semibold text-2xl">
              Could not verify live prices and stock
            </h1>
            <p className="text-sm text-mute mt-2">
              Please retry loading current catalog availability before checkout.
            </p>
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="mt-5 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <p className="text-sm text-mute">Loading live checkout details...</p>
        )}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-[540px] mx-auto px-4 pt-16 text-center">
        <h1 className="font-display font-semibold text-3xl">Your bag is empty</h1>
        <Link
          href="/shop"
          className="mt-5 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
        >
          Shop collection
        </Link>
      </div>
    );
  }

  const sub = items.reduce((s, it) => s + it.product.price * it.qty, 0);
  const delivery =
    sub >= settings.free_delivery_min
      ? 0
      : area === "in"
        ? settings.delivery_fee_in
        : settings.delivery_fee_out;
  const total = sub + delivery;
  const ribbonObj = RIBBONS.find((r) => r.id === giftRibbonCart);
  const hasStockIssue = items.some((it) => {
    const avail = getVariantStock(it.product, it.size);
    return avail <= 0 || it.qty > avail;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasStockIssue) {
      setErrors({ form: "One or more items in your bag are out of stock." });
      return;
    }
    const parsed = checkoutSchema.safeParse({ name, phone, addr, area, pay });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      parsed.error.issues.forEach((iss) => {
        const key = String(iss.path[0] || "form");
        if (!next[key]) next[key] = iss.message;
      });
      setErrors(next);
      return;
    }
    if (!turnstileSiteKey || !turnstileToken) {
      setErrors({ form: "Please complete the security check below before placing your order." });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey || undefined,
          turnstileToken,
          ...parsed.data,
          giftRibbon: giftRibbonCart,
          giftNote: giftNoteCart,
          items: items.map((it) => ({
            productId: it.product.id,
            size: it.size,
            qty: it.qty,
            isGift: it.isGift,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: OrderRecord;
        error?: string;
      };
      if (!res.ok || !data.order || !data.order.accessToken) {
        setErrors({ form: data.error || "Could not place order. Please try again." });
        return;
      }
      const token = data.order.accessToken;
      recordOrder(data.order);
      void refreshCatalog();
      router.push(`/order/${encodeURIComponent(token)}`);
    } catch {
      setErrors({ form: "Network error. Please check your connection and try again." });
    } finally {
      setSubmitting(false);
      if (widgetId.current !== null && window.turnstile) {
        window.turnstile.reset(widgetId.current);
      }
      setTurnstileToken("");
    }
  };

  return (
    <>
      {turnstileSiteKey && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderTurnstile}
          onError={() => setTurnstileLoadError(true)}
        />
      )}
      <div className="max-w-[1060px] mx-auto px-4 md:px-6 pt-8 pb-14">
        <h1 className="font-display font-semibold text-3xl md:text-4xl mb-2">
          Checkout
        </h1>
        <p className="text-sm text-mute mb-8">Cash on delivery available nationwide.</p>

        <div className="grid lg:grid-cols-[1.25fr_0.9fr] gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)] space-y-4"
          >
            <div>
              <label htmlFor="co-name" className="block text-xs font-bold uppercase tracking-wider text-mute mb-1.5">
                Full name
              </label>
              <input
                id="co-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "co-name-err" : undefined}
                placeholder="Nusrat Jahan"
                autoComplete="name"
                className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta aria-[invalid=true]:border-err"
              />
              {errors.name && <p id="co-name-err" className="text-xs font-semibold text-err mt-1">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="co-phone" className="block text-xs font-bold uppercase tracking-wider text-mute mb-1.5">
                Mobile number
              </label>
              <input
                id="co-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "co-phone-err" : undefined}
                placeholder="017XXXXXXXX"
                inputMode="tel"
                autoComplete="tel"
                className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta aria-[invalid=true]:border-err"
              />
              {errors.phone && <p id="co-phone-err" className="text-xs font-semibold text-err mt-1">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="co-addr" className="block text-xs font-bold uppercase tracking-wider text-mute mb-1.5">
                Address
              </label>
              <textarea
                id="co-addr"
                rows={3}
                value={addr}
                onChange={(e) => setAddr(e.target.value)}
                aria-invalid={Boolean(errors.addr)}
                aria-describedby={errors.addr ? "co-addr-err" : undefined}
                autoComplete="street-address"
                placeholder="House, road, area, district"
                className="w-full p-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta aria-[invalid=true]:border-err"
              />
              {errors.addr && <p id="co-addr-err" className="text-xs font-semibold text-err mt-1">{errors.addr}</p>}
            </div>

            <div>
              <label htmlFor="co-area" className="block text-xs font-bold uppercase tracking-wider text-mute mb-1.5">
                Area
              </label>
              <select
                id="co-area"
                value={area}
                onChange={(e) => setArea(e.target.value as "in" | "out")}
                className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              >
                <option value="in">
                  Inside Dhaka ({sub >= settings.free_delivery_min ? "Free" : `৳${settings.delivery_fee_in}`})
                </option>
                <option value="out">
                  Outside Dhaka ({sub >= settings.free_delivery_min ? "Free" : `৳${settings.delivery_fee_out}`})
                </option>
              </select>
            </div>

            <fieldset>
              <legend className="block text-xs font-bold uppercase tracking-wider text-mute mb-2">
                Payment method
              </legend>
              <div className="grid gap-2.5">
                {PAYMENT_OPTIONS.map((opt) => {
                  const selected = pay === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl border p-3 cursor-pointer transition-all select-none",
                        selected
                          ? "border-brand-cta bg-brand-soft/60 ring-1 ring-brand-cta"
                          : "border-line bg-soft hover:border-line-strong"
                      )}
                    >
                      <input
                        type="radio"
                        name="pay"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setPay(opt.value)}
                        className="sr-only"
                      />
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={cn(
                            "w-4 h-4 rounded-full border-2 grid place-items-center shrink-0 transition-colors",
                            selected ? "border-brand-cta" : "border-mute/50"
                          )}
                          aria-hidden="true"
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-brand-cta" />}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-[13.5px] font-semibold leading-tight text-ink truncate">
                            {opt.label}
                          </span>
                          <span className="block text-[11px] text-mute mt-0.5 truncate">
                            {opt.hint}
                          </span>
                        </div>
                      </div>
                      <PaymentLogo method={opt.value} />
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              {turnstileSiteKey ? (
                <>
                  <div ref={turnstileContainer} className="min-h-[65px]" />
                  {turnstileLoadError && (
                    <p className="mt-1.5 text-xs font-semibold text-err">
                      Security widget failed to load. Please disable content blockers for this page and reload.
                    </p>
                  )}
                </>
              ) : (
                <div className="rounded-2xl bg-soft border border-line px-4 py-3 text-xs text-err font-semibold">
                  Human verification (Turnstile site key) is not configured yet.
                </div>
              )}
            </div>

            <p className="text-xs text-mute pt-1 leading-relaxed">
              By placing an order, you agree to our{" "}
              <Link href="/terms" className="font-semibold text-brand-cta hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-semibold text-brand-cta hover:underline">
                Privacy Policy
              </Link>
              .
            </p>

            {hasStockIssue && (
              <div className="rounded-2xl bg-[var(--err-bg)] border border-err/25 px-3.5 py-2.5 flex items-start gap-2 text-xs text-err font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Some items in your bag exceed current live stock. Please update your bag before checking out.
                </span>
              </div>
            )}

            {errors.form && (
              <p className="text-xs font-semibold text-err">{errors.form}</p>
            )}

            <button
              type="submit"
              disabled={submitting || hasStockIssue || !turnstileSiteKey}
              className="w-full h-12 mt-2 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? "Placing order..." : <>Place order &middot; <Price amount={total} /></>}
            </button>
          </form>

          <aside className="lg:sticky lg:top-24 rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)]">
            <h2 className="font-display font-semibold text-lg mb-4">Summary</h2>
            <ul className="space-y-3 mb-4">
              {items.map((it) => {
                const avail = getVariantStock(it.product, it.size);
                const soldOut = avail <= 0;
                const overLimit = avail > 0 && it.qty > avail;
                return (
                  <li key={it.key} className="flex items-center gap-3">
                    <img
                      src={it.product.image}
                      alt={it.product.name}
                      className="w-12 h-12 rounded-xl object-cover bg-soft art-img"
                    />
                    <div className="flex-1 min-w-0 text-sm">
                      <p className="font-semibold truncate flex items-center gap-1.5">
                        <span className="truncate">{it.product.name}</span>
                        {it.isGift && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold shrink-0">
                            <Gift className="w-2.5 h-2.5" /> Gift
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-mute">
                        Qty {it.qty}
                        {it.size ? ` · ${it.size}` : ""}
                      </p>
                      {(soldOut || overLimit) && (
                        <p className="text-[11px] font-semibold text-err">
                          {soldOut ? "Sold out" : `Only ${avail} left`}
                        </p>
                      )}
                    </div>
                    <Price amount={it.product.price * it.qty} className="text-sm font-bold" />
                  </li>
                );
              })}
            </ul>
            {(ribbonObj || giftNoteCart) && (
              <div className="mb-4 px-3 py-2.5 rounded-xl bg-brand-soft space-y-1">
                {ribbonObj && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: ribbonObj.hex }}
                    />
                    <span>Gift Box · {ribbonObj.label} ribbon</span>
                  </div>
                )}
                {giftNoteCart && <p className="font-note text-lg">“{giftNoteCart}”</p>}
              </div>
            )}
            <div className="border-t border-line pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-mute">Items</span>
                <Price amount={sub} className="font-semibold" />
              </div>
              <div className="flex justify-between">
                <span className="text-mute">Delivery</span>
                {delivery ? (
                  <Price amount={delivery} className="font-semibold" />
                ) : (
                  <span className="font-semibold text-ok">Free</span>
                )}
              </div>
              <div className="border-t border-line pt-3 flex justify-between items-baseline">
                <span className="font-bold">Total</span>
                <Price amount={total} className="text-xl font-bold" />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
