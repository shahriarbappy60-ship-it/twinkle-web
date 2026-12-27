import { getAuthSecrets, isAdminAuthenticated } from "@/lib/auth";

export async function GET() {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) {
    return Response.json(
      { authenticated: false, configured: false },
      { status: 503, headers: { "Cache-Control": "no-store", Vary: "Cookie" } }
    );
  }
  const authenticated = await isAdminAuthenticated();
  return Response.json(
    { authenticated, configured: true },
    { status: authenticated ? 200 : 401, headers: { "Cache-Control": "no-store", Vary: "Cookie" } }
  );
}
