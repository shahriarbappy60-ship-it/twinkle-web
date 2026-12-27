import { cookies } from "next/headers";
import { getRuntimeEnv, jsonError } from "./db";
import {
  ADMIN_COOKIE_NAME,
  constantTimeEqual,
  createSessionToken,
  getAuthSecrets,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "./session-token";

export { ADMIN_COOKIE_NAME, createSessionToken, getAuthSecrets, verifySessionToken };

const encoder = new TextEncoder();

async function sha256(value: string): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(buf);
}

export async function getAdminSessionEpoch(): Promise<string> {
  try {
    const env = await getRuntimeEnv();
    if (!env.DB) return "1";
    const row = await env.DB.prepare(
      "SELECT value FROM store_settings WHERE key = 'admin_session_epoch' LIMIT 1"
    ).first<{ value: string }>();
    return row?.value?.trim() || "1";
  } catch {
    return "1";
  }
}

export async function bumpAdminSessionEpoch(): Promise<void> {
  try {
    const env = await getRuntimeEnv();
    if (!env.DB) return;
    const nextEpoch = String(Date.now());
    await env.DB.prepare(
      `INSERT INTO store_settings (key, value, updated_at)
       VALUES ('admin_session_epoch', ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
      .bind(nextEpoch)
      .run();
  } catch {
    // Ignore cleanly when DB is unavailable or read-only
  }
}

export function assertSameOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (origin === "null") {
    return jsonError("Cross-origin request blocked", 403);
  }
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const reqUrl = new URL(req.url);
      const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
      const host = forwardedHost || req.headers.get("host")?.trim() || reqUrl.host;
      if (originUrl.host.toLowerCase() !== host.toLowerCase()) {
        return jsonError("Cross-origin request blocked", 403);
      }
    } catch {
      return jsonError("Cross-origin request blocked", 403);
    }
  }
  const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return jsonError("Cross-origin request blocked", 403);
  }
  return null;
}

export async function verifyAdminPassword(candidate: string): Promise<"ok" | "invalid" | "unconfigured"> {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) return "unconfigured";
  const [a, b] = await Promise.all([sha256(candidate), sha256(adminPassword)]);
  return constantTimeEqual(a, b) ? "ok" : "invalid";
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const epoch = await getAdminSessionEpoch();
  return verifySessionToken(store.get(ADMIN_COOKIE_NAME)?.value, epoch);
}

export async function requireAdmin(): Promise<Response | null> {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) {
    return jsonError(
      "ADMIN_PASSWORD and a 32+ char SESSION_SECRET must be set in Cloudflare Worker secrets.",
      503
    );
  }
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return jsonError("Unauthorized", 401);
  }
  return null;
}

export function buildSessionCookieHeader(token: string): string {
  const isProd = process.env.NODE_ENV === "production";
  const flags = [
    `${ADMIN_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isProd) flags.push("Secure");
  return flags.join("; ");
}

export function buildClearCookieHeader(): string {
  const isProd = process.env.NODE_ENV === "production";
  const flags = [
    `${ADMIN_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd) flags.push("Secure");
  return flags.join("; ");
}
