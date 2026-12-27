import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { JsonLd } from "@/components/ui/JsonLd";
import { getTotalStock } from "@/lib/catalog-utils";
import { loadLivePublicProductBySlug } from "@/lib/db";
import { resolvePublicAssetUrl, SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { ok, product } = await loadLivePublicProductBySlug(decodeURIComponent(slug));
  if (!ok || !product) return { title: "Product" };
  const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
  const imageUrl = resolvePublicAssetUrl(product.image);
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: productUrl },
    openGraph: {
      title: product.name,
      description: product.description,
      url: productUrl,
      type: "website",
      images: [imageUrl],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadLivePublicProductBySlug(decodeURIComponent(slug));

  if (!result.ok) {
    return (
      <div className="max-w-[540px] mx-auto px-4 pt-16 pb-20 text-center">
        <div className="rounded-3xl bg-surface border border-line p-8 shadow-[var(--shadow-xs)]">
          <h1 className="font-display font-semibold text-2xl">
            Live product details unavailable
          </h1>
          <p className="text-sm text-mute mt-2">
            Could not load current prices and stock from the store database. Please try again.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href={`/product/${encodeURIComponent(slug)}`}
              className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
            >
              Retry
            </Link>
            <Link
              href="/shop"
              className="h-11 px-6 rounded-full bg-soft text-sm font-semibold inline-flex items-center"
            >
              Back to shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const product = result.product;
  if (!product) notFound();

  const totalStock = getTotalStock(product);

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-20 md:pb-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.description,
          image: [resolvePublicAssetUrl(product.image)],
          category: product.category,
          brand: { "@type": "Brand", name: SITE_NAME },
          offers: {
            "@type": "Offer",
            priceCurrency: "BDT",
            price: product.price,
            availability:
              totalStock > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            url: `${SITE_URL}/product/${encodeURIComponent(product.slug)}`,
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE_URL}/shop` },
            {
              "@type": "ListItem",
              position: 3,
              name: product.name,
              item: `${SITE_URL}/product/${encodeURIComponent(product.slug)}`,
            },
          ],
        }}
      />
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-ink">
          Shop
        </Link>
        <span>/</span>
        <span className="text-ink font-semibold">{product.name}</span>
      </nav>

      <ProductDetailClient product={product} initialSettings={result.settings} />

      {result.related.length > 0 && (
        <section className="mt-16 md:mt-20">
          <h2 className="font-display font-semibold text-2xl mb-6">Goes well with</h2>
          <ProductGrid products={result.related} />
        </section>
      )}
    </div>
  );
}
