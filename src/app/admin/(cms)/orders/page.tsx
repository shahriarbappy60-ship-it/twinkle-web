"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  FileText,
  Gift,
  PackageCheck,
  Phone,
  Search,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Price } from "@/components/ui/price";
import { RIBBONS } from "@/data/products";
import { formatDhakaDate } from "@/lib/format";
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
  pending: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  confirmed: "bg-brand-soft text-brand-cta",
  packed: "bg-brand-soft text-brand-cta",
  shipped: "bg-sky-500/14 text-sky-700 dark:text-sky-300",
  delivered: "bg-ok/12 text-ok",
  cancelled: "bg-err/12 text-err",
};

const RETURN_LABELS: Record<ReturnStatus, string> = {
  none: "None",
  requested: "Requested",
  received_sellable: "Received (Sellable · Restock)",
  received_damaged: "Received (Damaged · No restock)",
  rejected: "Rejected",
};

const RETURN_BADGE_LABELS: Record<ReturnStatus, string> = {
  none: "",
  requested: "Return req.",
  received_sellable: "Returned",
  received_damaged: "Damaged ret.",
  rejected: "Ret. rejected",
};

const NEXT_STATUS_META: Partial<Record<OrderStatus, { next: OrderStatus; shortLabel: string; fullLabel: string }>> = {
  pending: { next: "confirmed", shortLabel: "Confirm", fullLabel: "Confirm order" },
  confirmed: { next: "packed", shortLabel: "Pack", fullLabel: "Mark as packed" },
  packed: { next: "shipped", shortLabel: "Ship", fullLabel: "Mark as shipped" },
  shipped: { next: "delivered", shortLabel: "Deliver", fullLabel: "Mark delivered" },
};

function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "";
}

function summarizeOrderItems(items: AdminOrderDTO["items"]): string {
  if (items.length === 0) return "0 items";
  const first = items[0];
  const rest = items.length - 1;
  const head = `${first.qty}× ${first.name}${first.size ? ` (${first.size})` : ""}`;
  return rest > 0 ? `${head} +${rest} more` : head;
}

const PAGE_SIZE = 100;

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderDTO[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [statusCounts, setStatusCounts] = useState<Partial<Record<string, number>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<AdminOrderDTO | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const pendingOpenIdRef = useRef<number | null>(null);
  const queryAppliedRef = useRef(false);

  const flash = useCallback((msg: string) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFeedback(msg);
    flashTimerRef.current = setTimeout(() => setFeedback(""), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (queryAppliedRef.current) return;
    queryAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const st = params.get("status");
    if (st === "all" || (st && (ORDER_STATUS_VALUES as readonly string[]).includes(st))) {
      setStatusFilter(st);
    }
    const openRaw = params.get("open");
    if (openRaw) {
      const openId = Number(openRaw);
      if (Number.isInteger(openId) && openId > 0) {
        pendingOpenIdRef.current = openId;
      }
    }
  }, []);

  useEffect(() => {
    if (!pendingOpenIdRef.current || loading) return;
    const targetId = pendingOpenIdRef.current;
    const match = orders.find((o) => o.id === targetId);
    if (match) {
      setSelected(match);
      setAdminNote(match.adminNote);
      pendingOpenIdRef.current = null;
      return;
    }
    // Deep link outside first 100 rows -> fetch that order directly
    pendingOpenIdRef.current = null;
    fetch(`/api/admin/orders/${targetId}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.replace("/admin/login");
          return;
        }
        if (!res.ok) {
          flash("Requested order was not found.");
          return;
        }
        const json = (await res.json()) as { order?: AdminOrderDTO };
        if (json.order) {
          setSelected(json.order);
          setAdminNote(json.order.adminNote);
        }
      })
      .catch(() => {
        flash("Could not open requested order.");
      });
  }, [orders, loading, flash]);

  const loadOrders = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", "0");
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
        signal,
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as {
        orders?: AdminOrderDTO[];
        total?: number;
        hasMore?: boolean;
        statusCounts?: Record<string, number>;
      };
      const nextOrders = data.orders ?? [];
      setOrders(nextOrders);
      setTotalOrders(Number(data.total ?? nextOrders.length));
      setHasMore(Boolean(data.hasMore));
      if (data.statusCounts) {
        setStatusCounts(data.statusCounts);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      flash("Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, flash]);

  const loadMoreOrders = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams();
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(orders.length));
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as {
        orders?: AdminOrderDTO[];
        total?: number;
        hasMore?: boolean;
      };
      const nextBatch = data.orders ?? [];
      setOrders((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...nextBatch.filter((x) => !seen.has(x.id))];
      });
      setTotalOrders(Number(data.total ?? totalOrders));
      setHasMore(Boolean(data.hasMore));
    } catch {
      flash("Could not load more orders.");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const t = setTimeout(() => void loadOrders(controller.signal), 150);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [loadOrders]);

  const hasSelected = Boolean(selected);

  useEffect(() => {
    if (!hasSelected) return;
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeBtn = drawerRef.current?.querySelector<HTMLElement>("[aria-label='Close']");
    closeBtn?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected(null);
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      lastFocusRef.current?.focus();
    };
  }, [hasSelected]);

  const patchOrder = async (
    order: AdminOrderDTO,
    payload: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      returnStatus?: ReturnStatus;
      adminNote?: string;
    },
    successLabel?: string
  ) => {
    if (busyId === order.id) return;
    if (
      payload.status === "cancelled" &&
      order.status !== "cancelled" &&
      !confirm(`Cancel order TW-${order.orderNo}? Stock will be restored once and cannot be undone.`)
    ) {
      return;
    }
    if (
      payload.returnStatus === "received_sellable" &&
      order.returnStatus !== "received_sellable" &&
      !confirm(`Mark TW-${order.orderNo} as returned & sellable? This restores stock once and cannot be undone.`)
    ) {
      return;
    }

    setBusyId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        flash(data.error || "Could not update order");
        return;
      }
      flash(successLabel ?? `Order TW-${order.orderNo} updated`);

      // Keep the drawer open with fresh server state even if status moved out of the active filter
      const detailRes = await fetch(`/api/admin/orders/${order.id}`, { cache: "no-store" });
      if (detailRes.ok) {
        const detailJson = (await detailRes.json()) as { order?: AdminOrderDTO };
        if (detailJson.order) {
          setSelected((prev) => (prev?.id === order.id ? detailJson.order! : prev));
          setAdminNote(detailJson.order.adminNote);
        }
      }
      await loadOrders();
    } catch {
      flash("Network error updating order.");
    } finally {
      setBusyId(null);
    }
  };

  const copyOrderAddress = async (order: AdminOrderDTO) => {
    const text = `${order.name}\n${order.phone}\n${order.addr}`;
    try {
      await navigator.clipboard?.writeText(text);
      flash(`Copied TW-${order.orderNo} address`);
    } catch {
      flash("Copy failed — open Details to copy");
    }
  };

  return (
    <AdminShell title="Orders">
      {feedback && (
        <>
          <div className="hidden md:block rounded-2xl bg-brand-soft text-brand-cta px-4 py-2.5 text-xs font-semibold">
            {feedback}
          </div>
          <div
            role="status"
            className="md:hidden fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] inset-x-4 z-[60] rounded-2xl bg-ink text-bg px-4 py-3 text-xs font-semibold shadow-lg text-center pointer-events-none"
          >
            {feedback}
          </div>
        </>
      )}

      <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-3.5 sm:p-4 shadow-[var(--shadow-xs)] space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search order #, invoice TW-INV-, name, or phone..."
            className="w-full h-11 sm:h-10 pl-10 pr-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(["all", ...ORDER_STATUS_VALUES] as const).map((st) => {
            const count = statusCounts?.[st];
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "h-9 sm:h-8 px-3 rounded-full text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5",
                  statusFilter === st
                    ? "bg-brand-cta text-brand-cta-ink"
                    : "bg-soft text-mute hover:text-ink"
                )}
              >
                <span>{st}</span>
                {typeof count === "number" && (
                  <span
                    className={cn(
                      "md:hidden px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums",
                      statusFilter === st
                        ? "bg-surface text-brand-cta"
                        : "bg-surface text-ink-soft"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line shadow-[var(--shadow-xs)] overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-sm text-mute">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-mute">No orders yet.</p>
        ) : (
          <>
            {/* Mobile quick-manage cards (phone-only, zero horizontal scroll) */}
            <ul className="md:hidden divide-y divide-line">
              {orders.map((o) => {
                const hasGift = o.giftRibbon || o.items.some((it) => it.isGift);
                const nextMeta = NEXT_STATUS_META[o.status];
                const isBusy = busyId === o.id;
                const telHref = sanitizeTelHref(o.phone);
                return (
                  <li key={o.id} className="p-3.5 space-y-3">
                    {/* Top row: Ref + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm tabular-nums">TW-{o.orderNo}</p>
                          <span className="text-[11px] text-mute">
                            {formatDhakaDate(o.createdAt)}
                          </span>
                        </div>
                        {o.invoiceNo && (
                          <p className="text-[10.5px] font-mono text-mute tabular-nums truncate">
                            {o.invoiceNo}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wide",
                            STATUS_STYLE[o.status]
                          )}
                        >
                          {o.status}
                        </span>
                        {o.returnStatus !== "none" && (
                          <span className="px-2 py-0.5 rounded-full bg-soft text-[10px] font-semibold text-mute">
                            {RETURN_BADGE_LABELS[o.returnStatus]}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle row: Customer, items preview & Total */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-sm text-ink truncate">{o.name}</p>
                        <p className="text-xs text-mute truncate">
                          {summarizeOrderItems(o.items)}
                        </p>
                        <p className="text-[11.5px] text-mute flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-0.5">
                          <span className="tabular-nums">{o.phone}</span>
                          <span>&middot;</span>
                          <span className="capitalize">
                            {o.pay.replace("Cash on delivery", "COD")} ({o.paymentStatus})
                          </span>
                          {hasGift && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold">
                              <Gift className="w-2.5 h-2.5" /> Gift
                            </span>
                          )}
                        </p>
                      </div>
                      <Price amount={o.total} className="text-[15.5px] font-bold shrink-0 pt-0.5" />
                    </div>

                    {/* Bottom row: One-tap phone actions */}
                    <div className="flex items-center gap-2">
                      {nextMeta ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchOrder(
                              o,
                              { status: nextMeta.next },
                              `TW-${o.orderNo} → ${nextMeta.next}`
                            )
                          }
                          className="flex-1 h-10 px-3 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform disabled:opacity-60 cursor-pointer"
                        >
                          <span>{isBusy ? "Saving..." : nextMeta.shortLabel}</span>
                          {!isBusy && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(o);
                            setAdminNote(o.adminNote);
                          }}
                          className="flex-1 h-10 px-3 rounded-full bg-soft text-ink text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
                        >
                          View details
                        </button>
                      )}

                      {telHref && (
                        <a
                          href={telHref}
                          aria-label={`Call ${o.name}`}
                          className="w-10 h-10 rounded-full bg-ok/12 text-ok grid place-items-center shrink-0 active:scale-[0.96] transition-transform"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => void copyOrderAddress(o)}
                        aria-label={`Copy TW-${o.orderNo} address`}
                        className="w-10 h-10 rounded-full bg-soft text-ink-soft grid place-items-center shrink-0 active:scale-[0.96] transition-transform cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      {nextMeta && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(o);
                            setAdminNote(o.adminNote);
                          }}
                          className="h-10 px-3.5 rounded-full bg-soft border border-line text-xs font-semibold text-ink shrink-0 cursor-pointer"
                        >
                          Details
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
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
                          {formatDhakaDate(o.createdAt)}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold">{o.name}</p>
                        <p className="text-xs text-mute tabular-nums">{o.phone}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-mute whitespace-nowrap">
                        <span>
                          {(() => {
                            const qtyTotal = o.items.reduce((s, it) => s + it.qty, 0);
                            return `${qtyTotal} ${qtyTotal === 1 ? "item" : "items"}`;
                          })()} &middot; {o.pay} ({o.paymentStatus})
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
                              {RETURN_BADGE_LABELS[o.returnStatus]}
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
            {hasMore && (
              <div className="p-4 border-t border-line flex items-center justify-between gap-3 text-xs text-mute">
                <span className="tabular-nums">
                  Showing {orders.length} of {totalOrders} orders
                </span>
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadMoreOrders()}
                  className="h-9 px-4 rounded-full bg-soft hover:bg-brand-soft hover:text-brand-cta font-semibold text-ink transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loadingMore ? "Loading..." : "Load more"}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div
            ref={drawerRef}
            className="w-full max-w-[460px] bg-bg border-l border-line h-[100dvh] flex flex-col shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={`Manage order TW-${selected.orderNo}`}
          >
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-line bg-surface flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display font-semibold text-xl tabular-nums truncate">
                  TW-{selected.orderNo}
                </h2>
                {selected.invoiceNo && (
                  <p className="text-[11px] font-mono text-mute tabular-nums truncate">{selected.invoiceNo}</p>
                )}
                <p className="text-xs text-mute truncate">
                  {selected.pay} &middot; {selected.paymentStatus}
                  {selected.restocked ? " · Restocked" : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-9 h-9 rounded-full bg-soft grid place-items-center text-mute hover:text-ink cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={`/admin/orders/${selected.id}/invoice`}
                  target="_blank"
                  rel="noopener"
                  className="h-10 px-3 rounded-2xl bg-brand-soft text-brand-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-brand-cta hover:text-brand-cta-ink transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" /> Invoice
                </Link>
                <Link
                  href={`/admin/orders/${selected.id}/packing-slip`}
                  target="_blank"
                  rel="noopener"
                  className="h-10 px-3 rounded-2xl bg-soft border border-line text-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-brand-cta transition-colors whitespace-nowrap"
                >
                  <PackageCheck className="w-3.5 h-3.5 shrink-0" /> <span className="sm:hidden">Slip</span><span className="hidden sm:inline">Packing Slip</span>
                </Link>
              </div>

              <div className="rounded-2xl bg-surface border border-line p-4 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{selected.name}</p>
                    <p className="text-xs text-mute tabular-nums mt-0.5">{selected.phone}</p>
                    <p className="text-xs text-mute mt-1 leading-relaxed break-words">{selected.addr}</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                    {sanitizeTelHref(selected.phone) && (
                      <a
                        href={sanitizeTelHref(selected.phone)}
                        className="md:hidden h-8 px-2.5 rounded-full bg-ok/12 text-ok text-xs font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Phone className="w-3 h-3" /> Call
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void copyOrderAddress(selected)}
                      className="h-8 px-2.5 rounded-full bg-soft text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                </div>
                {selected.paymentStatus === "unpaid" && selected.status !== "cancelled" && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() =>
                      void patchOrder(
                        selected,
                        { paymentStatus: "paid" },
                        `TW-${selected.orderNo} marked paid`
                      )
                    }
                    className="md:hidden w-full h-9 mt-1 rounded-xl bg-ok/12 text-ok text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark payment as paid
                  </button>
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-mute mb-2">
                  Status
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {ORDER_STATUS_VALUES.map((st) => {
                    const isCurrent = selected.status === st;
                    const allowedNext = ALLOWED_STATUS_TRANSITIONS[selected.status].includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={!allowedNext || busyId === selected.id}
                        onClick={() => patchOrder(selected, { status: st })}
                        className={cn(
                          "h-10 sm:h-9 rounded-xl text-xs font-bold capitalize border transition-colors",
                          isCurrent
                            ? "bg-brand-cta text-brand-cta-ink border-brand-cta"
                            : allowedNext
                              ? "bg-soft border-line text-ink hover:border-brand-cta cursor-pointer disabled:opacity-60"
                              : "bg-soft/40 border-line/50 text-mute/40 cursor-not-allowed"
                        )}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-pay-st" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1.5">
                    Payment status
                  </label>
                  <select
                    id="ord-pay-st"
                    disabled={busyId === selected.id}
                    value={selected.paymentStatus}
                    onChange={(e) =>
                      patchOrder(selected, { paymentStatus: e.target.value as PaymentStatus })
                    }
                    className="w-full h-11 sm:h-10 px-3 rounded-xl bg-soft border border-line text-base sm:text-xs font-semibold capitalize outline-none focus:border-brand-cta disabled:opacity-60"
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
                      disabled={busyId === selected.id}
                      value={selected.returnStatus}
                      onChange={(e) =>
                        patchOrder(selected, { returnStatus: e.target.value as ReturnStatus })
                      }
                      className="w-full h-11 sm:h-10 px-3 rounded-xl bg-soft border border-line text-base sm:text-xs font-semibold outline-none focus:border-brand-cta disabled:opacity-60"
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
                <ul className="space-y-2.5 text-sm">
                  {selected.items.map((it, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                        <span className="break-words">
                          {it.qty}&times; {it.name} {it.size ? `(${it.size})` : ""}
                          {it.unitCost > 0 && (
                            <span className="ml-1.5 text-[11px] text-mute tabular-nums">
                              [cost <Price amount={it.unitCost} />]
                            </span>
                          )}
                        </span>
                        {it.isGift && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-cta text-[10px] font-bold shrink-0">
                            <Gift className="w-2.5 h-2.5" /> Gift box
                          </span>
                        )}
                      </div>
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
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15 dark:border-white/25"
                            style={{ backgroundColor: rib?.hex ?? "#485B95" }}
                          />
                          <span>Ribbon: {rib?.label ?? selected.giftRibbon}</span>
                        </p>
                      );
                    })()}
                    {selected.giftNote && (
                      <p className="font-note text-base break-words">“{selected.giftNote}”</p>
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

              {selected.events.length > 0 && (
                <div className="rounded-2xl bg-surface border border-line p-4 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-mute">
                    Activity
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {selected.events.map((ev, i) => (
                      <li key={i} className="flex items-start justify-between gap-2">
                        <span className="text-ink-soft break-words">{ev.note}</span>
                        <span className="text-mute shrink-0 tabular-nums">
                          {formatDhakaDate(ev.at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="admin-note" className="block text-[11px] font-bold uppercase tracking-wider text-mute">
                  Internal note
                </label>
                <textarea
                  id="admin-note"
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Note"
                  className="w-full p-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={() => patchOrder(selected, { adminNote })}
                  className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Save note
                </button>
              </div>
            </div>

            {/* Phone-only sticky bottom quick action bar */}
            {NEXT_STATUS_META[selected.status] && (
              <div className="md:hidden shrink-0 border-t border-line bg-surface px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center gap-2">
                {sanitizeTelHref(selected.phone) && (
                  <a
                    href={sanitizeTelHref(selected.phone)}
                    aria-label={`Call ${selected.name}`}
                    className="w-11 h-11 rounded-full bg-ok/12 text-ok grid place-items-center shrink-0"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void copyOrderAddress(selected)}
                  aria-label="Copy customer details"
                  className="w-11 h-11 rounded-full bg-soft text-ink grid place-items-center shrink-0 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={() => {
                    const nextMeta = NEXT_STATUS_META[selected.status]!;
                    void patchOrder(
                      selected,
                      { status: nextMeta.next },
                      `TW-${selected.orderNo} → ${nextMeta.next}`
                    );
                  }}
                  className="flex-1 h-11 px-4 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <span>
                    {busyId === selected.id
                      ? "Updating..."
                      : NEXT_STATUS_META[selected.status]!.fullLabel}
                  </span>
                  {busyId !== selected.id && <ArrowRight className="w-4 h-4 shrink-0" />}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
