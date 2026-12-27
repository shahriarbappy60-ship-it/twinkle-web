"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

function isAdminRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function checkAndEnforceAdminLock(currentPathname: string): Promise<boolean> {
  if (isAdminRoute(currentPathname)) return false;
  try {
    const res = await fetch("/api/admin/session", { cache: "no-store" });
    if (!res.ok) return false;
    const data = (await res.json()) as { locked?: boolean };
    if (data.locked === true) {
      window.location.replace("/admin");
      return true;
    }
  } catch {
    // Ignore transient offline error; invalid/unreachable checks do not lock
  }
  return false;
}

/**
 * Enforces the admin session lock across client-side navigations, browser Back/Forward
 * (popstate), bfcache restores (pageshow), and tab switches while signed in as admin.
 */
export function AdminSessionLockGuard() {
  const pathname = usePathname();

  useEffect(() => {
    const enforceIfStorefront = () => {
      const activePath =
        typeof window !== "undefined" ? window.location.pathname : pathname;
      if (!isAdminRoute(activePath)) {
        void checkAndEnforceAdminLock(activePath);
      }
    };

    enforceIfStorefront();

    const onPageShow = () => enforceIfStorefront();
    const onPopState = () => enforceIfStorefront();
    const onFocus = () => enforceIfStorefront();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") enforceIfStorefront();
    };

    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  return null;
}
