import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CARE_TOPICS, getCareTopic } from "@/data/care";
import { CareDetailClient } from "@/components/care/CareDetailClient";
import { CatalogSeeder } from "@/components/shop/CatalogSeeder";
import { JsonLd } from "@/components/ui/JsonLd";
import { loadLivePublicCatalog } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}): Promise<Metadata> {
  const { topic: slug } = await params;
  const topic = getCareTopic(slug);
  if (!topic) return { title: "Care" };
  return {
    title: `${topic.title} — Care`,
    description: topic.subtitle,
  };
}

export default async function CareTopicPage({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic: slug } = await params;
  const idx = CARE_TOPICS.findIndex((t) => t.slug === slug);
  if (idx === -1) notFound();

  const topic = CARE_TOPICS[idx];
  const prevTopic = idx > 0 ? CARE_TOPICS[idx - 1] : null;
  const nextTopic = idx < CARE_TOPICS.length - 1 ? CARE_TOPICS[idx + 1] : null;

  const catalog = await loadLivePublicCatalog();

  return (
    <>
      {catalog.ok && (
        <CatalogSeeder products={catalog.products} settings={catalog.settings} />
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Care", item: `${SITE_URL}/care` },
            {
              "@type": "ListItem",
              position: 3,
              name: topic.title,
              item: `${SITE_URL}/care/${topic.slug}`,
            },
          ],
        }}
      />
      <Suspense
        fallback={
          <div className="max-w-[1120px] mx-auto px-4 md:px-6 pt-12 text-mute text-sm">
            Loading guide...
          </div>
        }
      >
        <CareDetailClient
          topic={topic}
          prevTopic={prevTopic}
          nextTopic={nextTopic}
          initialCatalog={catalog}
        />
      </Suspense>
    </>
  );
}
