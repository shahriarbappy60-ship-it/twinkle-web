import Link from "next/link";
import type { Metadata } from "next";
import { Lock } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Twinkle protects your family’s privacy across shopping, Grow With Me dates, saved items, and demo orders.",
};

const BLOCKS = [
  {
    title: "1. What stays on your device",
    body: "Your shopping bag, saved wishlist, gift box draft, hospital checklist ticks, and Grow With Me birth/due date stay strictly inside your browser’s local storage (key: twinkle_next_v1).",
  },
  {
    title: "2. Child & family date privacy",
    body: "We never ask for a baby’s name, photo, or exact identity. Any birth date or due date entered inside Grow With Me is used solely on your device to match age stages and care tips, and can be cleared in one tap at any time.",
  },
  {
    title: "3. Order & invoice information",
    body: "When you place an order, we collect only the details needed to fulfill delivery and issue your invoice (name, mobile number, delivery address, area, items, optional gift note, and payment method/status). Private confirmation, tracking, and invoice links use opaque security tokens and mask phone numbers and addresses. We never sell or rent customer data.",
  },
  {
    title: "4. Security, cookies & theme preference",
    body: "Minimal browser storage remembers your Light/Dark theme preference and cart contents. Checkout uses Cloudflare Turnstile verification and rate limiting to protect against automated abuse. Only strictly necessary cookies are used for admin authentication; no advertising trackers are enabled.",
  },
  {
    title: "5. Your controls",
    body: "You can remove your saved items, clear your Grow With Me date, or wipe site data from your browser settings at any time to permanently erase all locally stored information.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="max-w-[780px] mx-auto px-4 md:px-6 pt-8 pb-16">
      <nav aria-label="Breadcrumb" className="text-xs text-mute mb-5 flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span>/</span>
        <span className="text-ink font-semibold">Privacy Policy</span>
      </nav>

      <header>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
          <Lock className="w-4 h-4" />
          Privacy
        </span>
        <h1 className="mt-2 font-display font-semibold text-3xl md:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-mute">
          Last updated: 27 December 2026 &middot; Simple, honest handling of family data.
        </p>
      </header>

      <div className="mt-8 space-y-4">
        {BLOCKS.map((b) => (
          <section
            key={b.title}
            className="rounded-3xl bg-surface border border-line p-6 shadow-[var(--shadow-xs)]"
          >
            <h2 className="font-display font-semibold text-lg mb-2">{b.title}</h2>
            <p className="text-sm text-ink-soft leading-relaxed">{b.body}</p>
          </section>
        ))}
      </div>

      <p className="mt-8 text-xs text-mute">
        Read our{" "}
        <Link href="/terms" className="font-semibold text-brand-cta hover:underline">
          Terms &amp; Conditions
        </Link>{" "}
        or{" "}
        <Link href="/support" className="font-semibold text-brand-cta hover:underline">
          Delivery &amp; FAQ
        </Link>
        .
      </p>
    </div>
  );
}
