"use client";

import { create } from "zustand";
import { PRODUCTS, type Product } from "@/data/products";
import type { PublicVariantDTO } from "@/lib/db";

export interface CatalogProduct extends Product {
  stock?: number;
  compareAtPrice?: number | null;
  variants?: PublicVariantDTO[];
}

export interface LiveSettings {
  free_delivery_min: number;
  delivery_fee_in: number;
  delivery_fee_out: number;
  whatsapp_number: string;
  shop_notice: string;
}

const DEFAULT_SETTINGS: LiveSettings = {
  free_delivery_min: 3000,
  delivery_fee_in: 60,
  delivery_fee_out: 120,
  whatsapp_number: "",
  shop_notice: "",
};

interface CatalogState {
  products: CatalogProduct[];
  settings: LiveSettings;
  loaded: boolean;
  loading: boolean;
  hydrate: () => Promise<void>;
  refresh: () => Promise<void>;
}

let inFlight: Promise<void> | null = null;

async function fetchCatalog(
  set: (partial: Partial<CatalogState>) => void
): Promise<void> {
  if (inFlight) return inFlight;
  set({ loading: true });
  inFlight = fetch("/api/products", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as {
        products?: CatalogProduct[];
        settings?: LiveSettings;
      };
      if (Array.isArray(data.products) && data.products.length > 0) {
        set({
          products: data.products,
          settings: data.settings ?? DEFAULT_SETTINGS,
          loaded: true,
        });
      }
    })
    .catch(() => {
      // Keep bundled fallback catalog silently when offline
    })
    .finally(() => {
      set({ loading: false });
      inFlight = null;
    });
  return inFlight;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  products: PRODUCTS,
  settings: DEFAULT_SETTINGS,
  loaded: false,
  loading: false,

  hydrate: async () => {
    if (get().loaded || inFlight) return inFlight ?? undefined;
    return fetchCatalog(set);
  },

  refresh: async () => fetchCatalog(set),
}));

export function getLiveProductById(id: number): CatalogProduct | undefined {
  const live = useCatalogStore.getState().products;
  return live.find((p) => p.id === id) ?? PRODUCTS.find((p) => p.id === id);
}

/**
 * Resolve available stock for a specific product + size.
 * Uses per-size variants when live D1 data is hydrated; falls back safely for static bundled catalog.
 */
export function getVariantStock(product: CatalogProduct, size?: string): number {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const cleanSize = (size ?? "").trim();
    const match =
      product.variants.find((v) => v.size === cleanSize) ??
      (cleanSize === "" && product.variants.length === 1 && product.variants[0].size === ""
        ? product.variants[0]
        : undefined);
    return match ? match.stock : 0;
  }
  return typeof product.stock === "number" ? product.stock : Infinity;
}
