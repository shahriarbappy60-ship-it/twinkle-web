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

export type InvoicePaymentTone = "paid" | "due" | "partial" | "muted";

export interface InvoicePaymentSummary {
  tone: InvoicePaymentTone;
  stampLabel: string;
  statusLabel: string;
  paidAmount: number | null;
  dueAmount: number | null;
  note: string;
}

/**
 * Computes strictly factual invoice payment status, paid amount, and balance due
 * directly from real order fields (never invents partial-advance balances).
 */
export function computeInvoicePaymentSummary(
  input: CodCalculationInput
): InvoicePaymentSummary {
  const cod = isCashOnDelivery(input.paymentMethod);
  const methodLabel = (input.paymentMethod ?? "").trim() || "Payment";
  const payStatus = (input.paymentStatus ?? "unpaid").toLowerCase();
  const orderStatus = (input.orderStatus ?? "pending").toLowerCase();
  const safeTotal = Math.max(0, Math.round(Number(input.total) || 0));

  if (orderStatus === "cancelled") {
    return {
      tone: "muted",
      stampLabel: "CANCELLED",
      statusLabel: "Order Cancelled",
      paidAmount: payStatus === "paid" ? safeTotal : 0,
      dueAmount: 0,
      note:
        payStatus === "paid"
          ? "Order cancelled — please contact support regarding refund status."
          : "This order has been cancelled. No payment is due.",
    };
  }

  if (payStatus === "refunded") {
    return {
      tone: "muted",
      stampLabel: "REFUNDED",
      statusLabel: "Refunded",
      paidAmount: 0,
      dueAmount: 0,
      note: "This order has been refunded. No payment is due.",
    };
  }

  if (payStatus === "paid") {
    return {
      tone: "paid",
      stampLabel: "PAID",
      statusLabel: cod ? "Paid (Cash on Delivery)" : `Paid (${methodLabel})`,
      paidAmount: safeTotal,
      dueAmount: 0,
      note: "Payment received in full. Thank you for shopping with Twinkle.",
    };
  }

  if (payStatus === "partial") {
    return {
      tone: "partial",
      stampLabel: "PARTIAL",
      statusLabel: "Partial Payment Received",
      paidAmount: null,
      dueAmount: null,
      note: "An advance payment is recorded on this order. Please confirm the exact remaining balance before delivery.",
    };
  }

  return {
    tone: "due",
    stampLabel: cod ? "DUE · COD" : "PAYMENT DUE",
    statusLabel: cod ? "Due on Delivery (COD)" : `Payment Due (${methodLabel})`,
    paidAmount: 0,
    dueAmount: safeTotal,
    note: cod
      ? "Please inspect the sealed parcel and item count upon arrival before paying cash on delivery."
      : "Payment is pending confirmation. Please contact support if you have already paid.",
  };
}
