"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "twinkle_scroll_v1";
const MAX_ENTRIES = 60;
const RESTORE_TIMEOUT_MS = 1400;

function readStore(): Map<string, number> {
  const map = new Map<string, number>();
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return map;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
        map.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

function writeStore(map: Map<string, number>) {
  try {
    while (map.size > MAX_ENTRIES) {
      const oldestKey = map.keys().next().value;
      if (oldestKey === undefined) break;
      map.delete(oldestKey);
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(map)));
  } catch {
    // ignore quota / privacy-mode errors
  }
}

function getLocationKey(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function scrollInstant(y: number) {
  window.scrollTo({ top: y, left: 0, behavior: "instant" });
}

/**
 * Restores exact scroll position on browser Back/Forward (including pages whose
 * content loads asynchronously from /api/products or /api/admin/*).
 */
export function ScrollRestorationManager() {
  const pathname = usePathname();
  const positionsRef = useRef<Map<string, number>>(new Map());
  const currentKeyRef = useRef<string>("");
  const prevPathnameRef = useRef<string>("");
  const isPopRef = useRef(false);
  const cancelRestoreRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    positionsRef.current = readStore();
    currentKeyRef.current = getLocationKey();
    prevPathnameRef.current = window.location.pathname;

    const prevRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    let rafId: number | null = null;
    const saveCurrent = () => {
      if (isPopRef.current || cancelRestoreRef.current) return;
      const key = getLocationKey();
      if (!key) return;
      currentKeyRef.current = key;
      const y = Math.max(0, Math.round(window.scrollY));
      positionsRef.current.delete(key);
      positionsRef.current.set(key, y);
      writeStore(positionsRef.current);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        saveCurrent();
      });
    };

    const onClickCapture = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#")) return;
      saveCurrent();
    };

    const onPopState = () => {
      // Mark popstate immediately so scroll clamping cannot overwrite the target position
      isPopRef.current = true;
      cancelRestoreRef.current?.();
    };

    const onPageHide = () => {
      saveCurrent();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPopState);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("click", onClickCapture, true);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      cancelRestoreRef.current?.();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("click", onClickCapture, true);
      window.history.scrollRestoration = prevRestoration;
    };
  }, []);

  useEffect(() => {
    const nextKey = getLocationKey();
    const prevPath = prevPathnameRef.current;
    const isPop = isPopRef.current;
    isPopRef.current = false;

    cancelRestoreRef.current?.();
    cancelRestoreRef.current = null;

    currentKeyRef.current = nextKey;
    prevPathnameRef.current = pathname;

    if (isPop) {
      const targetY = positionsRef.current.get(nextKey) ?? 0;
      if (targetY <= 0) {
        scrollInstant(0);
        return;
      }

      let stopped = false;
      let observer: ResizeObserver | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let retryRaf: number | null = null;

      const stop = () => {
        if (stopped) return;
        stopped = true;
        if (observer) observer.disconnect();
        if (timer) clearTimeout(timer);
        if (retryRaf !== null) cancelAnimationFrame(retryRaf);
        window.removeEventListener("wheel", stop);
        window.removeEventListener("touchmove", stop);
        window.removeEventListener("pointerdown", stop);
        window.removeEventListener("keydown", onKeyCancel);
        if (cancelRestoreRef.current === stop) cancelRestoreRef.current = null;
      };

      const onKeyCancel = (e: KeyboardEvent) => {
        if (
          e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "PageUp" ||
          e.key === "PageDown" ||
          e.key === "Home" ||
          e.key === "End" ||
          e.key === " "
        ) {
          stop();
        }
      };

      const attempt = () => {
        if (stopped) return;
        const maxScrollable = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        scrollInstant(Math.min(targetY, maxScrollable));
        if (maxScrollable >= targetY && Math.abs(window.scrollY - targetY) <= 2) {
          stop();
        }
      };

      attempt();
      retryRaf = requestAnimationFrame(() => {
        attempt();
        retryRaf = requestAnimationFrame(attempt);
      });

      if (typeof ResizeObserver !== "undefined" && document.body) {
        observer = new ResizeObserver(() => attempt());
        observer.observe(document.body);
      }

      timer = setTimeout(stop, RESTORE_TIMEOUT_MS);
      window.addEventListener("wheel", stop, { passive: true });
      window.addEventListener("touchmove", stop, { passive: true });
      window.addEventListener("pointerdown", stop, { passive: true });
      window.addEventListener("keydown", onKeyCancel);
      cancelRestoreRef.current = stop;
      return;
    }

    // Forward navigation to a different page: start cleanly at the top (unless hash target)
    if (prevPath && prevPath !== pathname && !window.location.hash) {
      scrollInstant(0);
    }
  }, [pathname]);

  return null;
}
