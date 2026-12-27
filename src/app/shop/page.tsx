import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogSeeder } from "@/components/shop/CatalogSeeder";
import { ShopClient } from "@/components/shop/ShopClient";
import { loadLivePublicCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop",
  description: "Everyday baby essentials from newborn to five years.",
};

export default async function ShopPage() {
  const catalog = await loadLivePublicCatalog();

  return (
    <>
      {catalog.ok && (
        <CatalogSeeder products={catalog.products} settings={catalog.settings} />
      )}
      <Suspense
        fallback={
          <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-12 text-mute text-sm">
            Loading shop...
          </div>
        }
      >
        <ShopClient />
      </Suspense>
    </>
  );
}
