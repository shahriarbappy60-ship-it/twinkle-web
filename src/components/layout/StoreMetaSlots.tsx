"use client";

import { MessageCircle } from "lucide-react";
import { normalizeWhatsAppNumber } from "@/lib/format";
import { useCatalogStore } from "@/store/useCatalogStore";

/** Slim top announcement bar — renders nothing when shop_notice is empty. */
export function ShopNoticeBar({ initialNotice }: { initialNotice?: string }) {
  const loaded = useCatalogStore((s) => s.loaded);
  const storeNotice = useCatalogStore((s) => s.settings.shop_notice)?.trim();
  const notice = loaded ? storeNotice : storeNotice || initialNotice?.trim();
  if (!notice) return null;
  return (
    <div className="bg-brand-soft border-b border-line text-center px-4 py-1.5 text-[11.5px] font-semibold text-brand-cta">
      {notice}
    </div>
  );
}

/** Footer WhatsApp link — renders nothing when whatsapp_number is empty. */
export function FooterWhatsAppLink() {
  const raw = useCatalogStore((s) => s.settings.whatsapp_number)?.trim() ?? "";
  const digits = normalizeWhatsAppNumber(raw);
  if (!digits) return null;
  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 hover:text-brand-cta transition-colors"
    >
      <MessageCircle className="w-3.5 h-3.5" />
      WhatsApp
    </a>
  );
}
