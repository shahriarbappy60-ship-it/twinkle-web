import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { getFaqItems } from "@/data/content";
import { JsonLd } from "@/components/ui/JsonLd";
import { DEFAULT_SETTINGS, getDB, getStoreSettings } from "@/lib/db";
import { normalizeWhatsAppNumber } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Support" };

async function loadDeliverySettings() {
  try {
    const db = await getDB();
    return await getStoreSettings(db);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default async function SupportPage() {
  const settings = await loadDeliverySettings();
  const faqItems = getFaqItems(settings);
  const freeMin = settings.free_delivery_min.toLocaleString("en-IN");
  const waDigits = normalizeWhatsAppNumber(settings.whatsapp_number);
  const hasContact = Boolean(
    waDigits ||
      settings.business_phone.trim() ||
      settings.business_email.trim() ||
      settings.business_address.trim()
  );

  return (
    <div className="max-w-[720px] mx-auto px-4 md:px-6 pt-8 pb-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqItems.map(([q, a]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        }}
      />
      <h1 className="font-display font-semibold text-3xl md:text-4xl mb-6">
        Delivery &amp; FAQ
      </h1>

      <div className="rounded-3xl bg-surface border border-line p-6 mb-8 grid sm:grid-cols-2 gap-5 shadow-[var(--shadow-xs)]">
        <div>
          <h2 className="font-display font-semibold text-base mb-1">Delivery</h2>
          <p className="text-sm text-mute">
            ৳{settings.delivery_fee_in} Dhaka · ৳{settings.delivery_fee_out} outside ·{" "}
            {settings.free_delivery_min <= 0 ? "Free delivery" : `Free from ৳${freeMin}`}.
          </p>
        </div>
        <div>
          <h2 className="font-display font-semibold text-base mb-1">Returns</h2>
          <p className="text-sm text-mute">
            7-day unused returns with original tags (opened hygiene, feeding &amp; personal-care items excluded unless faulty).
          </p>
        </div>
      </div>

      {hasContact && (
        <div className="rounded-3xl bg-brand-soft/60 border border-line p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-sm">
            <h2 className="font-display font-semibold text-base text-ink">Need help?</h2>
            {settings.business_phone.trim() && (
              <p className="text-xs text-mute">
                Phone: <span className="font-semibold text-ink">{settings.business_phone.trim()}</span>
              </p>
            )}
            {settings.business_email.trim() && (
              <p className="text-xs text-mute">
                Email:{" "}
                <a
                  href={`mailto:${settings.business_email.trim()}`}
                  className="font-semibold text-brand-cta hover:underline"
                >
                  {settings.business_email.trim()}
                </a>
              </p>
            )}
            {settings.business_address.trim() && (
              <p className="text-xs text-mute">{settings.business_address.trim()}</p>
            )}
          </div>
          {waDigits && (
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 hover:bg-brand-cta-hover transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Message on WhatsApp
            </a>
          )}
        </div>
      )}

      <div className="rounded-3xl bg-surface border border-line divide-y divide-line overflow-hidden shadow-[var(--shadow-xs)]">
        {faqItems.map(([q, a], i) => (
          <details key={q} open={i === 0} className="group p-5">
            <summary className="font-semibold text-sm cursor-pointer list-none flex justify-between items-center">
              <span>{q}</span>
              <span className="text-mute text-lg group-open:rotate-45 transition-transform">+</span>
            </summary>
            <p className="mt-2.5 text-sm text-mute leading-relaxed">{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
