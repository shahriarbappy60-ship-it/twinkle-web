"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Edit2, Minus, Plus, Search, Star, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductFormDrawer } from "@/components/admin/ProductFormDrawer";
import { Price } from "@/components/ui/price";
import { isExpired, isExpirySoon } from "@/lib/catalog-utils";
import { CATEGORY_VALUES } from "@/lib/cms-validation";
import type { AdminProductDTO } from "@/lib/db";
import { cn } from "@/lib/cn";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [status, setStatus] = useState<"all" | "active" | "draft" | "low">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProductDTO | null>(null);
  const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});
  const [feedback, setFeedback] = useState("");
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingEditIdRef = useRef<number | null>(null);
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
    if (st === "active" || st === "draft" || st === "low" || st === "all") {
      setStatus(st);
    }
    const cat = params.get("category");
    if (cat && CATEGORY_VALUES.includes(cat as (typeof CATEGORY_VALUES)[number])) {
      setCategory(cat);
    }
    if (params.get("new") === "1") {
      setEditing(null);
      setDrawerOpen(true);
    }
    const editRaw = params.get("edit");
    if (editRaw) {
      const editId = Number(editRaw);
      if (Number.isInteger(editId) && editId > 0) {
        pendingEditIdRef.current = editId;
      }
    }
  }, []);

  useEffect(() => {
    if (!pendingEditIdRef.current || loading) return;
    const match = products.find((p) => p.id === pendingEditIdRef.current);
    if (match) {
      setEditing(match);
      setDrawerOpen(true);
      pendingEditIdRef.current = null;
    } else if (products.length > 0) {
      pendingEditIdRef.current = null;
      flash("Requested product was not found in this view.");
    }
  }, [products, loading, flash]);

  const loadProducts = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "All") params.set("category", category);
      if (q.trim()) params.set("q", q.trim());
      if (status !== "all") params.set("status", status);
      const res = await fetch(`/api/admin/products?${params.toString()}`, {
        cache: "no-store",
        signal,
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { products?: AdminProductDTO[] };
      setProducts(data.products ?? []);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      flash("Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [category, q, status, flash]);

  useEffect(() => {
    const controller = new AbortController();
    const t = setTimeout(() => void loadProducts(controller.signal), 150);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [loadProducts]);

  const quickPatch = async (id: number, body: Record<string, unknown>, label: string) => {
    if (busyIds[id]) return;
    setBusyIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        product?: AdminProductDTO;
        error?: string;
      };
      if (!res.ok || !data.product) {
        flash(data.error || "Update failed");
        return;
      }
      const updatedProduct = data.product;
      setProducts((prev) => {
        const mapped = prev.map((p) => (p.id === id ? updatedProduct : p));
        if (status === "active") return mapped.filter((p) => p.active);
        if (status === "draft") return mapped.filter((p) => !p.active);
        if (status === "low") return mapped.filter((p) => p.active && p.stock <= 5);
        return mapped;
      });
      flash(label);
    } catch {
      flash("Network error updating product.");
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleDelete = async (product: AdminProductDTO) => {
    if (busyIds[product.id]) return;
    if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    setBusyIds((prev) => ({ ...prev, [product.id]: true }));
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      if (!res.ok) {
        flash("Delete failed");
        return;
      }
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      flash(`Deleted "${product.name}"`);
    } catch {
      flash("Network error deleting product.");
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
    }
  };

  return (
    <AdminShell
      title="Products"
      action={
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setDrawerOpen(true);
          }}
          className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-cta-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" /> Add product
        </button>
      }
    >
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

      {/* Filters */}
      <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line p-3.5 sm:p-4 shadow-[var(--shadow-xs)] space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, slug, or material..."
              className="w-full h-11 sm:h-10 pl-10 pr-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by aisle"
            className="w-full sm:w-auto h-11 sm:h-10 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
          >
            <option value="All">All aisles</option>
            {CATEGORY_VALUES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              ["all", "All"],
              ["active", "Live"],
              ["draft", "Hidden"],
              ["low", "Low stock"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatus(val)}
              className={cn(
                "h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors",
                status === val
                  ? "bg-brand-cta text-brand-cta-ink"
                  : "bg-soft text-mute hover:text-ink"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Product List: Mobile Cards + Desktop Table */}
      <div className="rounded-2xl sm:rounded-3xl bg-surface border border-line shadow-[var(--shadow-xs)] overflow-hidden">
        {loading ? (
          <p className="py-12 text-center text-sm text-mute">Loading products...</p>
        ) : products.length === 0 ? (
          <p className="py-12 text-center text-sm text-mute">No matching products found.</p>
        ) : (
          <>
            {/* Mobile card list (zero horizontal scroll) */}
            <ul className="md:hidden divide-y divide-line">
              {products.map((p) => {
                const multiSize = (p.variants?.length ?? 0) > 1;
                return (
                  <li key={p.id} className="p-3.5 space-y-3">
                    <div className="flex items-start gap-3">
                      <img
                        src={p.image}
                        alt={p.name}
                        onError={(e) => {
                          e.currentTarget.src = "/brand/twinkle-mark.png";
                        }}
                        className="w-14 h-14 rounded-2xl object-cover bg-soft shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-sm leading-snug line-clamp-2 min-w-0">
                            {p.name}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              quickPatch(
                                p.id,
                                { active: !p.active },
                                p.active ? "Hidden from storefront" : "Published live"
                              )
                            }
                            className={cn(
                              "h-6 px-2.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer",
                              p.active ? "bg-ok/10 text-ok" : "bg-soft text-mute"
                            )}
                          >
                            {p.active ? "Live" : "Draft"}
                          </button>
                        </div>
                        <p className="text-[11px] text-mute font-mono truncate mt-0.5">
                          /{p.slug}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <Price amount={p.price} className="text-sm font-bold" />
                          {p.costPrice > 0 && (
                            <span className="text-[11px] text-mute tabular-nums">
                              Cost <Price amount={p.costPrice} />
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full bg-soft text-[11px] font-semibold text-ink-soft">
                            {p.category}
                          </span>
                          {p.isBms && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold">
                              BMS
                            </span>
                          )}
                          {p.expiryDate && isExpired(p.expiryDate) ? (
                            <span className="px-2 py-0.5 rounded-full bg-err/10 text-err text-[10.5px] font-bold">
                              Expired
                            </span>
                          ) : p.expiryDate && isExpirySoon(p.expiryDate, 6) ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold">
                              &lt;6m exp
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      {multiSize ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(p);
                            setDrawerOpen(true);
                          }}
                          className={cn(
                            "h-9 px-3 rounded-full text-xs font-bold tabular-nums cursor-pointer",
                            p.stock <= 5
                              ? "bg-err/10 text-err"
                              : "bg-soft text-ink hover:bg-brand-soft hover:text-brand-cta"
                          )}
                        >
                          {p.stock} left · {p.variants.length} sizes
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1 rounded-full bg-soft p-1">
                          <button
                            type="button"
                            disabled={Boolean(busyIds[p.id]) || p.stock <= 0}
                            onClick={() =>
                              quickPatch(
                                p.id,
                                { stock: Math.max(0, p.stock - 1) },
                                `Stock updated for ${p.name}`
                              )
                            }
                            aria-label="Decrease stock"
                            className="w-9 h-9 rounded-full hover:bg-surface grid place-items-center cursor-pointer disabled:opacity-40"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className={cn(
                              "min-w-[30px] text-center text-xs font-bold tabular-nums",
                              p.stock <= 5 ? "text-err" : "text-ink"
                            )}
                          >
                            {p.stock}
                          </span>
                          <button
                            type="button"
                            disabled={Boolean(busyIds[p.id])}
                            onClick={() =>
                              quickPatch(
                                p.id,
                                { stock: p.stock + 1 },
                                `Stock updated for ${p.name}`
                              )
                            }
                            aria-label="Increase stock"
                            className="w-9 h-9 rounded-full hover:bg-surface grid place-items-center cursor-pointer disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={p.isBms}
                          title={p.isBms ? "BMS items cannot be featured" : "Toggle featured"}
                          onClick={() =>
                            quickPatch(
                              p.id,
                              { featured: !p.featured },
                              p.featured ? "Removed from Featured" : "Added to Featured"
                            )
                          }
                          aria-label="Toggle featured"
                          className={cn(
                            "w-9 h-9 rounded-full inline-grid place-items-center transition-colors",
                            p.isBms
                              ? "bg-soft/60 text-mute/30 cursor-not-allowed"
                              : p.featured
                                ? "bg-brand-soft text-brand-cta cursor-pointer"
                                : "bg-soft text-mute/60 cursor-pointer"
                          )}
                        >
                          <Star className={cn("w-4 h-4", p.featured && "fill-current")} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(p);
                            setDrawerOpen(true);
                          }}
                          className="w-9 h-9 rounded-full bg-soft hover:bg-brand-soft hover:text-brand-cta grid place-items-center cursor-pointer"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="w-9 h-9 rounded-full bg-soft hover:bg-err/10 hover:text-err grid place-items-center cursor-pointer"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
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
                    <th className="text-left px-4 py-3 font-bold">Product</th>
                    <th className="text-left px-3 py-3 font-bold">Aisle</th>
                    <th className="text-left px-3 py-3 font-bold">Price</th>
                    <th className="text-left px-3 py-3 font-bold">Stock</th>
                    <th className="text-center px-3 py-3 font-bold">Featured</th>
                    <th className="text-center px-3 py-3 font-bold">Live</th>
                    <th className="text-right px-4 py-3 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {products.map((p) => {
                    const multiSize = (p.variants?.length ?? 0) > 1;
                    return (
                      <tr key={p.id} className="hover:bg-soft/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <img
                              src={p.image}
                              alt={p.name}
                              onError={(e) => {
                                e.currentTarget.src = "/brand/twinkle-mark.png";
                              }}
                              className="w-11 h-11 rounded-xl object-cover bg-soft shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="font-semibold truncate">{p.name}</p>
                                {p.isBms && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                                    BMS
                                  </span>
                                )}
                                {p.expiryDate && isExpired(p.expiryDate) ? (
                                  <span className="px-1.5 py-0.5 rounded-full bg-err/10 text-err text-[10px] font-bold shrink-0">
                                    Expired
                                  </span>
                                ) : p.expiryDate && isExpirySoon(p.expiryDate, 6) ? (
                                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                                    &lt;6m exp
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-[11px] text-mute font-mono truncate">
                                /{p.slug}
                                {p.netWeight ? ` · ${p.netWeight}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full bg-soft text-xs font-semibold">
                            {p.category}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <Price amount={p.price} className="font-bold block" />
                          {p.costPrice > 0 && (
                            <span className="text-[10.5px] text-mute tabular-nums">
                              Cost <Price amount={p.costPrice} />
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {multiSize ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(p);
                                setDrawerOpen(true);
                              }}
                              className={cn(
                                "h-7 px-2.5 rounded-full text-xs font-bold tabular-nums cursor-pointer",
                                p.stock <= 5
                                  ? "bg-err/10 text-err"
                                  : "bg-soft text-ink hover:bg-brand-soft hover:text-brand-cta"
                              )}
                            >
                              {p.stock} ({p.variants.length} sizes)
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1 rounded-full bg-soft p-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  quickPatch(
                                    p.id,
                                    { stock: Math.max(0, p.stock - 1) },
                                    `Stock updated for ${p.name}`
                                  )
                                }
                                aria-label="Decrease stock"
                                className="w-6 h-6 rounded-full hover:bg-surface grid place-items-center cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span
                                className={cn(
                                  "min-w-[28px] text-center text-xs font-bold tabular-nums",
                                  p.stock <= 5 ? "text-err" : "text-ink"
                                )}
                              >
                                {p.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  quickPatch(
                                    p.id,
                                    { stock: p.stock + 1 },
                                    `Stock updated for ${p.name}`
                                  )
                                }
                                aria-label="Increase stock"
                                className="w-6 h-6 rounded-full hover:bg-surface grid place-items-center cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            disabled={p.isBms}
                            title={p.isBms ? "BMS items cannot be featured" : "Toggle featured"}
                            onClick={() =>
                              quickPatch(
                                p.id,
                                { featured: !p.featured },
                                p.featured ? "Removed from Featured" : "Added to Featured"
                              )
                            }
                            aria-label="Toggle featured"
                            className={cn(
                              "w-8 h-8 rounded-full inline-grid place-items-center transition-colors",
                              p.isBms
                                ? "bg-soft/60 text-mute/30 cursor-not-allowed"
                                : p.featured
                                  ? "bg-brand-soft text-brand-cta cursor-pointer"
                                  : "bg-soft text-mute/60 cursor-pointer"
                            )}
                          >
                            <Star className={cn("w-4 h-4", p.featured && "fill-current")} />
                          </button>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              quickPatch(
                                p.id,
                                { active: !p.active },
                                p.active ? "Hidden from storefront" : "Published live"
                              )
                            }
                            className={cn(
                              "h-7 px-2.5 rounded-full text-[11px] font-bold cursor-pointer",
                              p.active ? "bg-ok/10 text-ok" : "bg-soft text-mute"
                            )}
                          >
                            {p.active ? "Live" : "Draft"}
                          </button>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(p);
                                setDrawerOpen(true);
                              }}
                              className="w-8 h-8 rounded-full bg-soft hover:bg-brand-soft hover:text-brand-cta grid place-items-center cursor-pointer"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              className="w-8 h-8 rounded-full bg-soft hover:bg-err/10 hover:text-err grid place-items-center cursor-pointer"
                              aria-label={`Delete ${p.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <ProductFormDrawer
        open={drawerOpen}
        product={editing}
        onClose={() => {
          setDrawerOpen(false);
          if (typeof window !== "undefined" && window.location.search.includes("edit=")) {
            window.history.replaceState(null, "", "/admin/products");
          }
        }}
        onSaved={(saved) => {
          setProducts((prev) => {
            const exists = prev.some((x) => x.id === saved.id);
            const nextList = exists
              ? prev.map((x) => (x.id === saved.id ? saved : x))
              : [saved, ...prev];
            return nextList.filter((x) => {
              if (category !== "All" && x.category !== category) return false;
              if (status === "active" && !x.active) return false;
              if (status === "draft" && x.active) return false;
              if (status === "low" && (!x.active || x.stock > 5)) return false;
              return true;
            });
          });
          flash(editing ? `Updated "${saved.name}"` : `Added "${saved.name}"`);
        }}
      />
    </AdminShell>
  );
}
