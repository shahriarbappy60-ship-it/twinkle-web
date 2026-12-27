"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AdminOrderDTO, BusinessProfile } from "@/lib/db";
import { PackingSlipDocument } from "@/components/order/PackingSlipDocument";

export default function AdminPackingSlipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [order, setOrder] = useState<AdminOrderDTO | null>(null);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/orders/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          window.location.replace("/admin/login");
          return;
        }
        if (!res.ok) {
          setState("error");
          return;
        }
        const data = (await res.json()) as {
          order?: AdminOrderDTO;
          business?: BusinessProfile;
        };
        if (!data.order) {
          setState("error");
          return;
        }
        setOrder(data.order);
        setBusiness(data.business ?? null);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  if (state === "loading") {
    return (
      <div className="max-w-[540px] mx-auto px-4 py-20 text-center text-sm text-mute">
        Loading packing slip...
      </div>
    );
  }

  if (state === "error" || !order) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-sm text-mute">Could not load this packing slip.</p>
        <Link
          href="/admin/orders"
          className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center"
        >
          Back to orders
        </Link>
      </div>
    );
  }

  return <PackingSlipDocument order={order} business={business} backHref={`/admin/orders?open=${order.id}`} />;
}
