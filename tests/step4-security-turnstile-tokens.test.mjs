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
  return { sqlite, d1: createD1Shim(sqlite) };
}

let activeEnv = {
  DB: null,
  ADMIN_PASSWORD: "super-strong-admin-pass",
  SESSION_SECRET: "0123456789abcdef0123456789abcdef", // 32 chars exact
  TURNSTILE_SECRET: "real-widget-secret",
  TURNSTILE_HOSTNAMES: "127.0.0.1,localhost",
};
let cookieMap = new Map();

const realEnvMocks = {
  "@opennextjs/cloudflare": {
    getCloudflareContext: async () => ({ env: activeEnv }),
  },
  "next/headers": {
    cookies: async () => ({
      get: (name) => (cookieMap.has(name) ? { value: cookieMap.get(name) } : undefined),
    }),
  },
};

const authLib = loadTsModule("src/lib/auth.ts", realEnvMocks);
const rateLimitLib = loadTsModule("src/lib/rate-limit.ts");
const privacyLib = loadTsModule("src/lib/privacy.ts");
const turnstileLib = loadTsModule("src/lib/turnstile.ts", realEnvMocks);
const { POST: postLogin } = loadTsModule("src/app/api/admin/login/route.ts", realEnvMocks);
const { GET: getMe } = loadTsModule("src/app/api/admin/me/route.ts", realEnvMocks);
const { POST: postOrder } = loadTsModule("src/app/api/orders/route.ts", realEnvMocks);
const { GET: trackOrder } = loadTsModule("src/app/api/orders/track/route.ts", realEnvMocks);
const sitemapMod = loadTsModule("src/app/sitemap.ts", realEnvMocks);

function orderPayload(overrides = {}) {
  return {
    turnstileToken: "valid-cf-token",
    name: "Nusrat Jahan",
    phone: "01711223344",
    addr: "House 12, Road 4, Banani, Dhaka",
    area: "in",
    pay: "Cash on delivery",
    items: [{ productId: 7, size: "", qty: 1 }],
    ...overrides,
  };
}

function makeOrderRequest(body, headers = {}) {
  return new Request("http://localhost/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

test("Change 3: SESSION_SECRET must be >= 32 chars with zero fallback to ADMIN_PASSWORD", async () => {
  const { sqlite, d1 } = createSeededDb();
  cookieMap = new Map();

  // 1. Missing SESSION_SECRET -> unconfigured 503 even if ADMIN_PASSWORD exists
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: undefined,
  };
  assert.deepEqual(await authLib.getAuthSecrets(), {
    adminPassword: "super-strong-admin-pass",
    sessionSecret: null,
  });
  assert.equal(await authLib.verifyAdminPassword("super-strong-admin-pass"), "unconfigured");

  const loginNoSecret = await postLogin(
    new Request("http://localhost/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.1" },
      body: JSON.stringify({ password: "super-strong-admin-pass" }),
    })
  );
  assert.equal(loginNoSecret.status, 503);
  assert.equal((await getMe()).status, 503);
  assert.equal((await authLib.requireAdmin())?.status, 503);

  // 2. Short 31-char SESSION_SECRET -> rejected (< 32 chars)
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "a".repeat(31),
  };
  assert.equal(await authLib.verifyAdminPassword("super-strong-admin-pass"), "unconfigured");
  assert.equal((await authLib.requireAdmin())?.status, 503);

  // 3. Valid 32-char SESSION_SECRET -> creates & verifies cookie token cleanly
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "a".repeat(32),
  };
  const okLogin = await postLogin(
    new Request("http://localhost/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.1" },
      body: JSON.stringify({ password: "super-strong-admin-pass" }),
    })
  );
  assert.equal(okLogin.status, 200);
  const setCookie = okLogin.headers.get("set-cookie") ?? "";
  const tokenMatch = setCookie.match(/twinkle_admin_session=([^;]+)/);
  assert.ok(tokenMatch?.[1]);
  assert.equal(await authLib.verifySessionToken(tokenMatch[1]), true);

  // Changing SESSION_SECRET invalidates existing tokens
  activeEnv = {
    ...activeEnv,
    SESSION_SECRET: "b".repeat(32),
  };
  assert.equal(await authLib.verifySessionToken(tokenMatch[1]), false);

  sqlite.close();
});

test("Change 2 & Change 5: Uses only CF-Connecting-IP (ignores X-Forwarded-For) and prunes expired rate_limits rows", async () => {
  const { sqlite, d1 } = createSeededDb();

  // IP extraction must ignore X-Forwarded-For completely
  const spoofedReq = new Request("http://localhost/api/orders", {
    headers: { "X-Forwarded-For": "203.0.113.99" },
  });
  assert.equal(rateLimitLib.getTrustedClientIp(spoofedReq), "local");

  const cfReq = new Request("http://localhost/api/orders", {
    headers: {
      "X-Forwarded-For": "203.0.113.99",
      "CF-Connecting-IP": "198.51.100.42",
    },
  });
  assert.equal(rateLimitLib.getTrustedClientIp(cfReq), "198.51.100.42");

  // Insert already-expired rows plus one still-active row
  const now = 1_700_000_100_000;
  sqlite
    .prepare(
      "INSERT INTO rate_limits (key, count, window_start, expires_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    )
    .run("expired:1", 5, now - 700_000, now - 10_000, now - 700_000);
  sqlite
    .prepare(
      "INSERT INTO rate_limits (key, count, window_start, expires_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    )
    .run("expired:2", 2, now - 900_000, now - 1, now - 900_000);
  sqlite
    .prepare(
      "INSERT INTO rate_limits (key, count, window_start, expires_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    )
    .run("active:1", 3, now - 1000, now + 500_000, now - 1000);

  // Calling checkAndConsumeRateLimit prunes expired rows while keeping active:1 intact
  await rateLimitLib.checkAndConsumeRateLimit(d1, {
    key: "fresh:1",
    limit: 10,
    windowMs: 60_000,
    nowMs: now,
  });

  const keys = sqlite
    .prepare("SELECT key FROM rate_limits ORDER BY key ASC")
    .all()
    .map((r) => r.key);
  assert.deepEqual(keys, ["active:1", "fresh:1"]);

  sqlite.close();
});

test("Login, IP order (30/10m), phone order (5 successful/hr), token track (60/10m), lookup (15/10m) rate limits", async () => {
  const { sqlite, d1 } = createSeededDb();
  // Increase stock on product #7 so we can place multiple orders cleanly
  sqlite.prepare("UPDATE product_variants SET stock = 100 WHERE product_id = 7").run();
  sqlite.prepare("UPDATE products SET stock = 100 WHERE id = 7").run();

  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "a".repeat(32),
    TURNSTILE_SECRET: "real-widget-secret",
    TURNSTILE_HOSTNAMES: "127.0.0.1,localhost",
  };

  // A. Login rate limit: 5/15m per CF-Connecting-IP (spoofed X-Forwarded-For does NOT bypass!)
  for (let i = 0; i < 5; i++) {
    const r = await postLogin(
      new Request("http://localhost/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "CF-Connecting-IP": "198.51.100.10",
          "X-Forwarded-For": `203.0.113.${i + 1}`,
        },
        body: JSON.stringify({ password: "wrong-password" }),
      })
    );
    assert.equal(r.status, 401);
  }
  const blockedLogin = await postLogin(
    new Request("http://localhost/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": "198.51.100.10",
        "X-Forwarded-For": "203.0.113.200",
      },
      body: JSON.stringify({ password: "super-strong-admin-pass" }),
    })
  );
  assert.equal(blockedLogin.status, 429);
  assert.ok(Number(blockedLogin.headers.get("retry-after")) >= 1);

  // Mock Turnstile fetch passing for valid checkout calls
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("siteverify")) {
      return new Response(
        JSON.stringify({
          success: true,
          action: "checkout",
          hostname: "127.0.0.1",
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  try {
    // B. Per-phone limit: failed/bad orders must NOT consume phone quota; 5 successful orders/hr allowed across IPs
    const targetPhone = "01755667788";
    // Failed validation attempt (short address) does NOT count toward 5 successful orders
    const badAddr = await postOrder(
      makeOrderRequest(orderPayload({ phone: targetPhone, addr: "short" }), {
        "CF-Connecting-IP": "198.51.100.20",
      })
    );
    assert.equal(badAddr.status, 400);

    let lastToken = "";
    for (let i = 0; i < 5; i++) {
      const ok = await postOrder(
        makeOrderRequest(orderPayload({ phone: targetPhone }), {
          "CF-Connecting-IP": `198.51.100.${30 + i}`,
        })
      );
      assert.equal(ok.status, 201, `successful phone order #${i + 1} should succeed`);
      lastToken = (await ok.json()).order.accessToken;
    }

    // 6th order within 1h for same phone from a BRAND-NEW CF IP returns 429
    const sixthPhoneOrder = await postOrder(
      makeOrderRequest(orderPayload({ phone: targetPhone }), {
        "CF-Connecting-IP": "198.51.100.99",
      })
    );
    assert.equal(sixthPhoneOrder.status, 429);
    assert.ok(Number(sixthPhoneOrder.headers.get("retry-after")) >= 1);

    // C. Per-IP order limit: 30 requests / 10 min using different phones -> 31st hits 429
    const sharedIp = "198.51.100.77";
    for (let i = 0; i < 30; i++) {
      const phone = `018${String(10000000 + i).slice(-8)}`;
      const res = await postOrder(
        makeOrderRequest(orderPayload({ phone }), { "CF-Connecting-IP": sharedIp })
      );
      assert.equal(res.status, 201, `order IP #${i + 1} failed with ${res.status}`);
    }
    const thirtyFirstIpOrder = await postOrder(
      makeOrderRequest(orderPayload({ phone: "01999999999" }), {
        "CF-Connecting-IP": sharedIp,
      })
    );
    assert.equal(thirtyFirstIpOrder.status, 429);

    // D. Token tracking rate limit: 60 per 10 min allowed, 61st returns 429
    const tokenIp = "198.51.100.88";
    for (let i = 0; i < 60; i++) {
      const res = await trackOrder(
        new Request(`http://localhost/api/orders/track?token=${lastToken}`, {
          headers: { "CF-Connecting-IP": tokenIp },
        })
      );
      assert.equal(res.status, 200);
    }
    const sixtyFirstToken = await trackOrder(
      new Request(`http://localhost/api/orders/track?token=${lastToken}`, {
        headers: { "CF-Connecting-IP": tokenIp },
      })
    );
    assert.equal(sixtyFirstToken.status, 429);

    // E. Manual phone+orderNo tracking lookup limit: 15 per 10 min allowed, 16th returns 429
    const lookupIp = "198.51.100.89";
    for (let i = 0; i < 15; i++) {
      const res = await trackOrder(
        new Request("http://localhost/api/orders/track?no=TW-999999&phone=01755667788", {
          headers: { "CF-Connecting-IP": lookupIp },
        })
      );
      assert.equal(res.status, 404);
    }
    const sixteenthLookup = await trackOrder(
      new Request("http://localhost/api/orders/track?no=TW-999999&phone=01755667788", {
        headers: { "CF-Connecting-IP": lookupIp },
      })
    );
    assert.equal(sixteenthLookup.status, 429);
  } finally {
    globalThis.fetch = origFetch;
    sqlite.close();
  }
});

test("Turnstile verification enforces fail-closed siteverify with action, hostname allowlist, and CF-Connecting-IP", async () => {
  const { sqlite, d1 } = createSeededDb();
  const origFetch = globalThis.fetch;

  try {
    // 1. Unconfigured secret/hostnames fails closed with 503
    activeEnv = {
      DB: d1,
      ADMIN_PASSWORD: "super-strong-admin-pass",
      SESSION_SECRET: "a".repeat(32),
      TURNSTILE_SECRET: "",
      TURNSTILE_HOSTNAMES: "",
    };
    const missingCfg = await postOrder(makeOrderRequest(orderPayload()));
    assert.equal(missingCfg.status, 503);

    // 2. Reject wrong action, unlisted hostname, failure, or network error cleanly (403)
    activeEnv.TURNSTILE_SECRET = "real-widget-secret";
    activeEnv.TURNSTILE_HOSTNAMES = "127.0.0.1,localhost";

    const badPayloads = [
      { success: false, action: "checkout", hostname: "127.0.0.1" },
      { success: true, action: "login", hostname: "127.0.0.1" },
      { success: true, action: "checkout", hostname: "attacker.example" },
    ];
    for (const p of badPayloads) {
      globalThis.fetch = async () => new Response(JSON.stringify(p), { status: 200 });
      const res = await postOrder(makeOrderRequest(orderPayload()));
      assert.equal(res.status, 403);
      assert.equal(sqlite.prepare("SELECT COUNT(*) AS c FROM orders").get().c, 0);
    }

    // Network failure fails closed 403
    globalThis.fetch = async () => {
      throw new Error("timeout");
    };
    const netErr = await postOrder(makeOrderRequest(orderPayload()));
    assert.equal(netErr.status, 403);

    // 3. Valid response passes remoteip ONLY from CF-Connecting-IP (ignores X-Forwarded-For!)
    let capturedRemoteIp = null;
    globalThis.fetch = async (_url, init) => {
      const form = new URLSearchParams(String(init?.body ?? ""));
      capturedRemoteIp = form.get("remoteip");
      assert.equal(form.get("secret"), "real-widget-secret");
      assert.equal(form.get("response"), "valid-cf-token");
      return new Response(
        JSON.stringify({
          success: true,
          action: "checkout",
          hostname: "localhost",
        }),
        { status: 200 }
      );
    };
    const okRes = await postOrder(
      makeOrderRequest(orderPayload(), {
        "CF-Connecting-IP": "198.51.100.55",
        "X-Forwarded-For": "203.0.113.111",
      })
    );
    assert.equal(okRes.status, 201);
    assert.equal(capturedRemoteIp, "198.51.100.55");
  } finally {
    globalThis.fetch = origFetch;
    sqlite.close();
  }
});

test("Change 4: Token tracking masks phone & address, sets noindex/no-referrer, rejects bare order numbers, and hides storefront on /admin", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "a".repeat(32),
    TURNSTILE_SECRET: "real-widget-secret",
    TURNSTILE_HOSTNAMES: "127.0.0.1",
  };

  // Masking unit assertions
  assert.equal(privacyLib.maskBDPhone("01711223344"), "017•••••344");
  assert.equal(privacyLib.maskAddress("House 12, Road 4, Banani, Dhaka"), "••••, Dhaka");
  assert.equal(privacyLib.maskAddress("Flat 5B 123 Main Rd"), "•••• (Address hidden)");

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ success: true, action: "checkout", hostname: "127.0.0.1" }),
      { status: 200 }
    );

  try {
    const orderRes = await postOrder(
      makeOrderRequest(
        orderPayload({
          phone: "01798765432",
          addr: "House 44, Road 9, Dhanmondi, Dhaka",
        }),
        { "CF-Connecting-IP": "198.51.100.70" }
      )
    );
    assert.equal(orderRes.status, 201);
    const created = (await orderRes.json()).order;

    // POST /api/orders response also masks phone & address (keeps only token for confirmation redirect)
    assert.equal(created.phone, "017•••••432");
    assert.equal(created.addr, "••••, Dhaka");
    assert.match(created.accessToken, /^[0-9a-f]{32}$/);

    // Direct token lookup returns order cleanly with noindex/no-referrer & masked phone/address
    const tokRes = await trackOrder(
      new Request(`http://localhost/api/orders/track?token=${created.accessToken}`, {
        headers: { "CF-Connecting-IP": "198.51.100.71" },
      })
    );
    assert.equal(tokRes.status, 200);
    assert.equal(tokRes.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(tokRes.headers.get("referrer-policy"), "no-referrer");
    assert.equal(tokRes.headers.get("cache-control"), "no-store");

    const tokData = (await tokRes.json()).order;
    assert.equal(tokData.no, created.no);
    assert.equal(tokData.phone, "017•••••432");
    assert.equal(tokData.addr, "••••, Dhaka");
    assert.equal("accessToken" in tokData, false);
    assert.equal(JSON.stringify(tokData).includes("01798765432"), false);
    assert.equal(JSON.stringify(tokData).includes("House 44"), false);

    // Order number alone cannot look up order
    const bareNoToken = await trackOrder(
      new Request(`http://localhost/api/orders/track?token=${created.no}`, {
        headers: { "CF-Connecting-IP": "198.51.100.72" },
      })
    );
    assert.equal(bareNoToken.status, 400);

    const bareNoLookup = await trackOrder(
      new Request(`http://localhost/api/orders/track?no=${created.no}`, {
        headers: { "CF-Connecting-IP": "198.51.100.73" },
      })
    );
    assert.equal(bareNoLookup.status, 400);

    // Verify route structure, headers config, sitemap exclusion, and /admin storefront lock
    assert.equal(fs.existsSync(path.join(ROOT, "src/app/order/[id]/page.tsx")), false);
    assert.equal(fs.existsSync(path.join(ROOT, "src/app/order/[token]/page.tsx")), true);

    const sitemapEntries = await sitemapMod.default();
    assert.equal(sitemapEntries.some((e) => e.url.endsWith("/track")), false);

    const chromeCode = readRepoFile("src/components/layout/StorefrontChrome.tsx");
    assert.equal(chromeCode.includes("/admin"), true);
    const adminShellCode = readRepoFile("src/components/admin/AdminShell.tsx");
    assert.equal(adminShellCode.includes("View storefront"), false);
    assert.equal(adminShellCode.includes("Back to store"), false);
    const nextConfigCode = readRepoFile("next.config.ts");
    assert.equal(nextConfigCode.includes("no-referrer"), true);
    assert.equal(nextConfigCode.includes("noindex, nofollow"), true);
  } finally {
    globalThis.fetch = origFetch;
    sqlite.close();
  }
});

test("Admin session lock: middleware + /api/admin/session + client lock guard enforce strict lock and release on sign out", async () => {
  const { sqlite, d1 } = createSeededDb();
  activeEnv = {
    DB: d1,
    ADMIN_PASSWORD: "super-strong-admin-pass",
    SESSION_SECRET: "0123456789abcdef0123456789abcdef",
  };
  cookieMap = new Map();

  const nextServerMock = {
    ...realEnvMocks,
    "next/server": {
      NextResponse: {
        redirect(url, status = 307) {
          return new Response(null, {
            status,
            headers: new Headers({ Location: String(url) }),
          });
        },
        next() {
          return new Response(null, {
            status: 200,
            headers: new Headers({ "x-middleware-next": "1" }),
          });
        },
      },
    },
  };

  const sessionTokenLib = loadTsModule("src/lib/session-token.ts", realEnvMocks);
  const { GET: getSessionStatus } = loadTsModule(
    "src/app/api/admin/session/route.ts",
    realEnvMocks
  );
  const { POST: postLogout } = loadTsModule("src/app/api/admin/logout/route.ts", realEnvMocks);
  const { middleware, shouldSkipAdminLock } = loadTsModule("src/middleware.ts", nextServerMock);

  function mwReq(pathname, cookieVal, opts = {}) {
    const reqOrigin = opts.reqOrigin ?? "http://127.0.0.1:8787";
    const u = new URL(`${reqOrigin}${pathname}`);
    return {
      url: u.toString(),
      nextUrl: u,
      headers: new Headers(opts.headers ?? { host: "127.0.0.1:8787" }),
      cookies: {
        get: (name) =>
          name === sessionTokenLib.ADMIN_COOKIE_NAME && cookieVal !== undefined
            ? { value: cookieVal }
            : undefined,
      },
    };
  }

  // 1. Valid cookie redirects every storefront route to /admin preserving request Host
  const validToken = await sessionTokenLib.createSessionToken();
  for (const p of [
    "/",
    "/shop",
    "/care/sleep",
    "/product/cotton-bodysuit-set",
    "/gift-box",
    "/checklist",
    "/saved",
    "/grow",
    "/checkout",
    "/track",
    "/about",
    "/order/" + "a".repeat(32),
  ]) {
    assert.equal(shouldSkipAdminLock(p), false, `${p} must not skip lock`);
    const res = await middleware(mwReq(p, validToken));
    assert.equal(res.status, 307, `${p} should redirect 307`);
    assert.equal(res.headers.get("location"), "http://127.0.0.1:8787/admin");
    assert.equal(res.headers.get("cache-control"), "no-store, must-revalidate");
  }

  // Preserves 127.0.0.1 Host header even when internal req.url reports localhost (Next/OpenNext loopback normalization)
  const hostPreserveRes = await middleware(
    mwReq("/shop", validToken, {
      reqOrigin: "http://localhost:8787",
      headers: { host: "127.0.0.1:8787" },
    })
  );
  assert.equal(hostPreserveRes.status, 307);
  assert.equal(hostPreserveRes.headers.get("location"), "http://127.0.0.1:8787/admin");

  assert.equal(
    readRepoFile("next.config.ts").includes("skipMiddlewareUrlNormalize: true"),
    true
  );

  // 2. Excluded paths (/admin, /api, /_next, static files) must NOT redirect even with valid cookie
  for (const excluded of [
    "/admin",
    "/admin/products",
    "/admin/orders",
    "/admin/login",
    "/api/products",
    "/api/admin/session",
    "/_next/static/chunks/main.js",
    "/brand/twinkle-mark.png",
    "/payments/bkash.svg",
    "/products/p1.jpg",
    "/favicon.ico",
    "/icon.png",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    assert.equal(shouldSkipAdminLock(excluded), true, `${excluded} should skip lock`);
    const res = await middleware(mwReq(excluded, validToken));
    assert.equal(res.status, 200, `${excluded} must pass through`);
    assert.equal(res.headers.get("x-middleware-next"), "1");
  }

  // 3. Invalid, tampered, missing, or expired cookies MUST NOT redirect
  const tamperedToken = validToken.slice(0, -4) + "zzzz";
  const expiredToken = await sessionTokenLib.createSessionToken(
    Math.floor(Date.now() / 1000) - sessionTokenLib.SESSION_TTL_SECONDS - 60
  );
  for (const bad of [undefined, "", "not.a.token", tamperedToken, expiredToken]) {
    const res = await middleware(mwReq("/", bad));
    assert.equal(res.status, 200, "Invalid or expired cookie must not redirect");
    assert.equal(res.headers.get("x-middleware-next"), "1");
    cookieMap = bad ? new Map([[sessionTokenLib.ADMIN_COOKIE_NAME, bad]]) : new Map();
    const sessBody = await (await getSessionStatus()).json();
    assert.equal(sessBody.locked, false);
  }

  // 4. Valid cookie reports locked:true; Sign out clears cookie & releases lock
  cookieMap = new Map([[sessionTokenLib.ADMIN_COOKIE_NAME, validToken]]);
  assert.equal((await (await getSessionStatus()).json()).locked, true);

  const logoutRes = await postLogout();
  const clearCookie = logoutRes.headers.get("set-cookie") ?? "";
  assert.equal(clearCookie.includes("twinkle_admin_session="), true);
  assert.equal(clearCookie.includes("Max-Age=0"), true);
  cookieMap = new Map();
  assert.equal((await (await getSessionStatus()).json()).locked, false);
  const afterLogoutHome = await middleware(mwReq("/", undefined));
  assert.equal(afterLogoutHome.status, 200);

  // 5. Client navigation / Back lock guard enforces /admin redirect when /api/admin/session is locked
  const origWindow = globalThis.window;
  const origFetch = globalThis.fetch;
  let replacedTo = null;
  globalThis.window = {
    location: {
      replace: (target) => {
        replacedTo = target;
      },
    },
  };
  try {
    const lockGuardMod = loadTsModule("src/components/layout/AdminSessionLockGuard.tsx", {
      "next/navigation": { usePathname: () => "/shop" },
    });
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ locked: true }), { status: 200 });
    assert.equal(await lockGuardMod.checkAndEnforceAdminLock("/shop"), true);
    assert.equal(replacedTo, "/admin");

    replacedTo = null;
    assert.equal(await lockGuardMod.checkAndEnforceAdminLock("/admin/products"), false);
    assert.equal(replacedTo, null);

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ locked: false }), { status: 200 });
    assert.equal(await lockGuardMod.checkAndEnforceAdminLock("/shop"), false);
    assert.equal(replacedTo, null);
  } finally {
    globalThis.window = origWindow;
    globalThis.fetch = origFetch;
    sqlite.close();
  }
});
