import { cn } from "@/lib/cn";

export type PaymentMethod = "Cash on delivery";

export function PaymentLogo({
  method,
  className,
}: {
  method: string;
  className?: string;
}) {
  const normalized = method.toLowerCase();

  if (normalized.includes("cash") || normalized.includes("cod")) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-white border border-black/10 dark:border-white/15 px-2 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0",
          className
        )}
        title="Cash on delivery"
      >
        <img
          src="/payments/cod.svg"
          alt="Cash on delivery"
          className="h-[18px] w-auto object-contain"
        />
        <span className="ml-1 text-[10.5px] font-extrabold tracking-tight text-[#266d50] leading-none">
          COD
        </span>
      </span>
    );
  }

  // Legacy historical order display only (checkout is COD only)
  if (normalized.includes("bkash")) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-white border border-black/10 dark:border-white/15 px-2 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0",
          className
        )}
        title="bKash"
      >
        <img
          src="/payments/bkash.svg"
          alt="bKash"
          className="h-[22px] w-auto object-contain"
        />
      </span>
    );
  }

  if (normalized.includes("nagad")) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-white border border-black/10 dark:border-white/15 px-2 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0",
          className
        )}
        title="Nagad"
      >
        <img
          src="/payments/nagad.svg"
          alt="Nagad"
          className="h-[20px] w-auto object-contain"
        />
      </span>
    );
  }

  if (
    normalized.includes("card") ||
    normalized.includes("visa") ||
    normalized.includes("mastercard")
  ) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center gap-1 rounded-md bg-white border border-black/10 dark:border-white/15 px-1.5 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0",
          className
        )}
        title="Visa & Mastercard"
      >
        <img
          src="/payments/visa.svg"
          alt="Visa"
          className="h-[10px] w-auto object-contain"
        />
        <span className="h-3.5 w-px bg-black/10" aria-hidden="true" />
        <img
          src="/payments/mastercard.svg"
          alt="Mastercard"
          className="h-[15px] w-auto object-contain"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md bg-soft border border-line px-2 h-8 text-[11px] font-bold text-ink-soft shrink-0",
        className
      )}
    >
      {method}
    </span>
  );
}

export function PaymentBadges({ className }: { className?: string }) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      aria-label="Accepted payment methods"
    >
      <PaymentLogo method="Cash on delivery" className="px-2" />
      <span className="text-xs font-medium text-mute">
        Pay on delivery across Bangladesh
      </span>
    </div>
  );
}
