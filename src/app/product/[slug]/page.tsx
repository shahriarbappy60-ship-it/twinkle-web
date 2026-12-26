import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductBySlug, PRODUCTS } from "@/data/products";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { JsonLd } from "@/components/ui/JsonLd";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = getProductBySlug(slug);
  if (!p) return { title: "Product" };
  return { title: p.name, description: p.description };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = [
    ...PRODUCTS.filter((x) => x.id !== product.id && x.category === product.category),
    ...PRODUCTS.filter(
      (x) =>
        x.id !== product.id &&
        x.category !== product.category &&
        x.minAge <= product.maxAge &&
        x.maxAge >= product.minAge
    ),
  ].slice(0, 4);

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-20 md:pb-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.description,
          image: [`${SITE_URL}${product.image}`],
          category: product.category,
          brand: { "@type": "Brand", name: SITE_NAME },
          offers: {
            "@type": "Offer",
            priceCurrency: "BDT",
            price: product.price,
            availability: "https://schema.org/InStock",
            url: `${SITE_URL}/product/${product.slug}`,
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
            { "@type": "ListItem", position: 3, name: product.name, item: `${SITE_URL}/product/${product.slug}` },
          ],
        }}
      />
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-ink">Shop</Link>
        <span>/</span>
        <span className="text-ink font-semibold">{product.name}</span>
      </nav>

      <ProductDetailClient product={product} />

      <section className="mt-16 md:mt-20">
        <h2 className="font-display font-semibold text-2xl mb-6">Goes well with</h2>
        <ProductGrid products={related} />
      </section>
    </div>
  );
}
