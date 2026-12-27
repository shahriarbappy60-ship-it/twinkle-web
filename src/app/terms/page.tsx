import Link from "next/link";
import type { Metadata } from "next";
import { FileText, Stethoscope } from "lucide-react";
import { DEFAULT_SETTINGS, getDB, getStoreSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Clear terms covering orders, pricing, delivery, 7-day returns, product care, and privacy for Twinkle Baby Shop in Bangladesh.",
};

function buildTermsSections(settings: {
  free_delivery_min: number;
  delivery_fee_in: number;
  delivery_fee_out: number;
}) {
  const freeMin = settings.free_delivery_min.toLocaleString("en-IN");
  return [
  {
    id: "overview",
    title: "1. About Twinkle",
    body: [
      "Welcome to Twinkle (“Where Love Begins”). These Terms & Conditions govern your use of the Twinkle website and any order placed with us in Bangladesh.",
      "Orders submitted through checkout are recorded with a unique order reference (TW-XXXXXX) and sequential invoice number (TW-INV-XXXXXX).",
    ],
  },
  {
    id: "products",
    title: "2. Products, Availability & Sizing",
    body: [
      "We strive to display accurate colors, materials, dimensions, and age suggestions across all baby and children’s essentials. Minor variations in color tone may occur due to lighting or screen settings.",
      "Suggested age bands (0–3 m to 3–5 y) are general guidance only. Please check baby’s weight, height, and the garment or packaging label before use.",
      "Baby food, infant formula, and regulated feeding items are offered only when applicable Bangladesh regulatory approvals and labeling standards are satisfied.",
    ],
  },
  {
    id: "pricing",
    title: "3. Pricing & Payment",
    body: [
      "All prices are listed in Bangladeshi Taka (৳ / BDT) and include standard product cost unless delivery fees apply.",
      `Delivery is automatically free across Bangladesh on eligible orders of ৳${freeMin} or more. Below ৳${freeMin}, delivery is ৳${settings.delivery_fee_in} inside Dhaka and ৳${settings.delivery_fee_out} outside Dhaka.`,
      "Currently, we accept Cash on Delivery (COD) across Bangladesh. We reserve the right to correct clear pricing typos before confirming an order.",
    ],
  },
  {
    id: "orders",
    title: "4. Order Confirmation & Cancellation",
    body: [
      "An order reference (format TW-XXXXXX) confirms we received your request, not final stock allocation. Orders are confirmed after phone or SMS verification where required.",
      "You may cancel or modify an order free of charge before it is packed and handed to our courier partner.",
      "If an item becomes unavailable after you order, we will contact you promptly to offer an exchange, wait option, or full refund.",
    ],
  },
  {
    id: "delivery",
    title: "5. Delivery & Inspection",
    body: [
      "Estimated delivery times across Bangladesh are typically 1–2 business days inside Dhaka and 2–5 business days nationwide. Unexpected weather, traffic disruptions, or courier delays may extend timelines.",
      "Please inspect the sealed parcel and item count upon arrival before paying cash on delivery. Report visible damage, leakage, or missing items within 24 hours with a clear photo.",
    ],
  },
  {
    id: "returns",
    title: "6. Returns, Exchanges & Refunds",
    body: [
      "Unused clothing, toys, nursery textiles, and travel gear with original tags and packaging intact may be returned or exchanged within 7 calendar days of delivery.",
      "For hygiene and baby safety reasons, opened or unsealed diaper packs, wipes, bath washes, shampoos, baby food, milk/formula items, and personal-care products cannot be returned unless damaged, expired, defective, or incorrectly delivered.",
      "Approved refunds for eligible returns are issued via bKash, Nagad, or bank transfer within 5–7 business days after inspection. Customers may cover return courier charges for change-of-mind returns; Twinkle covers charges for wrong or defective items.",
    ],
  },
  {
    id: "gift-box",
    title: "7. Gift Boxes & Custom Notes",
    body: [
      "Custom Gift Boxes include up to four eligible items selected by the customer with a chosen ribbon color and optional gift message.",
      "We reserve the right to withhold or ask you to edit gift notes containing unlawful, abusive, or offensive content. Gift boxes are eligible for exchange under the same 7-day unused condition policy.",
    ],
  },
  {
    id: "safety",
    title: "8. Baby Safety & Care Guide Disclaimer",
    body: [
      "Content inside Twinkle Care (including safer sleep, bath time, diapering, dressing, tummy time, and outing guides) is general educational information informed by publicly available pediatric guidance (AAP/WHO). It is not medical advice, diagnosis, or treatment.",
      "Always supervise infants and children around water, toys, carriers, strollers, blankets, and sleeping surfaces, and follow manufacturer safety labels. Consult a qualified pediatrician for any health or emergency concern.",
    ],
  },
  {
    id: "privacy",
    title: "9. Privacy & Data Handling",
    body: [
      "Your bag, saved wishlist, gift box draft, hospital checklist ticks, and Grow With Me date stay in your browser’s local storage. When you place an order, only the details required to fulfill delivery and generate your invoice are stored securely on our servers.",
      "Private order confirmation and invoice links use opaque security tokens with masked phone numbers and addresses. Please review our Privacy Policy for full details.",
    ],
  },
  {
    id: "ip",
    title: "10. Brand & Intellectual Property",
    body: [
      "The Twinkle name, “Where Love Begins” tagline, peeking-bunny logo, daisy and footprint motifs, site design, product copy, and original artwork belong to Twinkle and may not be copied, scraped, or reused commercially without written permission.",
    ],
  },
  {
    id: "law",
    title: "11. Changes & Governing Law",
    body: [
      "We may update these Terms & Conditions from time to time. Updated versions will show a new “Last updated” date at the top of this page.",
      "These Terms are governed by the laws of the People’s Republic of Bangladesh, including applicable digital commerce and consumer protection guidelines.",
    ],
  },
  ] as const;
}

async function loadTermsSettings() {
  try {
    const db = await getDB();
    return await getStoreSettings(db);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default async function TermsPage() {
  const settings = await loadTermsSettings();
  const SECTIONS = buildTermsSections(settings);
  const freeMin = settings.free_delivery_min.toLocaleString("en-IN");
  return (
    <div className="max-w-[920px] mx-auto px-4 md:px-6 pt-8 pb-16">
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span>/</span>
        <span className="text-ink font-semibold">Terms &amp; Conditions</span>
      </nav>

      <header className="max-w-[660px]">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
          <FileText className="w-4 h-4" />
          Legal
        </span>
        <h1 className="mt-2 font-display font-semibold text-3xl md:text-4xl">
          Terms &amp; Conditions
        </h1>
        <p className="mt-2 text-sm text-mute">
          Last updated: 27 December 2026 &middot; Clear rules for using Twinkle in Bangladesh.
        </p>
      </header>

      {/* Calm key highlights strip */}
      <div className="mt-6 rounded-2xl bg-brand-soft border border-line p-4 sm:p-5 grid sm:grid-cols-3 gap-4 text-sm">
        <div>
          <p className="font-bold text-ink">Free delivery ৳{freeMin}+</p>
          <p className="text-xs text-mute mt-0.5">
            ৳{settings.delivery_fee_in} Dhaka · ৳{settings.delivery_fee_out} outside
          </p>
        </div>
        <div>
          <p className="font-bold text-ink">7-day easy returns</p>
          <p className="text-xs text-mute mt-0.5">Unused items with original tags</p>
        </div>
        <div>
          <p className="font-bold text-ink">Secure ordering</p>
          <p className="text-xs text-mute mt-0.5">Invoices &amp; private tracking links</p>
        </div>
      </div>

      {/* Quick jump navigation */}
      <div className="mt-8 grid lg:grid-cols-[0.34fr_0.66fr] gap-8 items-start">
        <aside className="hidden lg:block lg:sticky lg:top-24 rounded-3xl bg-surface border border-line p-5 shadow-[var(--shadow-xs)]">
          <p className="text-xs font-bold uppercase tracking-wider text-mute mb-3">
            Contents
          </p>
          <nav aria-label="Terms sections" className="space-y-1.5 text-xs font-semibold">
            {SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="block py-1 text-mute hover:text-brand-cta transition-colors"
              >
                {sec.title}
              </a>
            ))}
          </nav>
        </aside>

        <article className="space-y-4">
          {SECTIONS.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)]"
            >
              <h2 className="font-display font-semibold text-lg md:text-xl text-ink mb-3">
                {sec.title}
              </h2>
              <div className="space-y-2.5 text-sm leading-relaxed text-ink-soft">
                {sec.body.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>
            </section>
          ))}

          <div className="rounded-2xl bg-soft border border-line p-5 flex items-start gap-3 text-sm">
            <Stethoscope className="w-5 h-5 text-brand-cta shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="font-semibold text-ink">Questions &amp; merchant information</p>
              <dl className="text-xs text-mute space-y-1">
                <div>
                  <span className="font-semibold text-ink">Store:</span>{" "}
                  {settings.business_name.trim() || "Twinkle — Where Love Begins"}
                </div>
                {settings.business_dbid.trim() && (
                  <div>
                    <span className="font-semibold text-ink">DBID / Trade License:</span>{" "}
                    {settings.business_dbid.trim()}
                  </div>
                )}
                <div>
                  <span className="font-semibold text-ink">Address:</span>{" "}
                  {settings.business_address.trim() || "Dhaka, Bangladesh"}
                </div>
                {(settings.business_phone.trim() || settings.business_email.trim()) && (
                  <div>
                    <span className="font-semibold text-ink">Contact:</span>{" "}
                    {[settings.business_phone.trim(), settings.business_email.trim()]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </dl>
              <p className="text-mute leading-relaxed pt-1">
                See also our{" "}
                <Link href="/privacy" className="font-semibold text-brand-cta hover:underline">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link href="/support" className="font-semibold text-brand-cta hover:underline">
                  Delivery &amp; FAQ
                </Link>
                .
              </p>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
