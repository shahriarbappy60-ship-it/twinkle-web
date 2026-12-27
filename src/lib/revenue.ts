import type { OrderStatus, PaymentStatus, ReturnStatus } from "./cms-validation";

export type RevenueRangeKey = "today" | "7d" | "month" | "last_month" | "all" | "custom";

export const BDT_OFFSET_MS = 6 * 60 * 60 * 1000; // Asia/Dhaka is UTC+6 (no DST)

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface RevenueDateBounds {
  range: RevenueRangeKey;
  label: string;
  fromDate: string | null; // YYYY-MM-DD in BDT
  toDate: string | null;   // YYYY-MM-DD in BDT (inclusive)
  startIso: string | null; // UTC ISO inclusive
  endIsoExclusive: string | null; // UTC ISO exclusive
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function bdtDateStartToUtcIso(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - BDT_OFFSET_MS).toISOString();
}

function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

function formatPrettyDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatPrettyMonth(year: number, monthIndex: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  return dt.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function isValidYmd(ymd: string | null | undefined): ymd is string {
  if (!ymd || !DATE_RE.test(ymd)) return false;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidCustomDateBounds(
  rawFrom: string | null | undefined,
  rawTo: string | null | undefined
): boolean {
  return isValidYmd(rawFrom) && isValidYmd(rawTo);
}

/**
 * Computes UTC ISO bounds matching calendar days in Bangladesh Standard Time (UTC+6).
 */
export function resolveRevenueDateBounds(
  rawRange: string | null | undefined,
  rawFrom?: string | null,
  rawTo?: string | null,
  nowDate: Date = new Date()
): RevenueDateBounds {
  const bdtNow = new Date(nowDate.getTime() + BDT_OFFSET_MS);
  const y = bdtNow.getUTCFullYear();
  const m = bdtNow.getUTCMonth();
  const d = bdtNow.getUTCDate();
  const todayYmd = formatYmd(y, m, d);

  const normalized = (rawRange ?? "month").trim().toLowerCase();

  if (normalized === "today") {
    return {
      range: "today",
      label: `Today · ${formatPrettyDate(todayYmd)}`,
      fromDate: todayYmd,
      toDate: todayYmd,
      startIso: bdtDateStartToUtcIso(todayYmd),
      endIsoExclusive: bdtDateStartToUtcIso(addDaysToYmd(todayYmd, 1)),
    };
  }

  if (normalized === "7d") {
    const startYmd = addDaysToYmd(todayYmd, -6);
    return {
      range: "7d",
      label: `Last 7 days · ${formatPrettyDate(startYmd)} – ${formatPrettyDate(todayYmd)}`,
      fromDate: startYmd,
      toDate: todayYmd,
      startIso: bdtDateStartToUtcIso(startYmd),
      endIsoExclusive: bdtDateStartToUtcIso(addDaysToYmd(todayYmd, 1)),
    };
  }

  if (normalized === "last_month") {
    const prevStart = new Date(Date.UTC(y, m - 1, 1));
    const py = prevStart.getUTCFullYear();
    const pm = prevStart.getUTCMonth();
    const thisMonthFirst = formatYmd(y, m, 1);
    const prevFirst = formatYmd(py, pm, 1);
    const prevLast = addDaysToYmd(thisMonthFirst, -1);
    return {
      range: "last_month",
      label: formatPrettyMonth(py, pm),
      fromDate: prevFirst,
      toDate: prevLast,
      startIso: bdtDateStartToUtcIso(prevFirst),
      endIsoExclusive: bdtDateStartToUtcIso(thisMonthFirst),
    };
  }

  if (normalized === "all") {
    return {
      range: "all",
      label: "All time",
      fromDate: null,
      toDate: null,
      startIso: null,
      endIsoExclusive: null,
    };
  }

  if (normalized === "custom" && isValidYmd(rawFrom) && isValidYmd(rawTo)) {
    const fromYmd = rawFrom <= rawTo ? rawFrom : rawTo;
    const toYmd = rawFrom <= rawTo ? rawTo : rawFrom;
    return {
      range: "custom",
      label:
        fromYmd === toYmd
          ? formatPrettyDate(fromYmd)
          : `${formatPrettyDate(fromYmd)} – ${formatPrettyDate(toYmd)}`,
      fromDate: fromYmd,
      toDate: toYmd,
      startIso: bdtDateStartToUtcIso(fromYmd),
      endIsoExclusive: bdtDateStartToUtcIso(addDaysToYmd(toYmd, 1)),
    };
  }

  // Default: current month in BDT
  const firstOfMonth = formatYmd(y, m, 1);
  const nextMonth = new Date(Date.UTC(y, m + 1, 1));
  const firstOfNextMonth = formatYmd(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth(), 1);
  return {
    range: "month",
    label: formatPrettyMonth(y, m),
    fromDate: firstOfMonth,
    toDate: todayYmd,
    startIso: bdtDateStartToUtcIso(firstOfMonth),
    endIsoExclusive: bdtDateStartToUtcIso(firstOfNextMonth),
  };
}

export type PaymentMethodBucket = "COD" | "bKash" | "Nagad" | "Card" | "Other";

export function normalizePaymentBucket(method: string): PaymentMethodBucket {
  const m = method.toLowerCase();
  if (m.includes("cash") || m.includes("cod")) return "COD";
  if (m.includes("bkash")) return "bKash";
  if (m.includes("nagad")) return "Nagad";
  if (m.includes("card") || m.includes("visa") || m.includes("master")) return "Card";
  return "Other";
}

export interface RevenueOrderInput {
  id: number;
  orderNo: string;
  invoiceNo: string | null;
  customerName: string;
  phone: string;
  area: "in" | "out";
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  returnStatus?: ReturnStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: string;
  itemCount: number;
  productCost: number;
  missingCostLines: number;
}

export interface PaymentBreakdownRow {
  bucket: PaymentMethodBucket;
  orders: number;
  totalSales: number;
  collected: number;
  due: number;
}

export interface RevenueOrderRow {
  id: number;
  orderNo: string;
  invoiceNo: string | null;
  customerName: string;
  phone: string;
  area: "in" | "out";
  status: OrderStatus;
  paymentMethod: string;
  paymentBucket: PaymentMethodBucket;
  paymentStatus: PaymentStatus;
  returnStatus: ReturnStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  productCost: number;
  estProfit: number;
  profitIncomplete: boolean;
  excluded: boolean;
  exclusionReason: string | null;
  itemCount: number;
  createdAt: string;
}

export interface RevenueSummary {
  totalSales: number;
  subtotalSales: number;
  deliveryTotal: number;
  collectedAmount: number;
  dueAmount: number;
  productCost: number;
  estimatedProfit: number;
  profitIncomplete: boolean;
  countedOrders: number;
  deliveredOrders: number;
  activeOrders: number;
  excludedOrders: number;
  excludedTotal: number;
  missingCostLines: number;
}

export interface RevenueReportPayload {
  bounds: RevenueDateBounds;
  summary: RevenueSummary;
  byPayment: PaymentBreakdownRow[];
  orders: RevenueOrderRow[];
  generatedAt: string;
}

const BUCKET_ORDER: PaymentMethodBucket[] = ["COD", "bKash", "Nagad", "Card", "Other"];

export function isReturnedOrder(returnStatus: ReturnStatus = "none"): boolean {
  return returnStatus === "received_sellable" || returnStatus === "received_damaged";
}

export function getRevenueExclusionReason(
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  returnStatus: ReturnStatus = "none"
): string | null {
  if (status === "cancelled") return "cancelled";
  if (paymentStatus === "refunded") return "refunded";
  if (paymentStatus === "failed") return "failed";
  if (isReturnedOrder(returnStatus)) return "returned";
  return null;
}

export function isExcludedFromRevenue(
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  returnStatus: ReturnStatus = "none"
): boolean {
  return getRevenueExclusionReason(status, paymentStatus, returnStatus) !== null;
}

export function buildRevenueSummary(
  orders: RevenueOrderInput[],
  bounds: RevenueDateBounds,
  generatedAt: string = new Date().toISOString()
): RevenueReportPayload {
  const bucketMap = new Map<PaymentMethodBucket, PaymentBreakdownRow>();
  for (const b of BUCKET_ORDER) {
    bucketMap.set(b, { bucket: b, orders: 0, totalSales: 0, collected: 0, due: 0 });
  }

  let totalSales = 0;
  let subtotalSales = 0;
  let deliveryTotal = 0;
  let collectedAmount = 0;
  let dueAmount = 0;
  let productCost = 0;
  let countedOrders = 0;
  let deliveredOrders = 0;
  let activeOrders = 0;
  let excludedOrders = 0;
  let excludedTotal = 0;
  let missingCostLines = 0;

  const rows: RevenueOrderRow[] = orders.map((o) => {
    const returnStatus: ReturnStatus = o.returnStatus ?? "none";
    const exclusionReason = getRevenueExclusionReason(o.status, o.paymentStatus, returnStatus);
    const excluded = exclusionReason !== null;
    const paymentBucket = normalizePaymentBucket(o.paymentMethod);
    const profitIncomplete = !excluded && o.missingCostLines > 0;

    if (excluded) {
      excludedOrders += 1;
      excludedTotal += o.total;
    } else {
      countedOrders += 1;
      totalSales += o.total;
      subtotalSales += o.subtotal;
      deliveryTotal += o.deliveryFee;
      productCost += o.productCost;
      missingCostLines += o.missingCostLines;

      if (o.paymentStatus === "paid") {
        collectedAmount += o.total;
      } else {
        dueAmount += o.total;
      }

      if (o.status === "delivered") {
        deliveredOrders += 1;
      } else {
        activeOrders += 1;
      }

      const bucket = bucketMap.get(paymentBucket)!;
      bucket.orders += 1;
      bucket.totalSales += o.total;
      if (o.paymentStatus === "paid") {
        bucket.collected += o.total;
      } else {
        bucket.due += o.total;
      }
    }

    return {
      id: o.id,
      orderNo: o.orderNo,
      invoiceNo: o.invoiceNo,
      customerName: o.customerName,
      phone: o.phone,
      area: o.area,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentBucket,
      paymentStatus: o.paymentStatus,
      returnStatus,
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      total: o.total,
      productCost: o.productCost,
      estProfit: excluded ? 0 : o.subtotal - o.productCost,
      profitIncomplete,
      excluded,
      exclusionReason,
      itemCount: o.itemCount,
      createdAt: o.createdAt,
    };
  });

  const byPayment = BUCKET_ORDER.map((b) => bucketMap.get(b)!).filter(
    (row) => row.bucket !== "Other" || row.orders > 0
  );

  return {
    bounds,
    summary: {
      totalSales,
      subtotalSales,
      deliveryTotal,
      collectedAmount,
      dueAmount,
      productCost,
      estimatedProfit: subtotalSales - productCost,
      profitIncomplete: missingCostLines > 0,
      countedOrders,
      deliveredOrders,
      activeOrders,
      excludedOrders,
      excludedTotal,
      missingCostLines,
    },
    byPayment,
    orders: rows,
    generatedAt,
  };
}

function csvCell(value: string | number): string {
  let str = String(value);
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function formatRevenueCsv(report: RevenueReportPayload): string {
  const headers = [
    "Date",
    "Order No",
    "Invoice No",
    "Customer",
    "Phone",
    "Area",
    "Payment Bucket",
    "Payment Method",
    "Payment Status",
    "Order Status",
    "Return Status",
    "Items",
    "Subtotal (BDT)",
    "Delivery (BDT)",
    "Total (BDT)",
    "Product Cost (BDT)",
    "Est. Profit (BDT)",
    "Cost Complete",
    "Counted In Sales",
  ];

  const lines = [headers.map(csvCell).join(",")];
  for (const o of report.orders) {
    const dt = new Date(o.createdAt).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    });
    lines.push(
      [
        dt,
        `TW-${o.orderNo}`,
        o.invoiceNo ?? "",
        o.customerName,
        o.phone,
        o.area === "in" ? "Inside Dhaka" : "Outside Dhaka",
        o.paymentBucket,
        o.paymentMethod,
        o.paymentStatus,
        o.status,
        o.returnStatus,
        o.itemCount,
        o.subtotal,
        o.deliveryFee,
        o.total,
        o.productCost,
        o.excluded ? 0 : o.estProfit,
        o.excluded ? "N/A" : o.profitIncomplete ? "Incomplete (missing cost)" : "Yes",
        o.excluded ? `No (${o.exclusionReason ?? "excluded"})` : "Yes",
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return lines.join("\r\n");
}
