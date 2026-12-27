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

function normalizeSqlArgs(args) {
  return args.map((v) => {
    if (v === undefined) throw new TypeError("D1_TYPE_ERROR: undefined bind value");
    if (typeof v === "boolean") return v ? 1 : 0;
    return v;
  });
}

function createD1Shim(sqliteDb, hooks = {}) {
  class PreparedStatement {
    constructor(sql, params = []) {
      this.sql = sql;
      this.params = params;
    }

    bind(...args) {
      return new PreparedStatement(this.sql, normalizeSqlArgs(args));
    }

    async first() {
      const stmt = sqliteDb.prepare(this.sql);
      const row = stmt.get(...this.params);
      return row ?? null;
    }

    async all() {
      const stmt = sqliteDb.prepare(this.sql);
      const results = stmt.all(...this.params);
      return { results, success: true, meta: {} };
    }

    async run() {
      const stmt = sqliteDb.prepare(this.sql);
      const res = stmt.run(...this.params);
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
      if (typeof hooks.onBeforeBatch === "function") {
        await hooks.onBeforeBatch(statements);
      }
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
          // ignore if already rolled back
        }
        throw err;
      }
    },
  };
}

function createSeededDb(hooks = {}) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readMigration("0001_init.sql"));
  sqlite.exec(readMigration("0002_seed_products.sql"));
  sqlite.exec(readMigration("0003_media.sql"));

  const beforeTotals = sqlite
    .prepare("SELECT COUNT(*) AS count, COALESCE(SUM(stock), 0) AS total FROM products")
    .get();

  sqlite.exec(readMigration("0004_step2_variants_orders.sql"));

  const afterTotals = sqlite
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM products) AS product_count,
         (SELECT COALESCE(SUM(stock), 0) FROM products) AS product_stock,
         (SELECT COUNT(*) FROM product_variants) AS variant_count,
         (SELECT COALESCE(SUM(stock), 0) FROM product_variants) AS variant_stock`
    )
    .get();

  sqlite.exec(readMigration("0005_step3_gift_ribbon.sql"));
  sqlite.exec(readMigration("0006_step4_rate_limits.sql"));
  sqlite.exec(readMigration("0007_step5_invoices.sql"));
  sqlite.exec(readMigration("0008_nutrition_category.sql"));
  sqlite.exec(readMigration("0009_compliance_indexes_and_nutrition.sql"));

  const d1 = createD1Shim(sqlite, hooks);
  return { sqlite, d1, beforeTotals, afterTotals };
}

let activeD1 = null;
let authBlock = null;

const routeMocks = {
  "@opennextjs/cloudflare": {
    getCloudflareContext: async () => ({
      env: {
        DB: activeD1,
        ADMIN_PASSWORD: "test-password",
        SESSION_SECRET: "test-session-secret-0123456789abcdef0123",
      },
    }),
  },
  "@/lib/auth": {
    assertSameOrigin: () => null,
    requireAdmin: async () => authBlock,
  },
  "@/lib/turnstile": {
    verifyTurnstileToken: async () => ({ ok: true, status: 200 }),
  },
};

const { canTransitionOrderStatus, canTransitionReturnStatus } = loadTsModule(
  "src/lib/cms-validation.ts"
);
const { GET: getPublicProducts } = loadTsModule("src/app/api/products/route.ts", routeMocks);
const { GET: getPublicProductBySlug } = loadTsModule(
  "src/app/api/products/[slug]/route.ts",
  routeMocks
);
const { POST: postOrder } = loadTsModule("src/app/api/orders/route.ts", routeMocks);
const { GET: trackOrder } = loadTsModule("src/app/api/orders/track/route.ts", routeMocks);
const { GET: getAdminProducts, POST: postAdminProduct } = loadTsModule(
  "src/app/api/admin/products/route.ts",
  routeMocks
);
const { PATCH: patchAdminProduct } = loadTsModule(
  "src/app/api/admin/products/[id]/route.ts",
  routeMocks
);
const { GET: getAdminOrders } = loadTsModule("src/app/api/admin/orders/route.ts", routeMocks);
const { PATCH: patchAdminOrder } = loadTsModule(
  "src/app/api/admin/orders/[id]/route.ts",
  routeMocks
);

function jsonReq(url, method, body) {
  const payload =
    body &&
    typeof body === "object" &&
    method === "POST" &&
    url.includes("/api/orders") &&
    !("turnstileToken" in body)
      ? { turnstileToken: "test-turnstile-token", ...body }
      : body;
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
}

function collectKeysDeep(obj, out = new Set()) {
  if (!obj || typeof obj !== "object") return out;
  if (Array.isArray(obj)) {
    for (const item of obj) collectKeysDeep(item, out);
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    out.add(k);
    collectKeysDeep(v, out);
  }
  return out;
}

test("Migration 0004 preserves single-size/size-less stock and zeroes multi-size variants", () => {
  const { sqlite, beforeTotals, afterTotals } = createSeededDb();
  assert.equal(beforeTotals.count, 28);
  assert.equal(beforeTotals.total, 697);

  // Single-size product #5 (["NB (up to 5 kg)"]) keeps its 30 stock
  const p5 = sqlite
    .prepare("SELECT stock FROM products WHERE id = 5")
    .get();
  const p5Variants = sqlite
    .prepare("SELECT size, stock FROM product_variants WHERE product_id = 5")
    .all();
  assert.equal(p5.stock, 30);
  assert.deepEqual(
    p5Variants.map((v) => ({ size: v.size, stock: v.stock })),
    [{ size: "NB (up to 5 kg)", stock: 30 }]
  );

  // Multi-size product #1 keeps all sizes at stock = 0 until real stock is entered
  const multiRows = sqlite
    .prepare(
      `SELECT p.id, p.stock AS prod_stock, COALESCE(SUM(pv.stock), 0) AS var_sum, COUNT(pv.id) AS var_count
       FROM products p
       JOIN product_variants pv ON pv.product_id = p.id
       WHERE json_array_length(p.sizes_json) > 1
       GROUP BY p.id`
    )
    .all();
  assert.equal(multiRows.length, 8);
  for (const r of multiRows) {
    assert.equal(r.prod_stock, 0, `multi-size product ${r.id} should have 0 stock`);
    assert.equal(r.var_sum, 0, `multi-size product ${r.id} variants should sum to 0`);
    assert.ok(r.var_count > 1);
  }

  assert.equal(afterTotals.product_count, 28);
  assert.equal(afterTotals.variant_count, 46);
  assert.equal(afterTotals.product_stock, 469);
  assert.equal(afterTotals.variant_stock, 469);
  sqlite.close();
});

test("Public DTOs never expose costPrice, unitCost, adminNote, restocked, or sku; admin DTOs do", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeD1 = d1;
  authBlock = null;

  // Give multi-size product #1 stock + costPrice + sku via admin PATCH
  const patchProdRes = await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/1", "PATCH", {
      costPrice: 540,
      variants: [
        { size: "0-3m", sku: "TW-01-03M", stock: 8 },
        { size: "3-6m", sku: "TW-01-36M", stock: 5 },
      ],
    }),
    { params: Promise.resolve({ id: "1" }) }
  );
  assert.equal(patchProdRes.status, 200);
  const patchedProdBody = await patchProdRes.json();
  assert.equal(patchedProdBody.product.costPrice, 540);
  assert.equal(patchedProdBody.product.variants[0].sku, "TW-01-03M");

  // Place an order as customer
  const orderRes = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Nusrat Jahan",
      phone: "01711223344",
      addr: "House 12, Road 4, Banani, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [{ productId: 1, size: "0-3m", qty: 2 }],
    })
  );
  assert.equal(orderRes.status, 201);
  const orderData = await orderRes.json();
  const orderNo = orderData.order.no;
  assert.match(orderData.order.accessToken, /^[0-9a-f]{32}$/);
  assert.equal(orderData.order.paymentStatus, "unpaid");
  assert.equal(orderData.order.returnStatus, "none");

  // Set adminNote as admin
  const orderRow = sqlite
    .prepare("SELECT id FROM orders WHERE order_no = ?")
    .get(orderNo);
  const noteRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${orderRow.id}`, "PATCH", {
      adminNote: "Internal vendor batch note - DO NOT LEAK",
      paymentStatus: "paid",
    }),
    { params: Promise.resolve({ id: String(orderRow.id) }) }
  );
  assert.equal(noteRes.status, 200);

  // Check ALL 4 public responses for leaked sensitive keys or values
  const forbiddenKeys = [
    "costPrice",
    "cost_price",
    "unitCost",
    "unit_cost",
    "adminNote",
    "admin_note",
    "restocked",
    "sku",
    "active",
    "sortOrder",
  ];

  const pubListRes = await getPublicProducts(new Request("http://localhost/api/products"));
  assert.equal(pubListRes.status, 200);
  const pubList = await pubListRes.json();

  const p1Slug = sqlite.prepare("SELECT slug FROM products WHERE id = 1").get().slug;
  const pubSlugRes = await getPublicProductBySlug(
    new Request(`http://localhost/api/products/${p1Slug}`),
    { params: Promise.resolve({ slug: p1Slug }) }
  );
  assert.equal(pubSlugRes.status, 200);
  const pubSlug = await pubSlugRes.json();

  const trackRes = await trackOrder(
    new Request(`http://localhost/api/orders/track?no=${orderNo}&phone=01711223344`)
  );
  assert.equal(trackRes.status, 200);
  const trackData = await trackRes.json();

  for (const [label, payload] of [
    ["POST /api/orders", orderData],
    ["GET /api/products", pubList],
    ["GET /api/products/[slug]", pubSlug],
    ["GET /api/orders/track", trackData],
  ]) {
    const keys = collectKeysDeep(payload);
    for (const k of forbiddenKeys) {
      assert.equal(keys.has(k), false, `${label} leaked forbidden key "${k}"`);
    }
    const serialized = JSON.stringify(payload);
    assert.equal(
      serialized.includes("Internal vendor batch note"),
      false,
      `${label} leaked admin_note text`
    );
  }
  assert.equal("accessToken" in trackData.order, false, "track lookup must not leak accessToken");

  // Confirm admin endpoints expose internal costPrice, unitCost, adminNote, restocked
  const adminProdsRes = await getAdminProducts(new Request("http://localhost/api/admin/products"));
  const adminProds = await adminProdsRes.json();
  const prod1 = adminProds.products.find((p) => p.id === 1);
  assert.equal(prod1.costPrice, 540);
  assert.equal(prod1.variants[0].sku, "TW-01-03M");

  const adminOrdersRes = await getAdminOrders(new Request("http://localhost/api/admin/orders"));
  const adminOrders = await adminOrdersRes.json();
  assert.equal(adminOrders.orders[0].adminNote, "Internal vendor batch note - DO NOT LEAK");
  assert.equal(adminOrders.orders[0].paymentStatus, "paid");
  assert.equal(adminOrders.orders[0].items[0].unitCost, 540);

  sqlite.close();
});

test("POST /api/orders deducts per-size stock atomically, snapshots unit_cost, and deduplicates submits", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeD1 = d1;
  authBlock = null;

  await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/1", "PATCH", {
      costPrice: 500,
      variants: [
        { size: "0-3m", stock: 5 },
        { size: "3-6m", stock: 2 },
      ],
    }),
    { params: Promise.resolve({ id: "1" }) }
  );

  // Ordering an out-of-stock or non-existent size fails with 409
  const badSizeRes = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Farhana Karim",
      phone: "01812345678",
      addr: "Road 7, Dhanmondi, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [{ productId: 1, size: "6-12m", qty: 1 }],
    })
  );
  assert.equal(badSizeRes.status, 409);

  const p7Start = sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock;

  // Multi-item order where item #7 is valid but item #1 ("3-6m") exceeds stock
  const shortageRes = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Farhana Karim",
      phone: "01812345678",
      addr: "Road 7, Dhanmondi, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [
        { productId: 7, size: "", qty: 2 },
        { productId: 1, size: "3-6m", qty: 3 },
      ],
    })
  );
  assert.equal(shortageRes.status, 409);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS c FROM orders").get().c, 0);

  // Valid order with idempotencyKey
  const idempotencyKey = "checkout-idem-key-0001";
  const payload = {
    idempotencyKey,
    name: "Farhana Karim",
    phone: "01812345678",
    addr: "Road 7, Dhanmondi, Dhaka",
    area: "in",
    pay: "Cash on delivery",
    items: [
      { productId: 1, size: "3-6m", qty: 2 },
      { productId: 7, size: "", qty: 1 },
    ],
  };

  const firstRes = await postOrder(jsonReq("http://localhost/api/orders", "POST", payload));
  assert.equal(firstRes.status, 201);
  const firstBody = await firstRes.json();

  // Stock updated per-size ONLY for 3-6m; 0-3m untouched; products.stock synced
  const var03 = sqlite
    .prepare("SELECT stock FROM product_variants WHERE product_id = 1 AND size = '0-3m'")
    .get();
  const var36 = sqlite
    .prepare("SELECT stock FROM product_variants WHERE product_id = 1 AND size = '3-6m'")
    .get();
  const prod1Stock = sqlite.prepare("SELECT stock FROM products WHERE id = 1").get().stock;
  assert.equal(var03.stock, 5);
  assert.equal(var36.stock, 0);
  assert.equal(prod1Stock, 5);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 1);

  // Duplicate submit with same idempotencyKey returns existing order & does NOT deduct stock again
  const dupRes = await postOrder(jsonReq("http://localhost/api/orders", "POST", payload));
  assert.equal(dupRes.status, 200);
  const dupBody = await dupRes.json();
  assert.equal(dupBody.deduplicated, true);
  assert.equal(dupBody.order.no, firstBody.order.no);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS c FROM orders").get().c, 1);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 1);

  // Updating product cost_price later must NOT change unit_cost snapshot on historical order_items
  await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/1", "PATCH", { costPrice: 777 }),
    { params: Promise.resolve({ id: "1" }) }
  );
  const itemRow = sqlite
    .prepare("SELECT unit_cost FROM order_items WHERE product_id = 1 LIMIT 1")
    .get();
  assert.equal(itemRow.unit_cost, 500);

  sqlite.close();
});

test("POST /api/orders rolls back entire batch on race constraint failures (stock, inactive, deleted variant, price)", async () => {
  const cases = [
    {
      name: "concurrent stock depletion triggers CHECK (stock >= 0) rollback",
      sabotage: (sqlite) => {
        sqlite.prepare("UPDATE product_variants SET stock = 0 WHERE product_id = 1 AND size = '0-3m'").run();
      },
    },
    {
      name: "inactive product after preflight triggers NOT NULL rollback",
      sabotage: (sqlite) => {
        sqlite.prepare("UPDATE products SET active = 0 WHERE id = 1").run();
      },
    },
    {
      name: "deleted variant after preflight does not silently insert 0 rows and rolls back",
      sabotage: (sqlite) => {
        sqlite.prepare("DELETE FROM product_variants WHERE product_id = 1 AND size = '0-3m'").run();
      },
    },
    {
      name: "price mismatch after preflight triggers NOT NULL rollback",
      sabotage: (sqlite) => {
        sqlite.prepare("UPDATE products SET price = price + 150 WHERE id = 1").run();
      },
    },
  ];

  for (const tc of cases) {
    let beforeBatch = null;
    const { sqlite, d1 } = createSeededDb({
      onBeforeBatch: async () => {
        if (beforeBatch) {
          const fn = beforeBatch;
          beforeBatch = null;
          fn(sqlite);
        }
      },
    });
    activeD1 = d1;
    authBlock = null;

    await patchAdminProduct(
      jsonReq("http://localhost/api/admin/products/1", "PATCH", {
        variants: [{ size: "0-3m", stock: 3 }],
      }),
      { params: Promise.resolve({ id: "1" }) }
    );

    const stockBeforeSibling = sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock;

    // Arm race condition right after POST /api/orders preflight passes
    beforeBatch = tc.sabotage;
    const res = await postOrder(
      jsonReq("http://localhost/api/orders", "POST", {
        name: "Race Tester",
        phone: "01911223344",
        addr: "House 8, Gulshan 2, Dhaka",
        area: "in",
        pay: "Cash on delivery",
        items: [
          { productId: 7, size: "", qty: 2 },
          { productId: 1, size: "0-3m", qty: 1 },
        ],
      })
    );

    assert.equal(res.status, 409, `${tc.name}: expected 409`);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS c FROM orders").get().c, 0, `${tc.name}: orders rolled back`);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS c FROM order_items").get().c, 0, `${tc.name}: items rolled back`);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS c FROM order_events").get().c, 0, `${tc.name}: events rolled back`);
    assert.equal(
      sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock,
      stockBeforeSibling,
      `${tc.name}: sibling item stock untouched`
    );

    sqlite.close();
  }
});

test("Status transitions are strictly linear, cancel only before shipped, and guarded cancel restocks once", async () => {
  // Pure helper transition matrix checks
  assert.equal(canTransitionOrderStatus("pending", "confirmed"), true);
  assert.equal(canTransitionOrderStatus("pending", "packed"), false);
  assert.equal(canTransitionOrderStatus("pending", "shipped"), false);
  assert.equal(canTransitionOrderStatus("confirmed", "packed"), true);
  assert.equal(canTransitionOrderStatus("packed", "shipped"), true);
  assert.equal(canTransitionOrderStatus("shipped", "delivered"), true);
  assert.equal(canTransitionOrderStatus("shipped", "cancelled"), false);
  assert.equal(canTransitionOrderStatus("delivered", "cancelled"), false);
  assert.equal(canTransitionReturnStatus("packed", "none", "requested"), false);
  assert.equal(canTransitionReturnStatus("shipped", "none", "requested"), true);
  assert.equal(canTransitionReturnStatus("delivered", "none", "received_sellable"), true);

  let holdBarrier = null;
  let arrivalCount = 0;
  let releaseBarrier = null;

  const { sqlite, d1 } = createSeededDb({
    onBeforeBatch: async () => {
      if (holdBarrier) {
        arrivalCount += 1;
        if (arrivalCount < 2) {
          await new Promise((resolve) => {
            releaseBarrier = resolve;
          });
        } else {
          // Both callers finished reading existing order before either runs batch!
          holdBarrier = null;
          if (releaseBarrier) releaseBarrier();
        }
      }
    },
  });
  activeD1 = d1;
  authBlock = null;

  const p7Start = sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock;

  // Create order for product #7, qty 3 -> remaining p7Start - 3
  const orderRes = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Tahmid Hasan",
      phone: "01611223344",
      addr: "Mirpur 10, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [{ productId: 7, size: "", qty: 3 }],
    })
  );
  assert.equal(orderRes.status, 201);
  const { order } = await orderRes.json();
  const orderId = sqlite.prepare("SELECT id FROM orders WHERE order_no = ?").get(order.no).id;
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 3);

  // Skipping pending -> packed is rejected
  const skipRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${orderId}`, "PATCH", { status: "packed" }),
    { params: Promise.resolve({ id: String(orderId) }) }
  );
  assert.equal(skipRes.status, 409);

  // Returning before shipped is rejected
  const earlyReturnRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${orderId}`, "PATCH", { returnStatus: "requested" }),
    { params: Promise.resolve({ id: String(orderId) }) }
  );
  assert.equal(earlyReturnRes.status, 409);

  // Step pending -> confirmed
  const confirmRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${orderId}`, "PATCH", { status: "confirmed" }),
    { params: Promise.resolve({ id: String(orderId) }) }
  );
  assert.equal(confirmRes.status, 200);

  // Simulate two concurrent cancel requests passing pre-read simultaneously
  holdBarrier = true;
  arrivalCount = 0;
  const [c1, c2] = await Promise.all([
    patchAdminOrder(
      jsonReq(`http://localhost/api/admin/orders/${orderId}`, "PATCH", { status: "cancelled" }),
      { params: Promise.resolve({ id: String(orderId) }) }
    ),
    patchAdminOrder(
      jsonReq(`http://localhost/api/admin/orders/${orderId}`, "PATCH", { status: "cancelled" }),
      { params: Promise.resolve({ id: String(orderId) }) }
    ),
  ]);

  const statuses = [c1.status, c2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  // Stock must be restored strictly ONCE (p7Start, never p7Start + 3)
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start);
  assert.equal(
    sqlite.prepare("SELECT stock FROM product_variants WHERE product_id = 7 AND size = ''").get().stock,
    p7Start
  );
  assert.equal(sqlite.prepare("SELECT restocked, status FROM orders WHERE id = ?").get(orderId).restocked, 1);
  assert.equal(
    sqlite.prepare("SELECT COUNT(*) AS c FROM order_events WHERE order_id = ? AND status = 'cancelled'").get(orderId).c,
    1
  );

  sqlite.close();
});

test("Post-shipped orders forbid cancel; return_status restocks strictly once only on received_sellable", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeD1 = d1;
  authBlock = null;

  const p7Start = sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock;

  // Create two orders for product #7: 2 units each -> p7Start - 4 remaining
  const o1Res = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Buyer One",
      phone: "01710000001",
      addr: "Uttara Sector 7, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [{ productId: 7, size: "", qty: 2 }],
    })
  );
  const o2Res = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Buyer Two",
      phone: "01710000002",
      addr: "Uttara Sector 9, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [{ productId: 7, size: "", qty: 2 }],
    })
  );
  const o1 = (await o1Res.json()).order;
  const o2 = (await o2Res.json()).order;
  const id1 = sqlite.prepare("SELECT id FROM orders WHERE order_no = ?").get(o1.no).id;
  const id2 = sqlite.prepare("SELECT id FROM orders WHERE order_no = ?").get(o2.no).id;
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 4);

  // Move order 1 to shipped, order 2 to delivered
  for (const st of ["confirmed", "packed", "shipped"]) {
    assert.equal(
      (
        await patchAdminOrder(
          jsonReq(`http://localhost/api/admin/orders/${id1}`, "PATCH", { status: st }),
          { params: Promise.resolve({ id: String(id1) }) }
        )
      ).status,
      200
    );
  }
  for (const st of ["confirmed", "packed", "shipped", "delivered"]) {
    assert.equal(
      (
        await patchAdminOrder(
          jsonReq(`http://localhost/api/admin/orders/${id2}`, "PATCH", { status: st }),
          { params: Promise.resolve({ id: String(id2) }) }
        )
      ).status,
      200
    );
  }

  // Cannot cancel shipped order
  const cancelShipped = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id1}`, "PATCH", { status: "cancelled" }),
    { params: Promise.resolve({ id: String(id1) }) }
  );
  assert.equal(cancelShipped.status, 409);

  // Return damaged on shipped order 1 does NOT restock
  const damagedRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id1}`, "PATCH", {
      returnStatus: "received_damaged",
    }),
    { params: Promise.resolve({ id: String(id1) }) }
  );
  assert.equal(damagedRes.status, 200);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 4);
  assert.equal(sqlite.prepare("SELECT restocked FROM orders WHERE id = ?").get(id1).restocked, 0);

  // Return requested -> received_sellable on delivered order 2 restocks ONCE
  const reqReturn = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id2}`, "PATCH", { returnStatus: "requested" }),
    { params: Promise.resolve({ id: String(id2) }) }
  );
  assert.equal(reqReturn.status, 200);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 4);

  const sellableRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id2}`, "PATCH", {
      returnStatus: "received_sellable",
      paymentStatus: "refunded",
    }),
    { params: Promise.resolve({ id: String(id2) }) }
  );
  assert.equal(sellableRes.status, 200);
  const sellableBody = await sellableRes.json();
  assert.equal(sellableBody.restocked, true);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 2);
  assert.equal(sqlite.prepare("SELECT restocked FROM orders WHERE id = ?").get(id2).restocked, 1);

  // Cannot change terminal returnStatus again
  const retryReturn = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id2}`, "PATCH", {
      returnStatus: "received_damaged",
    }),
    { params: Promise.resolve({ id: String(id2) }) }
  );
  assert.equal(retryReturn.status, 409);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 2);

  // Also verify "rejected" return does NOT restock when requested -> rejected
  const o3Res = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Buyer Three",
      phone: "01710000003",
      addr: "Banani Road 11, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      items: [{ productId: 7, size: "", qty: 1 }],
    })
  );
  const o3 = (await o3Res.json()).order;
  const id3 = sqlite.prepare("SELECT id FROM orders WHERE order_no = ?").get(o3.no).id;
  for (const st of ["confirmed", "packed", "shipped", "delivered"]) {
    await patchAdminOrder(
      jsonReq(`http://localhost/api/admin/orders/${id3}`, "PATCH", { status: st }),
      { params: Promise.resolve({ id: String(id3) }) }
    );
  }
  await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id3}`, "PATCH", { returnStatus: "requested" }),
    { params: Promise.resolve({ id: String(id3) }) }
  );
  const rejRes = await patchAdminOrder(
    jsonReq(`http://localhost/api/admin/orders/${id3}`, "PATCH", { returnStatus: "rejected" }),
    { params: Promise.resolve({ id: String(id3) }) }
  );
  assert.equal(rejRes.status, 200);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 7").get().stock, p7Start - 3);
  assert.equal(sqlite.prepare("SELECT restocked FROM orders WHERE id = ?").get(id3).restocked, 0);

  sqlite.close();
});

test("Admin product variant updates preserve variant IDs and block single-stock PATCH on multi-size", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeD1 = d1;
  authBlock = null;

  // Multi-size inline stock PATCH rejected
  const blocked = await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/1", "PATCH", { stock: 99 }),
    { params: Promise.resolve({ id: "1" }) }
  );
  assert.equal(blocked.status, 409);

  // Single-variant stock-only PATCH succeeds and keeps other fields unchanged
  const before7 = sqlite.prepare("SELECT name, price, cost_price FROM products WHERE id = 7").get();
  const singleRes = await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/7", "PATCH", { stock: 42 }),
    { params: Promise.resolve({ id: "7" }) }
  );
  assert.equal(singleRes.status, 200);
  const after7 = sqlite.prepare("SELECT name, price, cost_price, stock FROM products WHERE id = 7").get();
  assert.equal(after7.stock, 42);
  assert.equal(after7.name, before7.name);
  assert.equal(after7.price, before7.price);
  assert.equal(
    sqlite.prepare("SELECT stock FROM product_variants WHERE product_id = 7 AND size = ''").get().stock,
    42
  );

  // Preserving existing variant IDs when editing stocks via product editor
  const p1Vars = sqlite
    .prepare("SELECT id, size FROM product_variants WHERE product_id = 1 ORDER BY sort_order ASC")
    .all();
  assert.ok(p1Vars.length >= 2);
  const firstSize = p1Vars[0].size;
  const secondSize = p1Vars[1].size;
  const beforeVarId = p1Vars[0].id;

  const editVarsRes = await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/1", "PATCH", {
      variants: [
        { size: firstSize, sku: "KEEP-ID", stock: 12 },
        { size: secondSize, sku: "NEW-SZ", stock: 4 },
      ],
    }),
    { params: Promise.resolve({ id: "1" }) }
  );
  assert.equal(editVarsRes.status, 200);
  const afterVarId = sqlite
    .prepare("SELECT id, stock FROM product_variants WHERE product_id = 1 AND size = ?")
    .get(firstSize);
  assert.equal(afterVarId.id, beforeVarId);
  assert.equal(afterVarId.stock, 12);
  assert.equal(sqlite.prepare("SELECT stock FROM products WHERE id = 1").get().stock, 16);

  // Creating a multi-size product via POST initializes sizes at 0 unless variants provided
  const createdRes = await postAdminProduct(
    jsonReq("http://localhost/api/admin/products", "POST", {
      name: "Test Organic Onesie",
      category: "Clothing",
      price: 650,
      costPrice: 350,
      stock: 50,
      minAge: 0,
      maxAge: 1,
      sizes: ["NB", "0-3m"],
      image: "/products/test.jpg",
    })
  );
  assert.equal(createdRes.status, 201);
  const created = (await createdRes.json()).product;
  assert.equal(created.stock, 0);
  assert.deepEqual(
    created.variants.map((v) => ({ size: v.size, stock: v.stock })),
    [
      { size: "NB", stock: 0 },
      { size: "0-3m", stock: 0 },
    ]
  );

  sqlite.close();
});
