import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { settingsSchema } from "@/lib/cms-validation";
import { getDB, getStoreSettings, jsonError } from "@/lib/db";
import { normalizeWhatsAppNumber } from "@/lib/format";

export async function GET() {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const db = await getDB();
    const settings = await getStoreSettings(db);
    return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("GET /api/admin/settings failed:", err);
    return jsonError("Could not load settings", 500);
  }
}

export async function PUT(req: Request) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const body = await req.json().catch(() => null);
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid settings", 400);
    }

    const db = await getDB();
    const normalizedData: Record<string, string | number> = {};
    for (const [key, val] of Object.entries(parsed.data)) {
      if (val === undefined) continue;
      if (key === "whatsapp_number" && typeof val === "string") {
        normalizedData[key] = normalizeWhatsAppNumber(val);
      } else {
        normalizedData[key] = val;
      }
    }

    const entries = Object.entries(normalizedData);
    const statements = entries.map(([key, val]) =>
      db
        .prepare(
          `INSERT INTO store_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
        )
        .bind(key, String(val))
    );
    if (statements.length > 0) {
      await db.batch(statements);
    }

    return Response.json(
      { settings: await getStoreSettings(db) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("PUT /api/admin/settings failed:", err);
    return jsonError("Could not save settings", 500);
  }
}
