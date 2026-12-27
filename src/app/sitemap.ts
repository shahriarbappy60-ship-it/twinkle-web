import type { MetadataRoute } from "next";
import { CARE_TOPICS } from "@/data/care";
import { loadLiveSitemapProducts } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

const STATIC_LAST_MODIFIED = new Date("2026-12-27T00:00:00.000Z");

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
    "/terms",
    "/privacy",
  ].map((route) => ({ url: `${SITE_URL}${route}`, lastModified: STATIC_LAST_MODIFIED }));

  const careRoutes = CARE_TOPICS.map((t) => ({
    url: `${SITE_URL}/care/${t.slug}`,
    lastModified: STATIC_LAST_MODIFIED,
  }));

  const liveProducts = await loadLiveSitemapProducts();
  const productRoutes = liveProducts.ok
    ? liveProducts.items.map((p) => {
        const parsed = p.updatedAt ? new Date(p.updatedAt) : STATIC_LAST_MODIFIED;
        const lastModified = Number.isNaN(parsed.getTime()) ? STATIC_LAST_MODIFIED : parsed;
        return {
          url: `${SITE_URL}/product/${encodeURIComponent(p.slug)}`,
          lastModified,
        };
      })
    : [];

  return [...routes, ...careRoutes, ...productRoutes];
}
