import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, verifySessionToken } from "./lib/session-token";

const STATIC_PREFIXES = ["/_next/", "/brand/", "/payments/", "/products/"];
const STATIC_FILES = new Set([
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  "/robots.txt",
  "/sitemap.xml",
]);
const STATIC_EXT_RE =
  /\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js|mjs|json|map|txt|xml|woff2?|ttf|eot|webmanifest)$/i;

export function shouldSkipAdminLock(pathname: string): boolean {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname === "/api" || pathname.startsWith("/api/")) return true;
  if (STATIC_FILES.has(pathname)) return true;
  if (STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  if (STATIC_EXT_RE.test(pathname)) return true;
  return false;
}

export function buildAdminRedirectUrl(req: NextRequest): URL {
  const reqUrl = new URL(req.url);
  const rawHost =
    req.headers?.get("x-forwarded-host") ?? req.headers?.get("host");
  const rawProto = req.headers?.get("x-forwarded-proto");
  if (rawHost) {
    const host = rawHost.split(",")[0]?.trim();
    const protoCandidate = (
      rawProto?.split(",")[0]?.trim() || reqUrl.protocol.replace(":", "")
    ).toLowerCase();
    const proto =
      protoCandidate === "https" || protoCandidate === "http"
        ? protoCandidate
        : "https";
    if (host) {
      try {
        return new URL("/admin", `${proto}://${host}`);
      } catch {
        // Fall back to request URL origin when host header is malformed
      }
    }
  }
  return new URL("/admin", req.url);
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl?.pathname ?? new URL(req.url).pathname;
  if (shouldSkipAdminLock(pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (await verifySessionToken(token)) {
    const res = NextResponse.redirect(buildAdminRedirectUrl(req), 307);
    res.headers.set("Cache-Control", "no-store, must-revalidate");
    res.headers.set("Vary", "Cookie");
    return res;
  }

  const res = NextResponse.next();
  res.headers.set("Cache-Control", "private, no-store, must-revalidate");
  res.headers.set("Vary", "Cookie");
  return res;
}

export const config = {
  matcher: [
    "/((?!api(?:/|$)|_next(?:/|$)|admin(?:/|$)|brand(?:/|$)|payments(?:/|$)|products(?:/|$)|favicon\\.ico$|icon\\.png$|apple-icon\\.png$|robots\\.txt$|sitemap\\.xml$|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js|mjs|json|map|txt|xml|woff2?|ttf|eot|webmanifest)$).*)",
  ],
};
