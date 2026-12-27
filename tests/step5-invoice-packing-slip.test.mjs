import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { loadTsModule } from "./helpers/load-ts.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function readMigration(name) {
  return fs.readFileSync(path.join(ROOT, "migrations", name), "utf8");
}

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function normalizeSqlArgs(args) {
  return args.map((v) => {
    if (v === undefined) throw new TypeError("D1_TYPE_ERROR: undefined bind value");
    if (typeof v === "boolean") return v ? 1 : 0;
    return v;
  });
}

function createD1Shim(sqliteDb) {
  class PreparedStatement {
    constructor(sql, params = []) {
      this.sql = sql;
      this.params = params;
    }
    bind(...args) {
      return new PreparedStatement(this.sql, normalizeSqlArgs(args));
    }
    async first() {
      const row = sqliteDb.prepare(this.sql).get(...this.params);
      return row ?? null;
    }
    async all() {
      const results = sqliteDb.prepare(this.sql).all(...this.params);
      return { results, success: true, meta: {} };
    }
    async run() {
      const res = sqliteDb.prepare(this.sql).run(...this.params);
      return {
        success: true,
        meta: {
          changes: Number(res.changes ?? 0),
          last_row_id: Number(res.lastInsertRowid ?? 0),
        },
      };
    }
  }

  return {
    prepare(sql) {
      return new PreparedStatement(sql);
    },
    async batch(statements) {
      const results = [];
      sqliteDb.exec("BEGIN IMMEDIATE");
      try {
        for (const st of statements) {
          const trimmed = st.sql.trim().toUpperCase();
          if (trimmed.startsWith("SELECT") || trimmed.startsWith("WITH")) {
            const rows = sqliteDb.prepare(st.sql).all(...st.params);
            results.push({ results: rows, success: true, meta: {} });
          } else {
            const res = sqliteDb.prepare(st.sql).run(...st.params);
            results.push({
              success: true,
              meta: {
                changes: Number(res.changes ?? 0),
                last_row_id: Number(res.lastInsertRowid ?? 0),
              },
            });
          }
        }
        sqliteDb.exec("COMMIT");
        return results;
      } catch (err) {
        try {
          sqliteDb.exec("ROLLBACK");
        } catch {
          // ignore rollback errors
        }
        throw err;
      }
    },
  };
}

let activeEnv = {};
let cookieMap = new Map();

const realEnvMocks = {
  "@opennextjs/cloudflare": {
    getCloudflareContext: async () => ({ env: activeEnv }),
  },
  "next/headers": {
    cookies: async () => ({
      get: (name) => (cookieMap.has(name) ? { name, value: cookieMap.get(name) } : undefined),
    }),
  },
};

function createStep5Db({ seedLegacyOrders = false } = {}) {
  const sqlite = new DatabaseSync(":memory:");
  for (const m of [
    "0001_init.sql",
    "0002_seed_products.sql",
    "0003_media.sql",
    "0004_step2_variants_orders.sql",
    "0005_step3_gift_ribbon.sql",
    "0006_step4_rate_limits.sql",
  ]) {
    sqlite.exec(readMigration(m));
  }

  // Give product 1 (multi-size) and product 7 (size-less) stock for checkout tests
  sqlite.exec(`
    UPDATE product_variants SET stock = 5 WHERE product_id = 1 AND size = '0–3 m';
    UPDATE products SET stock = 5 WHERE id = 1;
    UPDATE product_variants SET stock = 4 WHERE product_id = 7;
    UPDATE products SET stock = 4 WHERE id = 7;
    UPDATE products SET cost_price = 420 WHERE id = 7;
  `);

  if (seedLegacyOrders) {
    sqlite.exec(`
      INSERT INTO orders (order_no, access_token, status, payment_status, return_status, restocked, customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, gift_ribbon, gift_note, created_at)
      VALUES
        ('100001', '11111111111111111111111111111111', 'delivered', 'paid', 'none', 0, 'Older Customer', '01711111111', 'House 1, Road 1, Gulshan, Dhaka', 'in', 'Cash on delivery', 650, 60, 710, '', '', '2026-12-20T10:00:00.000Z'),
        ('100002', '22222222222222222222222222222222', 'pending', 'unpaid', 'none', 0, 'Middle Customer', '01722222222', 'House 2, Road 2, Banani, Dhaka', 'in', 'Cash on delivery', 650, 60, 710, 'blush', 'শুভ জন্মদিন!', '2026-12-21T10:00:00.000Z'),
        ('100003', '33333333333333333333333333333333', 'confirmed', 'unpaid', 'none', 0, 'Newest Customer', '01733333333', 'House 3, Road 3, Chattogram', 'out', 'bKash', 650, 120, 770, '', '', '2026-12-21T10:00:00.000Z');
    `);
  }

  sqlite.exec(readMigration("0007_step5_invoices.sql"));
  sqlite.exec(readMigration("0008_nutrition_category.sql"));
  sqlite.exec(readMigration("0009_compliance_indexes_and_nutrition.sql"));
  return { sqlite, d1: createD1Shim(sqlite) };
}

test("Migration 0007 backfills legacy orders chronologically (TW-INV-000001..N) and syncs counter", () => {
  const { sqlite } = createStep5Db({ seedLegacyOrders: true });
  try {
    const rows = sqlite
      .prepare("SELECT order_no, invoice_no FROM orders ORDER BY created_at ASC, id ASC")
      .all();
    assert.deepEqual(
      rows.map((r) => [r.order_no, r.invoice_no]),
      [
        ["100001", "TW-INV-000001"],
        ["100002", "TW-INV-000002"],
        ["100003", "TW-INV-000003"],
      ]
    );

    const counter = sqlite
      .prepare("SELECT last_value FROM invoice_counters WHERE name = 'invoice'")
      .get();
    assert.equal(counter.last_value, 3);

    // Unique index rejects duplicate invoice_no
    assert.throws(() => {
      sqlite
        .prepare(
          `INSERT INTO orders (order_no, status, customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, invoice_no)
           VALUES ('999999', 'pending', 'Dup', '01799999999', 'Addr 1234567890', 'in', 'Cash on delivery', 100, 60, 160, 'TW-INV-000001')`
        )
        .run();
    });

    // Empty-by-default business settings (never invented placeholders)
    const bizRows = sqlite
      .prepare(
        "SELECT key, value FROM store_settings WHERE key IN ('business_name','business_address','business_phone','business_dbid') ORDER BY key"
      )
      .all();
    assert.deepEqual(
      bizRows.map((r) => ({ key: r.key, value: r.value })),
      [
        { key: "business_address", value: "" },
        { key: "business_dbid", value: "" },
        { key: "business_name", value: "" },
        { key: "business_phone", value: "" },
      ]
    );
  } finally {
    sqlite.close();
  }
});

test("POST /api/orders assigns TW-INV-xxxxxx atomically, leaves zero gaps on rollback, and snapshots data", async () => {
  const { sqlite, d1 } = createStep5Db({ seedLegacyOrders: true });
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-password-123",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
    TURNSTILE_SECRET: "test-secret",
    TURNSTILE_HOSTNAMES: "twinkle.test",
  };
  cookieMap = new Map();

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("turnstile/v0/siteverify")) {
      return new Response(
        JSON.stringify({ success: true, action: "checkout", hostname: "twinkle.test" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const ordersRoute = loadTsModule("src/app/api/orders/route.ts", realEnvMocks);
    const trackRoute = loadTsModule("src/app/api/orders/track/route.ts", realEnvMocks);
    const adminOrderIdRoute = loadTsModule("src/app/api/admin/orders/[id]/route.ts", realEnvMocks);
    const sessionTokenLib = loadTsModule("src/lib/session-token.ts", realEnvMocks);

    // 1. Failing order (qty > stock) must NOT advance counter
    const failRes = await ordersRoute.POST(
      new Request("https://twinkle.test/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.1" },
        body: JSON.stringify({
          name: "Too Many",
          phone: "01744444444",
          addr: "House 4, Road 4, Dhanmondi, Dhaka",
          area: "in",
          pay: "Cash on delivery",
          turnstileToken: "ok",
          idempotencyKey: "inv-fail-0001",
          items: [{ productId: 7, size: "", qty: 9 }],
        }),
      })
    );
    assert.equal(failRes.status, 409);
    assert.equal(
      sqlite.prepare("SELECT last_value FROM invoice_counters WHERE name = 'invoice'").get()
        .last_value,
      3
    );

    // 2. Valid order gets TW-INV-000004 (with Bengali gift note & gift item)
    const okPayload = {
      name: "নুসরাত জাহান",
      phone: "01755555555",
      addr: "House 12, Road 5, Dhanmondi, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      giftRibbon: "indigo",
      giftNote: "সোনামণির জন্য ভালোবাসা!",
      turnstileToken: "ok",
      idempotencyKey: "inv-ok-0001",
      items: [
        { productId: 7, size: "", qty: 1, isGift: true },
        { productId: 1, size: "0–3 m", qty: 1, isGift: false },
      ],
    };
    const okRes = await ordersRoute.POST(
      new Request("https://twinkle.test/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.2" },
        body: JSON.stringify(okPayload),
      })
    );
    assert.equal(okRes.status, 201);
    const { order } = await okRes.json();
    assert.equal(order.invoiceNo, "TW-INV-000004");

    // 3. Idempotent retry returns SAME TW-INV-000004 without incrementing counter
    const dupRes = await ordersRoute.POST(
      new Request("https://twinkle.test/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.2" },
        body: JSON.stringify(okPayload),
      })
    );
    assert.equal(dupRes.status, 200);
    const dupData = await dupRes.json();
    assert.equal(dupData.order.invoiceNo, "TW-INV-000004");
    assert.equal(
      sqlite.prepare("SELECT last_value FROM invoice_counters WHERE name = 'invoice'").get()
        .last_value,
      4
    );

    // 4. Edit product name, price, and cost AFTER order — saved invoice MUST stay immutable
    sqlite.exec(`
      UPDATE products SET name = 'Renamed Towel XYZ', price = 9999, cost_price = 5555 WHERE id = 7;
      UPDATE store_settings SET value = 'Twinkle Baby Ltd.' WHERE key = 'business_name';
    `);

    const trackRes = await trackRoute.GET(
      new Request(`https://twinkle.test/api/orders/track?token=${order.accessToken}`, {
        headers: { "CF-Connecting-IP": "10.0.0.3" },
      })
    );
    assert.equal(trackRes.status, 200);
    const trackBody = await trackRes.json();
    assert.equal(trackBody.order.invoiceNo, "TW-INV-000004");
    assert.equal(trackBody.order.items[0].name, "Hooded bath towel");
    assert.equal(trackBody.order.items[0].price, 650);
    assert.equal(trackBody.order.total, 1600);
    assert.equal(trackBody.business.name, "Twinkle Baby Ltd.");
    assert.equal(trackBody.business.dbid, "");

    // Privacy check on customer invoice payload
    const trackJson = JSON.stringify(trackBody);
    assert.equal(trackJson.includes("01755555555"), false);
    assert.equal(trackJson.includes("House 12, Road 5"), false);
    assert.equal(trackJson.includes("costPrice"), false);
    assert.equal(trackJson.includes("unitCost"), false);
    assert.equal(trackJson.includes("adminNote"), false);

    // 5. Admin order GET requires auth (401 logged out, 200 w/ full phone/addr when logged in)
    const savedRow = sqlite
      .prepare("SELECT id FROM orders WHERE invoice_no = 'TW-INV-000004'")
      .get();
    const unauth = await adminOrderIdRoute.GET(
      new Request(`https://twinkle.test/api/admin/orders/${savedRow.id}`),
      { params: Promise.resolve({ id: String(savedRow.id) }) }
    );
    assert.equal(unauth.status, 401);

    const token = await sessionTokenLib.createSessionToken();
    cookieMap.set(sessionTokenLib.ADMIN_COOKIE_NAME, token);
    const admRes = await adminOrderIdRoute.GET(
      new Request(`https://twinkle.test/api/admin/orders/${savedRow.id}`),
      { params: Promise.resolve({ id: String(savedRow.id) }) }
    );
    assert.equal(admRes.status, 200);
    const admBody = await admRes.json();
    assert.equal(admBody.order.invoiceNo, "TW-INV-000004");
    assert.equal(admBody.order.phone, "01755555555");
    assert.equal(admBody.order.addr, "House 12, Road 5, Dhanmondi, Dhaka");
    assert.equal(admBody.order.giftRibbon, "indigo");
    assert.equal(admBody.order.giftNote, "সোনামণির জন্য ভালোবাসা!");
    assert.equal(admBody.order.items[0].name, "Hooded bath towel");
    assert.equal(admBody.order.items[0].isGift, true);
    assert.equal(admBody.order.items[1].size, "0–3 m");
    assert.equal(admBody.business.name, "Twinkle Baby Ltd.");

    // 6. Verify invoice/print UI omits adminNote & unitCost and hides storefront chrome
    const invoiceComp = readRepoFile("src/components/order/InvoiceDocument.tsx");
    assert.equal(invoiceComp.includes("unitCost"), false);
    assert.equal(invoiceComp.includes("adminNote"), false);
    assert.equal(invoiceComp.includes("costPrice"), false);
    const chromeComp = readRepoFile("src/components/layout/StorefrontChrome.tsx");
    assert.equal(chromeComp.includes("isPrintDocumentPath"), true);
    const css = readRepoFile("src/app/globals.css");
    assert.equal(css.includes("@media print"), true);
    assert.equal(css.includes("size: A4 portrait"), true);
  } finally {
    globalThis.fetch = origFetch;
    sqlite.close();
  }
});

test("computeCodToCollect and cleanBusinessProfile handle COD, prepaid, partial, cancelled, and empty fields", () => {
  const { computeCodToCollect, cleanBusinessProfile, formatInvoiceNo } =
    loadTsModule("src/lib/invoice.ts");

  assert.equal(formatInvoiceNo(1), "TW-INV-000001");
  assert.equal(formatInvoiceNo(42), "TW-INV-000042");

  assert.equal(
    computeCodToCollect({
      paymentMethod: "Cash on delivery",
      paymentStatus: "unpaid",
      orderStatus: "pending",
      total: 1600,
    }).amount,
    1600
  );
  assert.equal(
    computeCodToCollect({
      paymentMethod: "Cash on delivery",
      paymentStatus: "paid",
      orderStatus: "delivered",
      total: 1600,
    }).amount,
    0
  );
  const partialCod = computeCodToCollect({
    paymentMethod: "Cash on delivery",
    paymentStatus: "partial",
    orderStatus: "packed",
    total: 1600,
  });
  assert.equal(partialCod.amount, 1600);
  assert.ok(partialCod.note);

  assert.equal(
    computeCodToCollect({
      paymentMethod: "bKash",
      paymentStatus: "paid",
      orderStatus: "confirmed",
      total: 1600,
    }).amount,
    0
  );
  assert.equal(
    computeCodToCollect({
      paymentMethod: "Cash on delivery",
      paymentStatus: "unpaid",
      orderStatus: "cancelled",
      total: 1600,
    }).amount,
    0
  );

  assert.deepEqual(cleanBusinessProfile({ name: "  Twinkle  ", dbid: "   " }), {
    name: "Twinkle",
    address: "",
    phone: "",
    dbid: "",
  });
});

test("Admin orders search matches invoice_no, stats exclude refunded/failed revenue, and product delete cleans orphaned media", async () => {
  const { sqlite, d1 } = createStep5Db({ seedLegacyOrders: true });
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-password-123",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  };
  cookieMap = new Map();

  try {
    const sessionTokenLib = loadTsModule("src/lib/session-token.ts", realEnvMocks);
    const token = await sessionTokenLib.createSessionToken();
    cookieMap.set(sessionTokenLib.ADMIN_COOKIE_NAME, token);

    const adminOrdersRoute = loadTsModule("src/app/api/admin/orders/route.ts", realEnvMocks);
    const adminStatsRoute = loadTsModule("src/app/api/admin/stats/route.ts", realEnvMocks);
    const adminProductIdRoute = loadTsModule("src/app/api/admin/products/[id]/route.ts", realEnvMocks);

    // 1. Search by invoice number returns exact match
    const searchRes = await adminOrdersRoute.GET(
      new Request("https://twinkle.test/api/admin/orders?q=TW-INV-000002")
    );
    assert.equal(searchRes.status, 200);
    const searchBody = await searchRes.json();
    assert.equal(searchBody.orders.length, 1);
    assert.equal(searchBody.orders[0].invoiceNo, "TW-INV-000002");

    // 2. Stats exclude refunded/failed from totalRevenue and compute collectedRevenue (paid only)
    sqlite.exec(`
      UPDATE orders SET payment_status = 'refunded' WHERE order_no = '100003';
    `);
    const statsRes = await adminStatsRoute.GET();
    assert.equal(statsRes.status, 200);
    const statsBody = await statsRes.json();
    // 100001: 710 paid, 100002: 710 unpaid, 100003: 770 refunded (excluded)
    assert.equal(statsBody.stats.totalRevenue, 1420);
    assert.equal(statsBody.stats.collectedRevenue, 710);
    assert.ok(statsBody.recentOrders.some((o) => o.invoice_no === "TW-INV-000001"));

    // 3. Orphan media cleanup removes unreferenced blob, keeps shared blob
    const orphanId = "orphan123456.webp";
    const sharedId = "shared123456.webp";
    sqlite
      .prepare("INSERT INTO media (id, mime_type, bytes, size_bytes) VALUES (?, 'image/webp', ?, 4)")
      .run(orphanId, new Uint8Array([82, 73, 70, 70]));
    sqlite
      .prepare("INSERT INTO media (id, mime_type, bytes, size_bytes) VALUES (?, 'image/webp', ?, 4)")
      .run(sharedId, new Uint8Array([82, 73, 70, 70]));

    const pOrphan = Number(
      sqlite
        .prepare(
          `INSERT INTO products (slug, name, category, price, stock, min_age, max_age, image_url, active)
           VALUES ('orphan-prod', 'Orphan', 'Clothing', 100, 1, 0, 1, ?, 1)`
        )
        .run(`/api/media/${orphanId}`).lastInsertRowid
    );
    const pShared1 = Number(
      sqlite
        .prepare(
          `INSERT INTO products (slug, name, category, price, stock, min_age, max_age, image_url, active)
           VALUES ('shared-1', 'Shared 1', 'Clothing', 100, 1, 0, 1, ?, 1)`
        )
        .run(`/api/media/${sharedId}`).lastInsertRowid
    );
    sqlite
      .prepare(
        `INSERT INTO products (slug, name, category, price, stock, min_age, max_age, image_url, active)
         VALUES ('shared-2', 'Shared 2', 'Clothing', 100, 1, 0, 1, ?, 1)`
      )
      .run(`/api/media/${sharedId}`);

    await adminProductIdRoute.DELETE(
      new Request(`https://twinkle.test/api/admin/products/${pOrphan}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: String(pOrphan) }) }
    );
    await adminProductIdRoute.DELETE(
      new Request(`https://twinkle.test/api/admin/products/${pShared1}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: String(pShared1) }) }
    );

    assert.equal(sqlite.prepare("SELECT id FROM media WHERE id = ?").get(orphanId), undefined);
    assert.equal(sqlite.prepare("SELECT id FROM media WHERE id = ?").get(sharedId)?.id, sharedId);

    // 4. TrackClient renders Download Invoice (PDF) link for verified token sessions and verified no+phone lookups
    const trackSrc = readRepoFile("src/components/track/TrackClient.tsx");
    assert.equal(trackSrc.includes("Download Invoice (PDF)"), true);
    assert.equal(trackSrc.includes("tokenParam && trackTokenSchema.safeParse(tokenParam).success"), true);
    assert.equal(trackSrc.includes("found?.invoicePath"), true);
  } finally {
    sqlite.close();
  }
});

test("computeInvoicePaymentSummary reports real COD due vs paid/partial/refunded/cancelled and manual track returns invoicePath", async () => {
  const invoiceLib = loadTsModule("src/lib/invoice.ts");
  const trackRoute = loadTsModule("src/app/api/orders/track/route.ts", realEnvMocks);
  const codDue = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "Cash on delivery",
    paymentStatus: "unpaid",
    orderStatus: "confirmed",
    total: 1450,
  });
  assert.equal(codDue.tone, "due");
  assert.equal(codDue.stampLabel, "DUE · COD");
  assert.equal(codDue.paidAmount, 0);
  assert.equal(codDue.dueAmount, 1450);

  const codPaid = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "Cash on delivery",
    paymentStatus: "paid",
    orderStatus: "delivered",
    total: 1450,
  });
  assert.equal(codPaid.tone, "paid");
  assert.equal(codPaid.stampLabel, "PAID");
  assert.equal(codPaid.paidAmount, 1450);
  assert.equal(codPaid.dueAmount, 0);

  const partial = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "Cash on delivery",
    paymentStatus: "partial",
    orderStatus: "packed",
    total: 1450,
  });
  assert.equal(partial.tone, "partial");
  assert.equal(partial.paidAmount, null);
  assert.equal(partial.dueAmount, null);

  const refunded = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "bKash",
    paymentStatus: "refunded",
    orderStatus: "delivered",
    total: 1450,
  });
  assert.equal(refunded.tone, "muted");
  assert.equal(refunded.stampLabel, "REFUNDED");
  assert.equal(refunded.dueAmount, 0);

  const cancelled = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "Cash on delivery",
    paymentStatus: "unpaid",
    orderStatus: "cancelled",
    total: 1450,
  });
  assert.equal(cancelled.tone, "muted");
  assert.equal(cancelled.stampLabel, "CANCELLED");
  assert.equal(cancelled.dueAmount, 0);

  const prepaidPaid = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "bKash",
    paymentStatus: "paid",
    orderStatus: "confirmed",
    total: 1450,
  });
  assert.equal(prepaidPaid.tone, "paid");
  assert.equal(prepaidPaid.paidAmount, 1450);
  assert.equal(prepaidPaid.dueAmount, 0);

  // Manual track lookup returns invoicePath without exposing raw accessToken
  const { sqlite, d1 } = createStep5Db({ seedLegacyOrders: true });
  activeEnv = { ...activeEnv, DB: d1 };
  try {
    const res = await trackRoute.GET(
      new Request("https://twinkle.test/api/orders/track?no=TW-100001&phone=01711111111", {
        headers: { "CF-Connecting-IP": "10.0.0.88" },
      })
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.order.invoicePath, "/order/11111111111111111111111111111111/invoice");
    assert.equal("accessToken" in body.order, false);
  } finally {
    sqlite.close();
  }
});
