import { Suspense } from "react";
import type { Metadata } from "next";
import { ShopClient } from "@/components/shop/ShopClient";

export const metadata: Metadata = {
  title: "Shop",
  description: "Everyday baby essentials from newborn to five years.",
};

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-12 text-mute text-sm">
          Loading shop...
        </div>
      }
    >
      <ShopClient />
    </Suspense>
  );
}
