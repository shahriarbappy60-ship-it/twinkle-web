"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RibbonId } from "@/data/products";
import type { GiftRibbon } from "@/lib/cms-validation";
import {
  getTotalStock,
  getVariantStock,
  isGiftBoxEligible,
  pickGiftBoxInitialSize,
  type CatalogProduct,
} from "@/lib/catalog-utils";
import { getLiveProductById, useCatalogStore } from "./useCatalogStore";

export interface CartEntry {
  key: string;
  id: number;
  size: string;
  isGift: boolean;
  qty: number;
}

export interface OrderRecord {
  no: string;
  invoiceNo?: string;
  accessToken?: string;
  status?: string;
  paymentStatus?: string;
  returnStatus?: string;
  phone: string;
  name: string;
  addr?: string;
  area: "in" | "out";
  pay: string;
  sub: number;
  delivery: number;
  total: number;
  giftRibbon?: GiftRibbon;
  giftNote: string;
  date: string;
  items: {
    id: number;
    name: string;
    size: string;
    qty: number;
    price: number;
    isGift?: boolean;
  }[];
}

export interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface GiftDraft {
  step: 0 | 1;
  age: number | null;
  ids: number[];
  selectedSizes: Record<number, string>;
  ribbon: RibbonId;
  note: string;
}

interface TwinkleState {
  cart: Record<string, number>;
  wish: number[];
  orders: OrderRecord[];
  dob: string;
  gift: GiftDraft;
  giftRibbonCart: GiftRibbon;
  giftNoteCart: string;
  hospitalTicks: number[];
  careTicks: Record<string, number[]>;

  // ephemeral UI
  drawerOpen: boolean;
  searchOpen: boolean;
  toast: ToastState | null;

  // actions
  setDrawerOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  showToast: (toast: ToastState | null) => void;

  addToCart: (
    id: number,
    size?: string,
    openDrawer?: boolean,
    liveOverride?: CatalogProduct
  ) => boolean;
  incrementKey: (key: string) => void;
  decrementKey: (key: string) => void;
  removeKey: (key: string) => void;

  toggleWish: (id: number, liveOverride?: CatalogProduct) => void;
  setDob: (dob: string) => void;

  setGiftAge: (age: number) => void;
  resetGiftStep: () => void;
  toggleGiftItem: (id: number) => void;
  setGiftItemSize: (id: number, size: string) => void;
  setGiftRibbon: (ribbon: RibbonId) => void;
  setGiftNote: (note: string) => void;
  commitGiftBox: () => number;

  toggleHospitalTick: (id: number) => void;
  addResolvedBulkItems: (
    items: { product: CatalogProduct; size: string }[],
    summaryMessage?: string
  ) => number;

  toggleCareStep: (slug: string, idx: number) => void;
  resetCareSteps: (slug: string) => void;

  reconcileWithCatalog: (products: CatalogProduct[]) => void;
  recordOrder: (order: OrderRecord) => void;
}

export function makeCartKey(id: number, size = "", isGift = false): string {
  if (isGift) return `gift::${id}::${size}`;
  return size ? `${id}::${size}` : String(id);
}

export function parseCartKey(key: string): { id: number; size: string; isGift: boolean } {
  if (key.startsWith("gift::")) {
    const rest = key.slice(6);
    const sep = rest.indexOf("::");
    if (sep === -1) return { id: Number(rest), size: "", isGift: true };
    return { id: Number(rest.slice(0, sep)), size: rest.slice(sep + 2), isGift: true };
  }
  const sep = key.indexOf("::");
  if (sep === -1) return { id: Number(key), size: "", isGift: false };
  return { id: Number(key.slice(0, sep)), size: key.slice(sep + 2), isGift: false };
}

export function hasGiftItemsInCart(cart: Record<string, number>): boolean {
  return Object.entries(cart).some(([k, qty]) => qty > 0 && parseCartKey(k).isGift);
}

function getCombinedVariantQty(cart: Record<string, number>, id: number, size: string): number {
  let total = 0;
  for (const [k, qty] of Object.entries(cart)) {
    if (qty <= 0) continue;
    const parsed = parseCartKey(k);
    if (parsed.id === id && parsed.size === size) {
      total += qty;
    }
  }
  return total;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useTwinkleStore = create<TwinkleState>()(
  persist(
    (set, get) => ({
      cart: {},
      wish: [],
      orders: [],
      dob: "",
      gift: { step: 0, age: null, ids: [], selectedSizes: {}, ribbon: "indigo", note: "" },
      giftRibbonCart: "",
      giftNoteCart: "",
      hospitalTicks: [1, 2, 26, 5, 17, 18, 12, 7, 19, 8, 15],
      careTicks: {},

      drawerOpen: false,
      searchOpen: false,
      toast: null,

      setDrawerOpen: (open) => set({ drawerOpen: open, ...(open ? { searchOpen: false } : {}) }),
      setSearchOpen: (open) => set({ searchOpen: open, ...(open ? { drawerOpen: false } : {}) }),
      showToast: (toast) => {
        if (toastTimer) clearTimeout(toastTimer);
        set({ toast });
        if (toast) {
          toastTimer = setTimeout(() => {
            set({ toast: null });
          }, toast.actionLabel ? 3600 : 2100);
        }
      },

      addToCart: (id, size, openDrawer = false, liveOverride) => {
        const p = getLiveProductById(id) ?? liveOverride;
        if (!p) {
          get().showToast({ message: "Live price and stock unavailable" });
          return false;
        }

        const reqSize = (size ?? "").trim();
        let chosenSize = "";

        if (p.sizes.length === 0) {
          chosenSize = "";
        } else if (p.sizes.length === 1) {
          if (reqSize && reqSize !== p.sizes[0]) {
            get().showToast({ message: "Please select a valid size" });
            return false;
          }
          chosenSize = p.sizes[0];
        } else {
          // Multi-size product: NEVER substitute silently
          if (!reqSize || !p.sizes.includes(reqSize)) {
            get().showToast({ message: `Choose a size for ${p.name}` });
            return false;
          }
          chosenSize = reqSize;
        }

        const available = getVariantStock(p, chosenSize);
        if (available <= 0) {
          const label = chosenSize ? `${p.name} (${chosenSize})` : p.name;
          get().showToast({ message: `${label} is sold out` });
          return false;
        }

        const key = makeCartKey(id, chosenSize, false);
        const cur = get().cart[key] || 0;
        const combined = getCombinedVariantQty(get().cart, id, chosenSize);

        if (cur >= 10 || combined >= 10) {
          get().showToast({ message: "Maximum 10 per item" });
          return false;
        }
        if (combined >= available) {
          get().showToast({ message: `Only ${available} left in stock` });
          return false;
        }

        set((s) => ({
          cart: { ...s.cart, [key]: cur + 1 },
          ...(openDrawer ? { drawerOpen: true, searchOpen: false } : {}),
        }));
        if (!openDrawer) {
          const suffix = chosenSize ? ` (${chosenSize})` : "";
          get().showToast({
            message: `Added ${p.name}${suffix}`,
            actionLabel: "View bag",
            onAction: () => get().setDrawerOpen(true),
          });
        }
        return true;
      },

      incrementKey: (key) => {
        const cur = get().cart[key] || 0;
        const { id, size } = parseCartKey(key);
        const combined = getCombinedVariantQty(get().cart, id, size);
        if (cur >= 10 || combined >= 10) {
          get().showToast({ message: "Maximum 10 per item" });
          return;
        }
        const p = getLiveProductById(id);
        if (!p) {
          get().showToast({ message: "Live stock could not be verified" });
          return;
        }
        const available = getVariantStock(p, size);
        if (available <= 0) {
          get().showToast({ message: `${p.name} is sold out` });
          return;
        }
        if (combined >= available) {
          get().showToast({ message: `Only ${available} left in stock` });
          return;
        }
        set((s) => ({ cart: { ...s.cart, [key]: cur + 1 } }));
      },

      decrementKey: (key) => {
        const cur = get().cart[key] || 0;
        if (cur <= 0) return;
        const { id, size } = parseCartKey(key);
        const p = getLiveProductById(id);
        if (cur === 1) {
          const prevRibbon = get().giftRibbonCart;
          const prevNote = get().giftNoteCart;
          const next = { ...get().cart };
          delete next[key];
          const stillHasGift = hasGiftItemsInCart(next);
          set({
            cart: next,
            ...(stillHasGift ? {} : { giftRibbonCart: "", giftNoteCart: "" }),
          });
          get().showToast({
            message: p ? `Removed ${p.name}` : "Removed item",
            actionLabel: "Undo",
            onAction: () => {
              const live = getLiveProductById(id);
              if (live && getCombinedVariantQty(get().cart, id, size) >= getVariantStock(live, size)) {
                return;
              }
              set((s) => ({
                cart: { ...s.cart, [key]: 1 },
                ...(prevRibbon && !s.giftRibbonCart ? { giftRibbonCart: prevRibbon } : {}),
                ...(prevNote && !s.giftNoteCart ? { giftNoteCart: prevNote } : {}),
              }));
            },
          });
        } else {
          set((s) => ({ cart: { ...s.cart, [key]: cur - 1 } }));
        }
      },

      removeKey: (key) => {
        const prevQty = get().cart[key];
        if (!prevQty) return;
        const { id, size } = parseCartKey(key);
        const p = getLiveProductById(id);
        const prevRibbon = get().giftRibbonCart;
        const prevNote = get().giftNoteCart;
        const next = { ...get().cart };
        delete next[key];
        const stillHasGift = hasGiftItemsInCart(next);
        set({
          cart: next,
          ...(stillHasGift ? {} : { giftRibbonCart: "", giftNoteCart: "" }),
        });
        get().showToast({
          message: p ? `Removed ${p.name}` : "Removed item",
          actionLabel: "Undo",
          onAction: () => {
            const live = getLiveProductById(id);
            const curComb = getCombinedVariantQty(get().cart, id, size);
            const restoreQty = live
              ? Math.min(prevQty, Math.max(0, getVariantStock(live, size) - curComb))
              : prevQty;
            if (restoreQty <= 0) return;
            set((s) => ({
              cart: { ...s.cart, [key]: restoreQty },
              ...(prevRibbon && !s.giftRibbonCart ? { giftRibbonCart: prevRibbon } : {}),
              ...(prevNote && !s.giftNoteCart ? { giftNoteCart: prevNote } : {}),
            }));
          },
        });
      },

      toggleWish: (id, liveOverride) => {
        const exists = get().wish.includes(id);
        if (!exists && !(getLiveProductById(id) ?? liveOverride)) return;
        set((s) => ({
          wish: exists ? s.wish.filter((x) => x !== id) : [...s.wish, id],
        }));
        get().showToast({ message: exists ? "Removed from saved" : "Saved" });
      },

      setDob: (dob) => set({ dob }),

      setGiftAge: (age) =>
        set((s) => ({
          gift: { ...s.gift, step: 1, age, ids: [], selectedSizes: {} },
        })),

      resetGiftStep: () => set((s) => ({ gift: { ...s.gift, step: 0 } })),

      toggleGiftItem: (id) => {
        const { ids, selectedSizes, age } = get().gift;
        if (ids.includes(id)) {
          const nextSizes = { ...selectedSizes };
          delete nextSizes[id];
          set((s) => ({
            gift: {
              ...s.gift,
              ids: ids.filter((x) => x !== id),
              selectedSizes: nextSizes,
            },
          }));
          return;
        }
        const liveIds = ids.filter((x) => {
          const prod = getLiveProductById(x);
          return prod && isGiftBoxEligible(prod);
        });
        if (liveIds.length >= 4) {
          get().showToast({ message: "Maximum 4 items per box" });
          return;
        }
        const p = getLiveProductById(id);
        if (!p || !isGiftBoxEligible(p) || getTotalStock(p) <= 0) {
          get().showToast({
            message: !p
              ? "Item unavailable"
              : !isGiftBoxEligible(p)
                ? `${p.name} cannot be added to a Gift Box`
                : `${p.name} is sold out`,
          });
          return;
        }
        const nextSizes = { ...selectedSizes };
        const initialSize = age !== null ? pickGiftBoxInitialSize(p, age) : null;
        if (initialSize !== null) {
          nextSizes[id] = initialSize;
        }
        set((s) => ({
          gift: { ...s.gift, ids: [...liveIds, id], selectedSizes: nextSizes },
        }));
      },

      setGiftItemSize: (id, size) =>
        set((s) => ({
          gift: {
            ...s.gift,
            selectedSizes: { ...s.gift.selectedSizes, [id]: size },
          },
        })),

      setGiftRibbon: (ribbon) => set((s) => ({ gift: { ...s.gift, ribbon } })),

      setGiftNote: (note) => set((s) => ({ gift: { ...s.gift, note: note.slice(0, 120) } })),

      commitGiftBox: () => {
        const { ids, selectedSizes, note, ribbon } = get().gift;
        if (!ids.length) return 0;

        const nextCart = { ...get().cart };
        const planned: { key: string; qty: number; product: CatalogProduct; size: string }[] = [];

        for (const id of ids) {
          const p = getLiveProductById(id);
          if (!p) {
            get().showToast({ message: "An item in your gift box is no longer available." });
            return 0;
          }
          if (!isGiftBoxEligible(p)) {
            get().showToast({ message: `${p.name} is not eligible for Gift Box wrapping.` });
            return 0;
          }
          let chosenSize = "";
          if (p.sizes.length > 0) {
            const explicit = selectedSizes[id];
            if (!explicit || !p.sizes.includes(explicit)) {
              get().showToast({ message: `Choose a size for ${p.name}` });
              return 0;
            }
            chosenSize = explicit;
          }
          const available = getVariantStock(p, chosenSize);
          if (available <= 0) {
            const label = chosenSize ? `${p.name} (${chosenSize})` : p.name;
            get().showToast({ message: `${label} is sold out` });
            return 0;
          }
          const key = makeCartKey(id, chosenSize, true);
          const curLine = nextCart[key] || 0;
          const combined = getCombinedVariantQty(nextCart, id, chosenSize);
          if (curLine >= 10 || combined >= 10) {
            get().showToast({ message: "Maximum 10 per item" });
            return 0;
          }
          if (combined >= available) {
            get().showToast({
              message: `Only ${available} left for ${p.name}${chosenSize ? ` (${chosenSize})` : ""}`,
            });
            return 0;
          }
          planned.push({ key, qty: curLine + 1, product: p, size: chosenSize });
          nextCart[key] = curLine + 1;
        }

        const cleanNote = note.trim();
        set({
          cart: nextCart,
          giftRibbonCart: ribbon,
          giftNoteCart: cleanNote,
          gift: { step: 0, age: null, ids: [], selectedSizes: {}, ribbon, note: "" },
          drawerOpen: true,
        });
        get().showToast({ message: `Added ${planned.length}-item gift box` });
        return planned.length;
      },

      toggleHospitalTick: (id) => {
        set((s) => ({
          hospitalTicks: s.hospitalTicks.includes(id)
            ? s.hospitalTicks.filter((x) => x !== id)
            : [...s.hospitalTicks, id],
        }));
      },

      addResolvedBulkItems: (items, summaryMessage) => {
        if (!items.length) return 0;
        const nextCart = { ...get().cart };
        let addedCount = 0;

        for (const { product, size } of items) {
          const available = getVariantStock(product, size);
          if (available <= 0) continue;
          const key = makeCartKey(product.id, size, false);
          const cur = nextCart[key] || 0;
          const combined = getCombinedVariantQty(nextCart, product.id, size);
          if (cur >= 10 || combined >= available) continue;
          nextCart[key] = cur + 1;
          addedCount += 1;
        }

        if (addedCount > 0) {
          set({ cart: nextCart, drawerOpen: true });
        }
        if (summaryMessage) {
          get().showToast({ message: summaryMessage });
        } else if (addedCount > 0) {
          get().showToast({ message: `Added ${addedCount} items` });
        }
        return addedCount;
      },

      toggleCareStep: (slug, idx) => {
        set((s) => {
          const cur = s.careTicks[slug] || [];
          const next = cur.includes(idx)
            ? cur.filter((x) => x !== idx)
            : [...cur, idx];
          return { careTicks: { ...s.careTicks, [slug]: next } };
        });
      },

      resetCareSteps: (slug) => {
        set((s) => ({ careTicks: { ...s.careTicks, [slug]: [] } }));
      },

      reconcileWithCatalog: (products) => {
        if (products.length === 0) return;
        const map = new Map(products.map((p) => [p.id, p]));
        const s = get();
        let cartChanged = false;
        const nextCart: Record<string, number> = {};
        for (const [k, qty] of Object.entries(s.cart)) {
          const { id } = parseCartKey(k);
          if (map.has(id) && qty > 0) {
            nextCart[k] = qty;
          } else {
            cartChanged = true;
          }
        }
        const nextWish = s.wish.filter((id) => map.has(id));
        const wishChanged = nextWish.length !== s.wish.length;

        const nextGiftIds = s.gift.ids.filter((id) => {
          const p = map.get(id);
          return p && isGiftBoxEligible(p);
        });
        const giftChanged = nextGiftIds.length !== s.gift.ids.length;
        const nextSelectedSizes = { ...s.gift.selectedSizes };
        for (const idStr of Object.keys(nextSelectedSizes)) {
          const numId = Number(idStr);
          if (!nextGiftIds.includes(numId)) {
            delete nextSelectedSizes[numId];
          }
        }

        const stillHasGift = hasGiftItemsInCart(nextCart);
        const clearGiftMeta = !stillHasGift && Boolean(s.giftRibbonCart || s.giftNoteCart);

        if (!cartChanged && !wishChanged && !giftChanged && !clearGiftMeta) return;
        set({
          ...(cartChanged ? { cart: nextCart } : {}),
          ...(wishChanged ? { wish: nextWish } : {}),
          ...(giftChanged ? { gift: { ...s.gift, ids: nextGiftIds, selectedSizes: nextSelectedSizes } } : {}),
          ...(clearGiftMeta ? { giftRibbonCart: "", giftNoteCart: "" } : {}),
        });
      },

      recordOrder: (record) => {
        set((s) => ({
          orders: [record, ...s.orders.filter((o) => o.no !== record.no)].slice(0, 50),
          cart: {},
          giftRibbonCart: "",
          giftNoteCart: "",
        }));
      },
    }),
    {
      name: "twinkle_next_v1",
      version: 1,
      migrate: (persisted) => persisted as TwinkleState,
      partialize: (s) => ({
        cart: s.cart,
        wish: s.wish,
        orders: s.orders,
        dob: s.dob,
        gift: s.gift,
        giftRibbonCart: s.giftRibbonCart,
        giftNoteCart: s.giftNoteCart,
        hospitalTicks: s.hospitalTicks,
        careTicks: s.careTicks,
      }),
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== "object" || Array.isArray(persisted)) {
          return current;
        }
        const raw = persisted as Partial<TwinkleState>;
        const safeCart: Record<string, number> = {};
        if (raw.cart && typeof raw.cart === "object" && !Array.isArray(raw.cart)) {
          for (const [k, v] of Object.entries(raw.cart)) {
            const { id } = parseCartKey(k);
            const q = Math.floor(Number(v));
            if (Number.isInteger(id) && id > 0 && q >= 1 && q <= 10) safeCart[k] = q;
          }
        }
        const safeWish = Array.isArray(raw.wish)
          ? [...new Set(raw.wish.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
          : current.wish;
        const safeOrders = Array.isArray(raw.orders)
          ? raw.orders
              .filter(
                (o): o is OrderRecord =>
                  Boolean(o) &&
                  typeof o === "object" &&
                  typeof o.no === "string" &&
                  typeof o.phone === "string" &&
                  typeof o.total === "number" &&
                  Array.isArray(o.items)
              )
              .slice(0, 50)
          : current.orders;
        const safeTicks = Array.isArray(raw.hospitalTicks)
          ? [...new Set(raw.hospitalTicks.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
          : current.hospitalTicks;
        const safeCareTicks: Record<string, number[]> = {};
        if (raw.careTicks && typeof raw.careTicks === "object" && !Array.isArray(raw.careTicks)) {
          for (const [slug, arr] of Object.entries(raw.careTicks)) {
            if (Array.isArray(arr)) {
              safeCareTicks[slug] = [
                ...new Set(arr.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 20)),
              ];
            }
          }
        }
        const rawGift = raw.gift && typeof raw.gift === "object" ? raw.gift : null;
        const safeSelectedSizes: Record<number, string> = {};
        if (
          rawGift &&
          rawGift.selectedSizes &&
          typeof rawGift.selectedSizes === "object" &&
          !Array.isArray(rawGift.selectedSizes)
        ) {
          for (const [k, v] of Object.entries(rawGift.selectedSizes)) {
            const numId = Number(k);
            if (Number.isInteger(numId) && numId > 0 && typeof v === "string") {
              safeSelectedSizes[numId] = v.slice(0, 40);
            }
          }
        }
        const safeGift: GiftDraft = rawGift
          ? {
              step: rawGift.step === 1 ? 1 : 0,
              age:
                typeof rawGift.age === "number" &&
                Number.isInteger(rawGift.age) &&
                rawGift.age >= 0 &&
                rawGift.age <= 5
                  ? rawGift.age
                  : null,
              ids: Array.isArray(rawGift.ids)
                ? [...new Set(rawGift.ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 4)
                : [],
              selectedSizes: safeSelectedSizes,
              ribbon: ["indigo", "periwinkle", "blush", "cloud"].includes(String(rawGift.ribbon))
                ? (rawGift.ribbon as RibbonId)
                : "indigo",
              note: typeof rawGift.note === "string" ? rawGift.note.slice(0, 120) : "",
            }
          : current.gift;

        const hasGift = hasGiftItemsInCart(safeCart);
        const safeRibbonCart: GiftRibbon =
          hasGift && ["indigo", "periwinkle", "blush", "cloud"].includes(String(raw.giftRibbonCart))
            ? (raw.giftRibbonCart as RibbonId)
            : "";
        const safeNoteCart =
          hasGift && typeof raw.giftNoteCart === "string" ? raw.giftNoteCart.slice(0, 120) : "";

        const safeDob =
          typeof raw.dob === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.dob.trim())
            ? raw.dob.trim()
            : "";

        return {
          ...current,
          cart: safeCart,
          wish: safeWish,
          orders: safeOrders,
          dob: safeDob,
          gift: safeGift,
          giftRibbonCart: safeRibbonCart,
          giftNoteCart: safeNoteCart,
          hospitalTicks: safeTicks,
          careTicks: safeCareTicks,
        };
      },
    }
  )
);

export function getValidCartEntries(
  cart: Record<string, number>,
  productsOverride?: CatalogProduct[]
) {
  const products = productsOverride ?? useCatalogStore.getState().products;
  const map = new Map(products.map((p) => [p.id, p]));
  return Object.entries(cart)
    .map(([key, qty]) => {
      const { id, size, isGift } = parseCartKey(key);
      return { key, qty, size, isGift, product: map.get(id) };
    })
    .filter(
      (
        it
      ): it is {
        key: string;
        qty: number;
        size: string;
        isGift: boolean;
        product: CatalogProduct;
      } => Boolean(it.product) && it.qty > 0
    );
}
