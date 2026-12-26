"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CatalogProduct } from "@/store/useCatalogStore";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";

function DynamicProductView() {
  const params = useSearchParams();
  const slug = params.get("slug")?.trim() || "";
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  useEffect(() => {
    if (!slug) {
      setState("missing");
      return;
    }
    setState("loading");
    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) {
          setState("missing");
          return;
        }
        const data = (await res.json()) as { product?: CatalogProduct };
        if (!data.product) {
          setState("missing");
          return;
        }
        setProduct(data.product);
        setState("ok");
      })
      .catch(() => setState("missing"));
  }, [slug]);

  if (state === "loading") {
    return (
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-16 pb-20 text-center text-sm text-mute">
        Loading product...
      </div>
    );
  }

  if (state === "missing" || !product) {
    return (
      <div className="max-w-[520px] mx-auto px-4 pt-16 pb-20 text-center">
        <h1 className="font-display font-semibold text-2xl">Product not found</h1>
        <p className="text-sm text-mute mt-2">
          This item may have been removed or hidden.
        </p>
        <Link
          href="/shop"
          className="mt-5 h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
        >
          Back to shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-6 pb-20 md:pb-8">
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-ink">Shop</Link>
        <span>/</span>
        <span className="text-ink font-semibold">{product.name}</span>
      </nav>
      <ProductDetailClient product={product} />
    </div>
  );
}

export default function ProductViewPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-16 pb-20 text-center text-sm text-mute">
          Loading product...
        </div>
      }
    >
      <DynamicProductView />
    </Suspense>
  );
}
