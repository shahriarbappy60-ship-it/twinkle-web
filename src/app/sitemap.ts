import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/data/products";
import { CARE_TOPICS } from "@/data/care";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["", "/shop", "/care", "/gift-box", "/grow", "/checklist", "/support", "/about", "/track", "/terms", "/privacy"].map(
    (route) => ({ url: `${SITE_URL}${route}`, lastModified: new Date() })
  );
  const careRoutes = CARE_TOPICS.map((t) => ({
    url: `${SITE_URL}/care/${t.slug}`,
    lastModified: new Date(),
  }));
  const products = PRODUCTS.map((p) => ({
    url: `${SITE_URL}/product/${p.slug}`,
    lastModified: new Date(),
  }));
  return [...routes, ...careRoutes, ...products];
}
