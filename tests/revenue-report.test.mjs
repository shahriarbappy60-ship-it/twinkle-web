import test from "node:test";
import assert from "node:assert/strict";
import { loadTsModule } from "./helpers/load-ts.mjs";

const rev = loadTsModule("src/lib/revenue.ts");

test("resolveRevenueDateBounds computes exact BDT (UTC+6) calendar boundaries", () => {
  // 2026-12-27 19:00 UTC === 2026-12-28 01:00 BDT
  const now = new Date("2026-12-27T19:00:00.000Z");

  const today = rev.resolveRevenueDateBounds("today", null, null, now);
  assert.equal(today.fromDate, "2026-12-28");
  assert.equal(today.toDate, "2026-12-28");
  assert.equal(today.startIso, "2026-12-27T18:00:00.000Z");
  assert.equal(today.endIsoExclusive, "2026-12-28T18:00:00.000Z");

  const lastMonth = rev.resolveRevenueDateBounds("last_month", null, null, now);
  assert.equal(lastMonth.fromDate, "2026-11-01");
  assert.equal(lastMonth.toDate, "2026-11-30");
  assert.equal(lastMonth.startIso, "2026-10-31T18:00:00.000Z");
  assert.equal(lastMonth.endIsoExclusive, "2026-11-30T18:00:00.000Z");

  // Reversed custom dates are normalized automatically
  const custom = rev.resolveRevenueDateBounds("custom", "2026-12-20", "2026-12-10", now);
  assert.equal(custom.fromDate, "2026-12-10");
  assert.equal(custom.toDate, "2026-12-20");
  assert.equal(custom.startIso, "2026-12-09T18:00:00.000Z");
  assert.equal(custom.endIsoExclusive, "2026-12-20T18:00:00.000Z");

  const all = rev.resolveRevenueDateBounds("all", null, null, now);
  assert.equal(all.startIso, null);
  assert.equal(all.endIsoExclusive, null);
});

test("buildRevenueSummary separates paid, due, cost, profit, and excluded orders accurately", () => {
  const bounds = rev.resolveRevenueDateBounds("all");
  const report = rev.buildRevenueSummary(
    [
      {
        id: 1,
        orderNo: "1001",
        invoiceNo: "TW-INV-000001",
        customerName: "Asha",
        phone: "01711111111",
        area: "in",
        status: "delivered",
        paymentMethod: "bKash (demo)",
        paymentStatus: "paid",
        subtotal: 1000,
        deliveryFee: 60,
        total: 1060,
        createdAt: "2026-12-20T10:00:00.000Z",
        itemCount: 2,
        productCost: 600,
        missingCostLines: 0,
      },
      {
        id: 2,
        orderNo: "1002",
        invoiceNo: "TW-INV-000002",
        customerName: "Rafi",
        phone: "01811111111",
        area: "out",
        status: "pending",
        paymentMethod: "Cash on delivery",
        paymentStatus: "unpaid",
        subtotal: 2000,
        deliveryFee: 120,
        total: 2120,
        createdAt: "2026-12-21T10:00:00.000Z",
        itemCount: 1,
        productCost: 0,
        missingCostLines: 1,
      },
      {
        id: 3,
        orderNo: "1003",
        invoiceNo: "TW-INV-000003",
        customerName: "Cancelled User",
        phone: "01911111111",
        area: "in",
        status: "cancelled",
        paymentMethod: "Nagad (demo)",
        paymentStatus: "unpaid",
        subtotal: 500,
        deliveryFee: 60,
        total: 560,
        createdAt: "2026-12-22T10:00:00.000Z",
        itemCount: 1,
        productCost: 200,
        missingCostLines: 0,
      },
    ],
    bounds
  );

  assert.equal(report.summary.countedOrders, 2);
  assert.equal(report.summary.excludedOrders, 1);
  assert.equal(report.summary.excludedTotal, 560);
  assert.equal(report.summary.totalSales, 3180);
  assert.equal(report.summary.subtotalSales, 3000);
  assert.equal(report.summary.deliveryTotal, 180);
  assert.equal(report.summary.collectedAmount, 1060);
  assert.equal(report.summary.dueAmount, 2120);
  assert.equal(report.summary.productCost, 600);
  assert.equal(report.summary.estimatedProfit, 2400);
  assert.equal(report.summary.missingCostLines, 1);
  assert.equal(report.summary.deliveredOrders, 1);
  assert.equal(report.summary.activeOrders, 1);

  const bkash = report.byPayment.find((r) => r.bucket === "bKash");
  const cod = report.byPayment.find((r) => r.bucket === "COD");
  assert.equal(bkash.totalSales, 1060);
  assert.equal(bkash.collected, 1060);
  assert.equal(cod.totalSales, 2120);
  assert.equal(cod.due, 2120);
});

test("formatRevenueCsv neutralizes formula injection cells", () => {
  const bounds = rev.resolveRevenueDateBounds("all");
  const report = rev.buildRevenueSummary(
    [
      {
        id: 1,
        orderNo: "1001",
        invoiceNo: null,
        customerName: "=SUM(A1:A2)",
        phone: "01711111111",
        area: "in",
        status: "delivered",
        paymentMethod: "Cash on delivery",
        paymentStatus: "paid",
        subtotal: 500,
        deliveryFee: 60,
        total: 560,
        createdAt: "2026-12-20T10:00:00.000Z",
        itemCount: 1,
        productCost: 300,
        missingCostLines: 0,
      },
    ],
    bounds
  );
  const csv = rev.formatRevenueCsv(report);
  assert.equal(csv.includes('"\'=SUM(A1:A2)"'), true);
});
