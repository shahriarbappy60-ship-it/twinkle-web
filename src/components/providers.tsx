"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "@/components/theme-provider";
import { MotionConfig } from "framer-motion";
import { useCatalogStore } from "@/store/useCatalogStore";

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrate = useCatalogStore((s) => s.hydrate);
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");

  useEffect(() => {
    if (!isAdmin) {
      void hydrate();
    }
  }, [hydrate, isAdmin]);

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeProvider>
  );
}
