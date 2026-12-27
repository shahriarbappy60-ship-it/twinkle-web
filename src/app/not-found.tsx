import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-[500px] mx-auto px-4 py-20 text-center flex flex-col items-center gap-4">
      <div className="w-24 h-24 rounded-3xl overflow-hidden bg-[#657dbb] shadow-[var(--shadow-sm)]">
        <Image
          src="/brand/twinkle-mark.png"
          alt="Twinkle bunny"
          width={192}
          height={192}
          className="w-full h-full object-cover"
        />
      </div>
      <h1 className="font-display font-semibold text-3xl">Page not found</h1>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center"
        >
          Back home
        </Link>
        <Link
          href="/shop"
          className="h-11 px-6 rounded-full bg-soft text-ink text-sm font-semibold inline-flex items-center"
        >
          Browse shop
        </Link>
      </div>
    </div>
  );
}
