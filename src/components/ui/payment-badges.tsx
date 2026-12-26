import { cn } from "@/lib/cn";

export type PaymentMethod =
  | "Cash on delivery"
  | "bKash (demo)"
  | "Nagad (demo)"
  | "Card (demo)";

export function PaymentLogo({
  method,
  className,
}: {
  method: PaymentMethod;
  className?: string;
}) {
  if (method === "Cash on delivery") {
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

  if (method === "bKash (demo)") {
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

  if (method === "Nagad (demo)") {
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

export function PaymentBadges({ className }: { className?: string }) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      aria-label="Accepted payment methods"
    >
      <PaymentLogo method="Cash on delivery" className="px-1.5" />
      <PaymentLogo method="bKash (demo)" className="px-1.5" />
      <PaymentLogo method="Nagad (demo)" className="px-1.5" />
      <span
        className="inline-flex items-center justify-center rounded-md bg-white border border-black/10 dark:border-white/15 px-1.5 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0"
        title="Visa"
      >
        <img
          src="/payments/visa.svg"
          alt="Visa"
          className="h-[11px] w-auto object-contain"
        />
      </span>
      <span
        className="inline-flex items-center justify-center rounded-md bg-white border border-black/10 dark:border-white/15 px-1.5 h-8 shadow-[0_1px_2px_rgba(0,0,0,0.04)] shrink-0"
        title="Mastercard"
      >
        <img
          src="/payments/mastercard.svg"
          alt="Mastercard"
          className="h-[16px] w-auto object-contain"
        />
      </span>
    </div>
  );
}
