function normalizeSiteUrl(raw: string | undefined): string {
  const candidate = (raw ?? "").trim().replace(/\/+$/, "");
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.protocol}//${parsed.host}${parsed.pathname.replace(/\/+$/, "")}`;
      }
    } catch {
      // Fall back safely when an invalid non-URL string is supplied in env
    }
  }
  return "https://twinklebaby.example";
}

export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export function isPlaceholderSiteUrl(url = SITE_URL): boolean {
  return url.includes("twinklebaby.example");
}

export function resolvePublicAssetUrl(src: string): string {
  const clean = (src ?? "").trim();
  if (!clean) return `${SITE_URL}/brand/twinkle-logo.jpg`;
  if (clean.startsWith("https://") || clean.startsWith("http://")) return clean;
  return `${SITE_URL}${clean.startsWith("/") ? clean : `/${clean}`}`;
}

export const SITE_NAME = "Twinkle";
export const SITE_TAGLINE = "Where Love Begins";
