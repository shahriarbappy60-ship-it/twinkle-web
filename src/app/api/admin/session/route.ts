import { getAuthSecrets, isAdminAuthenticated } from "@/lib/auth";

export async function GET() {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  const configured = Boolean(adminPassword && sessionSecret);
  const locked = configured ? await isAdminAuthenticated() : false;
  return Response.json(
    { locked, configured },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, must-revalidate",
        Vary: "Cookie",
      },
    }
  );
}
