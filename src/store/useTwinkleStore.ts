"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getProductById, type RibbonId } from "@/data/products";
import { getLiveProductById, getVariantStock } from "./useCatalogStore";

export interface CartEntry {
  key: string;
  id: number;
  size: string;
  qty: number;
}

export interface OrderRecord {
  no: string;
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
  giftNote: string;
  date: string;
  items: { id: number; name: string; size: string; qty: number; price: number }[];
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
  ribbon: RibbonId;
  note: string;
}

interface TwinkleState {
  cart: Record<string, number>;
  wish: number[];
  orders: OrderRecord[];
  dob: string;
  gift: GiftDraft;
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

  addToCart: (id: number, size?: string, openDrawer?: boolean) => void;
  incrementKey: (key: string) => void;
  decrementKey: (key: string) => void;
  removeKey: (key: string) => void;

  toggleWish: (id: number) => void;
  setDob: (dob: string) => void;

  setGiftAge: (age: number) => void;
  resetGiftStep: () => void;
  toggleGiftItem: (id: number) => void;
  setGiftRibbon: (ribbon: RibbonId) => void;
  setGiftNote: (note: string) => void;
  commitGiftBox: () => number;

  toggleHospitalTick: (id: number) => void;
  addHospitalSelected: (ids: number[]) => number;

  toggleCareStep: (slug: string, idx: number) => void;
  resetCareSteps: (slug: string) => void;

  placeOrder: (order: Omit<OrderRecord, "no" | "date">) => OrderRecord;
  recordOrder: (order: OrderRecord) => void;
}

export function makeCartKey(id: number, size?: string): string {
  return size ? `${id}::${size}` : String(id);
}

export function parseCartKey(key: string): { id: number; size: string } {
  const [idStr, size = ""] = key.split("::");
  return { id: Number(idStr), size };
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useTwinkleStore = create<TwinkleState>()(
  persist(
    (set, get) => ({
      cart: {},
      wish: [],
      orders: [],
      dob: "",
      gift: { step: 0, age: null, ids: [], ribbon: "indigo", note: "" },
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

      addToCart: (id, size, openDrawer = false) => {
        const p = getLiveProductById(id);
        if (!p) return;

        let chosenSize = size ?? "";
        if (!chosenSize && p.sizes.length > 0) {
          const inStockVariant = p.variants?.find((v) => v.stock > 0 && v.size);
          chosenSize = inStockVariant?.size ?? p.sizes[0] ?? "";
        }

        const available = getVariantStock(p, chosenSize);
        if (available <= 0) {
          const label = chosenSize ? `${p.name} (${chosenSize})` : p.name;
          get().showToast({ message: `${label} is out of stock` });
          return;
        }

        const key = makeCartKey(id, chosenSize);
        const cur = get().cart[key] || 0;
        if (cur >= 10) {
          get().showToast({ message: "Maximum 10 per item" });
          return;
        }
        if (cur >= available) {
          get().showToast({ message: `Only ${available} left in stock` });
          return;
        }

        set((s) => ({
          cart: { ...s.cart, [key]: cur + 1 },
          ...(openDrawer ? { drawerOpen: true, searchOpen: false } : {}),
        }));
        if (!openDrawer) {
          get().showToast({
            message: `Added ${p.name}`,
            actionLabel: "View bag",
            onAction: () => get().setDrawerOpen(true),
          });
        }
      },

      incrementKey: (key) => {
        const cur = get().cart[key] || 0;
        if (cur >= 10) {
          get().showToast({ message: "Maximum 10 per item" });
          return;
        }
        const { id, size } = parseCartKey(key);
        const p = getLiveProductById(id);
        if (p) {
          const available = getVariantStock(p, size);
          if (available <= 0) {
            get().showToast({ message: `${p.name} is out of stock` });
            return;
          }
          if (cur >= available) {
            get().showToast({ message: `Only ${available} left in stock` });
            return;
          }
        }
        set((s) => ({ cart: { ...s.cart, [key]: cur + 1 } }));
      },

      decrementKey: (key) => {
        const cur = get().cart[key] || 0;
        if (cur <= 0) return;
        const { id } = parseCartKey(key);
        const p = getLiveProductById(id);
        if (cur === 1) {
          const next = { ...get().cart };
          delete next[key];
          set({ cart: next });
          get().showToast({
            message: p ? `Removed ${p.name}` : "Removed item",
            actionLabel: "Undo",
            onAction: () => set((s) => ({ cart: { ...s.cart, [key]: 1 } })),
          });
        } else {
          set((s) => ({ cart: { ...s.cart, [key]: cur - 1 } }));
        }
      },

      removeKey: (key) => {
        const prevQty = get().cart[key];
        if (!prevQty) return;
        const { id } = parseCartKey(key);
        const p = getLiveProductById(id);
        const next = { ...get().cart };
        delete next[key];
        set({ cart: next });
        get().showToast({
          message: p ? `Removed ${p.name}` : "Removed item",
          actionLabel: "Undo",
          onAction: () => set((s) => ({ cart: { ...s.cart, [key]: prevQty } })),
        });
      },

      toggleWish: (id) => {
        if (!getLiveProductById(id)) return;
        const exists = get().wish.includes(id);
        set((s) => ({
          wish: exists ? s.wish.filter((x) => x !== id) : [...s.wish, id],
        }));
        get().showToast({ message: exists ? "Removed from saved" : "Saved" });
      },

      setDob: (dob) => set({ dob }),

      setGiftAge: (age) => set((s) => ({ gift: { ...s.gift, step: 1, age, ids: [] } })),
      resetGiftStep: () => set((s) => ({ gift: { ...s.gift, step: 0 } })),
      toggleGiftItem: (id) => {
        const cur = get().gift.ids;
        if (cur.includes(id)) {
          set((s) => ({ gift: { ...s.gift, ids: cur.filter((x) => x !== id) } }));
        } else if (cur.length < 4) {
          set((s) => ({ gift: { ...s.gift, ids: [...cur, id] } }));
        } else {
          get().showToast({ message: "Maximum 4 items per box" });
        }
      },
      setGiftRibbon: (ribbon) => set((s) => ({ gift: { ...s.gift, ribbon } })),
      setGiftNote: (note) => set((s) => ({ gift: { ...s.gift, note: note.slice(0, 120) } })),
      commitGiftBox: () => {
        const { ids, note, ribbon } = get().gift;
        if (!ids.length) return 0;
        const nextCart = { ...get().cart };
        ids.forEach((id) => {
          const p = getLiveProductById(id);
          if (!p) return;
          const k = makeCartKey(id, p.sizes[0] || "");
          nextCart[k] = Math.min((nextCart[k] || 0) + 1, 10);
        });
        set({
          cart: nextCart,
          giftNoteCart: note.trim() || get().giftNoteCart,
          gift: { step: 0, age: null, ids: [], ribbon, note: "" },
          drawerOpen: true,
        });
        get().showToast({ message: `Added ${ids.length}-item gift box` });
        return ids.length;
      },

      toggleHospitalTick: (id) => {
        set((s) => ({
          hospitalTicks: s.hospitalTicks.includes(id)
            ? s.hospitalTicks.filter((x) => x !== id)
            : [...s.hospitalTicks, id],
        }));
      },

      addHospitalSelected: (ids) => {
        if (!ids.length) return 0;
        const nextCart = { ...get().cart };
        ids.forEach((id) => {
          const p = getLiveProductById(id);
          if (!p) return;
          const k = makeCartKey(id, p.sizes[0] || "");
          nextCart[k] = Math.min((nextCart[k] || 0) + 1, 10);
        });
        set({ cart: nextCart, drawerOpen: true });
        get().showToast({ message: `Added ${ids.length} items` });
        return ids.length;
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

      placeOrder: (payload) => {
        const no = String(Math.floor(100000 + Math.random() * 900000));
        const record: OrderRecord = {
          ...payload,
          no,
          date: new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
        };
        set((s) => ({
          orders: [record, ...s.orders],
          cart: {},
          giftNoteCart: "",
        }));
        return record;
      },

      recordOrder: (record) => {
        set((s) => ({
          orders: [record, ...s.orders.filter((o) => o.no !== record.no)],
          cart: {},
          giftNoteCart: "",
        }));
      },
    }),
    {
      name: "twinkle_next_v1",
      partialize: (s) => ({
        cart: s.cart,
        wish: s.wish,
        orders: s.orders,
        dob: s.dob,
        gift: s.gift,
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
          ? raw.orders.filter(
              (o): o is OrderRecord =>
                Boolean(o) && typeof o === "object" && typeof o.no === "string" && typeof o.phone === "string"
            )
          : current.orders;
        const safeTicks = Array.isArray(raw.hospitalTicks)
          ? [...new Set(raw.hospitalTicks.map(Number).filter((id) => Boolean(getProductById(id))))]
          : current.hospitalTicks;
        const safeCareTicks: Record<string, number[]> = {};
        if (raw.careTicks && typeof raw.careTicks === "object" && !Array.isArray(raw.careTicks)) {
          for (const [slug, arr] of Object.entries(raw.careTicks)) {
            if (Array.isArray(arr)) {
              safeCareTicks[slug] = [...new Set(arr.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 20))];
            }
          }
        }
        const rawGift = raw.gift && typeof raw.gift === "object" ? raw.gift : null;
        const safeGift: GiftDraft = rawGift
          ? {
              step: rawGift.step === 1 ? 1 : 0,
              age:
                typeof rawGift.age === "number" && rawGift.age >= 0 && rawGift.age <= 5
                  ? rawGift.age
                  : null,
              ids: Array.isArray(rawGift.ids)
                ? [...new Set(rawGift.ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 4)
                : [],
              ribbon: ["indigo", "periwinkle", "blush", "cloud"].includes(String(rawGift.ribbon))
                ? (rawGift.ribbon as RibbonId)
                : "indigo",
              note: typeof rawGift.note === "string" ? rawGift.note.slice(0, 120) : "",
            }
          : current.gift;
        return {
          ...current,
          cart: safeCart,
          wish: safeWish,
          orders: safeOrders,
          dob: typeof raw.dob === "string" ? raw.dob : "",
          gift: safeGift,
          giftNoteCart: typeof raw.giftNoteCart === "string" ? raw.giftNoteCart.slice(0, 120) : "",
          hospitalTicks: safeTicks,
          careTicks: safeCareTicks,
        };
      },
    }
  )
);

export function getValidCartEntries(cart: Record<string, number>) {
  return Object.entries(cart)
    .map(([key, qty]) => {
      const { id, size } = parseCartKey(key);
      return { key, qty, size, product: getLiveProductById(id) };
    })
    .filter((it): it is { key: string; qty: number; size: string; product: NonNullable<ReturnType<typeof getLiveProductById>> } =>
      Boolean(it.product) && it.qty > 0
    );
}
