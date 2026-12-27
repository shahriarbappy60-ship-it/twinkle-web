import { redirect } from "next/navigation";
import { getAuthSecrets, isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminAuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { adminPassword, sessionSecret } = await getAuthSecrets();
  if (!adminPassword || !sessionSecret) {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-16">
        <div className="rounded-3xl bg-surface border border-line p-7 shadow-[var(--shadow-sm)] space-y-3">
          <h1 className="font-display font-semibold text-2xl">Setup required</h1>
          <p className="text-sm text-mute leading-relaxed">
            Set <code className="px-1.5 py-0.5 rounded bg-soft text-ink text-xs font-mono">ADMIN_PASSWORD</code>{" "}
            and <code className="px-1.5 py-0.5 rounded bg-soft text-ink text-xs font-mono">SESSION_SECRET</code>{" "}
            (32+ characters) in your Worker secrets, then refresh this page.
          </p>
        </div>
      </div>
    );
  }

  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }

  return children;
}
