"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import type { StoreSettings } from "@/lib/db";

export default function AdminSettingsPage() {
  const [form, setForm] = useState<StoreSettings>({
    free_delivery_min: 3000,
    delivery_fee_in: 60,
    delivery_fee_out: 120,
    whatsapp_number: "",
    shop_notice: "",
    business_name: "",
    business_address: "",
    business_phone: "",
    business_dbid: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ settings?: StoreSettings }>)
      .then((d) => {
        if (d.settings) setForm(d.settings);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as {
        settings?: StoreSettings;
        error?: string;
      };
      if (!res.ok) {
        setMessage(data.error || "Could not save settings");
        return;
      }
      if (data.settings) setForm(data.settings);
      setMessage("Settings saved.");
    } catch {
      setMessage("Network error.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Settings" subtitle="Delivery rates and store contact options">
      {loading ? (
        <p className="text-sm text-mute py-8">Loading settings...</p>
      ) : (
        <form
          onSubmit={handleSave}
          className="max-w-[600px] rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)] space-y-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="st-free" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Free delivery (৳+)
              </label>
              <input
                id="st-free"
                type="number"
                min={0}
                value={form.free_delivery_min}
                onChange={(e) => setForm({ ...form, free_delivery_min: Number(e.target.value) })}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm tabular-nums outline-none focus:border-brand-cta"
              />
            </div>
            <div>
              <label htmlFor="st-in" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Inside Dhaka (৳)
              </label>
              <input
                id="st-in"
                type="number"
                min={0}
                value={form.delivery_fee_in}
                onChange={(e) => setForm({ ...form, delivery_fee_in: Number(e.target.value) })}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm tabular-nums outline-none focus:border-brand-cta"
              />
            </div>
            <div>
              <label htmlFor="st-out" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Outside Dhaka (৳)
              </label>
              <input
                id="st-out"
                type="number"
                min={0}
                value={form.delivery_fee_out}
                onChange={(e) => setForm({ ...form, delivery_fee_out: Number(e.target.value) })}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm tabular-nums outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          <div>
            <label htmlFor="st-wa" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              WhatsApp number
            </label>
            <input
              id="st-wa"
              value={form.whatsapp_number}
              onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
              placeholder="8801XXXXXXXXX"
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div>
            <label htmlFor="st-notice" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              Optional shop notice
            </label>
            <input
              id="st-notice"
              value={form.shop_notice}
              onChange={(e) => setForm({ ...form, shop_notice: e.target.value })}
              placeholder="e.g. Same-day Dhaka delivery for orders before 2 PM"
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="pt-4 border-t border-line space-y-3">
            <div>
              <h2 className="font-display font-semibold text-base">
                Business details (Invoices &amp; Packing Slips)
              </h2>
              <p className="text-xs text-mute">
                Leave any field blank to hide it on printed documents.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-biz-name" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                  Business name
                </label>
                <input
                  id="st-biz-name"
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  placeholder="Optional"
                  className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>
              <div>
                <label htmlFor="st-biz-phone" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                  Business phone
                </label>
                <input
                  id="st-biz-phone"
                  value={form.business_phone}
                  onChange={(e) => setForm({ ...form, business_phone: e.target.value })}
                  placeholder="Optional"
                  className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>
            </div>

            <div>
              <label htmlFor="st-biz-addr" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Business address
              </label>
              <textarea
                id="st-biz-addr"
                rows={2}
                value={form.business_address}
                onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                placeholder="Optional"
                className="w-full p-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>

            <div>
              <label htmlFor="st-biz-dbid" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                DBID / Registration number
              </label>
              <input
                id="st-biz-dbid"
                value={form.business_dbid}
                onChange={(e) => setForm({ ...form, business_dbid: e.target.value })}
                placeholder="Optional"
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          {message && (
            <p className="text-xs font-semibold text-brand-cta">{message}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </form>
      )}
    </AdminShell>
  );
}
