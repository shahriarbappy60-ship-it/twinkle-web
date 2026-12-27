"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { useCatalogStore } from "@/store/useCatalogStore";
import { AdminSessionLockGuard } from "./layout/AdminSessionLockGuard";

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
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AdminSessionLockGuard />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeProvider>
  );
}
