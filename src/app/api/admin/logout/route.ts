import { assertSameOrigin, buildClearCookieHeader, bumpAdminSessionEpoch } from "@/lib/auth";

export async function POST(req: Request) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  await bumpAdminSessionEpoch();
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
