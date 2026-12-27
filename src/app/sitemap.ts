import type { MetadataRoute } from "next";
import { CARE_TOPICS } from "@/data/care";
import { loadLiveSitemapProducts } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    "",
    "/shop",
    "/care",
    "/gift-box",
    "/grow",
    "/checklist",
    "/support",
    "/about",
    "/track",
    "/terms",
    "/privacy",
  ].map((route) => ({ url: `${SITE_URL}${route}`, lastModified: new Date() }));

  const careRoutes = CARE_TOPICS.map((t) => ({
    url: `${SITE_URL}/care/${t.slug}`,
    lastModified: new Date(),
  }));

  const liveProducts = await loadLiveSitemapProducts();
  const productRoutes = liveProducts.ok
    ? liveProducts.items.map((p) => ({
        url: `${SITE_URL}/product/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
      }))
    : [];

  return [...routes, ...careRoutes, ...productRoutes];
}
