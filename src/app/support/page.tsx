import type { Metadata } from "next";
import { getFaqItems } from "@/data/content";
import { JsonLd } from "@/components/ui/JsonLd";
import { DEFAULT_SETTINGS, getDB, getStoreSettings } from "@/lib/db";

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
            ৳{settings.delivery_fee_in} Dhaka · ৳{settings.delivery_fee_out} outside · Free from ৳{freeMin}.
          </p>
        </div>
        <div>
          <h2 className="font-display font-semibold text-base mb-1">Returns</h2>
          <p className="text-sm text-mute">7-day unused returns with original tags.</p>
        </div>
      </div>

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
