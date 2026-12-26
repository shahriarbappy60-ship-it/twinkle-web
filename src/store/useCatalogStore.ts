"use client";

import { create } from "zustand";
import { PRODUCTS, type Product } from "@/data/products";

export interface CatalogProduct extends Product {
  stock?: number;
  compareAtPrice?: number | null;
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
}

let inFlight: Promise<void> | null = null;

export const useCatalogStore = create<CatalogState>((set, get) => ({
  products: PRODUCTS,
  settings: DEFAULT_SETTINGS,
  loaded: false,
  loading: false,

  hydrate: async () => {
    if (get().loaded || inFlight) return inFlight ?? undefined;
    set({ loading: true });
    inFlight = fetch("/api/products")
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
  },
}));

export function getLiveProductById(id: number): CatalogProduct | undefined {
  const live = useCatalogStore.getState().products;
  return live.find((p) => p.id === id) ?? PRODUCTS.find((p) => p.id === id);
}
