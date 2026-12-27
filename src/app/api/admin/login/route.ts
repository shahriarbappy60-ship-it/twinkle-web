import {
  assertSameOrigin,
  buildSessionCookieHeader,
  createSessionToken,
  getAdminSessionEpoch,
  verifyAdminPassword,
} from "@/lib/auth";
import { loginSchema } from "@/lib/cms-validation";
import { getDB, jsonError } from "@/lib/db";
import {
  checkAndConsumeRateLimit,
  clearRateLimit,
  getRateLimitClientIp,
  hashIdentifier,
  rateLimitErrorResponse,
} from "@/lib/rate-limit";

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: Request) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  try {
    const db = await getDB();
    const clientIp = getRateLimitClientIp(req);
    const ipHash = await hashIdentifier(clientIp);
    const rateKey = `login:${ipHash}`;

    const rl = await checkAndConsumeRateLimit(db, {
      key: rateKey,
      limit: LOGIN_LIMIT,
      windowMs: LOGIN_WINDOW_MS,
    });
    if (!rl.allowed) {
      return rateLimitErrorResponse(
        "Too many sign-in attempts. Please wait before trying again.",
        rl.retryAfterSeconds
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Enter your password", 400);
    }

    const result = await verifyAdminPassword(parsed.data.password);
    if (result === "unconfigured") {
      return jsonError(
        "ADMIN_PASSWORD and a 32+ char SESSION_SECRET must be configured in Worker secrets.",
        503
      );
    }
    if (result !== "ok") {
      return jsonError("Incorrect password", 401);
    }

    await clearRateLimit(db, rateKey).catch(() => {});
    const epoch = await getAdminSessionEpoch();
    const token = await createSessionToken(undefined, epoch);
    return Response.json(
      { ok: true },
      {
        status: 200,
        headers: {
          "Set-Cookie": buildSessionCookieHeader(token),
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("POST /api/admin/login failed:", err);
    return jsonError("Login failed", 500);
  }
}
