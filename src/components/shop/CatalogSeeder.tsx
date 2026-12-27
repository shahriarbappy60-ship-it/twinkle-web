"use client";

import { useEffect } from "react";
import type { CatalogProduct } from "@/lib/catalog-utils";
import { useCatalogStore, type LiveSettings } from "@/store/useCatalogStore";

export function CatalogSeeder({
  products,
  settings,
}: {
  products: CatalogProduct[];
  settings: LiveSettings;
}) {
  const seedFromServer = useCatalogStore((s) => s.seedFromServer);

  useEffect(() => {
    seedFromServer(products, settings);
  }, [products, settings, seedFromServer]);

  return null;
}
