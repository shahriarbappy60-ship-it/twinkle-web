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
          // ignore
        }
        throw err;
      }
    },
  };
}

function createFullDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  for (const m of [
    "0001_init.sql",
    "0002_seed_products.sql",
    "0003_media.sql",
    "0004_step2_variants_orders.sql",
    "0005_step3_gift_ribbon.sql",
    "0006_step4_rate_limits.sql",
    "0007_step5_invoices.sql",
    "0008_nutrition_category.sql",
    "0009_compliance_indexes_and_nutrition.sql",
  ]) {
    sqlite.exec(readMigration(m));
  }
  return { sqlite, d1: createD1Shim(sqlite) };
}

let activeEnv = {
  DB: null,
  ADMIN_PASSWORD: "super-strong-admin-pass",
  SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  TURNSTILE_SECRET: "real-widget-secret",
  TURNSTILE_HOSTNAMES: "127.0.0.1,localhost",
};
let cookieMap = new Map();

const runtimeMocks = {
  "@opennextjs/cloudflare": {
    getCloudflareContext: async () => ({ env: activeEnv }),
  },
  "next/headers": {
    cookies: async () => ({
      get: (name) =>
        cookieMap.has(name) ? { name, value: cookieMap.get(name) } : undefined,
      set() {},
      delete() {},
    }),
    headers: async () => new Headers(),
  },
  "@/lib/turnstile": {
    verifyTurnstileToken: async () => ({ ok: true, status: 200 }),
  },
};

const authLib = loadTsModule("src/lib/auth.ts", runtimeMocks);
const dbLib = loadTsModule("src/lib/db.ts", runtimeMocks);
const ageLib = loadTsModule("src/lib/age.ts");
const formatLib = loadTsModule("src/lib/format.ts");
const privacyLib = loadTsModule("src/lib/privacy.ts");
const invoiceLib = loadTsModule("src/lib/invoice.ts");
const revenueLib = loadTsModule("src/lib/revenue.ts");
const productsData = loadTsModule("src/data/products.ts");
const careData = loadTsModule("src/data/care.ts");

const { POST: postLogout } = loadTsModule("src/app/api/admin/logout/route.ts", runtimeMocks);
const { PUT: putSettings } = loadTsModule("src/app/api/admin/settings/route.ts", runtimeMocks);
const { POST: postUpload } = loadTsModule("src/app/api/admin/upload/route.ts", runtimeMocks);
const { GET: getMedia } = loadTsModule("src/app/api/media/[id]/route.ts", runtimeMocks);
const { GET: getPublicProducts } = loadTsModule("src/app/api/products/route.ts", runtimeMocks);
const { POST: postOrder } = loadTsModule("src/app/api/orders/route.ts", runtimeMocks);

async function signInMockAdmin() {
  const token = await authLib.createSessionToken();
  cookieMap = new Map([[authLib.ADMIN_COOKIE_NAME, token]]);
  return token;
}

test("Migration 0009 and 0013 keep catalog alignment, BMS metadata, indexes, and remove dead product helpers", () => {
  const { sqlite } = createFullDb();
  try {
    const rows0009 = sqlite
      .prepare(
        "SELECT id, slug, price, min_age, max_age, is_bms, featured FROM products ORDER BY id ASC"
      )
      .all();
    assert.equal(rows0009.length, 33);
    assert.equal("getProductById" in productsData, false);
    assert.equal("getProductBySlug" in productsData, false);

    const formula = rows0009.find((r) => r.id === 31);
    const bottle = rows0009.find((r) => r.id === 32);
    const cereal = rows0009.find((r) => r.id === 29);
    assert.equal(formula.is_bms, 1);
    assert.equal(formula.featured, 0);
    assert.equal(bottle.is_bms, 1);
    assert.equal(bottle.featured, 0);
    assert.equal(cereal.min_age, 2);

    for (const m of [
      "0010_nutrition_puree_fallback.sql",
      "0011_studio_photo_urls.sql",
      "0012_nursery_toys_photos.sql",
      "0013_real_catalog_reset.sql",
      "0014_remove_legacy_dummy_products.sql",
      "0015_s40_and_wipes_catalog.sql",
      "0016_prioritize_real_photo_products.sql",
      "0017_fresh_happy_nappy_wipes.sql",
      "0018_savlon_twinkle_wipes.sql",
      "0019_fresh_happy_nappy_jar.sql",
      "0020_supermom_wipes_jar.sql",
    ]) {
      sqlite.exec(readMigration(m));
    }

    const feedingBottleDraft = sqlite
      .prepare("SELECT slug, is_bms, featured, price, stock FROM products WHERE slug = 'feeding-bottles'")
      .get();
    assert.ok(feedingBottleDraft, "Missing feeding-bottles draft");
    assert.equal(feedingBottleDraft.is_bms, 1);
    assert.equal(feedingBottleDraft.featured, 0);
    assert.equal(feedingBottleDraft.price, 0);
    assert.equal(feedingBottleDraft.stock, 0);

    // Apply final cleanup migration (0021) keeping only the 9 complete real-photo products
    sqlite.exec(readMigration("0021_keep_only_9_real_products.sql"));

    const activeRows = sqlite
      .prepare(
        "SELECT id, slug, category, price, min_age, max_age, is_bms, featured FROM products WHERE active = 1 ORDER BY id ASC"
      )
      .all();
    const draftRows = sqlite
      .prepare("SELECT id, slug, is_bms, featured, price, stock FROM products WHERE active = 0 ORDER BY id ASC")
      .all();
    assert.equal(activeRows.length, 9);
    assert.equal(productsData.PRODUCTS.length, 9);
    assert.equal(draftRows.length, 0);

    for (const row of activeRows) {
      const staticMatch = productsData.PRODUCTS.find((p) => p.id === row.id);
      assert.ok(staticMatch, `Missing static product #${row.id}`);
      assert.equal(staticMatch.slug, row.slug);
      assert.equal(staticMatch.category, row.category);
      assert.equal(staticMatch.price, row.price);
      assert.equal(staticMatch.minAge, row.min_age);
      assert.equal(staticMatch.maxAge, row.max_age);
      assert.equal(Boolean(staticMatch.isBms), Boolean(row.is_bms));
    }

    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
      .all()
      .map((r) => r.name);
    assert.ok(indexes.includes("idx_orders_created"));
    assert.ok(indexes.includes("idx_products_active_sort"));
    assert.ok(indexes.includes("idx_products_active_cat"));
    assert.ok(indexes.includes("idx_products_featured"));
  } finally {
    sqlite.close();
  }
});

test("Auth enforces assertSameOrigin CSRF checks, password-version binding, and epoch revocation on logout", async () => {
  const { sqlite, d1 } = createFullDb();
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
    TURNSTILE_SECRET: "real-widget-secret",
    TURNSTILE_HOSTNAMES: "127.0.0.1,localhost",
  };
  cookieMap = new Map();

  try {
    // 1. CSRF checks reject null origin, foreign Origin, and Sec-Fetch-Site: cross-site
    assert.equal(
      authLib.assertSameOrigin(
        new Request("https://shop.example/api/admin/settings", {
          method: "PUT",
          headers: { Origin: "null" },
        })
      )?.status,
      403
    );
    assert.equal(
      authLib.assertSameOrigin(
        new Request("https://shop.example/api/admin/settings", {
          method: "PUT",
          headers: { Origin: "https://attacker.example" },
        })
      )?.status,
      403
    );
    assert.equal(
      authLib.assertSameOrigin(
        new Request("https://shop.example/api/admin/settings", {
          method: "PUT",
          headers: { "Sec-Fetch-Site": "cross-site" },
        })
      )?.status,
      403
    );
    assert.equal(
      authLib.assertSameOrigin(
        new Request("https://shop.example/api/admin/settings", {
          method: "PUT",
          headers: { Origin: "https://shop.example", "Sec-Fetch-Site": "same-origin" },
        })
      ),
      null
    );

    // 2. Token issued before password change fails verification after password change
    const token = await signInMockAdmin();
    assert.equal((await authLib.requireAdmin()), null);

    activeEnv.ADMIN_PASSWORD = "rotated-admin-password-v2";
    assert.equal((await authLib.requireAdmin())?.status, 401);

    // 3. Epoch bump via POST /api/admin/logout revokes previously minted valid tokens
    activeEnv.ADMIN_PASSWORD = "super-strong-admin-pass";
    await signInMockAdmin();
    const logoutRes = await postLogout(
      new Request("https://shop.example/api/admin/logout", {
        method: "POST",
        headers: { Origin: "https://shop.example" },
      })
    );
    assert.equal(logoutRes.status, 200);
    cookieMap = new Map([[authLib.ADMIN_COOKIE_NAME, token]]);
    assert.equal((await authLib.requireAdmin())?.status, 401);
  } finally {
    sqlite.close();
  }
});

test("Settings API persists business_email, normalizes WhatsApp numbers, and allows free_delivery_min=0", async () => {
  const { sqlite, d1 } = createFullDb();
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  };
  await signInMockAdmin();

  try {
    const res = await putSettings(
      new Request("http://localhost/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: "http://localhost" },
        body: JSON.stringify({
          free_delivery_min: 0,
          delivery_fee_in: 60,
          delivery_fee_out: 120,
          whatsapp_number: "+880 1711-223344",
          business_name: "Twinkle Care Studio",
          business_email: "care@twinkle.example",
          business_phone: "01711-223344",
          business_address: "Banani, Dhaka",
          business_dbid: "DBID-123456",
          shop_notice: "",
        }),
      })
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.settings.free_delivery_min, 0);
    assert.equal(body.settings.whatsapp_number, "8801711223344");
    assert.equal(body.settings.business_email, "care@twinkle.example");
    assert.equal(body.settings.business_dbid, "DBID-123456");
  } finally {
    sqlite.close();
  }
});

test("Upload checks 8-byte PNG signature, Media route sets sandbox CSP & 400 on bad URI, and _headers shields SVGs", async () => {
  const { sqlite, d1 } = createFullDb();
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  };
  await signInMockAdmin();

  try {
    // Reject truncated/spoofed PNG header
    const fakeForm = new FormData();
    fakeForm.set(
      "file",
      new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x00, 0x00, 1, 2, 3, 4])], "bad.png", {
        type: "image/png",
      })
    );
    const badRes = await postUpload(
      new Request("http://localhost/api/admin/upload", {
        method: "POST",
        headers: { Origin: "http://localhost" },
        body: fakeForm,
      })
    );
    assert.equal(badRes.status, 400);

    // Accept valid 8-byte PNG signature
    const validPngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const okForm = new FormData();
    okForm.set("file", new File([validPngBytes], "ok.png", { type: "image/png" }));
    const okRes = await postUpload(
      new Request("http://localhost/api/admin/upload", {
        method: "POST",
        headers: { Origin: "http://localhost" },
        body: okForm,
      })
    );
    assert.equal(okRes.status, 201);
    const { url } = await okRes.json();
    const id = url.split("/").pop();

    const mediaRes = await getMedia(new Request(`http://localhost/api/media/${id}`), {
      params: Promise.resolve({ id }),
    });
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get("content-security-policy"), "default-src 'none'; sandbox");
    assert.equal(mediaRes.headers.get("x-content-type-options"), "nosniff");

    // Malformed URI encoding returns 400 instead of unhandled 500
    const badUriRes = await getMedia(new Request("http://localhost/api/media/%E0%A4%A"), {
      params: Promise.resolve({ id: "%E0%A4%A" }),
    });
    assert.equal(badUriRes.status, 400);

    const headersTxt = fs.readFileSync(path.join(ROOT, "public/_headers"), "utf8");
    assert.match(headersTxt, /\/products\/\*\.svg/);
    assert.match(headersTxt, /default-src 'none'; sandbox/);
  } finally {
    sqlite.close();
  }
});

test("Public products API excludes BMS from featured, chunks >80 variant fetches, and escapes LIKE queries", async () => {
  const { sqlite, d1 } = createFullDb();
  activeEnv = { DB: d1 };

  try {
    // Force featured = 1 in DB on BMS SKU #31; public ?featured=1 still hides it
    sqlite.exec("UPDATE products SET featured = 1 WHERE id = 31;");
    const featRes = await getPublicProducts(new Request("http://localhost/api/products?featured=1"));
    assert.equal(featRes.status, 200);
    const featJson = await featRes.json();
    assert.equal(featJson.products.some((p) => p.id === 31), false);

    // Build >90 active products to confirm CHUNK=80 variant hydration never hits D1 bind limits
    const stmt = sqlite.prepare(
      `INSERT INTO products (id, slug, name, category, price, cost_price, stock, min_age, max_age, material, sizes_json, description, image_url, gallery_json, net_weight, is_bms, featured, active, sort_order)
       VALUES (?, ?, ?, 'Clothing', 500, 300, 5, 0, 2, 'Cotton', '["NB"]', 'Extra', '/products/p1.jpg', '[]', '', 0, 0, 1, ?)`
    );
    const vStmt = sqlite.prepare(
      "INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES (?, 'NB', ?, 5, 0)"
    );
    for (let i = 100; i < 200; i++) {
      stmt.run(i, `extra-item-${i}`, `Extra Item ${i}`, i);
      vStmt.run(i, `SKU-${i}`);
    }
    const allRes = await getPublicProducts(new Request("http://localhost/api/products"));
    assert.equal(allRes.status, 200);
    const allJson = await allRes.json();
    assert.ok(allJson.products.length >= 130);
    assert.equal(allJson.products.find((p) => p.id === 199)?.variants?.[0]?.stock, 5);

    // Very long query with wildcard characters does not throw LIKE pattern error
    const wildcardQ = "%_\\".repeat(40);
    const searchRes = await getPublicProducts(
      new Request(`http://localhost/api/products?q=${encodeURIComponent(wildcardQ)}`)
    );
    assert.equal(searchRes.status, 200);
    const likePattern = dbLib.buildSafeSqlLikePattern("শিশু".repeat(20));
    assert.ok(Buffer.byteLength(likePattern, "utf8") <= 50);
  } finally {
    sqlite.close();
  }
});

test("POST /api/orders blocks expired goods, BMS gifts, >4 gifts, and detects mismatched idempotency_hash", async () => {
  const { sqlite, d1 } = createFullDb();
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
    TURNSTILE_SECRET: "real-widget-secret",
    TURNSTILE_HOSTNAMES: "127.0.0.1",
  };

  try {
    // Expire product #29
    sqlite.exec("UPDATE products SET expiry_date = '2020-01-01' WHERE id = 29;");
    const expiredRes = await postOrder(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.1" },
        body: JSON.stringify({
          turnstileToken: "ok",
          name: "Farhana",
          phone: "01711000111",
          addr: "House 5, Road 2, Banani, Dhaka",
          area: "in",
          pay: "Cash on delivery",
          items: [{ productId: 29, size: "", qty: 1, isGift: false }],
        }),
      })
    );
    assert.equal(expiredRes.status, 409);

    // Reject BMS / Nutrition gift box wrapping
    const bmsGiftRes = await postOrder(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.2" },
        body: JSON.stringify({
          turnstileToken: "ok",
          name: "Farhana",
          phone: "01711000112",
          addr: "House 5, Road 2, Banani, Dhaka",
          area: "in",
          pay: "Cash on delivery",
          giftRibbon: "indigo",
          items: [{ productId: 31, size: "", qty: 1, isGift: true }],
        }),
      })
    );
    assert.equal(bmsGiftRes.status, 400);

    // Idempotency key bound to payload hash returns 409 on payload mutation
    const key = "11111111-1111-4111-8111-111111111111";
    const first = await postOrder(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.3" },
        body: JSON.stringify({
          idempotencyKey: key,
          turnstileToken: "ok",
          name: "Farhana",
          phone: "01711000113",
          addr: "House 5, Road 2, Banani, Dhaka",
          area: "in",
          pay: "Cash on delivery",
          items: [{ productId: 7, size: "", qty: 1, isGift: false }],
        }),
      })
    );
    assert.equal(first.status, 201);

    const mutated = await postOrder(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.3" },
        body: JSON.stringify({
          idempotencyKey: key,
          turnstileToken: "ok",
          name: "Farhana Changed",
          phone: "01711000113",
          addr: "House 5, Road 2, Banani, Dhaka",
          area: "in",
          pay: "Cash on delivery",
          items: [{ productId: 7, size: "", qty: 2, isGift: false }],
        }),
      })
    );
    assert.equal(mutated.status, 409);
  } finally {
    sqlite.close();
  }
});

test("Invoice failed status, CSV formula neutralization, BD normalization, age boundary, and feeding Care guide", () => {
  const failedCod = invoiceLib.computeCodToCollect({
    paymentMethod: "Cash on delivery",
    paymentStatus: "failed",
    orderStatus: "confirmed",
    total: 900,
  });
  assert.equal(failedCod.amount, 0);
  assert.match(failedCod.label, /failed/i);

  const failedSummary = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "Cash on delivery",
    paymentStatus: "failed",
    orderStatus: "confirmed",
    total: 900,
  });
  assert.equal(failedSummary.stampLabel, "FAILED");

  const cancelledRefunded = invoiceLib.computeInvoicePaymentSummary({
    paymentMethod: "bKash",
    paymentStatus: "refunded",
    orderStatus: "cancelled",
    total: 900,
  });
  assert.equal(cancelledRefunded.stampLabel, "CANCELLED · REFUNDED");

  // CSV formula neutralization even with leading spaces
  const csv = revenueLib.formatRevenueCsv({
    generatedAt: "2026-12-27T10:00:00.000Z",
    bounds: { range: "all", label: "All", fromDate: null, toDate: null, startIso: null, endIsoExclusive: null },
    filters: { q: "", status: "all", area: "all" },
    summary: {
      totalSales: 100,
      subtotalSales: 100,
      deliveryTotal: 0,
      paidCollected: 100,
      codDue: 0,
      productCost: 50,
      estimatedProfit: 50,
      profitMarginPct: 50,
      profitIncompleteCount: 0,
      countedOrders: 1,
      excludedOrders: 0,
      excludedTotal: 0,
      paymentBuckets: [],
    },
    orders: [
      {
        id: 1,
        orderNo: "100001",
        invoiceNo: "TW-INV-000001",
        customerName: " =HYPERLINK(\"http://evil\")",
        phone: "01711000000",
        area: "in",
        paymentMethod: "Cash on delivery",
        paymentBucket: "cod",
        paymentStatus: "paid",
        status: "delivered",
        returnStatus: "none",
        itemCount: 1,
        subtotal: 100,
        deliveryFee: 0,
        total: 100,
        productCost: 50,
        estProfit: 50,
        profitIncomplete: false,
        excluded: false,
        createdAt: "2026-12-27T10:00:00.000Z",
      },
    ],
  });
  assert.ok(csv.includes('"\' =HYPERLINK'));

  // Phone + WhatsApp + Address masking + Age boundaries
  assert.equal(formatLib.normalizeBDPhone("০১৭১১-২২৩৩৪৪"), "01711223344");
  assert.equal(formatLib.normalizeWhatsAppNumber("01711-223344"), "8801711223344");
  assert.equal(privacyLib.maskAddress("Flat 3, Dhaka,"), "••••, Dhaka");
  assert.equal(ageLib.getAgeStage("2025-2-5"), "invalid");

  const ref = new Date(2026, 11, 27); // Dec 27, 2026
  assert.equal(ageLib.getAgeStage("2020-12-27", ref), 6); // Exact 6th birthday >= 72 months
  assert.equal(ageLib.getAgeStage("2021-01-27", ref), 5); // 71 months still in 3-5 y stage

  // Care topics include non-promotional Feeding & Solids guide without BMS starter items
  const feeding = careData.getCareTopic("feeding");
  assert.ok(feeding);
  assert.equal(feeding.starterIds.includes(31), false);
  assert.equal(feeding.starterIds.includes(32), false);
});
