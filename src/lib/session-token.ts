import { getCloudflareContext } from "@opennextjs/cloudflare";

export const ADMIN_COOKIE_NAME = "twinkle_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const encoder = new TextEncoder();

interface AuthRuntimeEnv {
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
}

async function getAuthRuntimeEnv(): Promise<AuthRuntimeEnv> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx.env as unknown as AuthRuntimeEnv) ?? {};
  } catch {
    return {
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
      SESSION_SECRET: process.env.SESSION_SECRET,
    };
  }
}

export async function getAuthSecrets(): Promise<{
  adminPassword: string | null;
  sessionSecret: string | null;
}> {
  const env = await getAuthRuntimeEnv();
  const adminPassword = env.ADMIN_PASSWORD?.trim() || null;
  const rawSecret = env.SESSION_SECRET?.trim() || null;
  // Strictly require an explicit >= 32-char SESSION_SECRET; never derive from ADMIN_PASSWORD.
  const sessionSecret = rawSecret && rawSecret.length >= 32 ? rawSecret : null;
  return { adminPassword, sessionSecret };
}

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

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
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

async function computePasswordVersion(sessionSecret: string, adminPassword: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`${sessionSecret}:pw:${adminPassword}`)
  );
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < 6; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export async function createSessionToken(
  nowSeconds?: number,
  epoch = "1"
): Promise<string> {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) {
    throw new Error("Admin authentication secrets are not configured.");
  }
  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  const pwv = await computePasswordVersion(sessionSecret, adminPassword);
  const payload = {
    role: "admin",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    pwv,
    ep: epoch || "1",
  };
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(sessionSecret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64)));
  return `${payloadB64}.${toBase64Url(sig)}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  expectedEpoch?: string
): Promise<boolean> {
  if (!token) return false;
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) return false;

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
      iat?: number;
      exp?: number;
      pwv?: string;
      ep?: string;
    };
    const now = Math.floor(Date.now() / 1000);
    if (
      payload.role !== "admin" ||
      typeof payload.exp !== "number" ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= now
    ) {
      return false;
    }
    if (payload.iat !== undefined && (!Number.isFinite(payload.iat) || payload.iat > now + 60)) {
      return false;
    }
    const expectedPwv = await computePasswordVersion(sessionSecret, adminPassword);
    if (payload.pwv && payload.pwv !== expectedPwv) {
      return false;
    }
    if (expectedEpoch && payload.ep && payload.ep !== expectedEpoch) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
