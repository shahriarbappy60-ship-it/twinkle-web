import type { OrderStatus, PaymentStatus } from "./cms-validation";

export function formatInvoiceNo(seq: number): string {
  const safe = Math.max(1, Math.floor(seq));
  return `TW-INV-${String(safe).padStart(6, "0")}`;
}

export interface CodCalculationInput {
  paymentMethod: string;
  paymentStatus: PaymentStatus | string | undefined;
  orderStatus: OrderStatus | string | undefined;
  total: number;
}

export interface CodCalculationResult {
  isCod: boolean;
  amount: number;
  label: string;
  note?: string;
}

export function isCashOnDelivery(paymentMethod: string | null | undefined): boolean {
  const norm = (paymentMethod ?? "").trim().toLowerCase();
  return norm === "cash on delivery" || norm === "cod";
}

/**
 * Determines the amount to display in the packing slip "COD to collect" box.
 * Never invents partial-advance balances; prompts verification when paymentStatus is "partial".
 */
export function computeCodToCollect(input: CodCalculationInput): CodCalculationResult {
  const cod = isCashOnDelivery(input.paymentMethod);
  const payStatus = (input.paymentStatus ?? "unpaid").toLowerCase();
  const orderStatus = (input.orderStatus ?? "pending").toLowerCase();
  const safeTotal = Math.max(0, Math.round(Number(input.total) || 0));

  if (orderStatus === "cancelled") {
    return {
      isCod: cod,
      amount: 0,
      label: "Cancelled — do not collect",
    };
  }

  if (cod) {
    if (payStatus === "paid" || payStatus === "refunded") {
      return {
        isCod: true,
        amount: 0,
        label: payStatus === "refunded" ? "Refunded — do not collect" : "Paid — collect ৳0",
      };
    }
    if (payStatus === "partial") {
      return {
        isCod: true,
        amount: safeTotal,
        label: "Collect on delivery (verify advance)",
        note: "Partial payment recorded. Verify advance paid before collecting remaining balance.",
      };
    }
    return {
      isCod: true,
      amount: safeTotal,
      label: "COD — collect on delivery",
    };
  }

  // Non-COD (bKash / Nagad / Card)
  if (payStatus === "paid") {
    return {
      isCod: false,
      amount: 0,
      label: `Prepaid (${input.paymentMethod}) — collect ৳0`,
    };
  }
  if (payStatus === "refunded") {
    return {
      isCod: false,
      amount: 0,
      label: "Refunded — do not collect",
    };
  }
  return {
    isCod: false,
    amount: safeTotal,
    label: `Payment pending (${input.paymentMethod})`,
    note: `Current status: ${payStatus}. Confirm payment before handover.`,
  };
}

export interface BusinessProfileDisplay {
  name: string;
  address: string;
  phone: string;
  dbid: string;
}

export function cleanBusinessProfile(
  input: Partial<BusinessProfileDisplay> | null | undefined
): BusinessProfileDisplay {
  return {
    name: (input?.name ?? "").trim(),
    address: (input?.address ?? "").trim(),
    phone: (input?.phone ?? "").trim(),
    dbid: (input?.dbid ?? "").trim(),
  };
}
