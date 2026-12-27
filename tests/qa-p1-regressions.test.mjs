import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { loadTsModule } from "./helpers/load-ts.mjs";

const ROOT = process.cwd();
const themeMod = loadTsModule("src/lib/theme.ts");
const contentMod = loadTsModule("src/data/content.ts");
const validationMod = loadTsModule("src/lib/validation.ts");
const cmsValMod = loadTsModule("src/lib/cms-validation.ts");
const revMod = loadTsModule("src/lib/revenue.ts");

test("P1 #1: THEME_INIT_SCRIPT has no __name helper and applies light/dark safely", () => {
  assert.equal(themeMod.THEME_INIT_SCRIPT.includes("__name"), false);
  assert.equal(themeMod.THEME_INIT_SCRIPT.includes("function"), true);

  // Execute in an isolated VM context for dark preference, stored light, and stored dark
  const runScript = (stored, prefersDark) => {
    const classes = new Set();
    const doc = {
      documentElement: {
        classList: {
          add: (c) => classes.add(c),
          remove: (c) => classes.delete(c),
        },
        style: {},
      },
    };
    const sandbox = {
      document: doc,
      localStorage: { getItem: () => stored },
      window: { matchMedia: () => ({ matches: prefersDark }) },
    };
    vm.runInNewContext(themeMod.THEME_INIT_SCRIPT, sandbox);
    return { isDark: classes.has("dark"), colorScheme: doc.documentElement.style.colorScheme };
  };

  assert.deepEqual(runScript(null, true), { isDark: true, colorScheme: "dark" });
  assert.deepEqual(runScript(null, false), { isDark: false, colorScheme: "light" });
  assert.deepEqual(runScript("dark", false), { isDark: true, colorScheme: "dark" });
  assert.deepEqual(runScript("light", true), { isDark: false, colorScheme: "light" });

  // Confirm next-themes is no longer imported in layout, providers, or Navbar
  for (const rel of ["src/app/layout.tsx", "src/components/providers.tsx", "src/components/layout/Navbar.tsx"]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.equal(src.includes("next-themes"), false, `${rel} should not import next-themes`);
  }
});

test("P1 #2: Navbar tablet breakpoint prevents 768px wrapping/overflow and Care strip has spacing", () => {
  const nav = fs.readFileSync(path.join(ROOT, "src/components/layout/Navbar.tsx"), "utf8");
  assert.equal(nav.includes("whitespace-nowrap"), true);
  assert.equal(nav.includes("px-2.5 lg:px-4"), true);
  assert.equal(nav.includes("hidden lg:inline"), true);
  assert.equal(nav.includes('count === 1 ? "item" : "items"'), true);

  const home = fs.readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf8");
  assert.equal(home.includes("pr-2"), true);
  assert.equal(home.includes("pl-2"), true);
});

test("P1 #3: Support FAQ_ITEMS contain live COD copy and no stale preview text", () => {
  const faqText = contentMod.FAQ_ITEMS.map(([q, a]) => `${q} ${a}`).join("\n");
  assert.equal(/interactive preview/i.test(faqText), false);
  assert.equal(/no payment is charged/i.test(faqText), false);
  assert.equal(/Cash on Delivery/i.test(faqText), true);
  assert.equal(/TW-INV-XXXXXX/.test(faqText), true);
  assert.equal(/stored securely on our server/i.test(faqText), true);
});

test("P1 #4: About page renders brand logo eagerly and asset exists", () => {
  const about = fs.readFileSync(path.join(ROOT, "src/app/about/page.tsx"), "utf8");
  assert.equal(about.includes('src="/brand/twinkle-logo.jpg"'), true);
  assert.equal(about.includes('loading="eager"'), true);
  const logoBytes = fs.statSync(path.join(ROOT, "public/brand/twinkle-logo.jpg")).size;
  assert.equal(logoBytes > 10000, true);
});

test("COD only: checkout & order API schemas reject demo/digital methods and give clean errors", () => {
  const baseOrder = {
    turnstileToken: "tok_abc",
    name: "Test Parent",
    phone: "01700000001",
    addr: "House 1, Road 2, Dhaka",
    area: "in",
    items: [{ productId: 1, qty: 1 }],
  };

  assert.equal(cmsValMod.createOrderSchema.safeParse({ ...baseOrder, pay: "Cash on delivery" }).success, true);
  for (const badPay of ["bKash (demo)", "Nagad (demo)", "Card (demo)", "bKash", "Nagad", "Card"]) {
    assert.equal(
      cmsValMod.createOrderSchema.safeParse({ ...baseOrder, pay: badPay }).success,
      false,
      `${badPay} must be rejected`
    );
    assert.equal(
      validationMod.checkoutSchema.safeParse({
        name: baseOrder.name,
        phone: baseOrder.phone,
        addr: baseOrder.addr,
        area: baseOrder.area,
        pay: badPay,
      }).success,
      false
    );
  }

  // Empty payload must return friendly message (never raw Zod "expected string, received undefined")
  const emptyRes = cmsValMod.createOrderSchema.safeParse({});
  assert.equal(emptyRes.success, false);
  const firstMsg = emptyRes.error.issues[0]?.message ?? "";
  assert.equal(/expected string, received undefined/i.test(firstMsg), false);
});

test("Revenue custom bounds validator rejects invalid dates", () => {
  assert.equal(revMod.isValidCustomDateBounds("bad", "date"), false);
  assert.equal(revMod.isValidCustomDateBounds("2026-02-30", "2026-03-01"), false);
  assert.equal(revMod.isValidCustomDateBounds("2026-12-01", "2026-12-27"), true);
});

test("Admin stats SQL excludes cancelled, returned, refunded, and failed orders; option 1 keeps middleware absent", () => {
  const stats = fs.readFileSync(path.join(ROOT, "src/app/api/admin/stats/route.ts"), "utf8");
  assert.equal(stats.includes("received_sellable"), true);
  assert.equal(stats.includes("received_damaged"), true);
  assert.equal(stats.includes("refunded"), true);
  assert.equal(stats.includes("failed"), true);
  assert.equal(stats.includes("cancelled"), true);

  assert.equal(fs.existsSync(path.join(ROOT, "src/middleware.ts")), false);
  assert.equal(fs.existsSync(path.join(ROOT, "public/favicon.ico")), true);
});
