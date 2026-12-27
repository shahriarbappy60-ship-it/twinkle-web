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

function createD1Shim(sqlite) {
  function bindStatement(sql, args = []) {
    return {
      _sql: sql,
      _args: args,
      bind(...nextArgs) {
        return bindStatement(sql, nextArgs);
      },
      async first() {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...args);
        return row === undefined ? null : { ...row };
      },
      async all() {
        const stmt = sqlite.prepare(sql);
        const rows = stmt.all(...args);
        return { results: rows.map((r) => ({ ...r })) };
      },
      async run() {
        const stmt = sqlite.prepare(sql);
        const info = stmt.run(...args);
        return {
          success: true,
          meta: {
            changes: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
          },
        };
      },
    };
  }

  return {
    prepare(sql) {
      return bindStatement(sql, []);
    },
    async batch(statements) {
      const results = [];
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        for (const st of statements) {
          const sql = st._sql;
          const args = st._args;
          if (/^\s*SELECT\b/i.test(sql)) {
            const rows = sqlite.prepare(sql).all(...args);
            results.push({ success: true, results: rows.map((r) => ({ ...r })) });
          } else {
            const info = sqlite.prepare(sql).run(...args);
            results.push({
              success: true,
              meta: {
                changes: Number(info.changes ?? 0),
                last_row_id: Number(info.lastInsertRowid ?? 0),
              },
            });
          }
        }
        sqlite.exec("COMMIT");
        return results;
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
    },
  };
}

function setupMigratedDb({ apply0008 = true } = {}) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  sqlite.exec(readMigration("0001_init.sql"));
  sqlite.exec(readMigration("0002_seed_products.sql"));
  sqlite.exec(readMigration("0003_media.sql"));
  sqlite.exec(readMigration("0004_step2_variants_orders.sql"));
  sqlite.exec("UPDATE products SET cost_price = 321 WHERE id = 5;");
  sqlite.exec(readMigration("0005_step3_gift_ribbon.sql"));
  sqlite.exec(readMigration("0006_step4_rate_limits.sql"));
  sqlite.exec(readMigration("0007_step5_invoices.sql"));

  const before = sqlite
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM products) AS product_count,
         (SELECT COUNT(*) FROM product_variants) AS variant_count,
         (SELECT COALESCE(SUM(stock), 0) FROM product_variants) AS variant_stock,
         (SELECT COUNT(*) FROM products WHERE category IN ('Diapering', 'Bath')) AS old_care_count`
    )
    .get();

  if (apply0008) {
    // Simulate Cloudflare D1 migration execution: runs inside an open transaction
    // with PRAGMA foreign_keys = ON (where PRAGMA foreign_keys = OFF is a no-op).
    sqlite.exec("BEGIN IMMEDIATE;");
    try {
      sqlite.exec(readMigration("0008_nutrition_category.sql"));
      sqlite.exec("COMMIT;");
    } catch (err) {
      sqlite.exec("ROLLBACK;");
      throw err;
    }
  }

  return { sqlite, d1: createD1Shim(sqlite), before };
}

const catalogUtils = loadTsModule("src/lib/catalog-utils.ts");
const validation = loadTsModule("src/lib/cms-validation.ts");

let activeD1 = null;
const routeMocks = {
  "@opennextjs/cloudflare": {
    async getCloudflareContext() {
      return { env: { DB: activeD1 } };
    },
  },
  "next/headers": {
    async cookies() {
      return { get: () => undefined, set() {}, delete() {} };
    },
    async headers() {
      return new Headers();
    },
  },
  "@/lib/auth": {
    assertSameOrigin() {
      return null;
    },
    async requireAdmin() {
      return null;
    },
  },
};

const dbModule = loadTsModule("src/lib/db.ts", routeMocks);
const adminProductsRoute = loadTsModule("src/app/api/admin/products/route.ts", routeMocks);
const adminProductIdRoute = loadTsModule(
  "src/app/api/admin/products/[id]/route.ts",
  routeMocks
);

test("Migration 0008 merges Diapering & Bath into Care, adds Nutrition/BMS columns, preserves all variants & FKs", () => {
  const { sqlite, before } = setupMigratedDb({ apply0008: true });
  try {
    const after = sqlite
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM products) AS product_count,
           (SELECT COUNT(*) FROM product_variants) AS variant_count,
           (SELECT COALESCE(SUM(stock), 0) FROM product_variants) AS variant_stock,
           (SELECT COUNT(*) FROM products WHERE category IN ('Diapering', 'Bath')) AS old_care_count,
           (SELECT COUNT(*) FROM products WHERE category = 'Care') AS new_care_count,
           (SELECT cost_price FROM products WHERE id = 5) AS p5_cost`
      )
      .get();

    assert.equal(after.product_count, before.product_count);
    assert.equal(after.variant_count, before.variant_count);
    assert.equal(after.variant_stock, before.variant_stock);
    assert.ok(before.old_care_count > 0);
    assert.equal(after.old_care_count, 0);
    assert.equal(after.new_care_count, before.old_care_count);
    assert.equal(after.p5_cost, 321);

    // Check indexes recreated
    const indexes = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'products'")
      .all()
      .map((r) => r.name);
    assert.ok(indexes.includes("idx_products_active_cat"));
    assert.ok(indexes.includes("idx_products_featured"));

    // CHECK constraint rejects legacy Diapering / Bath
    assert.throws(() => {
      sqlite
        .prepare(
          "INSERT INTO products (slug, name, category, price, image_url) VALUES ('bad-d', 'Bad', 'Diapering', 100, '/products/p1.jpg')"
        )
        .run();
    });
    assert.throws(() => {
      sqlite
        .prepare(
          "INSERT INTO products (slug, name, category, price, image_url) VALUES ('bad-b', 'Bad', 'Bath', 100, '/products/p1.jpg')"
        )
        .run();
    });

    // Accepts Nutrition with new optional columns
    sqlite
      .prepare(
        `INSERT INTO products (slug, name, category, price, image_url, net_weight, expiry_date, is_bms)
         VALUES ('rice-cereal', 'Baby Rice Cereal', 'Nutrition', 420, '/products/p26.svg', '400g', '2027-06-30', 0)`
      )
      .run();

    const row = sqlite
      .prepare("SELECT category, net_weight, expiry_date, is_bms FROM products WHERE slug = 'rice-cereal'")
      .get();
    assert.equal(row.category, "Nutrition");
    assert.equal(row.net_weight, "400g");
    assert.equal(row.expiry_date, "2027-06-30");
    assert.equal(row.is_bms, 0);

    // Foreign key check stays clean
    const fkIssues = sqlite.prepare("PRAGMA foreign_key_check").all();
    assert.equal(fkIssues.length, 0);
  } finally {
    sqlite.close();
  }
});

test("isDiaperProduct detects diapers inside Care without misclassifying Travel diaper backpack", () => {
  const careDiaper = {
    id: 5,
    slug: "newborn-diapers-44",
    name: "Newborn diapers, 44 pcs",
    category: "Care",
    price: 780,
    stock: 10,
    minAge: 0,
    maxAge: 0,
    material: "Soft core",
    sizes: ["NB (up to 5 kg)"],
    variants: [{ id: 1, size: "NB (up to 5 kg)", stock: 10 }],
    description: "",
    image: "/products/p5.jpg",
  };
  const careTowel = {
    ...careDiaper,
    id: 7,
    slug: "hooded-bath-towel",
    name: "Hooded bath towel",
    sizes: [],
  };
  const travelBackpack = {
    ...careDiaper,
    id: 15,
    slug: "diaper-backpack",
    name: "Diaper backpack",
    category: "Travel",
    sizes: [],
  };
  const legacyDiaper = {
    ...careDiaper,
    category: "Diapering",
  };

  assert.equal(catalogUtils.isDiaperProduct(careDiaper), true);
  assert.equal(catalogUtils.isDiaperProduct(legacyDiaper), true);
  assert.equal(catalogUtils.isDiaperProduct(careTowel), false);
  assert.equal(catalogUtils.isDiaperProduct(travelBackpack), false);

  const match = catalogUtils.matchAgeAppropriateSize(careDiaper, 0);
  assert.equal(match.status, "needs_choice");
  assert.match(match.reason, /weight/i);
});

test("getProductCareText handles Care and Nutrition cleanly", () => {
  const careText = catalogUtils.getProductCareText("Care", "Gentle cotton");
  assert.match(careText, /weight range/i);
  assert.match(careText, /never leave a child alone/i);

  const nutritionText = catalogUtils.getProductCareText("Nutrition", "Stage 1 cereal");
  assert.match(nutritionText, /expiry/i);
  assert.match(nutritionText, /pediatrician/i);
});

test("isExpirySoon and isExpired enforce exact calendar-month boundaries", () => {
  const now = new Date("2026-12-27T12:00:00Z");

  assert.equal(catalogUtils.isExpired("2026-12-26", now), true);
  assert.equal(catalogUtils.isExpired("2026-12-27", now), false);
  assert.equal(catalogUtils.isExpired(null, now), false);

  assert.equal(catalogUtils.isExpirySoon("2026-12-26", 6, now), true);
  assert.equal(catalogUtils.isExpirySoon("2027-06-26", 6, now), true);
  assert.equal(catalogUtils.isExpirySoon("2027-06-27", 6, now), false);
  assert.equal(catalogUtils.isExpirySoon("2028-01-01", 6, now), false);
  assert.equal(catalogUtils.isExpirySoon("", 6, now), false);
  assert.equal(catalogUtils.isExpirySoon("not-a-date", 6, now), false);
});

test("BMS guards block discounts, Gift Box, and Featured status on DTOs and helpers", () => {
  assert.equal(catalogUtils.getDiscountPercent(800, 1000, false), 20);
  assert.equal(catalogUtils.getDiscountPercent(800, 1000, true), null);

  assert.equal(
    catalogUtils.isGiftBoxEligible({ price: 500, category: "Clothing", isBms: false }),
    true
  );
  assert.equal(
    catalogUtils.isGiftBoxEligible({ price: 500, category: "Clothing", isBms: true }),
    false
  );
  assert.equal(
    catalogUtils.isGiftBoxEligible({ price: 500, category: "Nutrition", isBms: false }),
    false
  );
  assert.equal(
    catalogUtils.isGiftBoxEligible({ price: 3200, category: "Nursery", isBms: false }),
    false
  );

  const bmsRow = {
    id: 99,
    slug: "infant-formula-1",
    name: "Infant Formula Stage 1",
    category: "Nutrition",
    price: 1200,
    compare_at_price: 1500,
    cost_price: 900,
    stock: 10,
    min_age: 0,
    max_age: 1,
    material: "Milk powder",
    sizes_json: "[]",
    description: "",
    image_url: "/products/p26.svg",
    gallery_json: "[]",
    net_weight: "400g",
    expiry_date: "2027-09-01",
    is_bms: 1,
    featured: 1,
    active: 1,
    sort_order: 10,
    created_at: "2026-12-27T00:00:00Z",
    updated_at: "2026-12-27T00:00:00Z",
  };
  const pub = dbModule.mapPublicProductRow(bmsRow, []);
  const adm = dbModule.mapAdminProductRow(bmsRow, []);
  assert.equal(pub.compareAtPrice, null);
  assert.equal(pub.featured, false);
  assert.equal(pub.isBms, true);
  assert.equal(adm.compareAtPrice, null);
  assert.equal(adm.featured, false);
  assert.equal(adm.isBms, true);
});

test("POST and PATCH /api/admin/products enforce server-side BMS compliance and persist Nutrition fields", async () => {
  const { sqlite, d1 } = setupMigratedDb({ apply0008: true });
  activeD1 = d1;
  try {
    // 1. POST with isBms: true, compareAtPrice, featured -> must clear both
    const createRes = await adminProductsRoute.POST(
      new Request("http://127.0.0.1/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Stage 1 Infant Milk",
          category: "Nutrition",
          price: 1350,
          compareAtPrice: 1600,
          costPrice: 1050,
          stock: 12,
          minAge: 0,
          maxAge: 1,
          material: "Infant milk",
          netWeight: "400g",
          expiryDate: "2027-10-15",
          isBms: true,
          featured: true,
          active: true,
          image: "/products/p26.svg",
        }),
      })
    );
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).product;
    assert.equal(created.category, "Nutrition");
    assert.equal(created.netWeight, "400g");
    assert.equal(created.expiryDate, "2027-10-15");
    assert.equal(created.isBms, true);
    assert.equal(created.compareAtPrice, null);
    assert.equal(created.featured, false);

    // 2. PATCH trying to re-enable compareAtPrice or featured on BMS item -> stays cleared
    const patchBmsRes = await adminProductIdRoute.PATCH(
      new Request(`http://127.0.0.1/api/admin/products/${created.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ compareAtPrice: 1800, featured: true }),
      }),
      { params: Promise.resolve({ id: String(created.id) }) }
    );
    assert.equal(patchBmsRes.status, 200);
    const patchedBms = (await patchBmsRes.json()).product;
    assert.equal(patchedBms.compareAtPrice, null);
    assert.equal(patchedBms.featured, false);

    // 3. Toggle isBms: true on an existing discounted & featured product -> clears both in DB
    sqlite
      .prepare("UPDATE products SET compare_at_price = 999, featured = 1 WHERE id = 1")
      .run();
    const convertRes = await adminProductIdRoute.PATCH(
      new Request("http://127.0.0.1/api/admin/products/1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isBms: true }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    assert.equal(convertRes.status, 200);
    const converted = (await convertRes.json()).product;
    assert.equal(converted.isBms, true);
    assert.equal(converted.compareAtPrice, null);
    assert.equal(converted.featured, false);
    const rawDb = sqlite
      .prepare("SELECT compare_at_price, featured, is_bms FROM products WHERE id = 1")
      .get();
    assert.equal(rawDb.compare_at_price, null);
    assert.equal(rawDb.featured, 0);
    assert.equal(rawDb.is_bms, 1);
  } finally {
    activeD1 = null;
    sqlite.close();
  }
});

test("matchesCategorySubfilter partitions Care and Nutrition cleanly", () => {
  const diaper = { name: "Pull-up pants", slug: "pull-up", category: "Care", sizes: ["M"], description: "" };
  const towel = { name: "Hooded bath towel", slug: "hooded-towel", category: "Care", sizes: [], description: "" };
  assert.equal(catalogUtils.matchesCategorySubfilter(diaper, "Care", "diapers"), true);
  assert.equal(catalogUtils.matchesCategorySubfilter(diaper, "Care", "bath"), false);
  assert.equal(catalogUtils.matchesCategorySubfilter(towel, "Care", "bath"), true);
  assert.equal(catalogUtils.matchesCategorySubfilter(towel, "Care", "diapers"), false);

  const cereal = { name: "Organic Rice Cereal", slug: "rice-cereal", category: "Nutrition", sizes: [], description: "" };
  const milk = { name: "Stage 1 Infant Milk", slug: "stage-1-milk", category: "Nutrition", sizes: [], description: "" };
  const bottle = { name: "Anti-colic Feeding Bottle", slug: "feeding-bottle", category: "Nutrition", sizes: [], description: "" };
  assert.equal(catalogUtils.matchesCategorySubfilter(cereal, "Nutrition", "food"), true);
  assert.equal(catalogUtils.matchesCategorySubfilter(milk, "Nutrition", "milk"), true);
  assert.equal(catalogUtils.matchesCategorySubfilter(bottle, "Nutrition", "gear"), true);
  assert.equal(catalogUtils.matchesCategorySubfilter(bottle, "Nutrition", "milk"), false);
});

test("cms-validation accepts Care/Nutrition and validates expiryDate format", () => {
  const base = {
    name: "Baby Oat Cereal",
    category: "Nutrition",
    price: 450,
    minAge: 2,
    maxAge: 4,
    image: "/products/p26.svg",
  };
  assert.equal(validation.productInputSchema.safeParse({ ...base, expiryDate: "2027-08-31" }).success, true);
  assert.equal(validation.productInputSchema.safeParse({ ...base, expiryDate: "" }).success, true);
  assert.equal(validation.productInputSchema.safeParse({ ...base, expiryDate: null }).success, true);
  assert.equal(validation.productInputSchema.safeParse({ ...base, expiryDate: "2027-13-40" }).success, false);
  assert.equal(validation.productInputSchema.safeParse({ ...base, category: "Diapering" }).success, false);
  assert.equal(validation.productInputSchema.safeParse({ ...base, category: "Bath" }).success, false);
  assert.equal(validation.productInputSchema.safeParse({ ...base, category: "Care" }).success, true);
});
