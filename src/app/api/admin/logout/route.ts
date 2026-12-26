import { buildClearCookieHeader } from "@/lib/auth";

export async function POST() {
  return Response.json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": buildClearCookieHeader(),
        "Cache-Control": "no-store",
      },
    }
  );
}
