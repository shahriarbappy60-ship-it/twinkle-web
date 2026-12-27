import { cookies } from "next/headers";
import { getRuntimeEnv, jsonError } from "./db";

export const ADMIN_COOKIE_NAME = "twinkle_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function sha256(value: string): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(buf);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function getAuthSecrets(): Promise<{
  adminPassword: string | null;
  sessionSecret: string | null;
}> {
  const env = await getRuntimeEnv();
  const adminPassword = env.ADMIN_PASSWORD?.trim() || null;
  const rawSecret = env.SESSION_SECRET?.trim() || null;
  // Strictly require an explicit >= 32-char SESSION_SECRET; never derive from ADMIN_PASSWORD.
  const sessionSecret = rawSecret && rawSecret.length >= 32 ? rawSecret : null;
  return { adminPassword, sessionSecret };
}

export async function verifyAdminPassword(candidate: string): Promise<"ok" | "invalid" | "unconfigured"> {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) return "unconfigured";
  const [a, b] = await Promise.all([sha256(candidate), sha256(adminPassword)]);
  return constantTimeEqual(a, b) ? "ok" : "invalid";
}

export async function createSessionToken(): Promise<string> {
  const { sessionSecret } = await getAuthSecrets();
  if (!sessionSecret) {
    throw new Error("Admin authentication secrets are not configured.");
  }
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    role: "admin",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(sessionSecret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64)));
  return `${payloadB64}.${toBase64Url(sig)}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const { sessionSecret } = await getAuthSecrets();
  if (!sessionSecret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return false;

  const key = await importHmacKey(sessionSecret);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64)));
  if (!constantTimeEqual(sigBytes, expected)) return false;

  try {
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      role?: string;
      exp?: number;
    };
    const now = Math.floor(Date.now() / 1000);
    return payload.role === "admin" && typeof payload.exp === "number" && payload.exp > now;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE_NAME)?.value);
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
