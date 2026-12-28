import Link from "next/link";
import { ArrowRight, Gift, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { CATEGORIES } from "@/data/products";
import { CARE_TOPICS, type CareSlug } from "@/data/care";
import { CareIcon } from "@/components/care/CareIcon";
import { CatalogSeeder } from "@/components/shop/CatalogSeeder";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { DaisyMark, FootprintMark } from "@/components/ui/brand-marks";
import { Price } from "@/components/ui/price";
import { JsonLd } from "@/components/ui/JsonLd";
import { isGiftBoxEligible } from "@/lib/catalog-utils";
import { loadLivePublicCatalog } from "@/lib/db";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import { AGE_SUBS, AGES } from "@/lib/format";

const CARE_GUIDE_ACCENT: Record<CareSlug, { badge: string; note: string }> = {
  sleep: {
    badge: "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/18 dark:text-indigo-200",
    note: "Safe crib",
  },
  bath: {
    badge: "bg-sky-500/12 text-sky-700 dark:bg-sky-400/18 dark:text-sky-200",
    note: "Warm tub",
  },
  diapering: {
    badge: "bg-teal-500/12 text-teal-700 dark:bg-teal-400/18 dark:text-teal-200",
    note: "Rash care",
  },
  dressing: {
    badge: "bg-rose-500/12 text-rose-700 dark:bg-rose-400/18 dark:text-rose-200",
    note: "Soft cotton",
  },
  feeding: {
    badge: "bg-amber-500/14 text-amber-800 dark:bg-amber-400/18 dark:text-amber-200",
    note: "Milk & 6m+",
  },
  play: {
    badge: "bg-violet-500/12 text-violet-700 dark:bg-violet-400/18 dark:text-violet-200",
    note: "Tummy time",
  },
  outings: {
    badge: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-200",
    note: "Calm trips",
  },
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const catalog = await loadLivePublicCatalog();
  const liveProducts = catalog.products;
  const settings = catalog.settings;

  const promotableProducts = liveProducts.filter((p) => !p.isBms);
  const favorites = promotableProducts.filter((p) => p.featured).slice(0, 4);
  const floatItem =
    favorites[0] ?? promotableProducts.find((p) => p.id === 1) ?? promotableProducts[0];

  const giftStackCandidates: typeof liveProducts = [];
  for (const p of [...favorites, ...promotableProducts]) {
    if (giftStackCandidates.length >= 3) break;
    if (isGiftBoxEligible(p) && !giftStackCandidates.some((x) => x.id === p.id)) {
      giftStackCandidates.push(p);
    }
  }
  const giftStack = giftStackCandidates;

  const liveCategoryCovers = new Map<string, string>();
  for (const p of [...favorites, ...liveProducts]) {
    if (!liveCategoryCovers.has(p.category) && p.image) {
      liveCategoryCovers.set(p.category, p.image);
    }
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pb-8">
      {catalog.ok && <CatalogSeeder products={liveProducts} settings={settings} />}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: SITE_NAME,
          slogan: SITE_TAGLINE,
          url: SITE_URL,
          logo: `${SITE_URL}/brand/twinkle-logo.jpg`,
        }}
      />
      {/* 1. Ethereal Editorial Hero */}
      <section className="mt-3 md:mt-6 relative overflow-hidden rounded-[1.75rem] md:rounded-[2rem] border border-line shadow-[var(--shadow-sm)] bg-[radial-gradient(circle_at_82%_22%,rgba(232,237,248,0.95)_0%,transparent_48%),linear-gradient(148deg,#dfe6f5_0%,#f0f3fb_52%,#ffffff_100%)] dark:bg-[radial-gradient(circle_at_80%_18%,rgba(143,164,220,0.16)_0%,transparent_46%),linear-gradient(148deg,#192340_0%,#131a30_55%,#181d33_100%)]">
        <DaisyMark className="w-7 h-7 text-brand/60 absolute top-7 right-8 pointer-events-none hidden sm:block" />
        <DaisyMark className="w-5 h-5 text-brand/45 absolute bottom-8 right-[14%] pointer-events-none hidden md:block" />
        <DaisyMark className="w-4 h-4 text-brand/40 absolute top-1/2 left-[47%] pointer-events-none hidden md:block" />

        <div className="relative z-10 flex flex-col-reverse md:grid md:grid-cols-[1.15fr_0.85fr] gap-4 md:gap-8 lg:gap-12 items-center px-5 py-6 sm:px-10 md:px-14 md:py-12">
          <div className="w-full text-center md:text-left">
            <span className="hidden md:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/75 dark:bg-white/10 border border-line text-[11px] font-bold uppercase tracking-[0.08em] text-ink whitespace-nowrap">
              <FootprintMark className="w-3.5 h-3.5 text-brand-cta" />
              Newborn to 5 years &middot; Bangladesh
            </span>

            <h1 className="md:mt-4 font-display font-semibold text-[clamp(1.95rem,8.4vw,2.45rem)] md:text-[clamp(2.6rem,5.4vw,3.9rem)] leading-[1.06] md:leading-[1.04] tracking-[-0.025em] text-ink">
              Where Love <br className="hidden md:inline" />
              Begins.
            </h1>

            <p className="mt-2 md:mt-4 text-[0.92rem] md:text-[1.02rem] leading-snug md:leading-relaxed text-ink-soft max-w-[30ch] md:max-w-[36ch] mx-auto md:mx-0">
              Soft everyday essentials for calm mornings and gentle days.
            </p>

            <div className="mt-5 md:mt-7 grid grid-cols-[1.2fr_1fr] md:flex md:flex-wrap items-center gap-2.5 md:gap-3">
              <Link
                href="/shop"
                className="h-11 md:h-12 px-4 md:px-7 rounded-full bg-brand-cta text-brand-cta-ink font-semibold text-[13.5px] md:text-sm inline-flex items-center justify-center gap-1.5 md:gap-2 shadow-[var(--shadow-sm)] hover:bg-brand-cta-hover transition-colors whitespace-nowrap"
              >
                Shop now
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                href="/gift-box"
                className="h-11 md:h-12 px-4 md:px-5 rounded-full bg-white/75 dark:bg-white/10 border border-line text-ink font-semibold text-[13.5px] md:text-sm inline-flex items-center justify-center gap-1.5 md:gap-2 hover:bg-surface transition-colors whitespace-nowrap"
              >
                <Gift className="w-4 h-4 text-brand-cta shrink-0" />
                Gift box
              </Link>
            </div>
          </div>

          <div className="relative flex flex-col items-center md:items-end w-full">
            <span className="md:hidden mb-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/75 dark:bg-white/10 border border-line text-[10.5px] font-bold uppercase tracking-[0.07em] text-ink whitespace-nowrap">
              <FootprintMark className="w-3 h-3 text-brand-cta" />
              Newborn to 5 years
            </span>

            <div className="w-[188px] sm:w-[220px] md:w-full md:max-w-[370px] aspect-[4/4.35] md:aspect-[4/4.5] rounded-[999px_999px_22px_22px] md:rounded-[999px_999px_28px_28px] overflow-hidden bg-[#677db9] border-[4px] md:border-[6px] border-white/80 dark:border-white/10 shadow-[var(--shadow-md)]">
              <img
                src="/products/hero.jpg"
                alt="Twinkle bunny nursery vignette"
                className="w-full h-full object-cover art-img"
              />
            </div>

            {catalog.ok && floatItem && (
              <Link
                href={`/product/${floatItem.slug}`}
                className="hidden md:flex absolute bottom-5 -left-4 items-center gap-3 p-2 pr-4 rounded-2xl bg-surface border border-line shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-transform"
              >
                <img
                  src={floatItem.image}
                  alt={floatItem.name}
                  className="w-12 h-12 rounded-xl object-cover bg-soft art-img shrink-0"
                />
                <div className="leading-tight">
                  <p className="text-[13px] font-bold text-ink">{floatItem.name}</p>
                  <Price amount={floatItem.price} className="text-xs font-semibold text-mute mt-0.5" />
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 2. Living Growth Ruler */}
      <section className="mt-12 md:mt-16">
        <div className="flex items-end justify-between mb-4">
          <h2 className="font-display font-semibold text-2xl md:text-[1.75rem]">
            Shop by age
          </h2>
          <Link
            href="/grow"
            className="text-sm font-semibold text-brand-cta inline-flex items-center gap-1 hover:underline"
          >
            Grow With Me <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="rounded-3xl bg-surface border border-line p-4 sm:p-5 shadow-[var(--shadow-xs)]">
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar edge-fade pb-4 bg-[repeating-linear-gradient(to_right,var(--line-strong)_0_1.5px,transparent_1.5px_16px)] bg-[length:100%_9px] bg-bottom bg-no-repeat">
            {AGES.map((lbl, i) => (
              <Link
                key={lbl}
                href={`/shop?a=${i}`}
                className="flex-1 min-w-[104px] py-2.5 px-4 rounded-2xl bg-soft hover:bg-brand-soft border border-line text-center transition-all hover:-translate-y-0.5 shrink-0"
              >
                <span className="block text-sm font-bold text-ink">{lbl}</span>
                <span className="block text-[11px] font-medium text-mute mt-0.5">
                  {AGE_SUBS[i]}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2b. Care Guides Rail */}
      <section aria-label="Care guides" className="mt-7 md:mt-8">
        <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <h2 className="font-display font-semibold text-[1.15rem] sm:text-xl text-ink">
              Care guides
            </h2>
            <span className="hidden sm:inline text-xs text-mute">
              &middot; Quick parent routines
            </span>
          </div>
          <Link
            href="/care"
            className="pl-2 text-xs sm:text-sm font-semibold text-brand-cta inline-flex items-center gap-1 hover:underline shrink-0 whitespace-nowrap"
          >
            All guides <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex gap-2.5 overflow-x-auto no-scrollbar edge-fade pb-1 lg:grid lg:grid-cols-7 lg:overflow-visible lg:pb-0">
          {CARE_TOPICS.map((topic) => {
            const meta = CARE_GUIDE_ACCENT[topic.slug];
            return (
              <Link
                key={topic.slug}
                href={`/care/${topic.slug}`}
                className="group shrink-0 min-w-[134px] lg:min-w-0 px-3 lg:px-2.5 xl:px-3 py-2.5 rounded-2xl bg-surface border border-line hover:border-brand-cta/40 shadow-[var(--shadow-xs)] hover:-translate-y-0.5 transition-all flex items-center gap-2.5 lg:gap-2 xl:gap-2.5"
              >
                <span
                  className={`w-8 h-8 lg:w-7 lg:h-7 xl:w-8 xl:h-8 rounded-xl grid place-items-center shrink-0 ${meta.badge}`}
                >
                  <CareIcon name={topic.icon} className="w-4 h-4 lg:w-3.5 lg:h-3.5 xl:w-4 xl:h-4" />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-[13px] font-bold text-ink group-hover:text-brand-cta transition-colors whitespace-nowrap">
                    {topic.shortTitle}
                  </span>
                  <span className="block text-[11px] text-mute mt-0.5 whitespace-nowrap">
                    {meta.note}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Six Curated Aisles */}
      <section className="mt-14 md:mt-20">
        <div className="flex items-end justify-between mb-6">
          <h2 className="font-display font-semibold text-2xl md:text-[1.75rem]">
            Shop by aisle
          </h2>
          <Link
            href="/shop"
            className="text-sm font-semibold text-brand-cta inline-flex items-center gap-1 hover:underline"
          >
            All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-6 gap-3 md:gap-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              href={`/shop?c=${encodeURIComponent(cat.name)}`}
              className="group text-center"
            >
              <div className="aspect-[4/4.3] rounded-[999px_999px_18px_18px] overflow-hidden bg-soft border border-line transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[var(--shadow-sm)]">
                <img
                  src={liveCategoryCovers.get(cat.name) ?? cat.cover}
                  alt={cat.name}
                  loading="lazy"
                  className="w-full h-full object-cover art-img transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <span className="block mt-2.5 text-[13.5px] font-semibold text-ink group-hover:text-brand-cta transition-colors">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Live Featured Favorites (from D1) */}
      <section className="mt-14 md:mt-20">
        <div className="flex items-end justify-between mb-6">
          <h2 className="font-display font-semibold text-2xl md:text-[1.75rem]">
            Favorites
          </h2>
          <Link
            href="/shop"
            className="text-sm font-semibold text-brand-cta inline-flex items-center gap-1 hover:underline"
          >
            All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {!catalog.ok ? (
          <div className="rounded-3xl bg-surface border border-line p-8 text-center">
            <p className="font-semibold text-sm text-ink">
              Live catalog could not be loaded right now.
            </p>
            <p className="text-xs text-mute mt-1">
              We hide prices and stock rather than showing outdated information.
            </p>
            <Link
              href="/shop"
              className="mt-4 h-10 px-5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center"
            >
              Open shop
            </Link>
          </div>
        ) : favorites.length > 0 ? (
          <ProductGrid products={favorites} />
        ) : (
          <div className="rounded-3xl bg-surface border border-line p-8 text-center">
            <p className="text-sm text-mute">No featured essentials right now.</p>
            <Link
              href="/shop"
              className="mt-3 h-10 px-5 rounded-full bg-soft text-xs font-semibold inline-flex items-center"
            >
              Browse full catalog
            </Link>
          </div>
        )}
      </section>

      {/* 5. Signature Gift Box Spotlight */}
      <section className="mt-14 md:mt-20 overflow-hidden rounded-[2rem] bg-brand-soft border border-line px-5 py-8 sm:px-8 sm:py-10 md:px-12 md:py-12 grid md:grid-cols-[1.1fr_0.9fr] gap-7 md:gap-8 items-center">
        <div className="min-w-0 text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
            <DaisyMark className="w-4 h-4" /> Gift Box
          </span>
          <h2 className="mt-2.5 font-display font-semibold text-[1.75rem] sm:text-3xl md:text-[2.15rem] leading-tight">
            Curate a box of four
          </h2>
          <p className="mt-2.5 text-sm sm:text-[15.5px] leading-relaxed text-mute max-w-[34ch] mx-auto md:mx-0">
            Choose an age, pick up to four essentials, tie with ribbon, add a note.
          </p>
          <Link
            href="/gift-box"
            className="mt-5 md:mt-6 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center gap-2 hover:bg-brand-cta-hover transition-colors"
          >
            Build a box <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="min-w-0 flex items-center justify-center pt-1 pb-2 md:py-2">
          {giftStack.length > 0 ? (
            giftStack.map((p, idx) => (
              <div
                key={p.id}
                className={`shrink-0 w-[90px] sm:w-[116px] md:w-[128px] p-1.5 pb-3.5 rounded-2xl bg-surface border border-line shadow-[var(--shadow-md)] transition-transform ${
                  idx === 0
                    ? "-rotate-6 -mr-2 sm:-mr-3"
                    : idx === 1
                    ? "z-10 -translate-y-2 rotate-1 scale-105"
                    : "rotate-6 -ml-2 sm:-ml-3"
                }`}
              >
                <img
                  src={p.image}
                  alt={p.name}
                  loading="lazy"
                  className="w-full aspect-square rounded-xl object-cover bg-soft art-img"
                />
              </div>
            ))
          ) : (
            [0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`shrink-0 w-[90px] sm:w-[116px] md:w-[128px] p-1.5 pb-3.5 rounded-2xl bg-surface border border-line shadow-[var(--shadow-md)] ${
                  idx === 0
                    ? "-rotate-6 -mr-2 sm:-mr-3"
                    : idx === 1
                    ? "z-10 -translate-y-2 rotate-1 scale-105"
                    : "rotate-6 -ml-2 sm:-ml-3"
                }`}
              >
                <div className="w-full aspect-square rounded-xl bg-soft grid place-items-center text-brand-cta">
                  <Gift className="w-7 h-7 opacity-65" />
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 6. Quiet 3-Icon Promise Strip */}
      <section className="mt-14 md:mt-20 pt-8 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
            <Truck className="w-5 h-5" strokeWidth={1.75} />
          </span>
          <div className="text-sm">
            <p className="font-semibold">
              {settings.free_delivery_min <= 0 ? (
                "Free delivery"
              ) : (
                <>
                  Free from <Price amount={settings.free_delivery_min} />
                </>
              )}
            </p>
            <p className="text-xs text-mute">
              ৳{settings.delivery_fee_in} Dhaka · ৳{settings.delivery_fee_out} outside
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
            <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
          </span>
          <div className="text-sm">
            <p className="font-semibold">Cash on delivery</p>
            <p className="text-xs text-mute">No account required</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-cta grid place-items-center shrink-0">
            <RefreshCw className="w-5 h-5" strokeWidth={1.75} />
          </span>
          <div className="text-sm">
            <p className="font-semibold">7-day returns</p>
            <p className="text-xs text-mute">Unused items with tags</p>
          </div>
        </div>
      </section>
    </div>
  );
}
