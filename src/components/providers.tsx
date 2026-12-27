"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "@/components/theme-provider";
import { ScrollRestorationManager } from "@/components/layout/ScrollRestorationManager";
import { MotionConfig } from "framer-motion";
import { useCatalogStore } from "@/store/useCatalogStore";
import { useTwinkleStore } from "@/store/useTwinkleStore";

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrate = useCatalogStore((s) => s.hydrate);
  const catalogLoaded = useCatalogStore((s) => s.loaded);
  const catalogProducts = useCatalogStore((s) => s.products);
  const reconcileWithCatalog = useTwinkleStore((s) => s.reconcileWithCatalog);
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");

  useEffect(() => {
    if (!isAdmin) {
      void hydrate();
    }
  }, [hydrate, isAdmin]);

  useEffect(() => {
    if (catalogLoaded && !isAdmin) {
      reconcileWithCatalog(catalogProducts);
    }
  }, [catalogLoaded, catalogProducts, isAdmin, reconcileWithCatalog]);

  return (
    <ThemeProvider>
      <ScrollRestorationManager />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeProvider>
  );
}
