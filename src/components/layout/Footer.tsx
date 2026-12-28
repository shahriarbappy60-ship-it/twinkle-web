import Image from "next/image";
import Link from "next/link";
import { PaymentBadges } from "@/components/ui/payment-badges";
import { FooterWhatsAppLink } from "./StoreMetaSlots";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-soft pb-24 md:pb-10">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-12">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl overflow-hidden bg-[#657dbb] shadow-[var(--shadow-xs)] shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                <Image
                  src="/brand/twinkle-mark.png"
                  alt="Twinkle — Where Love Begins"
                  width={88}
                  height={88}
                  className="w-full h-full object-cover"
                />
              </span>
              <span>
                <span className="block font-display font-semibold text-xl leading-none">
                  Twinkle
                </span>
                <span className="block text-xs text-mute mt-1">
                  Where Love Begins
                </span>
              </span>
            </Link>
            <PaymentBadges className="mt-5" />
          </div>

          <div>
            <h2 className="font-display font-semibold text-sm mb-3">Shop</h2>
            <ul className="space-y-2 text-sm text-mute">
              <li><Link href="/shop" className="hover:text-ink transition-colors">All products</Link></li>
              <li><Link href="/shop?c=Care" className="hover:text-ink transition-colors">Care</Link></li>
              <li><Link href="/shop?c=Feeding" className="hover:text-ink transition-colors">Feeding</Link></li>
              <li><Link href="/shop?c=Clothing" className="hover:text-ink transition-colors">Clothing</Link></li>
              <li><Link href="/shop?c=Toys" className="hover:text-ink transition-colors">Toys</Link></li>
              <li><Link href="/shop?c=Accessories" className="hover:text-ink transition-colors">Accessories</Link></li>
              <li><Link href="/shop?c=Nutrition" className="hover:text-ink transition-colors">Nutrition</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-display font-semibold text-sm mb-3">Tools</h2>
            <ul className="space-y-2 text-sm text-mute">
              <li><Link href="/gift-box" className="hover:text-ink transition-colors">Gift Box</Link></li>
              <li><Link href="/grow" className="hover:text-ink transition-colors">Grow With Me</Link></li>
              <li><Link href="/checklist" className="hover:text-ink transition-colors">Hospital Checklist</Link></li>
              <li><Link href="/care" className="hover:text-ink transition-colors">Care Guides</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-display font-semibold text-sm mb-3">Help</h2>
            <ul className="space-y-2 text-sm text-mute">
              <li><Link href="/track" className="hover:text-ink transition-colors">Track order</Link></li>
              <li><Link href="/support" className="hover:text-ink transition-colors">Delivery &amp; FAQ</Link></li>
              <li><Link href="/about" className="hover:text-ink transition-colors">About</Link></li>
              <li><Link href="/saved" className="hover:text-ink transition-colors">Saved</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-mute">
          <p>&copy; 2026 Twinkle. Where Love Begins.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/terms" className="hover:text-ink transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link href="/privacy" className="hover:text-ink transition-colors">
              Privacy Policy
            </Link>
            <FooterWhatsAppLink />
            <span>Cash on delivery · Bangladesh</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
