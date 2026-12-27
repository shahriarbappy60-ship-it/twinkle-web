"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import type { StoreSettings } from "@/lib/db";

interface SettingsDraft {
  free_delivery_min: string;
  delivery_fee_in: string;
  delivery_fee_out: string;
  whatsapp_number: string;
  shop_notice: string;
  business_name: string;
  business_address: string;
  business_phone: string;
  business_email: string;
  business_dbid: string;
}

function toDraft(s: StoreSettings): SettingsDraft {
  return {
    free_delivery_min: String(s.free_delivery_min),
    delivery_fee_in: String(s.delivery_fee_in),
    delivery_fee_out: String(s.delivery_fee_out),
    whatsapp_number: s.whatsapp_number,
    shop_notice: s.shop_notice,
    business_name: s.business_name,
    business_address: s.business_address,
    business_phone: s.business_phone,
    business_email: s.business_email ?? "",
    business_dbid: s.business_dbid,
  };
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<SettingsDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      if (!res.ok) {
        setLoadError("Could not load settings. Retry before making changes.");
        return;
      }
      const d = (await res.json()) as { settings?: StoreSettings };
      if (!d.settings) {
        setLoadError("Unexpected response loading settings.");
        return;
      }
      setForm(toDraft(d.settings));
    } catch {
      setLoadError("Network error loading settings. Retry before editing.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const updateField = <K extends keyof SettingsDraft>(key: K, val: string) => {
    setFeedback(null);
    setForm((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const freeMin = Number(form.free_delivery_min.trim());
    const feeIn = Number(form.delivery_fee_in.trim());
    const feeOut = Number(form.delivery_fee_out.trim());
    if (
      !Number.isInteger(freeMin) ||
      freeMin < 0 ||
      freeMin > 100000 ||
      !Number.isInteger(feeIn) ||
      feeIn < 0 ||
      feeIn > 5000 ||
      !Number.isInteger(feeOut) ||
      feeOut < 0 ||
      feeOut > 5000
    ) {
      setFeedback({ tone: "err", text: "Enter valid whole BDT delivery amounts." });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          free_delivery_min: freeMin,
          delivery_fee_in: feeIn,
          delivery_fee_out: feeOut,
          whatsapp_number: form.whatsapp_number.trim(),
          shop_notice: form.shop_notice.trim(),
          business_name: form.business_name.trim(),
          business_address: form.business_address.trim(),
          business_phone: form.business_phone.trim(),
          business_email: form.business_email.trim(),
          business_dbid: form.business_dbid.trim(),
        }),
      });
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        settings?: StoreSettings;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ tone: "err", text: data.error || "Could not save settings" });
        return;
      }
      if (data.settings) setForm(toDraft(data.settings));
      setFeedback({ tone: "ok", text: "Settings saved." });
    } catch {
      setFeedback({ tone: "err", text: "Network error." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Settings">
      {loading ? (
        <p className="text-sm text-mute py-8">Loading settings...</p>
      ) : loadError || !form ? (
        <div className="max-w-[560px] rounded-2xl bg-err/10 border border-err/30 p-5 space-y-3">
          <p className="text-sm font-semibold text-err">
            {loadError || "Settings could not be loaded."}
          </p>
          <button
            type="button"
            onClick={() => void fetchSettings()}
            className="h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="max-w-[620px] rounded-2xl sm:rounded-3xl bg-surface border border-line p-4 sm:p-6 shadow-[var(--shadow-xs)] space-y-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="st-free" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Free over (৳)
              </label>
              <input
                id="st-free"
                type="number"
                min={0}
                max={100000}
                step="1"
                required
                value={form.free_delivery_min}
                onChange={(e) => updateField("free_delivery_min", e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm tabular-nums outline-none focus:border-brand-cta"
              />
              {Number(form.free_delivery_min) === 0 && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 font-medium">
                  0 makes delivery free on all orders.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="st-in" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Dhaka (৳)
              </label>
              <input
                id="st-in"
                type="number"
                min={0}
                max={5000}
                step="1"
                required
                value={form.delivery_fee_in}
                onChange={(e) => updateField("delivery_fee_in", e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm tabular-nums outline-none focus:border-brand-cta"
              />
            </div>
            <div>
              <label htmlFor="st-out" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Outside (৳)
              </label>
              <input
                id="st-out"
                type="number"
                min={0}
                max={5000}
                step="1"
                required
                value={form.delivery_fee_out}
                onChange={(e) => updateField("delivery_fee_out", e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm tabular-nums outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          <div>
            <label htmlFor="st-wa" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              WhatsApp (e.g. 8801XXXXXXXXX or 01XXXXXXXXX)
            </label>
            <input
              id="st-wa"
              maxLength={24}
              value={form.whatsapp_number}
              onChange={(e) => updateField("whatsapp_number", e.target.value)}
              placeholder="8801XXXXXXXXX"
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div>
            <label htmlFor="st-notice" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              Shop notice
            </label>
            <input
              id="st-notice"
              maxLength={180}
              value={form.shop_notice}
              onChange={(e) => updateField("shop_notice", e.target.value)}
              placeholder="Banner text"
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="pt-4 border-t border-line space-y-3">
            <h2 className="font-display font-semibold text-base">
              Business details (shown on invoices &amp; legal pages)
            </h2>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-biz-name" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                  Legal business name
                </label>
                <input
                  id="st-biz-name"
                  maxLength={120}
                  value={form.business_name}
                  onChange={(e) => updateField("business_name", e.target.value)}
                  className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>
              <div>
                <label htmlFor="st-biz-phone" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                  Support phone
                </label>
                <input
                  id="st-biz-phone"
                  maxLength={32}
                  value={form.business_phone}
                  onChange={(e) => updateField("business_phone", e.target.value)}
                  className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="st-biz-email" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                  Support email
                </label>
                <input
                  id="st-biz-email"
                  type="email"
                  maxLength={120}
                  value={form.business_email}
                  onChange={(e) => updateField("business_email", e.target.value)}
                  placeholder="hello@yourdomain.com"
                  className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>
              <div>
                <label htmlFor="st-biz-dbid" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                  DBID / Trade License
                </label>
                <input
                  id="st-biz-dbid"
                  maxLength={64}
                  value={form.business_dbid}
                  onChange={(e) => updateField("business_dbid", e.target.value)}
                  className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
                />
              </div>
            </div>

            <div>
              <label htmlFor="st-biz-addr" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Registered address
              </label>
              <textarea
                id="st-biz-addr"
                rows={2}
                maxLength={280}
                value={form.business_address}
                onChange={(e) => updateField("business_address", e.target.value)}
                className="w-full p-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          {feedback && (
            <p
              className={`text-xs font-semibold ${
                feedback.tone === "err" ? "text-err" : "text-ok"
              }`}
            >
              {feedback.text}
            </p>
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
