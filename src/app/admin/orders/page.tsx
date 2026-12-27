"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, FileText, Gift, PackageCheck, Search, X } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Price } from "@/components/ui/price";
import { RIBBONS } from "@/data/products";
import {
  ALLOWED_RETURN_TRANSITIONS,
  ALLOWED_STATUS_TRANSITIONS,
  ORDER_STATUS_VALUES,
  PAYMENT_STATUS_VALUES,
  RETURN_STATUS_VALUES,
  type OrderStatus,
  type PaymentStatus,
  type ReturnStatus,
} from "@/lib/cms-validation";
import type { AdminOrderDTO } from "@/lib/db";
import { cn } from "@/lib/cn";

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: "bg-brand-soft text-brand-cta",
  confirmed: "bg-brand-soft text-brand-cta",
  packed: "bg-soft text-ink",
  shipped: "bg-soft text-ink",
  delivered: "bg-ok/10 text-ok",
  cancelled: "bg-err/10 text-err",
};

const RETURN_LABELS: Record<ReturnStatus, string> = {
  none: "None",
  requested: "Requested",
  received_sellable: "Received (Sellable · Restock)",
  received_damaged: "Received (Damaged · No restock)",
  rejected: "Rejected",
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<AdminOrderDTO | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { orders?: AdminOrderDTO[] };
      const nextOrders = data.orders ?? [];
      setOrders(nextOrders);
      setSelected((prev) => (prev ? nextOrders.find((o) => o.id === prev.id) ?? null : null));
    } catch {
      setFeedback("Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q]);

  useEffect(() => {
    const t = setTimeout(loadOrders, 150);
    return () => clearTimeout(t);
  }, [loadOrders]);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 2600);
  };

  const patchOrder = async (
    order: AdminOrderDTO,
    payload: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      returnStatus?: ReturnStatus;
      adminNote?: string;
    }
  ) => {
    const res = await fetch(`/api/admin/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      flash(data.error || "Could not update order");
      return;
    }
    flash(`Order TW-${order.orderNo} updated`);
    await loadOrders();
  };

  return (
    <AdminShell title="Orders" subtitle="Review orders, transitions, payments, and returns">
      {feedback && (
        <div className="rounded-2xl bg-brand-soft text-brand-cta px-4 py-2.5 text-xs font-semibold">
          {feedback}
        </div>
      )}

      <div className="rounded-3xl bg-surface border border-line p-4 shadow-[var(--shadow-xs)] space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by order no, customer name, or phone..."
            className="w-full h-10 pl-10 pr-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {(["all", ...ORDER_STATUS_VALUES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "h-8 px-3 rounded-full text-xs font-semibold capitalize whitespace-nowrap cursor-pointer",
                statusFilter === st
                  ? "bg-brand-cta text-brand-cta-ink"
                  : "bg-soft text-mute hover:text-ink"
              )}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-surface border border-line shadow-[var(--shadow-xs)] overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-sm text-mute">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-mute">No orders yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-soft/70 text-[11px] uppercase tracking-wider text-mute border-b border-line">
                <tr>
                  <th className="text-left px-4 py-3 font-bold">Order</th>
                  <th className="text-left px-3 py-3 font-bold">Customer</th>
                  <th className="text-left px-3 py-3 font-bold">Items &amp; Pay</th>
                  <th className="text-left px-3 py-3 font-bold">Total</th>
                  <th className="text-left px-3 py-3 font-bold">Status</th>
                  <th className="text-right px-4 py-3 font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-soft/40 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold tabular-nums">TW-{o.orderNo}</p>
                      {o.invoiceNo && (
                        <p className="text-[11px] font-mono text-mute tabular-nums">{o.invoiceNo}</p>
                      )}
                      <p className="text-[11px] text-mute">
                        {new Date(o.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold">{o.name}</p>
                      <p className="text-xs text-mute tabular-nums">{o.phone}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-mute whitespace-nowrap">
                      <span>
                        {o.items.reduce((s, it) => s + it.qty, 0)} items &middot; {o.pay} ({o.paymentStatus})
                      </span>
                      {(o.giftRibbon || o.items.some((it) => it.isGift)) && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold">
                          <Gift className="w-2.5 h-2.5" /> Gift
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Price amount={o.total} className="font-bold" />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide",
                            STATUS_STYLE[o.status]
                          )}
                        >
                          {o.status}
                        </span>
                        {o.returnStatus !== "none" && (
                          <span className="px-2 py-0.5 rounded-full bg-soft text-[10px] font-semibold text-mute">
                            ret:{o.returnStatus}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(o);
                          setAdminNote(o.adminNote);
                        }}
                        className="h-8 px-3 rounded-full bg-soft hover:bg-brand-soft hover:text-brand-cta text-xs font-semibold cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[2px]">
          <div className="w-full max-w-[460px] bg-bg border-l border-line h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-line bg-surface flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold text-xl tabular-nums">
                  TW-{selected.orderNo}
                </h2>
                {selected.invoiceNo && (
                  <p className="text-[11px] font-mono text-mute tabular-nums">{selected.invoiceNo}</p>
                )}
                <p className="text-xs text-mute">
                  {selected.pay} &middot; {selected.paymentStatus}
                  {selected.restocked ? " · Restocked" : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-9 h-9 rounded-full bg-soft grid place-items-center text-mute hover:text-ink cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/orders/${selected.id}/invoice`}
                  target="_blank"
                  rel="noopener"
                  className="flex-1 min-w-[140px] h-10 px-4 rounded-2xl bg-brand-soft text-brand-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-brand-cta hover:text-brand-cta-ink transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" /> Print Invoice
                </Link>
                <Link
                  href={`/admin/orders/${selected.id}/packing-slip`}
                  target="_blank"
                  rel="noopener"
                  className="flex-1 min-w-[140px] h-10 px-4 rounded-2xl bg-soft border border-line text-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-brand-cta transition-colors"
                >
                  <PackageCheck className="w-3.5 h-3.5" /> Packing Slip
                </Link>
              </div>

              <div className="rounded-2xl bg-surface border border-line p-4 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{selected.name}</p>
                    <p className="text-xs text-mute tabular-nums mt-0.5">{selected.phone}</p>
                    <p className="text-xs text-mute mt-1 leading-relaxed">{selected.addr}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${selected.name}\n${selected.phone}\n${selected.addr}`);
                      flash("Customer details copied");
                    }}
                    className="h-8 px-2.5 rounded-full bg-soft text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-mute mb-2">
                  Order status (step-by-step)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {ORDER_STATUS_VALUES.map((st) => {
                    const isCurrent = selected.status === st;
                    const allowedNext = ALLOWED_STATUS_TRANSITIONS[selected.status].includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={!allowedNext}
                        onClick={() => patchOrder(selected, { status: st })}
                        className={cn(
                          "h-9 rounded-xl text-xs font-bold capitalize border transition-colors",
                          isCurrent
                            ? "bg-brand-cta text-brand-cta-ink border-brand-cta"
                            : allowedNext
                              ? "bg-soft border-line text-ink hover:border-brand-cta cursor-pointer"
                              : "bg-soft/40 border-line/50 text-mute/40 cursor-not-allowed"
                        )}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-pay-st" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1.5">
                    Payment status
                  </label>
                  <select
                    id="ord-pay-st"
                    value={selected.paymentStatus}
                    onChange={(e) =>
                      patchOrder(selected, { paymentStatus: e.target.value as PaymentStatus })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-soft border border-line text-xs font-semibold capitalize outline-none focus:border-brand-cta"
                  >
                    {PAYMENT_STATUS_VALUES.map((ps) => (
                      <option key={ps} value={ps}>
                        {ps}
                      </option>
                    ))}
                  </select>
                </div>

                {(selected.status === "shipped" || selected.status === "delivered") && (
                  <div>
                    <label htmlFor="ord-ret-st" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1.5">
                      Return status
                    </label>
                    <select
                      id="ord-ret-st"
                      value={selected.returnStatus}
                      onChange={(e) =>
                        patchOrder(selected, { returnStatus: e.target.value as ReturnStatus })
                      }
                      className="w-full h-10 px-3 rounded-xl bg-soft border border-line text-xs font-semibold outline-none focus:border-brand-cta"
                    >
                      {RETURN_STATUS_VALUES.map((rs) => {
                        const enabled =
                          rs === selected.returnStatus ||
                          ALLOWED_RETURN_TRANSITIONS[selected.returnStatus].includes(rs);
                        return (
                          <option key={rs} value={rs} disabled={!enabled}>
                            {RETURN_LABELS[rs]}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-surface border border-line p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-mute mb-3">
                  Items
                </p>
                <ul className="space-y-2 text-sm">
                  {selected.items.map((it, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span className="truncate flex items-center gap-1.5">
                        <span className="truncate">
                          {it.qty}&times; {it.name} {it.size ? `(${it.size})` : ""}
                          {it.unitCost > 0 && (
                            <span className="ml-1.5 text-[11px] text-mute tabular-nums">
                              [cost ৳{it.unitCost}]
                            </span>
                          )}
                        </span>
                        {it.isGift && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold shrink-0">
                            <Gift className="w-2.5 h-2.5" /> Gift box
                          </span>
                        )}
                      </span>
                      <Price amount={it.price * it.qty} className="font-semibold shrink-0" />
                    </li>
                  ))}
                </ul>
                {(selected.giftRibbon || selected.giftNote) && (
                  <div className="mt-3 px-3 py-2 rounded-xl bg-brand-soft space-y-1">
                    {selected.giftRibbon && (() => {
                      const rib = RIBBONS.find((r) => r.id === selected.giftRibbon);
                      return (
                        <p className="text-xs font-semibold text-ink flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: rib?.hex ?? "#485B95" }}
                          />
                          <span>Ribbon: {rib?.label ?? selected.giftRibbon}</span>
                        </p>
                      );
                    })()}
                    {selected.giftNote && (
                      <p className="font-note text-base">“{selected.giftNote}”</p>
                    )}
                  </div>
                )}
                <div className="mt-3 pt-3 border-t border-line space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-mute">Subtotal</span>
                    <Price amount={selected.sub} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-mute">Delivery ({selected.area === "in" ? "Dhaka" : "Outside"})</span>
                    {selected.delivery ? <Price amount={selected.delivery} /> : <span className="text-ok font-semibold">Free</span>}
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1">
                    <span>Total</span>
                    <Price amount={selected.total} />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="admin-note" className="block text-[11px] font-bold uppercase tracking-wider text-mute">
                  Internal note
                </label>
                <textarea
                  id="admin-note"
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Courier consignment ID, call note..."
                  className="w-full p-3 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
                />
                <button
                  type="button"
                  onClick={() => patchOrder(selected, { adminNote })}
                  className="h-9 px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
                >
                  Save note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
