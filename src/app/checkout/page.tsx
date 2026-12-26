"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getValidCartEntries, useTwinkleStore } from "@/store/useTwinkleStore";
import { DELIVERY_FEE, FREE_DELIVERY_MIN } from "@/lib/format";
import { checkoutSchema } from "@/lib/validation";
import { PaymentLogo, type PaymentMethod } from "@/components/ui/payment-badges";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/cn";

const PAYMENT_OPTIONS: {
  value: PaymentMethod;
  label: string;
  hint: string;
}[] = [
  { value: "Cash on delivery", label: "Cash on delivery", hint: "Pay on arrival" },
  { value: "bKash (demo)", label: "bKash", hint: "Wallet · demo" },
  { value: "Nagad (demo)", label: "Nagad", hint: "Wallet · demo" },
  { value: "Card (demo)", label: "Card", hint: "Visa / MC · demo" },
];

export default function CheckoutPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [area, setArea] = useState<"in" | "out">("in");
  const [pay, setPay] = useState<PaymentMethod>("Cash on delivery");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [addr, setAddr] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const cart = useTwinkleStore((s) => s.cart);
  const giftNoteCart = useTwinkleStore((s) => s.giftNoteCart);
  const placeOrder = useTwinkleStore((s) => s.placeOrder);

  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const items = getValidCartEntries(cart);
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
  const delivery = sub >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE[area];
  const total = sub + delivery;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    setErrors({});
    const order = placeOrder({
      ...parsed.data,
      sub,
      delivery,
      total,
      giftNote: giftNoteCart,
      items: items.map((it) => ({
        id: it.product.id,
        name: it.product.name,
        size: it.size,
        qty: it.qty,
        price: it.product.price,
      })),
    });
    router.push(`/order/${order.no}`);
  };

  return (
    <div className="max-w-[1060px] mx-auto px-4 md:px-6 pt-8 pb-14">
      <h1 className="font-display font-semibold text-3xl md:text-4xl mb-2">
        Checkout
      </h1>
      <p className="text-sm text-mute mb-8">Demo mode · No charge is made.</p>

      <div className="grid lg:grid-cols-[1.25fr_0.9fr] gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)] space-y-4"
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
              placeholder="Nusrat Jahan"
              autoComplete="name"
              className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta aria-[invalid=true]:border-err"
            />
            {errors.name && <p className="text-xs font-semibold text-err mt-1">{errors.name}</p>}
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
              placeholder="017XXXXXXXX"
              inputMode="tel"
              autoComplete="tel"
              className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta aria-[invalid=true]:border-err"
            />
            {errors.phone && <p className="text-xs font-semibold text-err mt-1">{errors.phone}</p>}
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
              placeholder="House, road, area, district"
              className="w-full p-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta aria-[invalid=true]:border-err"
            />
            {errors.addr && <p className="text-xs font-semibold text-err mt-1">{errors.addr}</p>}
          </div>

          <div>
            <label htmlFor="co-area" className="block text-xs font-bold uppercase tracking-wider text-mute mb-1.5">
              Area
            </label>
            <select
              id="co-area"
              value={area}
              onChange={(e) => setArea(e.target.value as "in" | "out")}
              className="w-full h-12 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
            >
              <option value="in">Inside Dhaka ({sub >= FREE_DELIVERY_MIN ? "Free" : "৳60"})</option>
              <option value="out">Outside Dhaka ({sub >= FREE_DELIVERY_MIN ? "Free" : "৳120"})</option>
            </select>
          </div>

          <fieldset>
            <legend className="block text-xs font-bold uppercase tracking-wider text-mute mb-2">
              Payment method
            </legend>
            <div className="grid sm:grid-cols-2 gap-2.5">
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

          <button
            type="submit"
            className="w-full h-12 mt-2 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors cursor-pointer"
          >
            Place demo order &middot; <Price amount={total} />
          </button>
        </form>

        <aside className="lg:sticky lg:top-24 rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)]">
          <h2 className="font-display font-semibold text-lg mb-4">Summary</h2>
          <ul className="space-y-3 mb-4">
            {items.map((it) => (
              <li key={it.key} className="flex items-center gap-3">
                <img
                  src={it.product.image}
                  alt={it.product.name}
                  className="w-12 h-12 rounded-xl object-cover bg-soft art-img"
                />
                <div className="flex-1 min-w-0 text-sm">
                  <p className="font-semibold truncate">{it.product.name}</p>
                  <p className="text-xs text-mute">
                    Qty {it.qty}
                    {it.size ? ` · ${it.size}` : ""}
                  </p>
                </div>
                <Price amount={it.product.price * it.qty} className="text-sm font-bold" />
              </li>
            ))}
          </ul>
          {giftNoteCart && (
            <div className="mb-4 px-3 py-2 rounded-xl bg-brand-soft font-note text-lg">
              “{giftNoteCart}”
            </div>
          )}
          <div className="border-t border-line pt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-mute">Items</span>
              <Price amount={sub} className="font-semibold" />
            </div>
            <div className="flex justify-between">
              <span className="text-mute">Delivery</span>
              {delivery ? <Price amount={delivery} className="font-semibold" /> : <span className="font-semibold text-ok">Free</span>}
            </div>
            <div className="border-t border-line pt-3 flex justify-between items-baseline">
              <span className="font-bold">Total</span>
              <Price amount={total} className="text-xl font-bold" />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
