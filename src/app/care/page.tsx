import type { Metadata } from "next";
import { CareHubClient } from "@/components/care/CareHubClient";
import { CatalogSeeder } from "@/components/shop/CatalogSeeder";
import { loadLivePublicCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Care",
  description:
    "Calm, step-by-step baby care guides—safer sleep, bath time, diapering, dressing, play and safe outings—matched with essentials.",
};

export default async function CarePage() {
  const catalog = await loadLivePublicCatalog();
  return (
    <>
      {catalog.ok && (
        <CatalogSeeder products={catalog.products} settings={catalog.settings} />
      )}
      <CareHubClient />
    </>
  );
}
