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

function createSeededDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readMigration("0001_init.sql"));
  sqlite.exec(readMigration("0002_seed_products.sql"));
  sqlite.exec(readMigration("0003_media.sql"));
  sqlite.exec(readMigration("0004_step2_variants_orders.sql"));
  sqlite.exec(readMigration("0005_step3_gift_ribbon.sql"));
  sqlite.exec(readMigration("0006_step4_rate_limits.sql"));
  sqlite.exec(readMigration("0007_step5_invoices.sql"));
  sqlite.exec(readMigration("0008_nutrition_category.sql"));
  sqlite.exec(readMigration("0009_compliance_indexes_and_nutrition.sql"));
  return { sqlite, d1: createD1Shim(sqlite) };
}

// Minimal storage shim for Zustand persist in Node tests
const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => {
    memStorage.set(k, String(v));
  },
  removeItem: (k) => {
    memStorage.delete(k);
  },
  clear: () => memStorage.clear(),
};
if (!globalThis.window) {
  globalThis.window = globalThis;
}

let activeD1 = null;
let authBlock = null;
let throwOnEnv = false;

const routeMocks = {
  "@opennextjs/cloudflare": {
    getCloudflareContext: async () => {
      if (throwOnEnv) throw new Error("No Cloudflare env");
      return {
        env: {
          DB: activeD1,
          ADMIN_PASSWORD: "test-password",
          SESSION_SECRET: "test-session-secret-0123456789abcdef0123",
        },
      };
    },
  },
  "@/lib/auth": {
    assertSameOrigin: () => null,
    requireAdmin: async () => authBlock,
  },
  "@/lib/turnstile": {
    verifyTurnstileToken: async () => ({ ok: true, status: 200 }),
  },
};

const catalogUtils = loadTsModule("src/lib/catalog-utils.ts");
const dbLib = loadTsModule("src/lib/db.ts", routeMocks);
const { POST: postOrder } = loadTsModule("src/app/api/orders/route.ts", routeMocks);
const { GET: trackOrder } = loadTsModule("src/app/api/orders/track/route.ts", routeMocks);
const { GET: getAdminOrders } = loadTsModule("src/app/api/admin/orders/route.ts", routeMocks);
const { POST: postAdminProduct } = loadTsModule("src/app/api/admin/products/route.ts", routeMocks);
const { PATCH: patchAdminProduct } = loadTsModule(
  "src/app/api/admin/products/[id]/route.ts",
  routeMocks
);
const catalogStoreMod = loadTsModule("src/store/useCatalogStore.ts");
const { useCatalogStore, getLiveProductById } = catalogStoreMod;
const { useTwinkleStore, makeCartKey } = loadTsModule(
  "src/store/useTwinkleStore.ts",
  { "./useCatalogStore": catalogStoreMod }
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

function makeSampleCatalog() {
  return [
    {
      id: 1,
      slug: "cotton-bodysuit-set",
      name: "Cotton bodysuit set",
      category: "Clothing",
      price: 890,
      stock: 5,
      minAge: 0,
      maxAge: 2,
      material: "100% combed cotton",
      sizes: ["0–3 m", "3–6 m", "6–12 m"],
      variants: [
        { id: 101, size: "0–3 m", stock: 0 },
        { id: 102, size: "3–6 m", stock: 5 },
        { id: 103, size: "6–12 m", stock: 2 },
      ],
      description: "Three soft bodysuits.",
      image: "/products/p1.jpg",
      featured: true,
    },
    {
      id: 5,
      slug: "newborn-diapers-44",
      name: "Newborn diapers, 44 pcs",
      category: "Diapering",
      price: 780,
      stock: 10,
      minAge: 0,
      maxAge: 0,
      material: "Soft core",
      sizes: ["NB (up to 5 kg)"],
      variants: [{ id: 105, size: "NB (up to 5 kg)", stock: 10 }],
      description: "Diapers.",
      image: "/products/p5.jpg",
      featured: true,
    },
    {
      id: 6,
      slug: "pull-up-pants-32",
      name: "Pull-up pants, 32 pcs",
      category: "Diapering",
      price: 990,
      stock: 8,
      minAge: 2,
      maxAge: 4,
      material: "Elastic waist",
      sizes: ["M", "L", "XL"],
      variants: [
        { id: 106, size: "M", stock: 4 },
        { id: 107, size: "L", stock: 4 },
        { id: 108, size: "XL", stock: 0 },
      ],
      description: "Pull-ups.",
      image: "/products/p6.jpg",
    },
    {
      id: 7,
      slug: "hooded-bath-towel",
      name: "Hooded bath towel",
      category: "Bath",
      price: 650,
      stock: 4,
      minAge: 0,
      maxAge: 4,
      material: "Terry",
      sizes: [],
      variants: [{ id: 109, size: "", stock: 4 }],
      description: "Towel.",
      image: "/products/p7.svg",
    },
    {
      id: 26,
      slug: "muslin-bib-set",
      name: "Muslin bib set, 3 pcs",
      category: "Clothing",
      price: 420,
      stock: 0,
      minAge: 0,
      maxAge: 3,
      material: "Cotton muslin",
      sizes: [],
      variants: [{ id: 110, size: "", stock: 0 }],
      description: "Bibs.",
      image: "/products/p26.svg",
    },
  ];
}

function resetStores(products = []) {
  useCatalogStore.setState({
    products,
    loaded: products.length > 0,
    loading: false,
    error: null,
  });
  useTwinkleStore.setState({
    cart: {},
    wish: [],
    gift: { step: 0, age: null, ids: [], selectedSizes: {}, ribbon: "indigo", note: "" },
    giftRibbonCart: "",
    giftNoteCart: "",
    toast: null,
    drawerOpen: false,
  });
}

test("Change 1: Never silently substitutes size on multi-size quick add or sold-out selection", () => {
  const catalog = makeSampleCatalog();
  resetStores(catalog);

  const bodysuit = catalog[0]; // 0-3m = 0, 3-6m = 5, 6-12m = 2
  const store = useTwinkleStore.getState();

  // Omitting size on multi-size item must fail cleanly and NOT pick 3-6m silently
  assert.equal(store.addToCart(bodysuit.id), false);
  assert.equal(store.addToCart(bodysuit.id, ""), false);
  assert.equal(store.addToCart(bodysuit.id, "invalid-size"), false);
  assert.deepEqual(useTwinkleStore.getState().cart, {});

  // Selecting sold-out 0-3m must fail cleanly and NOT substitute 3-6m
  assert.equal(store.addToCart(bodysuit.id, "0–3 m"), false);
  assert.deepEqual(useTwinkleStore.getState().cart, {});

  // Selecting stocked 3-6m succeeds strictly with 3-6m
  assert.equal(store.addToCart(bodysuit.id, "3–6 m"), true);
  assert.deepEqual(useTwinkleStore.getState().cart, { "1::3–6 m": 1 });

  // getVariantStock returns 0 (never Infinity) when stock/variants missing
  assert.equal(catalogUtils.getVariantStock({ stock: undefined, variants: undefined }, ""), 0);
});

test("Change 2: Gift Box preselects only exact in-stock age match and always asks for diapers", () => {
  const catalog = makeSampleCatalog();
  const bodysuit = catalog[0]; // 0-3m:0, 3-6m:5, 6-12m:2
  const newbornDiaper = catalog[1]; // Diapering, single size ["NB (up to 5 kg)"]
  const pullupDiaper = catalog[2]; // Diapering, ["M","L","XL"]
  const towel = catalog[3]; // size-less, stock 4

  // Age 0 (0-3m): bodysuit 0-3m is 0 stock -> returns null (never substitutes 3-6m!)
  assert.equal(catalogUtils.pickGiftBoxInitialSize(bodysuit, 0), null);
  // Age 1 (3-6m): bodysuit 3-6m is stocked -> preselects 3-6m
  assert.equal(catalogUtils.pickGiftBoxInitialSize(bodysuit, 1), "3–6 m");
  // Age 2 (6-12m): bodysuit 6-12m is stocked -> preselects 6-12m
  assert.equal(catalogUtils.pickGiftBoxInitialSize(bodysuit, 2), "6–12 m");
  // Age 4 (2-3y): bodysuit has no matching size -> returns null
  assert.equal(catalogUtils.pickGiftBoxInitialSize(bodysuit, 4), null);
  // Diapers ALWAYS return null because size depends on weight (even single-size NB!)
  assert.equal(catalogUtils.pickGiftBoxInitialSize(newbornDiaper, 0), null);
  assert.equal(catalogUtils.pickGiftBoxInitialSize(pullupDiaper, 2), null);
  // Size-less in-stock returns ""
  assert.equal(catalogUtils.pickGiftBoxInitialSize(towel, 1), "");

  // Store enforce: choosing age 0 and adding bodysuit (no clear size) + diaper must block commit until sizes picked
  resetStores(catalog);
  const store = useTwinkleStore.getState();
  store.setGiftAge(0);
  store.toggleGiftItem(bodysuit.id);
  store.toggleGiftItem(newbornDiaper.id);
  assert.deepEqual(useTwinkleStore.getState().gift.selectedSizes, {});
  assert.equal(store.commitGiftBox(), 0);
  assert.deepEqual(useTwinkleStore.getState().cart, {});

  // Once user explicitly chooses stocked sizes and commits: uses exact sizes + saves ribbon/note + sets isGift
  store.setGiftItemSize(bodysuit.id, "3–6 m");
  store.setGiftItemSize(newbornDiaper.id, "NB (up to 5 kg)");
  store.setGiftRibbon("blush");
  store.setGiftNote("Warm hugs!");
  assert.equal(useTwinkleStore.getState().commitGiftBox(), 2);

  const after = useTwinkleStore.getState();
  assert.equal(after.giftRibbonCart, "blush");
  assert.equal(after.giftNoteCart, "Warm hugs!");
  assert.deepEqual(after.cart, {
    "gift::1::3–6 m": 1,
    "gift::5::NB (up to 5 kg)": 1,
  });
});

test("Change 3: Checklist and Care bulk add pick age-appropriate stocked sizes and list skipped items clearly", () => {
  const catalog = makeSampleCatalog();

  // Hospital checklist (ageStage 0):
  // - 1 (bodysuit): 0-3m is 0 stock -> SKIP ("0–3 m sold out"), do NOT substitute 3-6m!
  // - 5 (diaper): Diapering without explicit weight choice -> SKIP ("Pick diaper size (by weight)")
  // - 7 (towel): size-less, stock 4 -> ADD ""
  // - 26 (bib): stock 0 -> SKIP ("Sold out")
  // - 999 (missing/inactive): SKIP ("Currently unavailable")
  const plan1 = catalogUtils.resolveBulkAddPlan(catalog, [1, 5, 7, 26, 999], {
    ageStage: 0,
  });
  assert.deepEqual(
    plan1.ready.map((r) => ({ id: r.product.id, size: r.size })),
    [{ id: 7, size: "" }]
  );
  assert.deepEqual(
    plan1.skipped.map((s) => ({ id: s.productId, reason: s.reason })),
    [
      { id: 1, reason: "0–3 m sold out" },
      { id: 5, reason: "Pick diaper size (by weight)" },
      { id: 26, reason: "Sold out" },
      { id: 999, reason: "Currently unavailable" },
    ]
  );

  // Care "All ages" (ageStage: null): multi-size bodysuit [1] needs explicit choice -> skipped ("Pick a size")
  const planCareAll = catalogUtils.resolveBulkAddPlan(catalog, [1, 7], { ageStage: null });
  assert.deepEqual(planCareAll.ready.map((r) => r.product.id), [7]);
  assert.deepEqual(
    planCareAll.skipped.map((s) => ({ id: s.productId, reason: s.reason })),
    [{ id: 1, reason: "Pick a size" }]
  );

  // Care ageStage 2 (6-12m): bodysuit 6-12m has stock 2 -> adds 6-12m; with explicit diaper pick -> adds diaper
  const planAge2 = catalogUtils.resolveBulkAddPlan(catalog, [1, 5, 7], {
    ageStage: 2,
    explicitSizes: { 5: "NB (up to 5 kg)" },
  });
  assert.deepEqual(
    planAge2.ready.map((r) => ({ id: r.product.id, size: r.size })),
    [
      { id: 1, size: "6–12 m" },
      { id: 5, size: "NB (up to 5 kg)" },
      { id: 7, size: "" },
    ]
  );
  assert.equal(planAge2.skipped.length, 0);
});

test("Change 4 (Cart & APIs): Removing all gift items clears ribbon/note; orders persist isGift & giftRibbon", async () => {
  const catalog = makeSampleCatalog();
  resetStores(catalog);
  const store = useTwinkleStore.getState();

  // Add gift box items (towel #7 + bodysuit #1 3-6m) with blush ribbon & note
  store.setGiftAge(1);
  store.toggleGiftItem(1); // auto-picks 3-6m (stocked)
  store.toggleGiftItem(7);
  store.setGiftRibbon("blush");
  store.setGiftNote("With love");
  assert.equal(store.commitGiftBox(), 2);

  // Also add regular towel #7 separately
  assert.equal(store.addToCart(7, ""), true);
  assert.equal(useTwinkleStore.getState().giftRibbonCart, "blush");
  assert.equal(useTwinkleStore.getState().giftNoteCart, "With love");

  // Removing regular item keeps ribbon & note
  store.removeKey(makeCartKey(7, "", false));
  assert.equal(useTwinkleStore.getState().giftRibbonCart, "blush");
  assert.equal(useTwinkleStore.getState().giftNoteCart, "With love");

  // Removing first gift item leaves second gift item -> keeps ribbon & note
  store.removeKey(makeCartKey(7, "", true));
  assert.equal(useTwinkleStore.getState().giftRibbonCart, "blush");

  // Decrementing/removing the LAST gift item clears BOTH giftRibbonCart and giftNoteCart
  store.decrementKey(makeCartKey(1, "3–6 m", true));
  assert.equal(useTwinkleStore.getState().giftRibbonCart, "");
  assert.equal(useTwinkleStore.getState().giftNoteCart, "");
  assert.deepEqual(useTwinkleStore.getState().cart, {});

  // Backend persistence: POST /api/orders -> GET /api/admin/orders & GET /api/orders/track
  const { sqlite, d1 } = createSeededDb();
  activeD1 = d1;
  authBlock = null;

  await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/1", "PATCH", {
      variants: [
        { size: "0–3 m", stock: 3 },
        { size: "3–6 m", stock: 5 },
      ],
    }),
    { params: Promise.resolve({ id: "1" }) }
  );

  // Reject invalid giftRibbon
  const badRibbonRes = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      name: "Sadia Rahman",
      phone: "01711112222",
      addr: "House 5, Gulshan 1, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      giftRibbon: "neon-pink",
      giftNote: "Hi",
      items: [{ productId: 1, size: "3–6 m", qty: 1, isGift: true }],
    })
  );
  assert.equal(badRibbonRes.status, 400);

  // Valid mixed order: 1x gift item (#1 3-6m) + 1x non-gift item (#7)
  const orderRes = await postOrder(
    jsonReq("http://localhost/api/orders", "POST", {
      idempotencyKey: "step3-gift-order-1",
      name: "Sadia Rahman",
      phone: "01711112222",
      addr: "House 5, Gulshan 1, Dhaka",
      area: "in",
      pay: "Cash on delivery",
      giftRibbon: "blush",
      giftNote: "Welcome little star",
      items: [
        { productId: 1, size: "3–6 m", qty: 1, isGift: true },
        { productId: 7, size: "", qty: 2, isGift: false },
      ],
    })
  );
  assert.equal(orderRes.status, 201);
  const created = (await orderRes.json()).order;
  assert.equal(created.giftRibbon, "blush");
  assert.equal(created.giftNote, "Welcome little star");
  assert.deepEqual(
    created.items.map((it) => ({ id: it.id, size: it.size, isGift: it.isGift })),
    [
      { id: 1, size: "3–6 m", isGift: true },
      { id: 7, size: "", isGift: false },
    ]
  );

  // Admin orders exposes giftRibbon, giftNote, and per-item isGift
  const adminRes = await getAdminOrders(new Request("http://localhost/api/admin/orders"));
  const adminOrders = (await adminRes.json()).orders;
  assert.equal(adminOrders[0].giftRibbon, "blush");
  assert.equal(adminOrders[0].giftNote, "Welcome little star");
  assert.deepEqual(
    adminOrders[0].items.map((it) => ({ productId: it.productId, isGift: it.isGift })),
    [
      { productId: 1, isGift: true },
      { productId: 7, isGift: false },
    ]
  );

  // Public track exposes giftRibbon + giftNote + isGift without admin fields
  const trackRes = await trackOrder(
    new Request(`http://localhost/api/orders/track?no=${created.no}&phone=01711112222`)
  );
  const tracked = (await trackRes.json()).order;
  assert.equal(tracked.giftRibbon, "blush");
  assert.equal(tracked.giftNote, "Welcome little star");
  assert.equal(tracked.items[0].isGift, true);
  assert.equal(tracked.items[1].isGift, false);
  assert.equal("adminNote" in tracked, false);

  sqlite.close();
});

test("Change 5 & Live D1 helpers: New D1 products load live and DB failures never fall back to bundled data", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeD1 = d1;
  authBlock = null;
  throwOnEnv = false;

  // Create product #29 via admin, update settings, deactivate #2
  const createRes = await postAdminProduct(
    jsonReq("http://localhost/api/admin/products", "POST", {
      name: "Live D1 Sleep Sack",
      slug: "live-d1-sleep-sack",
      category: "Nursery",
      price: 1350,
      costPrice: 700,
      stock: 6,
      minAge: 0,
      maxAge: 1,
      sizes: [],
      featured: true,
      active: true,
      image: "/products/p12.svg",
    })
  );
  assert.equal(createRes.status, 201);

  await patchAdminProduct(
    jsonReq("http://localhost/api/admin/products/2", "PATCH", { active: false }),
    { params: Promise.resolve({ id: "2" }) }
  );
  sqlite.prepare("UPDATE store_settings SET value = '4500' WHERE key = 'free_delivery_min'").run();

  const liveCatalog = await dbLib.loadLivePublicCatalog();
  assert.equal(liveCatalog.ok, true);
  assert.equal(liveCatalog.settings.free_delivery_min, 4500);
  assert.ok(liveCatalog.products.some((p) => p.slug === "live-d1-sleep-sack" && p.price === 1350 && p.stock === 6));
  assert.equal(liveCatalog.products.some((p) => p.id === 2), false);

  const liveSlug = await dbLib.loadLivePublicProductBySlug("live-d1-sleep-sack");
  assert.equal(liveSlug.ok, true);
  assert.equal(liveSlug.product?.price, 1350);
  assert.equal(liveSlug.product?.stock, 6);

  const hiddenSlug = await dbLib.loadLivePublicProductBySlug("knitted-baby-cap");
  assert.equal(hiddenSlug.ok, true);
  assert.equal(hiddenSlug.product, null);

  const liveSitemap = await dbLib.loadLiveSitemapProducts();
  assert.equal(liveSitemap.ok, true);
  assert.ok(liveSitemap.items.some((i) => i.slug === "live-d1-sleep-sack"));
  assert.equal(liveSitemap.items.some((i) => i.slug === "knitted-baby-cap"), false);

  // Server fail-closed check: when DB unavailable/fails, returns ok:false and ZERO stale bundled products
  throwOnEnv = true;
  const failedCatalog = await dbLib.loadLivePublicCatalog();
  assert.equal(failedCatalog.ok, false);
  assert.equal(failedCatalog.products.length, 0);

  const failedSlug = await dbLib.loadLivePublicProductBySlug("cotton-bodysuit-set");
  assert.equal(failedSlug.ok, false);
  assert.equal(failedSlug.product, null);

  const failedSitemap = await dbLib.loadLiveSitemapProducts();
  assert.equal(failedSitemap.ok, false);
  assert.equal(failedSitemap.items.length, 0);
  throwOnEnv = false;

  // Client store fail-closed check: never populates stale bundled PRODUCTS on HTTP error
  resetStores([]);
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "DB down" }), { status: 500 });
  try {
    await useCatalogStore.getState().refresh();
    const st = useCatalogStore.getState();
    assert.equal(st.loaded, false);
    assert.equal(st.products.length, 0);
    assert.ok(st.error);
    assert.equal(getLiveProductById(1), undefined);
  } finally {
    globalThis.fetch = origFetch;
  }

  sqlite.close();
});
