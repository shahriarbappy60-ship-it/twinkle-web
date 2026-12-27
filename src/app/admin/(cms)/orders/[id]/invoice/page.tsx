"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AdminOrderDTO, BusinessProfile } from "@/lib/db";
import { InvoiceDocument } from "@/components/order/InvoiceDocument";

export default function AdminInvoicePage({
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
        Loading invoice...
      </div>
    );
  }

  if (state === "error" || !order) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-sm text-mute">Could not load this invoice.</p>
        <Link
          href="/admin/orders"
          className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center"
        >
          Back to orders
        </Link>
      </div>
    );
  }

  return (
    <InvoiceDocument
      invoice={{
        invoiceNo: order.invoiceNo || undefined,
        orderNo: order.orderNo,
        date: new Date(order.createdAt).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Dhaka",
        }),
        status: order.status,
        paymentMethod: order.pay,
        paymentStatus: order.paymentStatus,
        customerName: order.name,
        customerPhone: order.phone,
        customerAddress: order.addr,
        area: order.area,
        items: order.items.map((it) => ({
          name: it.name,
          size: it.size,
          qty: it.qty,
          price: it.price,
          isGift: it.isGift,
        })),
        subtotal: order.sub,
        deliveryFee: order.delivery,
        total: order.total,
        giftRibbon: order.giftRibbon,
        giftNote: order.giftNote,
      }}
      business={business}
      backHref={`/admin/orders?open=${order.id}`}
      backLabel="Back to order"
    />
  );
}
