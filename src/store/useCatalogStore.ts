"use client";

import { create } from "zustand";
import {
  getInStockSizesCount,
  getTotalStock,
  getVariantStock,
  matchAgeAppropriateSize,
  pickGiftBoxInitialSize,
  resolveBulkAddPlan,
  type CatalogProduct,
  type CatalogVariant,
} from "@/lib/catalog-utils";

export type { CatalogProduct, CatalogVariant };
export {
  getInStockSizesCount,
  getTotalStock,
  getVariantStock,
  matchAgeAppropriateSize,
  pickGiftBoxInitialSize,
  resolveBulkAddPlan,
};

export interface LiveSettings {
  free_delivery_min: number;
  delivery_fee_in: number;
  delivery_fee_out: number;
  whatsapp_number: string;
  shop_notice: string;
}

export const DEFAULT_LIVE_SETTINGS: LiveSettings = {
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
  error: string | null;
  hydrate: () => Promise<void>;
  refresh: () => Promise<void>;
  seedFromServer: (products: CatalogProduct[], settings?: LiveSettings) => void;
}

let inFlight: Promise<void> | null = null;

async function fetchCatalog(
  set: (partial: Partial<CatalogState>) => void
): Promise<void> {
  if (inFlight) return inFlight;
  set({ loading: true, error: null });
  inFlight = fetch("/api/products", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) {
        set({ error: "Could not load live prices and stock." });
        return;
      }
      const data = (await res.json()) as {
        products?: CatalogProduct[];
        settings?: LiveSettings;
      };
      if (!Array.isArray(data.products)) {
        set({ error: "Live catalog returned an unexpected format." });
        return;
      }
      set({
        products: data.products,
        settings: data.settings ?? DEFAULT_LIVE_SETTINGS,
        loaded: true,
        error: null,
      });
    })
    .catch(() => {
      set({ error: "Could not load live prices and stock." });
    })
    .finally(() => {
      set({ loading: false });
      inFlight = null;
    });
  return inFlight;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  products: [],
  settings: DEFAULT_LIVE_SETTINGS,
  loaded: false,
  loading: false,
  error: null,

  hydrate: async () => {
    if (get().loaded || inFlight) return inFlight ?? undefined;
    return fetchCatalog(set);
  },

  refresh: async () => fetchCatalog(set),

  seedFromServer: (products, settings) => {
    if (get().loaded) return;
    set({
      products,
      settings: settings ?? get().settings,
      loaded: true,
      loading: false,
      error: null,
    });
  },
}));

/**
 * Returns only live catalog items (never falls back to stale static bundles).
 */
export function getLiveProductById(id: number): CatalogProduct | undefined {
  return useCatalogStore.getState().products.find((p) => p.id === id);
}
