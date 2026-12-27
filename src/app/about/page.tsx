import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_SETTINGS, getDB, getStoreSettings } from "@/lib/db";
import { normalizeWhatsAppNumber } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "About" };

async function loadAboutSettings() {
  try {
    const db = await getDB();
    return await getStoreSettings(db);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default async function AboutPage() {
  const settings = await loadAboutSettings();
  const waDigits = normalizeWhatsAppNumber(settings.whatsapp_number);
  const storeName = settings.business_name.trim() || "Twinkle — Where Love Begins";
  const hasDetails = Boolean(
    settings.business_address.trim() ||
      settings.business_phone.trim() ||
      settings.business_email.trim() ||
      settings.business_dbid.trim() ||
      waDigits
  );

  return (
    <div className="max-w-[680px] mx-auto px-4 md:px-6 pt-10 pb-16 text-center">
      <div className="w-40 h-40 mx-auto rounded-[2rem] overflow-hidden bg-[#657dbb] shadow-[var(--shadow-md)] mb-7">
        <img
          src="/brand/twinkle-logo.jpg"
          alt="Twinkle — Where Love Begins"
          width={160}
          height={160}
          loading="eager"
          decoding="sync"
          className="w-full h-full object-cover"
        />
      </div>
      <h1 className="font-display font-semibold text-3xl md:text-4xl">
        Where Love Begins
      </h1>
      <p className="mt-4 text-[15.5px] text-mute leading-relaxed">
        {storeName} brings together calm, soft everyday essentials for families with
        little ones from newborn to five years across Bangladesh.
      </p>

      {hasDetails && (
        <div className="mt-8 rounded-3xl bg-surface border border-line p-6 text-left text-sm space-y-2 shadow-[var(--shadow-xs)]">
          <h2 className="font-display font-semibold text-base text-ink mb-2">
            Store &amp; support details
          </h2>
          {settings.business_address.trim() && (
            <p className="text-mute">
              <span className="font-semibold text-ink">Address:</span>{" "}
              {settings.business_address.trim()}
            </p>
          )}
          {settings.business_phone.trim() && (
            <p className="text-mute">
              <span className="font-semibold text-ink">Phone:</span>{" "}
              {settings.business_phone.trim()}
            </p>
          )}
          {settings.business_email.trim() && (
            <p className="text-mute">
              <span className="font-semibold text-ink">Email:</span>{" "}
              <a
                href={`mailto:${settings.business_email.trim()}`}
                className="font-semibold text-brand-cta hover:underline"
              >
                {settings.business_email.trim()}
              </a>
            </p>
          )}
          {settings.business_dbid.trim() && (
            <p className="text-mute">
              <span className="font-semibold text-ink">DBID / Trade License:</span>{" "}
              {settings.business_dbid.trim()}
            </p>
          )}
          <div className="pt-2 flex flex-wrap gap-3 text-xs font-semibold">
            {waDigits && (
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-cta hover:underline"
              >
                Chat on WhatsApp &rarr;
              </a>
            )}
            <Link href="/support" className="text-brand-cta hover:underline">
              Delivery &amp; FAQ &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
