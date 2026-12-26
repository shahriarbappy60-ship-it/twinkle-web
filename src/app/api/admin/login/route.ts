import { buildSessionCookieHeader, createSessionToken, verifyAdminPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/cms-validation";
import { jsonError } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Enter your password", 400);
    }

    const result = await verifyAdminPassword(parsed.data.password);
    if (result === "unconfigured") {
      return jsonError(
        "ADMIN_PASSWORD secret is not configured in Cloudflare Workers yet.",
        503
      );
    }
    if (result !== "ok") {
      return jsonError("Incorrect password", 401);
    }

    const token = await createSessionToken();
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
