import { isAdminAuthenticated } from "@/lib/auth";

export async function GET() {
  const locked = await isAdminAuthenticated();
  return Response.json(
    { locked },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, must-revalidate",
        Vary: "Cookie",
      },
    }
  );
}
