const encoder = new TextEncoder();

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

export async function hashIdentifier(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < 12; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * Normalizes IPv6 addresses to their /64 network prefix so trivial SLAAC suffix
 * rotation cannot bypass per-IP rate limits while preserving IPv4 addresses intact.
 */
export function normalizeRateLimitIp(rawIp: string): string {
  const clean = rawIp.trim().toLowerCase();
  if (!clean || clean === "local") return "local";
  if (clean.includes(":") && !clean.includes(".")) {
    const [head, tail] = clean.split("::");
    const headParts = head ? head.split(":").filter(Boolean) : [];
    const tailParts = tail !== undefined ? tail.split(":").filter(Boolean) : [];
    const missing = Math.max(0, 8 - (headParts.length + tailParts.length));
    const full = [...headParts, ...Array<string>(missing).fill("0"), ...tailParts]
      .slice(0, 8)
      .map((g) => g.padStart(4, "0"));
    if (full.length >= 4) {
      return `${full.slice(0, 4).join(":")}::/64`;
    }
  }
  return clean;
}

/**
 * Reads ONLY Cloudflare's verified CF-Connecting-IP header.
 * Never trusts spoofable headers such as X-Forwarded-For.
 */
export function getTrustedClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  return cfIp || "local";
}

export function getRateLimitClientIp(req: Request): string {
  return normalizeRateLimitIp(getTrustedClientIp(req));
}

export async function cleanupExpiredRateLimits(
  db: D1Database,
  nowMs = Date.now()
): Promise<number> {
  const res = await db
    .prepare("DELETE FROM rate_limits WHERE expires_at <= ?")
    .bind(nowMs)
    .run();
  return res.meta.changes ?? 0;
}

export async function checkAndConsumeRateLimit(
  db: D1Database,
  options: {
    key: string;
    limit: number;
    windowMs: number;
    nowMs?: number;
  }
): Promise<RateLimitResult> {
  const nowMs = options.nowMs ?? Date.now();
  const nextExpires = nowMs + options.windowMs;

  // Purge expired buckets in the same request path so table stays bounded
  await cleanupExpiredRateLimits(db, nowMs).catch(() => 0);

  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, count, window_start, expires_at, updated_at)
       VALUES (?, 1, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE
           WHEN (? - rate_limits.window_start) >= ? THEN 1
           ELSE rate_limits.count + 1
         END,
         window_start = CASE
           WHEN (? - rate_limits.window_start) >= ? THEN ?
           ELSE rate_limits.window_start
         END,
         expires_at = CASE
           WHEN (? - rate_limits.window_start) >= ? THEN ?
           ELSE rate_limits.expires_at
         END,
         updated_at = ?
       RETURNING count, window_start`
    )
    .bind(
      options.key,
      nowMs,
      nextExpires,
      nowMs,
      nowMs,
      options.windowMs,
      nowMs,
      options.windowMs,
      nowMs,
      nowMs,
      options.windowMs,
      nextExpires,
      nowMs
    )
    .first<{ count: number; window_start: number }>();

  const count = row?.count ?? 1;
  const windowStart = row?.window_start ?? nowMs;
  const allowed = count <= options.limit;
  const remainingMs = Math.max(1000, windowStart + options.windowMs - nowMs);
  return {
    allowed,
    count,
    limit: options.limit,
    retryAfterSeconds: allowed ? 0 : Math.ceil(remainingMs / 1000),
  };
}

export async function clearRateLimit(db: D1Database, key: string): Promise<void> {
  await db.prepare("DELETE FROM rate_limits WHERE key = ?").bind(key).run();
}

export function rateLimitErrorResponse(message: string, retryAfterSeconds: number): Response {
  return Response.json(
    { error: message },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(Math.max(1, retryAfterSeconds)),
      },
    }
  );
}
