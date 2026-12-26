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
          className="max-w-[600px] rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)] space-y-4"
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="st-free" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Free delivery (৳+)
              </label>
              <input
                id="st-free"
                type="number"
                min={0}
                value={form.free_delivery_min}
                onChange={(e) => setForm({ ...form, free_delivery_min: Number(e.target.value) })}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-sm tabular-nums outline-none focus:border-brand-cta"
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
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-sm tabular-nums outline-none focus:border-brand-cta"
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
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-sm tabular-nums outline-none focus:border-brand-cta"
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
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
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
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
            />
          </div>

          {message && (
            <p className="text-xs font-semibold text-brand-cta">{message}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </form>
      )}
    </AdminShell>
  );
}
