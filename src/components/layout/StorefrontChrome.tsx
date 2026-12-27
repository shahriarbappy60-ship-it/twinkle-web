"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { MobileTabBar } from "./MobileTabBar";
import { ShopNoticeBar } from "./StoreMetaSlots";
import { BagDrawer } from "@/components/cart/BagDrawer";
import { SearchModal } from "@/components/search/SearchModal";
import { Toast } from "@/components/ui/Toast";

export function isAdminPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isPrintDocumentPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return /^\/order\/[^/]+\/invoice\/?$/.test(pathname);
}

export function StorefrontChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideChrome = isAdminPath(pathname) || isPrintDocumentPath(pathname);

  if (hideChrome) {
    return (
      <>
        <main id="main" className="flex-1">
          {children}
        </main>
        <Toast />
      </>
    );
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-brand-cta focus:text-brand-cta-ink"
      >
        Skip to content
      </a>
      <ShopNoticeBar />
      <Navbar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <MobileTabBar />
      <BagDrawer />
      <SearchModal />
      <Toast />
    </>
  );
}
